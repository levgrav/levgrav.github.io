import { catalog, defaults } from "./catalog.mjs?v=0.8.2-web.2";
import { orbit } from "./core.mjs?v=0.8.2-web.2";
export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const opts = (arr, value) =>
  arr
    .map(
      ([id, s]) =>
        `<option value="${esc(id)}" ${String(id) === String(value) ? "selected" : ""}>${esc(s)}</option>`,
    )
    .join("");
export const palette = [
  "#ffb4a2",
  "#b8abff",
  "#9be8d9",
  "#ffdf92",
  "#f3a5cf",
  "#9ec8ff",
];
export function personColor(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (31 * hash + id.charCodeAt(i)) | 0;
  return palette[((hash % palette.length) + palette.length) % palette.length];
}

// Date(year, ...) silently adds 1900 to years 0–99. Resolve each midnight
// independently because a civil day can begin at 01:00 after a clock change.
export function localDate(y, m, d) {
  const date = new Date(0);
  date.setFullYear(y, m, d);
  date.setHours(0, 0, 0, 0);
  return date;
}
export function dayBounds(t) {
  const d = new Date(t),
    at = (offset) =>
      localDate(d.getFullYear(), d.getMonth(), d.getDate() + offset);
  return [at(0), at(1)];
}
export function yearEnd(t) {
  const d = new Date(t);
  if (d.getMonth() === 1 && d.getDate() === 29) d.setDate(28);
  d.setFullYear(d.getFullYear() + 1);
  return +d;
}
export function validDate(s) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    !s.startsWith("0000") &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function library(raw) {
  const saved = JSON.parse(raw),
    ids = new Set();
  if (
    !["calendar", "jpl"].includes(saved?.mode) ||
    !Array.isArray(saved.events)
  )
    throw Error("Invalid library");
  if ("bodies" in saved) {
    const ids = saved.bodies;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > catalog.length ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !catalog.some((b) => b.id === id))
    ) {
      throw Error("Invalid body selection");
    }
  }
  for (const e of saved.events) {
    if (
      !e ||
      typeof e.id !== "string" ||
      !e.id.trim() ||
      ids.has(e.id) ||
      typeof e.title !== "string" ||
      !e.title.trim() ||
      !["Birthday", "Anniversary", "Other event"].includes(e.kind) ||
      !validDate(e.date) ||
      typeof e.time !== "string" ||
      !/^$|^(?:[01]\d|2[0-3]):[0-5]\d$/.test(e.time) ||
      typeof e.zone !== "string"
    )
      throw Error("Invalid event");
    // Normalize legacy records in memory. Opening or cancelling never writes the library.
    if (e.kind === "Other event") e.kind = "Anniversary";
    ids.add(e.id);
    orbit(e, 2); // Also validates the source time zone in this browser.
  }
  return saved;
}

// Replacing an event on edit invalidates its tracks. Never reuse a calendar
// cache in JPL mode or vice versa.
const cache = new WeakMap();
export function tracks(events, position, planets = defaults) {
  const visible = [...planets];
  return events.flatMap((e) => {
    if (!cache.has(e)) cache.set(e, new Map());
    const methods = cache.get(e);
    if (!methods.has(position)) methods.set(position, []);
    const list = methods.get(position);
    return visible.map((p) => (list[p] ??= orbit(e, p, position)));
  });
}
export function between(orbits, from, to) {
  const rows = [];
  for (const track of orbits) {
    let a = track.next(+from);
    while (a.t < to) {
      rows.push(a);
      a = track.at(a.n + 1);
    }
  }
  return rows.sort((a, b) => a.t - b.t);
}
export function choices(primary, all) {
  const [lo, hi] = dayBounds(primary.t);
  return [
    primary,
    ...between(all, lo, hi).filter(
      (x) => x.e.id !== primary.e.id || x.p !== primary.p || x.n !== primary.n,
    ),
  ];
}
