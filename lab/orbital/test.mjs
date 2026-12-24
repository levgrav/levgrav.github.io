import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import {
  yearEnd,
  localDate,
  dayBounds,
  choices,
  tracks,
  between,
  personColor,
  library,
  validDate,
} from "./model.mjs";
import { solarTracks, schematicRings } from "./space.mjs";
import { milestone } from "./card.mjs";
import { orbit, kernel } from "./core.mjs";
const data = read("de440xy.eph");
const pos = kernel(
  data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
);
const rows = (f) =>
  read(f, "utf8")
    .trim()
    .split(/\r?\n/)
    .map((s) => s.split(","));
const e = { date: "2000-02-29", time: "07:15", zone: "America/Chicago" };
for (const [i, row] of rows("orbital040.csv").entries()) {
  const [mode, , n, next, prev, f] = row;
  const o = orbit(e, i % 8, mode === "JPL" ? pos : null);
  const r = o.progress(Date.parse("2026-12-22T19:00Z"));
  assert.equal(r.n, +n);
  assert.equal(r.t, Date.parse(next));
  assert.equal(r.prev, Date.parse(prev));
  assert(Math.abs(r.progress - f) < 1e-12);
  assert.equal(o.next(r.t).n, +n);
  assert.equal(o.next(r.t + 1).n, +n + 1);
}
for (const [id, , when, x, y, first] of rows("de440_reference.csv").slice(1)) {
  const p = id - 1,
    v = pos(p, Date.parse(when));
  assert(Math.hypot(v.x - x, v.y - y) < 0.25);
  const r = orbit(
    { date: "2020-01-01", time: "12:00", zone: "UTC" },
    p,
    pos,
  ).at(1);
  assert(Math.abs(r.t - Date.parse(first)) < 250);
  assert.equal(
    orbit({ date: "1776-07-04", zone: "UTC" }, p, pos).next(
      Date.parse("2026-12-22"),
    ).basis,
    "JPL DE440",
  );
}
assert.equal(
  orbit({ date: "1500-01-01", zone: "UTC" }, 2, pos).at(1).basis,
  "Mean estimate",
);
assert.equal(orbit(e, 2).at(4).t, Date.parse("2004-02-29T13:15Z"));
assert.equal(
  orbit({ date: "2020-03-14", time: "02:30", zone: "America/New_York" }, 2).at(
    1,
  ).t,
  Date.parse("2021-03-14T07:30Z"),
);
console.log("Android baseline, DE440, historical, leap and DST tests passed");

// Generated from Android v0.6.2 Recurrences with the real Kotlin calculators.
// Each row checks an independent event, planet and method at the same instant.
const now = Date.parse("2026-12-01T16:00:00Z");
const cases = rows("android-boundaries.csv").slice(1);
assert.equal(cases.length, 31 * 8 * 2);
function compareAndroid(fixtures, positions) {
  for (const [
    date,
    time,
    zone,
    method,
    planet,
    start,
    n,
    t,
    previous,
    fraction,
    basis,
    first,
  ] of fixtures) {
    const event = { date, time: time === "-" ? "" : time, zone };
    const track = orbit(event, +planet, method === "jpl" ? positions : null);
    const actual = track.progress(now);
    const label = [date, time, zone, method, planet].join(" ");
    assert.equal(track.start, +start, label);
    assert.equal(track.at(1).t, +first, label);
    assert.equal(actual.n, +n, label);
    assert.equal(actual.t, +t, label);
    assert.equal(actual.prev, +previous, label);
    assert(Math.abs(actual.progress - fraction) < 1e-12, label);
    assert.equal(
      actual.basis,
      {
        CALENDAR: "Calendar",
        MEAN: "Mean estimate",
        JPL: +planet < 8 ? "JPL DE440" : "Horizons estimate",
      }[basis],
      label,
    );
    assert.equal(track.next(actual.t).n, actual.n, label);
    assert.equal(track.next(actual.t + 1).n, actual.n + 1, label);
  }
}
compareAndroid(cases, pos);
assert.throws(() => orbit(e, 2).at(0), RangeError);
assert.equal(localDate(1, 0, 1).getFullYear(), 1);
assert.equal(localDate(99, 11, 31).getFullYear(), 99);
assert.equal(localDate(4, 2, 0).getDate(), 29);
assert.equal(new Date(yearEnd(localDate(2024, 1, 29))).getDate(), 28);
assert(
  validDate("0001-01-01") &&
    validDate("1776-07-04") &&
    !validDate("0000-01-01") &&
    !validDate("1900-02-29"),
);
const group = ["a", "g", "b", "c", "d"].map((id, i) => ({
  id,
  title: "Guest " + i,
  date: "2025-12-08",
  zone: "America/Chicago",
  time: "12:00",
  kind: i === 0 ? "Birthday" : "Anniversary",
}));
assert.equal(personColor("a"), personColor("g"));
assert.notEqual(personColor("a"), personColor("b"));
const saved = JSON.stringify({ mode: "calendar", events: group });
assert.deepEqual(library(saved).events, group);
assert.throws(() => library(saved.replace("2025-12-08", "2025-02-29")));
assert.throws(() => library(saved.replace("America/Chicago", "bad-zone")));
assert.throws(() => library(saved.replace("Birthday", "<div>")));
assert.throws(() => library(saved.replace('"g"', '"a"')));
const all = tracks(group),
  visible = tracks(group.slice(0, 1), null, [2]);
const at = Date.parse("2026-12-08T18:00:00Z");
const [primary] = between(visible, at, at + 1);
assert.equal(between(visible, at - 1000, at).length, 0);
assert.equal(choices(primary, all).length, 5);
assert.equal(choices(primary, visible).length, 1);
assert.deepEqual(
  choices(primary, all).map((x) => x.e.id),
  ["a", "g", "b", "c", "d"],
);
const upcoming = between(tracks([group[0]]), now, yearEnd(now));
assert.equal(upcoming.filter((a) => a.p === 0).length, 4);
assert.equal(upcoming.filter((a) => a.p === 7).length, 0);
assert.notEqual(tracks(group, pos)[0], all[0]);
assert.equal(tracks(group)[0], all[0]);
assert.equal(
  milestone({ ...primary, n: 11, p: 3 }).label,
  "11th Mars birthday",
);
const second = milestone({ ...primary, n: 21, e: group[1] });
assert.equal(second.label, "21st Earth anniversary");
assert.deepEqual(Object.keys(second).sort(), [
  "label",
  "name",
  "occasion",
  "ordinal",
  "p",
]);
const orbits = solarTracks(e, now, pos);
for (const track of orbits) {
  assert.equal(track.points.length, 161);
  assert.equal(track.traveled.length, 101);
  assert.deepEqual(track.traveled.at(-1), track.current);
  assert.deepEqual(track.origin, pos(track.p, orbit(e, track.p).start));
}
const ancient = { ...e, date: "1492-10-12" };
assert(
  solarTracks(ancient, now, pos).every(
    (t) => !t.origin && !t.traveled.length && t.current,
  ),
);
assert(
  solarTracks(ancient, orbit(ancient, 2).start, pos).every(
    (t) => !t.current && !t.points.length,
  ),
);
assert(pos(0, Date.parse("2650-01-20")));
assert.equal(pos(0, Date.parse("2650-01-20") + 1), null);
assert.equal(pos(0, Date.parse("1550-01-01") - 1), null);
const oldTZ = process.env.TZ;
try {
  for (const [zone, date, hours] of [
    ["America/New_York", "2026-03-08", 23],
    ["America/New_York", "2026-11-01", 25],
    ["America/Sao_Paulo", "2018-11-04", 23],
  ]) {
    process.env.TZ = zone;
    const [lo, hi] = dayBounds(Date.parse(date + "T12:00:00Z"));
    assert.equal((hi - lo) / 3600000, hours);
  }
} finally {
  if (oldTZ === undefined) delete process.env.TZ;
  else process.env.TZ = oldTZ;
}
console.log(
  cases.length + " Android boundary comparisons and web behavior tests passed",
);

import { catalog, selection, defaults } from "./catalog.mjs";
import { withHorizons } from "./core.mjs";
const small = read("horizons.eph");
const combined = withHorizons(
  pos,
  small.buffer.slice(small.byteOffset, small.byteOffset + small.length),
);
assert.deepEqual(defaults, [0, 1, 2, 3, 4, 5, 6, 7]);
assert.deepEqual(selection(undefined), defaults);
assert.deepEqual(selection(["CERES", "HALLEY"]), [8, 13]);
assert.deepEqual(selection(["invalid"]), defaults);
const orbitOrder = [
  "MERCURY",
  "VENUS",
  "EARTH",
  "MARS",
  "ENCKE",
  "CERES",
  "TEMPEL",
  "CHURYUMOV",
  "JUPITER",
  "SATURN",
  "HALLEY",
  "URANUS",
  "SWIFT_TUTTLE",
  "NEPTUNE",
  "PLUTO",
  "HAUMEA",
  "MAKEMAKE",
  "ERIS",
];
assert.equal(orbitOrder.length, catalog.length);
const bodyIndices = catalog.map((b) => b.index);
for (const visible of [
  bodyIndices,
  [...bodyIndices].reverse(),
  defaults,
  [4, 3, 8],
  [13, 14, 7, 9],
  [8],
  [],
]) {
  const input = Object.freeze([...visible]);
  const slots = schematicRings(input);
  const ids = visible.map((i) => catalog[i].id);
  const expected = orbitOrder.filter((id) => ids.includes(id));
  assert.equal(slots.size, expected.length);
  visible.forEach((p) =>
    assert.equal(slots.get(p), expected.indexOf(catalog[p].id) + 1),
  );
}
console.log("All 18 schematic rings, subsets and reversed input passed");
const references = rows("horizons-reference.csv").slice(1);
assert.equal(references.length, 10);
let worstKm = 0,
  worstMs = 0;
for (const [id, date, x, y, calMs, jplMs] of references) {
  const p = catalog.findIndex((b) => b.id === id),
    body = catalog[p];
  const e = {
    date,
    time: "12:00",
    zone: "UTC",
    kind: "Birthday",
    title: "Ari",
    id: "test",
  };
  const o = orbit(e, p, combined);
  const point = combined(p, o.start);
  const distance = Math.hypot(point.x - x, point.y - y);
  const error = Math.abs(o.at(1).t - jplMs);
  worstKm = Math.max(worstKm, distance);
  worstMs = Math.max(worstMs, error);
  assert(distance < 100, id + " position " + distance);
  assert(error < 120000, id + " return " + error);
  assert.equal(o.at(1).basis, "Horizons estimate");
  assert.equal(orbit(e, p).at(1).t, +calMs, id);
  assert.equal(o.next(o.at(1).t).n, 1);
  assert.equal(o.next(o.at(1).t + 1).n, 2);
  assert.equal(combined(p, body.from - 1), null);
  assert(combined(p, body.from));
  assert(combined(p, body.until));
  assert.equal(combined(p, body.until + 1), null);
  assert.equal(
    orbit({ ...e, date: "0001-01-01" }, p, combined).at(1).basis,
    "Mean estimate",
  );
  const end = o.next(body.until + 1);
  assert.equal(end.basis, "Mean estimate");
  assert(end.t > o.at(end.n - 1).t);
  const [track] = solarTracks(e, now, combined, [p]);
  assert.equal(track.p, p);
  assert(track.points.length > 1);
  assert(
    track.points
      .slice(1)
      .every(
        (q, i) =>
          q.turns - track.points[i].turns <= 0.010001 &&
          q.turns >= track.points[i].turns,
      ),
  );
}
console.log("10 independent Horizons checks passed", { worstKm, worstMs });

const smallCases = rows("android-small-boundaries.csv").slice(1);
assert.equal(smallCases.length, 38 * 10 * 2);
compareAndroid(smallCases, combined);
console.log(
  smallCases.length + " Android small-body boundary comparisons passed",
);

// Storage, download and handoff contracts use disposable in-memory adapters.
import { openLibrary } from "./storage.mjs";
import { calendarFile, deliverCard, webAppUrl } from "./exports.mjs";
import { loadAsset } from "./assets.mjs";

for (const bodies of [[], ["EARTH", "EARTH"], ["UNKNOWN"], {}, null]) {
  const raw = JSON.stringify({ events: [], mode: "calendar", bodies });
  let writes = 0;
  const owner = openLibrary(
    () => ({ getItem: () => raw, setItem: () => writes++ }),
    () => {},
  );
  assert.equal(await owner.save({}), false);
  assert.equal(writes, 0);
}
const noStorage = openLibrary(
  () => {
    throw Error("Blocked");
  },
  () => {},
);
assert.equal(await noStorage.save({}), false);
let attempts = 0;
const full = openLibrary(
  () => ({
    getItem: () => null,
    setItem: () => {
      attempts++;
      throw Error("Full");
    },
  }),
  () => {},
);
assert.equal(await full.save({}), false);
assert.equal(await full.save({}), false);
assert.equal(attempts, 1);

const png = new Blob(["fixture"], { type: "image/png" });
for (const name of ["AbortError", "NotAllowedError", "TypeError"]) {
  let downloads = 0;
  const notice = await deliverCard(
    png,
    null,
    true,
    {
      canShare: () => true,
      share: () => {
        throw { name };
      },
    },
    () => downloads++,
  );
  assert.equal(downloads, 0);
  assert.equal(Boolean(notice), name !== "AbortError");
}
assert.equal(webAppUrl, "https://levgrav.github.io/lab/orbital/");
const eventFile = calendarFile({
  e: { title: "Stars, Sun; 🌍\r\n" + "🌒".repeat(40), kind: "Birthday" },
  p: 2,
  n: 4,
  t: now,
  basis: "Calendar",
});
const calendarLines = (await eventFile.text()).split("\r\n");
assert(calendarLines.every((line) => Buffer.byteLength(line) <= 75));
assert(
  calendarLines.some((line) => line.startsWith("SUMMARY:Stars\\, Sun\\; ")),
);
assert.equal(calendarLines.filter((line) => line === "BEGIN:VEVENT").length, 1);
const damaged = small.slice().buffer;
new Uint8Array(damaged)[32] ^= 1;
await assert.rejects(
  loadAsset("horizons.eph", async () => new Response(damaged)),
  /checksum/,
);
await assert.rejects(
  loadAsset("de440xy.eph", async () => new Response("invalid")),
  /size/,
);
await assert.rejects(loadAsset("unknown"), /Unknown/);
console.log(
  "Invalid data, read-only recovery, cancellation, export and file integrity checks passed",
);

import { offsetAt, zoneResults, utcLabel, describeZone } from "./zones.mjs";
{
  const current = "US/Eastern",
    device = "America/Chicago";
  const offsets = (id) => offsetAt(id, "2025-07-01", "12:00");
  const find = (q) => zoneResults(q, current, device, offsets);
  const ids = (q) => find(q).map((p) => p.id);
  const all = find("");
  assert.equal(all[0].id, device);
  assert.equal(all[1].id, current);
  const browse = (day, home = device, saved = home) =>
    zoneResults("", saved, home, (id) => offsetAt(id, day, "12:00"));
  const nearby = (rows) => rows.filter((p) => p.nearby).map((p) => p.id);
  const july = browse("2025-07-02");
  const east = "America/Indiana/Indianapolis";
  assert.deepEqual(nearby(july), [east, "America/Denver", "America/Phoenix"]);
  assert.deepEqual(nearby(browse("2025-01-02")), [
    east,
    "America/Denver",
    "America/Los_Angeles",
  ]);
  assert.equal(july[4].id, "Africa/Abidjan");
  assert.deepEqual(nearby(browse("2025-07-02", "Asia/Kathmandu")), [
    "Asia/Thimphu",
    "Asia/Kolkata",
    "Asia/Yangon",
  ]);
  assert.equal(nearby(browse("1776-07-04")).length, 3);
  assert.equal(nearby(find("India")).length, 0);
  assert.equal(nearby(zoneResults("", current, device, () => null)).length, 0);
  assert.equal(nearby(zoneResults("", current, device, () => 0)).length, 0);
  assert.equal(new Set(all.slice(0, 5).map((p) => offsets(p.id))).size, 5);
  assert.equal(new Set(all.map((p) => p.canonical)).size, all.length);
  const same = browse("2025-07-02", device, "US/Central");
  assert.equal(same[0].id, "US/Central");
  assert.equal(same.filter((p) => p.canonical === device).length, 1);
  assert.equal(describeZone(current).label, "New York, NY, United States");
  assert.equal(new Set(ids("")).size, all.length);
  assert(all.length > 380);
  for (const place of all) assert(Number.isFinite(offsets(place.id)));
  for (const [input, id] of [
    ["central time", "America/Chicago"],
    ["UTC+5:45", "Asia/Kathmandu"],
    ["Nepal", "Asia/Kathmandu"],
    ["San Francisco", "America/Los_Angeles"],
    ["California", "America/Los_Angeles"],
    ["pacific time", "America/Los_Angeles"],
    ["PST", "America/Los_Angeles"],
    ["IST", "Asia/Kolkata"],
    ["GMT-04:00", "America/New_York"],
    ["new york", "America/New_York"],
    ["San J", "America/Costa_Rica"],
    ["Sao Paulo", "America/Sao_Paulo"],
    ["Australia", "Australia/Eucla"],
    ["Europe/Berlin", "Europe/Berlin"],
    ["CET", "Europe/Berlin"],
    ["India", "Asia/Kolkata"],
  ])
    assert(ids(input).includes(id), input);
  assert(!ids("EST").includes("Europe/Berlin"));
  assert(!ids("India").includes("America/Indiana/Indianapolis"));
  assert.deepEqual(ids("NoPlace/Neverland"), []);
  assert.deepEqual(ids("US/Eastern"), ["US/Eastern"]);
  assert.deepEqual(ids("Etc/GMT+5"), ["Etc/GMT+5"]);
  assert.deepEqual(ids("UTC"), ["UTC"]);
  assert.deepEqual(ids("UTC+05:66"), []);
  for (const [id, date, time, label] of [
    ["America/New_York", "2025-01-02", "", "UTC−05:00"],
    ["America/New_York", "2025-07-02", "", "UTC−04:00"],
    ["America/New_York", "2025-03-09", "02:30", "UTC−04:00"],
    ["America/New_York", "2025-11-02", "01:30", "UTC−04:00"],
    ["Australia/Adelaide", "2025-01-12", "", "UTC+10:30"],
    ["Pacific/Chatham", "2025-07-12", "", "UTC+12:45"],
    ["Asia/Kathmandu", "2025-07-12", "", "UTC+05:45"],
    ["UTC", "1776-07-04", "", "UTC+00:00"],
    ["UTC", "0001-01-01", "", "UTC+00:00"],
    ["Etc/GMT+5", "2025-07-12", "", "UTC−05:00"],
  ])
    assert.equal(utcLabel(offsetAt(id, date, time)), label);
  assert.equal(utcLabel(-17762), "UTC−04:56:02");
  assert.equal(
    offsetAt("America/New_York", "", "", Date.parse("2025-07-02T00:00Z")),
    -14400,
  );
  const old = {
    id: "day",
    title: "Founding",
    date: "1776-07-04",
    time: "09:15",
    zone: current,
    kind: "Other event",
  };
  for (const mode of ["jpl", "calendar"]) {
    const value = library(JSON.stringify({ mode, events: [old] }));
    const upgraded = value.events[0];
    assert.deepEqual(upgraded, { ...old, kind: "Anniversary" });
    assert.equal(orbit(upgraded, 2).start, orbit(old, 2).start);
    assert.equal(library(JSON.stringify(value)).events[0].zone, current);
  }
  console.log(
    "Zone search, offsets and legacy event migration passed",
    all.length,
  );
}

// Same coordinates as BodyPortraitTest. The artwork must not depend on any private fields.
import {
  patterns,
  portraitStars,
  obliquity,
  portraitRotation,
} from "./portrait.mjs";
import { mascot } from "./art.mjs";
const angles = [
  0.034,
  177.4,
  23.4,
  25.2,
  3.1,
  26.7,
  97.8,
  28.3,
  4,
  119.5,
  null,
  null,
  null,
  null,
  null,
  52,
  16,
  null,
];
assert.deepEqual(bodyIndices.map(obliquity), angles);
const signs = [-1, 1, -1, 1, 1, -1, 1, -1, -1, 1, 0, 0, 0, 0, 0, -1, 1, 0];
for (const p of bodyIndices) {
  assert.equal(Math.abs(portraitRotation(p)), angles[p] ?? 0);
  assert.equal(portraitRotation(p), signs[p] * (angles[p] ?? 0));
}
assert.equal(new Set(patterns.map((a) => a[0].join())).size, catalog.length);
assert.deepEqual(
  bodyIndices.map((p) => {
    const stars = portraitStars([p]);
    for (const party of [true, false]) {
      const svg = mascot(p, party);
      assert(
        svg.includes(
          "rotate(" +
            signs[p] * (angles[p] ?? 0) +
            " 50 " +
            (party ? 50 : 59) +
            ")",
        ),
      );
      assert(!svg.includes("NaN"));
    }
    return [...patterns[p].flat(), stars(1080), stars(1350)].join(",");
  }),
  [
    "7,12,90,11,82,91,836,1249",
    "81,92,9,80,21,7,582,544",
    "8,7,78,7,82,92,808,11",
    "18,90,18,11,88,15,859,160",
    "90,82,12,89,21,11,494,167",
    "12,11,77,7,82,89,896,1025",
    "92,84,21,91,18,12,1006,1115",
    "18,88,21,8,86,15,631,180",
    "79,93,23,91,15,10,974,339",
    "80,88,22,93,23,9,126,373",
    "88,83,11,91,12,20,394,1036",
    "86,91,12,80,11,10,854,999",
    "14,82,14,12,92,14,591,667",
    "88,81,15,88,13,15,236,1150",
    "87,93,11,80,12,9,462,1217",
    "79,89,10,91,8,14,456,754",
    "86,89,15,84,13,15,811,1246",
    "88,90,13,84,9,23,472,1217",
  ],
);
const jointField = (last) => {
  const stars = portraitStars([2, last]);
  return Array.from({ length: 125 }, () => stars(1080));
};
assert.deepEqual(jointField(3), jointField(3));
assert.notDeepEqual(jointField(3), jointField(1));
console.log(
  "All 18 tilt, upright fallback, star parity and joint seed fixtures passed",
);
