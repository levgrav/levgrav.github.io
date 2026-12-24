import { catalog, defaults, selection } from "./catalog.mjs?v=0.8.2-web.1";
import {
  names,
  colors,
  orbit,
  kernel,
  withHorizons,
} from "./core.mjs?v=0.8.2-web.1";
import { mascot } from "./art.mjs?v=0.8.2-web.1";
import {
  esc,
  opts,
  personColor,
  localDate,
  yearEnd,
  validDate,
  tracks,
  between,
  choices,
} from "./model.mjs?v=0.8.2-web.1";
import { space } from "./space.mjs?v=0.8.2-web.1";
import { milestone, drawCard } from "./card.mjs?v=0.8.2-web.1";

import { setupZonePicker } from "./zones.mjs?v=0.8.2-web.1";
import { openLibrary } from "./storage.mjs?v=0.8.2-web.1";
import { loadAsset } from "./assets.mjs?v=0.8.2-web.1";
import {
  webAppUrl,
  download,
  calendarFile,
  deliverCard,
} from "./exports.mjs?v=0.8.2-web.1";

// A static Pages document cannot set frame-ancestors in HTTP response headers.
if (window.self !== window.top) {
  document.body.replaceChildren("Open Orbital in its own tab.");
  throw Error("Orbital requires a top-level window");
}
const $ = (selector) => document.querySelector(selector);
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const mode = $("#mode"),
  output = $("#view"),
  info = $("#info"),
  editor = $("#editor"),
  form = $("#entry");
const views = {
  Calendar: [
    "▦",
    5,
    "The universe is celebrating!",
    "One birthday. Eight planets. Endless reasons for cake.",
  ],
  Upcoming: [
    "✦",
    3,
    "Coming around again",
    "Every orbit is another reason to celebrate.",
  ],
  Orbits: [
    "◎",
    0,
    "The birthday race",
    "Which orbit will bring the next party?",
  ],
  People: [
    "♥",
    2,
    "Your cosmic guest list",
    "A little party for every person and occasion.",
  ],
  Space: [
    "☉",
    7,
    "Your solar system",
    "Where was everything when you arrived?",
  ],
};
let events = [],
  position,
  loading = null,
  loadingHorizons = null,
  editing,
  view = "Calendar",
  filter = "",
  enabled = [...defaults],
  extended = false,
  planets = [...defaults],
  custom = false;
let selected = new Date(),
  month = localDate(selected.getFullYear(), selected.getMonth(), 1);
const warn = (s) => ($("#storage").textContent = s);
const store = openLibrary(() => localStorage, warn, navigator.locks);
if (store.initial) {
  const saved = store.initial;
  events = saved.events;
  enabled = selection(saved.bodies);
  planets = [...enabled];
  mode.value = saved.mode;
}
let pendingSaves = 0;
async function save() {
  const status = $("#storage");
  pendingSaves++;
  status.setAttribute("aria-busy", "true");
  try {
    return await store.save({
      events,
      mode: mode.value,
      bodies: enabled.map((p) => catalog[p].id),
    });
  } finally {
    if (--pendingSaves === 0) status.removeAttribute("aria-busy");
  }
}
const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
}).format;
const clock = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
}).format;
const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
}).format;
const same = (t, u) =>
  new Date(t).toDateString() === new Date(u).toDateString();
const dot = (e) => `<i aria-hidden="true" data-dot="${personColor(e.id)}"></i>`;
function edit(id) {
  editing = events.find((e) => e.id === id);
  form.reset();
  $("#heading").textContent = editing ? "Edit event" : "Add event";
  $("#remove").hidden = !editing;
  $("#error").textContent = "";
  for (const [k, v] of Object.entries(editing || {}))
    if (["title", "kind", "date", "time"].includes(k))
      form.elements.namedItem(k).value = v;
  setZone(editing?.zone);
  editor.showModal();
}
editor.onclose = () => {
  if (!editor.open) {
    form.reset();
    form.elements.namedItem("zone").value = "";
    editing = undefined;
  }
};
$("#add").onclick = () => edit();
form.date.addEventListener("input", () => {
  const d = form.date.value;
  if (/^\d{8}$/.test(d))
    form.date.value = d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6);
});
const setZone = setupZonePicker(form);
form.onsubmit = async (ev) => {
  ev.preventDefault();
  const e = Object.fromEntries(new FormData(form));
  e.title = e.title.trim();
  e.zone = e.zone.trim() || zone;
  const bad = (s) => ($("#error").textContent = s);
  if (!e.title) return bad("Enter a name.");
  if (!validDate(e.date))
    return bad("Enter a valid date, for example 1776-07-04.");
  try {
    orbit(e, 2);
  } catch {
    return bad("Select a time zone or use UTC.");
  }
  e.id = editing?.id || crypto.randomUUID();
  if (editing) events[events.indexOf(editing)] = e;
  else events.push(e);
  editor.close();
  filter = "";
  planets = [...enabled];
  custom = false;
  view = "Upcoming";
  await save();
  render();
  if (view === "Upcoming") window.scrollTo(0, 0);
};
$("#remove").onclick = async () => {
  if (confirm("Delete this event and all its celebrations?")) {
    events = events.filter((e) => e !== editing);
    filter = "";
    editor.close();
    await save();
    render();
  }
};
document.addEventListener("click", (e) => {
  if (e.target.hasAttribute("data-close")) e.target.closest("dialog").close();
});
const navigation = $("nav");
navigation.innerHTML = Object.entries(views)
  .map(
    ([label, [icon]]) =>
      `<button type="button" aria-controls="view" data-view="${label}"><span aria-hidden="true">${icon}</span>${label}</button>`,
  )
  .join("");
// Keep the last control reachable even with a home indicator or enlarged text.
new ResizeObserver(() => {
  document.documentElement.style.setProperty(
    "--nav-height",
    navigation.offsetHeight + "px",
  );
}).observe(navigation, { box: "border-box" });

function navigate(destination) {
  if (destination !== view) {
    view = destination;
    render();
  }
  window.scrollTo(0, 0);
}
navigation.onclick = (event) => {
  const button = event.target.closest("button[data-view]");
  if (button) navigate(button.dataset.view);
};
// Native buttons retain Tab, Enter and Space. Arrows move focus without loading a view.
navigation.onkeydown = (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const buttons = [...navigation.children];
  const index = buttons.indexOf(event.target);
  const next = {
    ArrowRight: index + 1,
    ArrowDown: index + 1,
    ArrowLeft: index - 1,
    ArrowUp: index - 1,
    Home: 0,
    End: buttons.length - 1,
  }[event.key];
  if (index < 0 || !Number.isInteger(next)) return;
  event.preventDefault();
  buttons[(next + buttons.length) % buttons.length].focus();
};
mode.onchange = async () => {
  await save();
  render();
};
const needSmall = () => !extended && enabled.some((p) => catalog[p].first);
function needsData() {
  return (
    (!position || needSmall()) &&
    (view === "Space" ||
      (events.length && view !== "People" && mode.value === "jpl"))
  );
}
function loadKernel() {
  if (position) return Promise.resolve();
  return (loading ??= loadAsset("de440xy.eph")
    .then((bytes) => {
      position = kernel(bytes);
    })
    .finally(() => {
      loading = null;
    }));
}
async function load() {
  $("#notice").textContent = "Loading JPL DE440 · 53.4 MB";
  try {
    await loadKernel();
    if (needSmall()) {
      $("#notice").textContent = "Loading JPL Horizons · 7.8 MB";
      await (loadingHorizons ??= loadAsset("horizons.eph")
        .then((bytes) => {
          position = withHorizons(position, bytes);
          extended = true;
        })
        .finally(() => {
          loadingHorizons = null;
        }));
    }
  } catch {
    if (needsData()) {
      $("#notice").textContent =
        "Unable to load or verify JPL data. Check your connection or select Calendar-aligned.";
      output.innerHTML = '<button id="retry">Retry download</button>';
      $("#retry").onclick = render;
    }
    return;
  }
  if (view === "Space" || (mode.value === "jpl" && view !== "People")) render();
}
const activePosition = () => (mode.value === "jpl" ? position : null);
const visible = () => events.filter((e) => !filter || e.id === filter);
const activeTracks = () => tracks(visible(), activePosition(), planets);
// Compare the same ordinal, even when one of the dates is already in the past.
const example = $("#compareEvent");
function comparison() {
  const e = events.find((e) => e.id === example.value);
  $("#example").hidden = !e;
  $("#loadExample").hidden = !e || !!position;
  if (!e) return;
  const aligned = orbit(e, 2).next(Date.now());
  const describe = (a) =>
    `Earth #${a.n} · ${date(a.t)} · ${clock(a.t)} · ${a.basis}`;
  $("#aligned").textContent = describe(aligned);
  $("#physical").textContent = position
    ? describe(orbit(e, 2, position).at(aligned.n))
    : "";
  $("#zoneNote").textContent =
    `Times shown in ${zone}. ${e.time ? "" : "Midnight assumed in " + e.zone + ". "}Historical time zones and future clock times are approximate.`;
}
$("#compare").onclick = () => {
  example.innerHTML = opts(
    events.map((e) => [e.id, e.title]),
    filter,
  );
  $("#aligned").textContent =
    $("#physical").textContent =
    $("#zoneNote").textContent =
      "";
  comparison();
  $("#methods").showModal();
};
example.onchange = comparison;
$("#loadExample").onclick = async () => {
  $("#loadExample").disabled = true;
  $("#physical").textContent = "Loading JPL DE440…";
  try {
    await loadKernel();
    comparison();
    if (view === "People") render();
  } catch {
    $("#physical").textContent =
      "Unable to load or verify DE440. Check your connection and try again.";
  } finally {
    $("#loadExample").disabled = false;
  }
};
function countdown(t) {
  const minutes = Math.ceil((t - Date.now()) / 60000);
  if (minutes <= 0) return "Now";
  const days = Math.floor(minutes / 1440),
    hours = Math.floor(minutes / 60) % 24;
  return days
    ? days + "d " + hours + "h"
    : hours
      ? hours + "h " + (minutes % 60) + "m"
      : minutes + " min";
}
function row(a, i) {
  const progress = a.progress != null;
  return `<button class="row" data-row="${i}">${mascot(a.p, progress || a.e.kind === "Birthday")}<div>
 <b data-ink="${personColor(a.e.id)}">${dot(a.e)} ${esc(a.e.title)}</b>
 <span class="sub">${names[a.p]} · ${a.e.kind} #${a.n} · ${a.basis}</span>
 ${progress ? `<progress aria-label="Progress" max="1" value="${a.progress}" data-accent="${colors[a.p]}"></progress>${(100 * a.progress).toFixed(1)}% ${a.angular ? "of orbit" : "elapsed"}` : ""}</div>
 <div class="when">${date(a.t)}<span class="sub">${clock(a.t)} ›</span>
 ${view === "Calendar" ? "" : `<strong>${countdown(a.t)}</strong>`}<span class="share-note">Share card</span></div></button>`;
}
// Assign individual CSS properties, keeping the page free of inline CSS templates.
function applyColors() {
  for (const e of output.querySelectorAll("[data-dot]")) {
    e.style.background = e.dataset.dot;
    if (e.dataset.left) e.style.left = Number(e.dataset.left) + "%";
  }
  for (const e of output.querySelectorAll("[data-ink]"))
    e.style.color = e.dataset.ink;
  for (const e of output.querySelectorAll("[data-accent]"))
    e.style.accentColor = e.dataset.accent;
}
function list(items) {
  const groupSizes = new Map();
  if (view === "Upcoming") {
    for (const a of items)
      groupSizes.set(date(a.t), (groupSizes.get(date(a.t)) ?? 0) + 1);
  }
  $("#rows").innerHTML =
    items
      .map((a, i) => {
        const count = groupSizes.get(date(a.t));
        const heading =
          count > 1 && (!i || !same(a.t, items[i - 1].t))
            ? `<h3 class="coincidence">${date(a.t)} · ${count} celebrations</h3>`
            : "";
        return heading + row(a, i);
      })
      .join("") ||
    "<p>No celebrations for this selection. Open Orbits for later dates.</p>";
  applyColors();
  $("#rows").onclick = (e) => {
    const b = e.target.closest("[data-row]");
    if (b) detail(items[+b.dataset.row]);
  };
}

// This persistent choice defines the library. The existing list filters only narrow the view.
const picker = $("#bodyPicker");
$("#bodies").onclick = () => {
  const groups = [...new Set(catalog.map((b) => b.family))];
  picker.innerHTML = `<div class="bar"><h2 id="bodyHeading">Choose bodies</h2><button aria-label="Close" data-close>×</button></div>
   <p class="sub">Applies to every view and shared card. Select a group or individual bodies.</p>
   ${groups
     .map(
       (family, i) => `<section>
     <label class="check"><input type="checkbox" data-group="${i}"> ${family}</label>
     <div class="body-grid">${catalog
       .filter((b) => b.family === family)
       .map(
         (b) => `
       <label class="pick"><input type="checkbox" data-body="${b.index}" ${enabled.includes(b.index) ? "checked" : ""}>
        ${mascot(b.index)}<span>${b.family === "Comets" ? b.label : b.title}<span class="sub">${b.period < 365 ? b.period.toFixed(1) + " days" : (b.period / 365.256).toFixed(2) + " yr"}</span></span></label>`,
       )
       .join("")}</div></section>`,
     )
     .join("")}
   <p class="sub">Horizons estimates · Dwarfs 1601–2499. Halley and Swift–Tuttle 1900–2150. Other comets 1960–2100. Mean estimates beyond these years. Comet orbits can change.</p>
   <div class="bar picker-actions"><button id="planetsOnly">Planets only</button><button class="cta" id="applyBodies">Apply</button></div>`;
  const boxes = [...picker.querySelectorAll("[data-body]")];
  const chosen = () =>
    boxes.filter((el) => el.checked).map((el) => +el.dataset.body);
  function update() {
    for (const box of picker.querySelectorAll("[data-group]")) {
      const children = [
        ...box.closest("section").querySelectorAll("[data-body]"),
      ];
      box.checked = children.every((el) => el.checked);
      box.indeterminate = !box.checked && children.some((el) => el.checked);
    }
    const count = chosen().length;
    $("#applyBodies").disabled = !count;
    $("#applyBodies").textContent = `Apply (${count})`;
  }
  picker.onchange = ({ target }) => {
    if (target.matches("[data-group]")) {
      for (const box of target
        .closest("section")
        .querySelectorAll("[data-body]"))
        box.checked = target.checked;
    }
    update();
  };
  $("#planetsOnly").onclick = () => {
    for (const el of boxes) el.checked = defaults.includes(+el.dataset.body);
    update();
  };
  $("#applyBodies").onclick = async () => {
    enabled = chosen();
    planets = [...enabled];
    custom = false;
    picker.close();
    await save();
    render();
  };
  update();
  picker.showModal();
  picker.scrollTop = 0;
};

function filters() {
  const value = custom ? "custom" : planets.length === 1 ? planets[0] : "";
  $("#filters").innerHTML =
    `<select aria-label="Filter events" id="person">${opts([["", "All events"], ...events.map((e) => [e.id, e.title])], filter)}</select>
    <select aria-label="Filter bodies" id="planet">${opts([["", "All selected"], ...enabled.map((i) => [i, names[i]]), ["custom", custom ? planets.length + " selected" : "Choose several…"]], value)}</select>
    <span class="sub">Times in ${esc(zone)}</span>
    ${custom ? `<div id="subset" role="group" aria-label="Bodies">${enabled.map((p) => `<button data-p="${p}" aria-pressed="${planets.includes(p)}">${names[p]}</button>`).join("")}</div>` : ""}`;
  $("#person").onchange = (e) => {
    filter = e.target.value;
    render();
  };
  $("#planet").onchange = (e) => {
    const value = e.target.value;
    custom = value === "custom";
    if (!custom) planets = value === "" ? [...enabled] : [+value];
    render();
  };
  if (custom)
    $("#subset").onclick = (e) => {
      if (!e.target.matches("button")) return;
      const p = +e.target.dataset.p;
      planets = planets.includes(p)
        ? planets.filter((x) => x !== p)
        : [...planets, p].sort((a, b) => a - b);
      render();
      $("#subset [data-p='" + p + "']").focus({ preventScroll: true });
    };
}
function render() {
  $("#bodies").textContent =
    "Choose bodies · " +
    (enabled.join() === defaults.join()
      ? "8 planets"
      : enabled.length + " selected");
  for (const button of navigation.children) {
    if (button.dataset.view === view)
      button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  const [, planet, title, subtitle] = views[view];
  $(".hero").hidden = view === "Space";
  $("h1").textContent = title;
  $("#subtitle").textContent = subtitle;
  $("#party").innerHTML = mascot(planet);
  $("#notice").textContent = "";
  $("#filters").innerHTML = "";
  output.innerHTML = "";
  if (needsData()) return load();
  if (view === "Space") return space(output, events, position, filter, enabled);
  if (!events.length) {
    output.innerHTML =
      '<div class="panel empty"><h2>When is your next birthday on Mars?</h2><p>Start with a birthday or anniversary. Your dates stay in this browser.</p><button class="cta">Add your first event</button></div>';
    $(".empty button").onclick = () => edit();
    return;
  }
  if (view === "People") {
    const now = Date.now();
    output.innerHTML =
      "<h2>Saved events</h2>" +
      events
        .map((e) => {
          // Offline edits stay available even if the ephemeris has not loaded.
          const next =
            mode.value === "jpl" && (!position || needSmall())
              ? null
              : tracks([e], activePosition(), enabled)
                  .map((o) => o.next(now))
                  .sort((a, b) => a.t - b.t)[0];
          return `<article class="row"><div><b data-ink="${personColor(e.id)}">${dot(e)} ${esc(e.title)}</b> · ${esc(e.kind)}
        <span class="sub">${e.date} ${e.time || "00:00 (assumed)"} · ${esc(e.zone)}</span>
        ${next ? `<span class="sub">Next · ${names[next.p]} in ${countdown(next.t)} · ${next.basis}</span>` : ""}
        <button data-orbits="${esc(e.id)}">View orbits</button> <button data-edit="${esc(e.id)}">Edit</button></div>
        ${next ? mascot(next.p, e.kind === "Birthday") : ""}</article>`;
        })
        .join("");
    applyColors();
    output
      .querySelectorAll("[data-edit]")
      .forEach((b) => (b.onclick = () => edit(b.dataset.edit)));
    output.querySelectorAll("[data-orbits]").forEach(
      (b) =>
        (b.onclick = () => {
          filter = b.dataset.orbits;
          planets = [...enabled];
          custom = false;
          navigate("Orbits");
        }),
    );
    return;
  }
  filters();
  if (view === "Calendar") return calendar();
  timeline();
}
function timeline() {
  const now = Date.now(),
    end = yearEnd(now),
    orbits = activeTracks(),
    upcoming = between(orbits, now, end);
  if (view === "Upcoming") {
    output.innerHTML = `<div class="bar"><h2>Next 12 months</h2><span class="sub">${upcoming.length} celebrations</span></div><div id="rows"></div>`;
    return list(upcoming);
  }
  // One mark for every occurrence, including repeated Mercury returns.
  const frequency = planets
    .map((p) => {
      const marks = upcoming.filter((a) => a.p === p);
      return `<div class="frequency"><span>${names[p]}</span><div>${marks.map((a) => `<i title="${esc(a.e.title)} · ${date(a.t)}" data-dot="${colors[p]}" data-left="${(100 * (a.t - now)) / (end - now)}"></i>`).join("")}</div><b>${marks.length}</b></div>`;
    })
    .join("");
  output.innerHTML = `<div class="panel"><h2>Orbit tracker</h2><p class="sub">Every dot is a celebration in the next 12 months.</p>${frequency}<div class="bar sub"><span>Now</span><span>${date(end)}</span></div></div><div id="rows"></div>`;
  list(orbits.map((o) => o.progress(now)));
}
function calendar() {
  const y = month.getFullYear(),
    m = month.getMonth(),
    end = localDate(y, m + 1, 1);
  const items = between(activeTracks(), month, end);
  let cells =
    "Sun Mon Tue Wed Thu Fri Sat"
      .split(" ")
      .map((d) => "<small>" + d + "</small>")
      .join("") + "<div></div>".repeat(month.getDay());
  for (let i = 1; i <= localDate(y, m + 1, 0).getDate(); i++) {
    const t = localDate(y, m, i);
    if (t.getDate() !== i) {
      cells += `<button disabled title="This date was skipped in this time zone">${i}</button>`;
      continue;
    }
    const group = items.filter((a) => same(a.t, t));
    cells += `<button data-day="${i}" aria-label="${date(t)}, ${group.length} celebration${group.length === 1 ? "" : "s"}" aria-pressed="${same(t, selected)}" class="${group.length ? "has" : ""} ${same(t, Date.now()) ? "today" : ""} ${same(t, selected) ? "selected" : ""}">${i}<span class="dots"><span>${group
      .slice(0, 3)
      .map((a) => dot(a.e))
      .join(
        "",
      )}</span>${group.length > 3 ? "+" + (group.length - 3) : ""}</span></button>`;
  }
  output.innerHTML = `<div class="calendar-layout"><div class="panel"><div class="bar"><button id="prev" aria-label="Previous month">‹</button><h2>${monthLabel(month)}</h2><button id="next" aria-label="Next month">›</button></div><form id="monthForm" class="line"><label for="jump">Jump to month</label><input id="jump" aria-label="Jump to month, YYYY-MM" placeholder="YYYY-MM" type="month" required min="0001-01" max="9999-12" value="${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}"><button>Go</button></form><div class="grid">${cells}</div></div>
 <div><div class="bar"><h2 id="count"></h2><button id="today">Today</button></div><div id="rows"></div></div></div>`;
  const change = (d) => {
    month = localDate(y, m + d, 1);
    selected = month;
    calendar();
  };
  $("#monthForm").onsubmit = (e) => {
    e.preventDefault();
    const v = $("#jump").value;
    if (!validDate(v + "-01")) {
      $("#jump").setCustomValidity("Enter a year and month such as 1776-07.");
      $("#jump").reportValidity();
      return;
    }
    month = localDate(+v.slice(0, 4), +v.slice(5) - 1, 1);
    selected = month;
    calendar();
  };
  $("#jump").oninput = (e) => e.target.setCustomValidity("");
  $("#prev").disabled = y === 1 && m === 0;
  $("#next").disabled = y === 9999 && m === 11;
  $("#prev").onclick = () => change(-1);
  $("#next").onclick = () => change(1);
  $("#today").onclick = () => {
    selected = new Date();
    month = localDate(selected.getFullYear(), selected.getMonth(), 1);
    calendar();
  };
  $(".grid").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      selected = localDate(y, m, +b.dataset.day);
      calendar();
      $(`[data-day="${selected.getDate()}"]`).focus({ preventScroll: true });
    }
  };
  const group = items.filter((a) => same(a.t, selected));
  $("#count").textContent =
    date(selected) +
    " · " +
    group.length +
    " celebration" +
    (group.length === 1 ? "" : "s");
  list(group);
}
function detail(a) {
  const entries = choices(a, tracks(events, activePosition(), enabled)).map(
    milestone,
  );
  info.innerHTML = `<div class="bar"><small>${a.basis} · ${a.e.kind}</small><button data-close aria-label="Close">×</button></div>
   <h2>${esc(a.e.title)}</h2><p>${entries[0].label} · ${date(a.t)} · ${clock(a.t)} ${esc(zone)}</p>
   <p class="sub">Original event · ${a.e.date} ${a.e.time || "00:00 (assumed)"} ${esc(a.e.zone)}</p>
   <div class="line"><button id="edit">Edit event</button><button id="ics">Export calendar (.ics)</button></div>
   <div class="composer">
    <div><h2>Share card</h2>
      <p class="sub">Changes here only affect the card.</p>
      <div id="recipients">${entries
        .map(
          (item, i) => `
        ${i ? `<label class="check"><input type="checkbox" data-extra="${i}">${mascot(item.p)}<span>${esc(item.name)} · ${item.label}</span></label>` : ""}
        <label ${i ? "hidden" : ""}>Name · ${item.label}<input maxlength="96" autocomplete="off" spellcheck="false" data-name="${i}" value="${esc(item.name)}"></label>`,
        )
        .join("")}</div>
      <label>Message on the card<textarea rows="2" maxlength="240" id="message" autocomplete="off" spellcheck="false">Wishing you a whole universe of joy!</textarea></label>
      <label class="check"><input type="checkbox" id="include"> Include the app link in share text</label>
      <p class="sub" id="linkText" hidden>Share text · <a href="${webAppUrl}">${webAppUrl}</a></p>
    </div>
    <div class="card-preview"><canvas role="img"></canvas><p role="alert" id="problem"></p>
      <div class="line"><button id="share" class="cta">Share card</button><button id="png">Download PNG</button></div>
      <p class="sub" id="delivery" role="status">The PNG contains only the preview. Some apps discard share text.</p>
    </div>
   </div>`;
  $("#edit").onclick = () => {
    info.close();
    edit(a.e.id);
  };
  $("#ics").onclick = () => download(calendarFile(a), "orbital.ics");
  if (new Date(a.t + 3600000).getUTCFullYear() > 9999) {
    $("#ics").disabled = true;
    $("#ics").textContent = "Calendar export ends at 9999";
  }
  const canvas = $("#info canvas"),
    share = $("#share"),
    png = $("#png"),
    include = $("#include");
  const fields = [...info.querySelectorAll("[data-name]")];
  let revision = 0;
  function draw() {
    revision++;
    const items = [];
    fields.forEach((field, i) => {
      const checked = !i || $('[data-extra="' + i + '"]').checked;
      field.parentElement.hidden = !checked;
      if (checked) items.push({ ...entries[i], name: field.value.trim() });
    });
    const message = $("#message").value.trim();
    $("#linkText").hidden = !include.checked;
    $("#problem").textContent = "";
    try {
      drawCard(canvas, items, message);
      canvas.setAttribute(
        "aria-label",
        items.map((x) => x.name + ", " + x.label).join(". ") + ". " + message,
      );
      canvas.hidden = share.disabled = png.disabled = false;
    } catch (e) {
      canvas.hidden = share.disabled = png.disabled = true;
      $("#problem").textContent = e.message;
    }
  }
  const delivery = $("#delivery");
  const defaultNotice = delivery.textContent;
  include.onchange = () => {
    delivery.textContent = defaultNotice;
  };
  info.oninput = draw;
  draw();
  // Snapshot the exact preview and optional text together on the user's gesture.
  function exportCard(send) {
    const text = include.checked ? webAppUrl : null;
    const current = revision;
    share.disabled = png.disabled = true;
    canvas.toBlob(async (blob) => {
      if (!info.open || !canvas.isConnected || current !== revision) return;
      try {
        const result = blob
          ? await deliverCard(blob, text, send, navigator)
          : "Unable to create PNG. Try a smaller card.";
        if (current === revision)
          delivery.textContent = result || defaultNotice;
      } finally {
        if (current === revision) share.disabled = png.disabled = false;
      }
    });
  }
  png.onclick = () => exportCard(false);
  share.onclick = () => exportCard(true);
  info.showModal();
  info.scrollTop = 0;
}
info.onclose = () => {
  if (info.open) return;
  info.oninput = null;
  info.replaceChildren();
};
render();
setInterval(() => {
  if (
    !info.open &&
    !editor.open &&
    !needsData() &&
    events.length &&
    ["Upcoming", "Orbits"].includes(view) &&
    !output.contains(document.activeElement)
  )
    timeline();
}, 60000);
