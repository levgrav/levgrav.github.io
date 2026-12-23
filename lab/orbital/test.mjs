import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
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
