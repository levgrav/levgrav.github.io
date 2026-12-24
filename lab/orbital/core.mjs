import { catalog, extras } from "./catalog.mjs?v=0.8.2-web.2";
export const names = catalog.map((b) => b.title);
export const colors = catalog.map((b) => b.color);
export const periods = catalog.map((b) => b.period);
export const day = 86400000,
  tau = Math.PI * 2;
const formats = new Map();
function utc(y, m, d, h = 0, min = 0, s = 0) {
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, d);
  return date.setUTCHours(h, min, s);
}
// Resolve civil time using offsets on both sides of a transition.
// Choose the earlier overlap or move a nonexistent clock time forward.
function anchor(e, n) {
  let [y, m, d] = e.date.split("-").map(Number);
  y += n;
  d = Math.min(d, new Date(utc(y, m + 1, 0)).getUTCDate());
  const wall = utc(y, m, d, ...(e.time || "00:00").split(":").map(Number));
  if (!formats.has(e.zone))
    formats.set(
      e.zone,
      new Intl.DateTimeFormat("en-GB", {
        timeZone: e.zone,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
        hourCycle: "h23",
      }),
    );
  function offset(t) {
    const f = Object.fromEntries(
      formats
        .get(e.zone)
        .formatToParts(t)
        .map((x) => [x.type, +x.value]),
    );
    return utc(f.year, f.month, f.day, f.hour, f.minute, f.second) - t;
  }
  const a = offset(wall - day),
    b = offset(wall + day);
  if (a === b || offset(wall - a) === a) return wall - a;
  return offset(wall - b) === b ? wall - b : wall - a;
}
export function orbit(e, p, position) {
  const start = anchor(e, 0),
    period = Math.round(periods[p] * day);
  const first = position?.(p, start);
  const cache = new Map();
  function fraction(t) {
    const v = first && position(p, t);
    if (!v) return null;
    if (first.turns != null) {
      const traveled = v.turns - first.turns;
      return traveled - Math.floor(traveled);
    }
    const angle = Math.atan2(v.y, v.x) - Math.atan2(first.y, first.x);
    return (angle / tau + 1) % 1;
  }
  // A comet can cross most of a turn near perihelion. Count directed turns in
  // the sampled data instead of identifying a crossing by its mean period.
  const last =
    first?.turns != null ? position(p, catalog[p].until).turns : null;
  function solve(n, mean) {
    if (!first) return null;
    if (last != null) {
      const target = first.turns + n;
      if (last < target) return null;
      let lo = start,
        hi = catalog[p].until;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (position(p, mid).turns < target) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    let lo = Math.max(start, mean - Math.round(period * 0.46));
    let hi = Math.min(
      Date.parse("2650-01-20"),
      mean + Math.round(period * 0.46),
    );
    function residual(t) {
      const f = fraction(t);
      return f + Math.round((t - start) / period - f) - n;
    }
    if (lo >= hi || residual(lo) > 0 || residual(hi) < 0) return null;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (residual(mid) < 0) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  function at(n) {
    if (!Number.isSafeInteger(n) || n < 1)
      throw RangeError("Expected a positive anniversary number");
    if (cache.has(n)) return cache.get(n);
    let t,
      basis = "Calendar";
    if (position) {
      const mean = start + n * period;
      t = solve(n, mean);
      basis =
        t === null
          ? "Mean estimate"
          : last != null
            ? "Horizons estimate"
            : "JPL DE440";
      if (t === null) {
        const covered =
          last == null ? 0 : Math.min(n - 1, Math.floor(last - first.turns));
        t = covered > 0 ? at(covered).t + (n - covered) * period : mean;
      }
    } else {
      const years = n * (periods[p] / periods[2]),
        k = Math.floor(years);
      const a = anchor(e, k);
      t = a + Math.round((anchor(e, k + 1) - a) * (years - k));
    }
    const item = { e, p, n, t, basis };
    cache.set(n, item);
    return item;
  }
  function next(from) {
    let n = Math.max(1, Math.floor((from - start) / period));
    while (at(n).t < from) n++;
    while (n > 1 && at(n - 1).t >= from) n--;
    return at(n);
  }
  function progress(now) {
    const item = next(now + 1);
    const prev = item.n === 1 ? start : at(item.n - 1).t;
    const angle = now <= prev ? null : fraction(now);
    return {
      ...item,
      angular:
        angle !== null ||
        (now === prev &&
          item.basis !== "Mean estimate" &&
          item.basis !== "Calendar"),
      prev,
      progress: now <= prev ? 0 : (angle ?? (now - prev) / (item.t - prev)),
    };
  }
  return { start, at, next, progress };
}

// Orbital Android EphemerisClock, including pre-1972 Delta T.
const leaps =
  "197207 197301 197401 197501 197601 197701 197801 197901 198001 198107 198207 198307 198507 198801 199001 199101 199207 199307 199407 199601 199707 199901 200601 200901 201207 201507 201701"
    .split(" ")
    .map((x) => utc(+x.slice(0, 4), +x.slice(4), 1));
function delta(y) {
  const poly = (x, ...c) => c.reduceRight((a, b) => a * x + b, 0);
  if (y < 1600)
    return poly(
      (y - 1000) / 100,
      1574.2,
      -556.01,
      71.23472,
      0.319781,
      -0.8503463,
      -0.005050998,
      0.0083572073,
    );
  if (y < 1700) return poly(y - 1600, 120, -0.9808, -0.01532, 1 / 7129);
  if (y < 1800)
    return poly(y - 1700, 8.83, 0.1603, -0.0059285, 0.00013336, -1 / 1174000);
  if (y < 1860)
    return poly(
      y - 1800,
      13.72,
      -0.332447,
      0.0068612,
      0.0041116,
      -0.00037436,
      0.0000121272,
      -0.0000001699,
      0.000000000875,
    );
  if (y < 1900)
    return poly(
      y - 1860,
      7.62,
      0.5737,
      -0.251754,
      0.01680668,
      -0.0004473624,
      1 / 233174,
    );
  if (y < 1920)
    return poly(y - 1900, -2.79, 1.494119, -0.0598939, 0.0061966, -0.000197);
  if (y < 1941) return poly(y - 1920, 21.2, 0.84493, -0.0761, 0.0020936);
  if (y < 1961) return poly(y - 1950, 29.07, 0.407, -1 / 233, 1 / 2547);
  return poly(y - 1975, 45.45, 1.067, -1 / 260, -1 / 718);
}
function julian(t) {
  const d = new Date(t);
  const shift =
    t >= 63072000000
      ? 42.184 + leaps.filter((x) => x <= t).length
      : delta(d.getUTCFullYear() + (d.getUTCMonth() + 0.5) / 12);
  const tt = 2440587.5 + (t / 1000 + shift) / 86400;
  const g = ((357.53 + 0.9856003 * (tt - 2451545)) * Math.PI) / 180;
  return tt + (0.001657 * Math.sin(g) + 0.000022 * Math.sin(2 * g)) / 86400;
}
export function kernel(buffer) {
  const b = new DataView(buffer),
    seg = {};
  const int = (i) => b.getInt32(i, true),
    real = (i) => b.getFloat64(i, true);
  if (
    new TextDecoder().decode(buffer.slice(0, 8)) !== "ORBE0001" ||
    int(8) !== 10
  )
    throw Error("Invalid data");
  let i = 12;
  for (let j = 0; j < 10; j++) {
    const n = int(i + 28),
      count = int(i + 24);
    seg[int(i + 4)] = {
      start: real(i + 8),
      step: real(i + 16),
      offset: i + 32,
      n,
      count,
    };
    i += 32 + 16 * n * count;
  }
  if (i !== buffer.byteLength) throw Error("Incomplete data");
  return (p, time) => {
    if (
      catalog[p].first ||
      time < Date.parse("1550-01-01") ||
      time > Date.parse("2650-01-20")
    )
      return null;
    const jd = julian(time);
    function body(id, axis) {
      const { start, step, offset, n, count } = seg[id];
      const r = Math.floor((jd - start) / step);
      if (r < 0 || r >= count) throw Error("Outside data range");
      const x = 2 * ((jd - start - r * step) / step) - 1;
      const base = offset + (2 * r + axis) * n * 8;
      let a = 0,
        c = 0;
      for (let k = n - 1; k > 0; k--)
        [a, c] = [real(base + k * 8) + 2 * x * a - c, a];
      return real(base) + x * a - c;
    }
    const coord = (k) =>
      body(p + 1, k) + (p === 2 ? body(399, k) : 0) - body(10, k);
    return { x: coord(0), y: coord(1) };
  };
}

// Same binary format and cubic Hermite interpolation as Android Horizons.kt.
export function withHorizons(planetPosition, buffer) {
  const data = new DataView(buffer);
  let offset = 8;
  if (new TextDecoder().decode(buffer.slice(0, 8)) !== "ORBH0001")
    throw Error("Invalid Horizons data");
  const int = () => {
    offset += 4;
    return data.getInt32(offset - 4, true);
  };
  const tables = [];
  for (const body of extras) {
    const index = int(),
      direction = int(),
      step = int(),
      count = int(),
      start = data.getFloat64(offset, true);
    offset += 8;
    if (
      index !== body.index ||
      Math.abs(direction) !== 1 ||
      step <= 0 ||
      count < 2
    )
      throw Error("Unexpected Horizons record");
    tables[index] = { direction, step, count, start, offset };
    offset += count * 40;
  }
  if (offset !== data.byteLength) throw Error("Incomplete Horizons data");
  return (p, time) => {
    const tab = tables[p];
    if (!tab) return planetPosition(p, time);
    if (time < catalog[p].from || time > catalog[p].until) return null;
    const slot = (julian(time) - tab.start) / tab.step;
    const i = Math.floor(slot),
      u = slot - i;
    if (i < 0 || i + 1 >= tab.count) throw Error("Outside Horizons range");
    const read = (k) => data.getFloat64(tab.offset + 40 * i + k, true);
    function axis(a) {
      const diff = read(a + 40) - read(a),
        left = read(a + 16),
        right = read(a + 56);
      return (
        read(a) +
        u *
          (left +
            u * (3 * diff - 2 * left - right + u * (left + right - 2 * diff)))
      );
    }
    const x = axis(0),
      y = axis(8),
      raw = (tab.direction * Math.atan2(y, x)) / tau;
    return { x, y, turns: raw + Math.round(read(32) - raw) };
  };
}
