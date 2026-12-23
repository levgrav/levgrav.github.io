import { names, colors, orbit, kernel, day, tau } from "./core.mjs";
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const key = "orbital.web.v1";
let events = [],
  position,
  loading,
  editing,
  view = "Upcoming",
  filter = "",
  planet = "",
  selected = new Date(),
  zoom = 1,
  scale = false;
let month = new Date(selected.getFullYear(), selected.getMonth(), 1);
const views = ["Upcoming", "Calendar", "Progress", "Space", "Events"];
const mode = $("#mode"),
  output = $("#view"),
  info = $("#info"),
  editor = $("#editor"),
  form = $("#entry");
const say = (s) => ($("#notice").textContent = s);
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved) {
    events = saved.events;
    mode.value = saved.mode;
  }
} catch {
  say("Storage unavailable. Changes may only last this session.");
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ events, mode: mode.value }));
  } catch {
    say("Could not save. Changes will only last this session.");
  }
}
const fmt = (t, options) => new Date(t).toLocaleDateString("en-US", options);
const date = (t) => fmt(t, { month: "short", day: "numeric", year: "numeric" });
const clock = (t) =>
  new Date(t).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
const same = (t, u) =>
  new Date(t).toDateString() === new Date(u).toDateString();
const opts = (arr, value) =>
  arr
    .map(
      ([id, s]) =>
        `<option value="${esc(id)}" ${String(id) === String(value) ? "selected" : ""}>${esc(s)}</option>`,
    )
    .join("");
const buttons = (labels, current) =>
  labels
    .map((s) => `<button aria-pressed="${s === current}">${s}</button>`)
    .join("");
function mascot(p) {
  const c = colors[p];
  return `<svg viewBox="0 0 110 118" aria-hidden="true">
 <circle cx="55" cy="70" r="39" fill="${c}"/>
 <path d="M22 49Q44 93 94 73A39 39 0 0 1 22 49" fill="#312354" opacity=".16"/>
 <path d="M25 62Q54 43 83 54M33 96Q59 83 86 90" fill="none" stroke="white" stroke-opacity=".26" stroke-width="6"/>
 ${p === 5 ? '<ellipse cx="55" cy="70" rx="52" ry="12" transform="rotate(-18 55 70)" stroke="#ffb595" stroke-width="6" fill="none"/>' : ""}
 <g fill="#221937"><circle cx="43" cy="68" r="4"/><circle cx="67" cy="68" r="4"/></g>
 <path d="M49 76Q55 84 61 76" stroke="#221937" stroke-width="3" fill="none"/>
 <path d="M29 40L39 6L63 32Z" fill="#fe899b" stroke="#241838" stroke-width="2"/>
 <path d="M35 23L47 19M33 32L54 26" stroke="#fff1ad" stroke-width="5"/>
 <circle cx="39" cy="6" r="6" fill="#ffe28c"/></svg>`;
}
$("#party").innerHTML =
  `<svg viewBox="0 0 400 180"><g fill="#ffdc99" font-size="22"><text x="15" y="60">✦</text><text x="280" y="36">✧</text><text x="120" y="152">✦</text><text x="365" y="160">✦</text></g>
<ellipse cx="200" cy="94" rx="198" ry="51" stroke="#b2a4f5" stroke-dasharray="5 8" fill="none" transform="rotate(-8 200 94)"/>
${[2, 5, 3].map((p, i) => mascot(p).replace("<svg ", `<svg x="${[12, 111, 281][i]}" y="${[26, 0, 48][i]}" width="${[110, 172, 100][i]}" height="${[124, 180, 112][i]}" `)).join("")}</svg>`;
$("#zones").innerHTML = opts(
  [
    ...new Set(["UTC", zone, ...(Intl.supportedValuesOf?.("timeZone") || [])]),
  ].map((z) => [z, z]),
  "",
);
function edit(id) {
  editing = events.find((e) => e.id === id);
  form.reset();
  $("#heading").textContent = editing ? "Edit event" : "Add event";
  $("#remove").hidden = !editing;
  $("#error").textContent = "";
  for (const [k, v] of Object.entries(editing || { zone }))
    if (k !== "id") form.elements.namedItem(k).value = v;
  editor.showModal();
}
$("#add").onclick = () => edit();
form.date.oninput = () => {
  const d = form.date.value;
  if (/^\d{8}$/.test(d))
    form.date.value = d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6);
};
form.onsubmit = (ev) => {
  ev.preventDefault();
  const e = Object.fromEntries(new FormData(form));
  e.title = e.title.trim();
  e.zone = e.zone.trim() || zone;
  const bad = (s) => ($("#error").textContent = s);
  if (!e.title) return bad("Enter a name.");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(e.date) ||
    e.date.startsWith("0000") ||
    !Number.isFinite(Date.parse(e.date)) ||
    new Date(e.date).toISOString().slice(0, 10) !== e.date
  )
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
  filter = planet = "";
  view = "Upcoming";
  save();
  render();
};
$("#remove").onclick = () => {
  if (confirm("Delete this event and all its celebrations?")) {
    events = events.filter((e) => e !== editing);
    filter = "";
    editor.close();
    save();
    render();
  }
};
document.addEventListener("click", (e) => {
  if (e.target.hasAttribute("data-close")) e.target.closest("dialog").close();
});
$("nav").onclick = (e) => {
  if (e.target.matches("button")) {
    view = e.target.textContent;
    render();
  }
};
mode.onchange = () => {
  save();
  render();
};
async function load() {
  if (loading) return;
  loading = true;
  say("Loading JPL DE440 · 53.4 MB…");
  try {
    const response = await fetch("de440xy.eph");
    if (!response.ok) throw Error();
    position = kernel(await response.arrayBuffer());
    say("");
    render();
  } catch {
    say(
      "Unable to load JPL data. Check your connection or select calendar mode.",
    );
    output.innerHTML = '<button id="retry">Retry download</button>';
    $("#retry").onclick = render;
  } finally {
    loading = false;
  }
}
const sorted = (items) => items.sort((a, b) => a.t - b.t);
function tracks(all = false) {
  return events
    .filter((e) => all || !filter || filter === e.id)
    .flatMap((e) =>
      names.flatMap((_, p) =>
        all || planet === "" || +planet === p
          ? [orbit(e, p, mode.value === "jpl" ? position : null)]
          : [],
      ),
    );
}
function range(from, to, all = false) {
  const rows = [];
  for (const track of tracks(all)) {
    let a = track.next(+from);
    while (a.t < to) {
      rows.push(a);
      a = track.at(a.n + 1);
    }
  }
  return sorted(rows);
}
function row(a, i) {
  return `<button class="row" data-row="${i}">${mascot(a.p)}<div><b>${esc(a.e.title)}</b>
 <span class="sub">${names[a.p]} · ${a.e.kind} #${a.n} · ${a.basis}</span>
 ${a.progress != null ? `<progress max="1" value="${a.progress}"></progress>${(100 * a.progress).toFixed(1)}% of orbit` : ""}</div>
 <div class="when">${date(a.t)}<span class="sub">${clock(a.t)} ›</span></div></button>`;
}
function list(items) {
  $("#rows").innerHTML =
    items.map(row).join("") || "<p>No celebrations for this selection.</p>";
  $("#rows").onclick = (e) => {
    const b = e.target.closest("[data-row]");
    if (b) detail(items[+b.dataset.row]);
  };
}
function render() {
  $("nav").innerHTML = buttons(views, view);
  $("#filters").innerHTML = "";
  output.innerHTML = "";
  if (
    (mode.value === "jpl" || view === "Space") &&
    !position &&
    view !== "Events"
  )
    return load();
  if (!loading && $("#notice").textContent.includes("JPL")) say("");
  if (view === "Space") return space();
  if (!events.length) {
    output.innerHTML =
      '<div class="panel empty"><h2>When is your next birthday on Mars?</h2><p>Start with a birthday or anniversary. Your dates stay in this browser.</p><button class="cta">Add your first event</button></div>';
    $(".empty button").onclick = () => edit();
    return;
  }
  if (view === "Events") {
    output.innerHTML =
      "<h2>Saved events</h2>" +
      events
        .map(
          (e) =>
            `<button class="row" data-edit="${e.id}"><div>${esc(e.title)} · ${e.kind}<span class="sub">${e.date} ${e.time || "00:00"} · ${esc(e.zone)}</span></div>Edit</button>`,
        )
        .join("");
    output
      .querySelectorAll("button")
      .forEach((b) => (b.onclick = () => edit(b.dataset.edit)));
    return;
  }
  $("#filters").innerHTML =
    `<select aria-label="Filter events" id="person">${opts([["", "All events"], ...events.map((e) => [e.id, e.title])], filter)}</select>
 <select aria-label="Filter planets" id="planet">${opts([["", "All planets"], ...names.map((s, i) => [i, s])], planet)}</select>
 <span class="sub">Times in ${esc(zone)}</span>`;
  $("#person").onchange = (e) => {
    filter = e.target.value;
    render();
  };
  $("#planet").onchange = (e) => {
    planet = e.target.value;
    render();
  };
  if (view === "Calendar") return calendar();
  const now = Date.now(),
    progress = view === "Progress";
  output.innerHTML = `<h2>${progress ? "Orbit progress" : "Next celebration on each planet"}</h2><div id="rows"></div>`;
  const upcoming = sorted(
    tracks().map((o) => (progress ? o.progress(now) : o.next(now))),
  );
  if (!progress) {
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const today = range(midnight, now);
    if (today.length)
      output.querySelector("h2").textContent = "Today and coming up";
    list([...today, ...upcoming]);
  } else list(upcoming);
}
function calendar() {
  const y = month.getFullYear(),
    m = month.getMonth(),
    end = new Date(y, m + 1, 1);
  const items = range(month, end);
  let cells =
    "Sun Mon Tue Wed Thu Fri Sat"
      .split(" ")
      .map((d) => "<small>" + d + "</small>")
      .join("") + "<div></div>".repeat(month.getDay());
  for (let i = 1; i <= new Date(y, m + 1, 0).getDate(); i++) {
    const t = new Date(y, m, i),
      group = items.filter((a) => same(a.t, t));
    cells += `<button data-day="${i}" aria-label="${date(t)}, ${group.length} celebrations" class="${same(t, Date.now()) ? "today" : ""} ${same(t, selected) ? "selected" : ""}">${i}<span class="dots">${group
      .slice(0, 3)
      .map((a) => `<i style="background:${colors[a.p]}"></i>`)
      .join(
        "",
      )}${group.length > 3 ? "+" + (group.length - 3) : ""}</span></button>`;
  }
  output.innerHTML = `<div class="panel"><div class="bar"><button id="prev" aria-label="Previous month">‹</button><h2>${fmt(month, { month: "long", year: "numeric" })}</h2><button id="next" aria-label="Next month">›</button></div><label class="line">Jump to month <input id="jump" type="month" min="0100-01" max="9999-12" value="${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}"></label><div class="grid">${cells}</div></div>
 <div class="bar"><h2 id="count"></h2><button id="today">Today</button></div><div id="rows"></div>`;
  const change = (d) => {
    month = new Date(y, m + d, 1);
    selected = month;
    calendar();
  };
  $("#jump").onchange = (e) => {
    const v = e.target.value;
    if (!/^\d{4}-\d\d$/.test(v) || !e.target.validity.valid) return;
    month = new Date(+v.slice(0, 4), +v.slice(5) - 1, 1);
    selected = month;
    calendar();
  };
  $("#prev").onclick = () => change(-1);
  $("#next").onclick = () => change(1);
  $("#today").onclick = () => {
    selected = new Date();
    month = new Date(selected.getFullYear(), selected.getMonth(), 1);
    calendar();
  };
  $(".grid").onclick = (e) => {
    const b = e.target.closest("button");
    if (b) {
      selected = new Date(y, m, +b.dataset.day);
      calendar();
    }
  };
  const group = items.filter((a) => same(a.t, selected));
  $("#count").textContent = date(selected) + " · " + group.length;
  list(group);
}
function download(blob, name) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
function exportEvent(a) {
  const stamp = (t) =>
    new Date(t).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const title = a.e.title
    .replace(/[\\;,]/g, (c) => "\\" + c)
    .replace(/[\r\n]/g, " ");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orbital//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@orbital",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(a.t),
    "DTEND:" + stamp(a.t + 3600000),
    "SUMMARY:" + title + " - " + names[a.p] + " " + a.e.kind + " " + a.n,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-P1D",
    "DESCRIPTION:Orbital celebration",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  download(
    new Blob([lines.join("\r\n")], { type: "text/calendar" }),
    "orbital.ics",
  );
}
function detail(a) {
  const lo = new Date(a.t);
  lo.setHours(0, 0, 0, 0);
  const hi = new Date(lo);
  hi.setDate(hi.getDate() + 1);
  const others = range(lo, hi, true).filter(
    (x) => x.p !== a.p || x.e.id !== a.e.id,
  );
  info.innerHTML = `<div class="bar"><small>${a.basis} · ${a.e.kind}</small><button data-close aria-label="Close">×</button></div>
 <h2>${esc(a.e.title)}</h2><p>${names[a.p]} #${a.n} · ${date(a.t)} · ${clock(a.t)} ${esc(zone)}</p>
 <p>Original event · ${a.e.date} ${a.e.time || "00:00"} ${esc(a.e.zone)}</p>
 <div class="line"><button id="edit">Edit event</button><button id="ics">Export calendar (.ics)</button></div>
 ${others.length ? '<label><input type="checkbox" style="width:auto;display:inline" id="joint"> Include ' + others.length + " others on this day</label>" : ""}
 <canvas width="900" aria-label="Celebration card preview"></canvas>
 <div class="line"><button id="png" class="cta">Download PNG</button><button id="share">Share card</button></div>
 <p class="sub">Only names, planets, celebration numbers and the celebration date appear on the card.</p>`;
  $("#edit").onclick = () => {
    info.close();
    edit(a.e.id);
  };
  $("#ics").onclick = () => exportEvent(a);
  const canvas = $("canvas"),
    ctx = canvas.getContext("2d");
  async function draw() {
    const items = $("#joint")?.checked ? [a, ...others] : [a];
    $("#png").disabled = $("#share").disabled = true;
    const pictures = await Promise.all(
      items.map(async (x) => {
        const image = new Image();
        image.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(
            mascot(x.p).replace(
              "<svg ",
              '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="118" ',
            ),
          );
        await image.decode();
        return image;
      }),
    );
    canvas.height = 340 + items.length * 165;
    ctx.fillStyle = "#15132a";
    ctx.fillRect(0, 0, 900, canvas.height);
    ctx.fillStyle = "#ffc0a8";
    ctx.font = "bold 36px system-ui";
    ctx.fillText("✦  ORBITAL", 48, 72);
    ctx.font = "bold 56px system-ui";
    ctx.fillText(date(a.t), 48, 160);
    items.forEach((x, i) => {
      const top = 205 + i * 165;
      ctx.drawImage(pictures[i], 36, top, 140, 150);
      ctx.fillStyle = "#fff5dd";
      ctx.font = "bold 44px system-ui";
      ctx.fillText(x.e.title, 205, top + 66, 650);
      ctx.fillStyle = colors[x.p];
      ctx.font = "34px system-ui";
      ctx.fillText(names[x.p] + " " + x.e.kind + " #" + x.n, 205, top + 120);
    });
    ctx.fillStyle = "#c3b5ff";
    ctx.font = "30px system-ui";
    ctx.fillText(
      "One birthday. Eight planets. Endless reasons for cake.",
      48,
      canvas.height - 48,
      810,
    );
    if (canvas.isConnected) $("#png").disabled = $("#share").disabled = false;
  }
  draw();
  if ($("#joint")) $("#joint").onchange = draw;
  const blob = () => new Promise((resolve) => canvas.toBlob(resolve));
  $("#png").onclick = async () => download(await blob(), "orbital.png");
  $("#share").onclick = async () => {
    const file = new File([await blob()], "orbital.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] }))
        await navigator.share({ files: [file] });
      else download(file, file.name);
    } catch (e) {
      if (e.name !== "AbortError") download(file, file.name);
    }
  };
  info.showModal();
}
let spaceTime = "",
  focus = 2;
function space() {
  output.innerHTML = `<div class="panel"><div class="bar"><h2>Solar system</h2>
 <select id="scale" aria-label="Distance scale">${opts(
   [
     ["0", "Schematic"],
     ["1", "To scale"],
   ],
   +scale,
 )}</select></div>
 <div class="line"><input aria-label="Map date UTC" type="date" id="mapdate" min="1550-01-01" max="2650-01-19" value="${spaceTime}">
 <button id="now">Now</button><button aria-label="Zoom out" id="minus">−</button><button aria-label="Zoom in" id="plus">＋</button>
 <select id="focus" aria-label="Focus planet">${opts(
   names.map((n, i) => [i, n]),
   focus,
 )}</select></div>
 <p id="distance"></p><div class="space"></div>
 <p class="sub">JPL DE440 · J2000 ecliptic plane. Select a planet or zoom and scroll. Schematic spacing separates planets. To scale uses actual projected distances. Circles mark current radii, not trajectories. Symbols are enlarged.</p></div>`;
  const t = spaceTime ? Date.parse(spaceTime + "T12:00Z") : Date.now();
  const points = names.map((_, p) => position(p, t));
  const box = $(".space");
  function paint() {
    if (!points[0]) {
      $("#distance").textContent = "Choose a date in the supported range.";
      return;
    }
    const size = Math.min(box.clientWidth, 650) * zoom;
    box.style.height = Math.min(box.clientWidth, 650) + "px";
    const coords = points.map(({ x, y }, p) => {
      const r = Math.hypot(x, y),
        au = r / 149597870.7;
      const radius = (scale ? au / 32 : (p + 1) / 8) * size * 0.435;
      return {
        au,
        radius,
        x: size / 2 + (x / r) * radius,
        y: size / 2 - (y / r) * radius,
      };
    });
    $("#distance").textContent =
      names[focus] +
      " · " +
      coords[focus].au.toFixed(3) +
      " AU from the Sun · " +
      (spaceTime ? "12:00 UTC" : "now") +
      " · " +
      zoom +
      "×";
    box.innerHTML = `<svg width="${size}" height="${size}" style="width:${size}px;min-width:0;min-height:0;margin:auto">
 ${coords.map((v) => `<circle cx="50%" cy="50%" r="${v.radius}" stroke="#494369" fill="none"/>`).join("")}
 <circle cx="50%" cy="50%" r="9" fill="#ffc96d"/>
 ${coords.map((v, p) => `<g data-planet="${p}" transform="translate(${v.x} ${v.y})"><circle r="11" fill="transparent" stroke="${p === focus ? "white" : "none"}"/><circle r="7" fill="${colors[p]}"/><title>${names[p]}</title></g>`).join("")}
 </svg>`;
    box.scrollLeft = coords[focus].x - box.clientWidth / 2;
    box.scrollTop = coords[focus].y - box.clientHeight / 2;
  }
  $("#mapdate").onchange = (e) => {
    if (e.target.validity.valid) {
      spaceTime = e.target.value;
      space();
    }
  };
  $("#now").onclick = () => {
    spaceTime = "";
    space();
  };
  $("#focus").onchange = (e) => {
    focus = +e.target.value;
    paint();
  };
  box.onclick = (e) => {
    const g = e.target.closest("g");
    if (g) {
      focus = +g.dataset.planet;
      $("#focus").value = focus;
      paint();
    }
  };
  $("#scale").onchange = (e) => {
    scale = !!+e.target.value;
    zoom = 1;
    paint();
  };
  $("#plus").onclick = () => {
    zoom = Math.min(32, zoom * 2);
    paint();
  };
  $("#minus").onclick = () => {
    zoom = Math.max(1, zoom / 2);
    paint();
  };
  paint();
}
render();
setInterval(() => {
  if (!info.open && !editor.open && ["Upcoming", "Progress"].includes(view))
    render();
}, 60000);
