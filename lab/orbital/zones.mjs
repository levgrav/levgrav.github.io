import table from "./zone-data.mjs?v=0.8.0";
import { orbit } from "./core.mjs?v=0.8.0";
import { validDate } from "./model.mjs?v=0.8.0";

const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const known = new Map(),
  spellings = new Map();
const available = new Set([
  "UTC",
  ...(Intl.supportedValuesOf?.("timeZone") || []),
]);
function supported(id) {
  if (available.has(id)) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: id });
    available.add(id);
    return true;
  } catch {
    return false;
  }
}

// Display names describe places. The exact ID, including a legacy spelling, is the stored value.
const places = [];
for (const line of table.trimEnd().split(/\r?\n/)) {
  const [id, label, region, terms, alt] = line.split("|");
  const aliases = alt.split(" ").filter(Boolean);
  const place = {
    id,
    label,
    region,
    keys: normalize([label, region, terms, id, ...aliases].join(" ")),
  };
  for (const key of [id, ...aliases]) {
    known.set(key.toLowerCase(), place);
    spellings.set(key.toLowerCase(), key);
  }
  const usable = [id, ...aliases].find(supported);
  if (usable) places.push({ ...place, id: usable });
}

export function describeZone(id) {
  const place = known.get(id.toLowerCase());
  return place
    ? { ...place, id }
    : { id, label: id, region: "", keys: normalize(id) };
}

const pad = (n) => String(n).padStart(2, "0");
export function utcLabel(seconds) {
  const t = Math.abs(seconds);
  return (
    "UTC" +
    (seconds < 0 ? "−" : "+") +
    pad(Math.floor(t / 3600)) +
    ":" +
    pad(Math.floor(t / 60) % 60) +
    (t % 60 ? ":" + pad(t % 60) : "")
  );
}

// Resolve gaps and overlaps exactly as the event model does, then ask for the offset
// in effect at the resulting instant. Subtracting the typed wall time fails in gaps.
export function offsetAt(id, date, time, now = Date.now()) {
  const instant = validDate(date)
    ? orbit({ zone: id, date, time }, 2).start
    : now;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: id,
    timeZoneName: "longOffset",
  }).formatToParts(instant);
  const offset = parts.find((p) => p.type === "timeZoneName").value;
  if (offset === "GMT" || offset === "UTC") return 0;
  const match = /([+−-])(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(offset);
  if (!match) throw Error("Offset unavailable");
  return (
    (match[1] === "+" ? 1 : -1) *
    (+match[2] * 3600 + +match[3] * 60 + +(match[4] || 0))
  );
}

function wantedOffset(raw) {
  const m =
    /^(?:(?:utc|gmt)\s*)?([+−-])\s*(\d{1,2})(?::?(\d\d)(?::(\d\d))?)?$/i.exec(
      raw,
    );
  if (!m) return null;
  if (+m[3] >= 60 || +m[4] >= 60) return NaN;
  return (
    (m[1] === "+" ? 1 : -1) * (+m[2] * 3600 + +(m[3] || 0) * 60 + +(m[4] || 0))
  );
}

export function zoneResults(query, current, device, seconds) {
  const raw = query.trim();
  const phrase = normalize(raw);
  const wanted = wantedOffset(raw);

  // Pin the detected and saved zones only for browsing. Search stays alphabetical.
  const result = [];
  const seen = new Set();
  function add(p) {
    if (!seen.has(p.id)) result.push(p);
    seen.add(p.id);
  }
  if (!raw) {
    add(describeZone(device));
    add(describeZone(current));
  } else if (raw.includes("/") || /^(UTC|GMT)$/i.test(raw)) {
    // Allow full, supported IANA IDs, including aliases and Etc/GMT's reversed sign.
    const typed = raw.replaceAll(" ", "_");
    const id =
      spellings.get(typed.toLowerCase()) ||
      [...available].find((x) => x.toLowerCase() === typed.toLowerCase()) ||
      typed;
    if (supported(id)) return [describeZone(id)];
  }
  let matches;
  if (wanted !== null) matches = places.filter((p) => seconds(p.id) === wanted);
  else if (!raw) matches = places;
  else if (!phrase) matches = [];
  else {
    // Prefer whole countries and words, so EST does not also find every CEST or West.
    matches = places.filter(
      (p) => normalize(p.label.split(", ").at(-1)) === phrase,
    );
    if (!matches.length)
      matches = places.filter((p) => normalize(p.region) === phrase);
    if (!matches.length)
      matches = places.filter((p) =>
        (" " + p.keys + " ").includes(" " + phrase + " "),
      );
    if (!matches.length)
      matches = places.filter((p) => (" " + p.keys).includes(" " + phrase));
    if (!matches.length)
      matches = places.filter((p) =>
        phrase.split(" ").every((word) => (" " + p.keys).includes(" " + word)),
      );
  }
  for (const p of matches) add(p);
  return result;
}

export function setupZonePicker(form) {
  const byId = (id) => document.getElementById(id);
  const open = byId("chooseZone"),
    picker = byId("zonePicker"),
    search = byId("zoneSearch"),
    list = byId("zoneList"),
    status = byId("zoneCount");
  const hidden = form.elements.namedItem("zone");
  let device, date, time, now, offsets;
  function readDate() {
    date = form.date.value;
    time = form.time.value;
    now = Date.now();
    offsets = new Map();
  }
  function seconds(id) {
    if (!offsets.has(id)) {
      try {
        offsets.set(id, offsetAt(id, date, time, now));
      } catch {
        offsets.set(id, null);
      }
    }
    return offsets.get(id);
  }
  function caption() {
    if (!validDate(date)) return "Current offsets until you enter a date";
    return (
      "Offsets on " +
      date +
      " at " +
      (time || "midnight") +
      (date < "1970-01-01" ? " · Approximate historical rules" : "")
    );
  }
  function fill(button, place) {
    const title = document.createElement("strong"),
      detail = document.createElement("span"),
      tags = document.createElement("span");
    title.textContent = place.label;
    const offset = seconds(place.id);
    detail.textContent = [
      offset === null ? "Offset unavailable" : utcLabel(offset),
      place.region,
      place.id !== place.label ? place.id : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const chosen = place.id === hidden.value;
    const detected = place.id === device;
    tags.textContent = [
      detected ? "Browser zone" : "",
      chosen && button.dataset.zone ? "Selected" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    button.classList.toggle("detected", detected);
    button.classList.toggle("chosen", chosen);
    button.replaceChildren(title, detail, tags);
  }
  function update() {
    readDate();
    fill(byId("zoneSummary"), describeZone(hidden.value));
    byId("zoneWhen").textContent = caption();
  }
  function show() {
    const results = zoneResults(search.value, hidden.value, device, seconds);
    list.replaceChildren();
    list.scrollTop = 0;
    status.textContent =
      results.length === 0
        ? "No matches. Try a city, country or full zone ID."
        : results.length + (results.length === 1 ? " result" : " results");
    const rows = document.createDocumentFragment();
    for (const place of results) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.zone = place.id;
      button.className = "zoneRow";
      fill(button, place);
      rows.append(button);
    }
    list.append(rows);
  }
  open.onclick = () => {
    readDate();
    byId("zoneContext").textContent = caption();
    search.value = "";
    show();
    picker.showModal();
    search.focus();
  };
  search.oninput = show;
  list.onclick = (e) => {
    const id = e.target.closest("button")?.dataset.zone;
    if (!id) return;
    hidden.value = id;
    update();
    picker.close();
  };
  picker.onkeydown = (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const el = e.target;
    if (el === search && e.key === "Enter") {
      e.preventDefault();
      if (list.childElementCount === 1) list.firstElementChild.click();
      else list.firstElementChild?.focus();
    } else if (el === search && e.key === "ArrowDown") {
      e.preventDefault();
      list.firstElementChild?.focus();
    } else if (el.parentNode === list) {
      const next = {
        ArrowDown: el.nextElementSibling,
        ArrowUp: el.previousElementSibling || search,
        Home: list.firstElementChild,
        End: list.lastElementChild,
      }[e.key];
      if (next) {
        e.preventDefault();
        next.focus();
      }
    }
  };
  picker.onclose = () => {
    if (picker.open) return;
    list.replaceChildren();
    search.value = "";
    open.focus();
  };
  form.date.addEventListener("input", update);
  form.time.addEventListener("input", update);
  return (saved) => {
    device = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    hidden.value = saved || device;
    update();
  };
}
