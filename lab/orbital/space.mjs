import { names, colors, periods, day, orbit } from "./core.mjs?v=0.8.2-web.2";
import { opts } from "./model.mjs?v=0.8.2-web.2";
import { mascot } from "./art.mjs?v=0.8.2-web.2";

import { catalog, defaults } from "./catalog.mjs?v=0.8.2-web.2";

const AU = 149597870.7;

// SolarTracks.kt always samples physical returns, even in Calendar-aligned mode.
export function solarTracks(event, time, position, enabled = defaults) {
  return enabled.map((p) => {
    const { from: min, until: max } = catalog[p];
    const physical = event && orbit(event, p, position);
    const origin = physical && position(p, physical.start);
    const current = position(p, time);
    if (!current) return { p, origin, current, points: [], traveled: [] };
    const progress =
      origin && time >= physical.start ? physical.progress(time) : null;
    const half = Math.floor((periods[p] * day) / 2);
    const start = Math.max(progress?.prev ?? time - half, min);
    const end = Math.min(progress?.t ?? time + half, max);
    const sample = (to, n) => {
      const points = [position(p, start)];
      // Subdivide fast angular motion so even a retrograde perihelion is traced in order.
      function append(a, b, right) {
        if (
          catalog[p].first &&
          b - a > 1 &&
          right.turns - points.at(-1).turns > 0.01
        ) {
          const mid = Math.floor((a + b) / 2);
          append(a, mid, position(p, mid));
          append(mid, b, right);
        } else points.push(right);
      }
      if (to > start)
        for (let j = 1; j <= n; j++) {
          const b = start + Math.floor(((to - start) * j) / n);
          append(
            start + Math.floor(((to - start) * (j - 1)) / n),
            b,
            position(p, b),
          );
        }
      return points;
    };
    return {
      p,
      current,
      origin,
      progress,
      points: sample(end, 160),
      traveled: progress ? sample(time, 100) : [],
    };
  });
}
// For solar orbits the reference period ranks semi-major axes (Kepler's third law).
// Only visible bodies get rings. Leave the catalog and drawing order alone.
export function schematicRings(visible) {
  const ordered = [...visible].sort((a, b) => {
    const byPeriod = periods[a] - periods[b];
    if (byPeriod) return byPeriod;
    const x = catalog[a].id,
      y = catalog[b].id;
    return x < y ? -1 : x > y ? 1 : 0;
  });
  return new Map(ordered.map((p, index) => [p, index + 1]));
}

const au = (point) => Math.hypot(point.x, point.y) / AU;
let scale = false,
  focus = 2,
  when = "now",
  custom = "",
  selected = "";
export function space(output, events, position, preferred, enabled = defaults) {
  const event =
    events.find((e) => e.id === selected) ??
    events.find((e) => e.id === preferred) ??
    events[0];
  if (!event && when === "event") when = "now";
  const start = event && orbit(event, 2).start;
  const t =
    when === "event"
      ? start
      : when === "date"
        ? Date.parse(custom + "T12:00Z")
        : Date.now();
  const all = solarTracks(event, t, position, enabled);
  const tracks = all.filter((o) => o.current);
  const hidden = all.filter((o) => !o.current).map((o) => names[o.p]);
  const rings = schematicRings(tracks.map(({ p }) => p));
  const ring = (p) => rings.get(p) / rings.size;
  if (!tracks.some((o) => o.p === focus)) focus = tracks[0]?.p ?? enabled[0];
  const maxAU = Math.max(31, ...tracks.flatMap((o) => o.points.map(au)));
  const outside = !tracks.length;
  output.innerHTML = `<div class="panel"><div class="bar"><h2>Solar system</h2>
    <select id="scale" aria-label="Distance scale">${opts(
      [
        ["0", "Schematic"],
        ["1", "To scale"],
      ],
      +scale,
    )}</select></div>
    <div class="line">${
      event
        ? `<select id="mapEvent" aria-label="Original event">${opts(
            events.map((e) => [e.id, e.title]),
            event.id,
          )}</select>
    <button id="birth" aria-pressed="${when === "event"}">At event</button>`
        : ""
    }
    <button id="now" aria-pressed="${when === "now"}">Now</button>
    <label class="mapdate">Noon UTC <input aria-label="Map date UTC" type="date" id="mapdate" min="1550-01-01" max="2650-01-19" value="${when === "date" ? custom : ""}"></label></div>
    <div class="map-layout"><div class="space">${outside ? "No positions for this date within the selected coverage." : ""}</div>
    <div><div class="line"><select id="focus" aria-label="Focus body">${opts(
      tracks.map(({ p }) => [p, names[p]]),
      focus,
    )}</select>
      <button aria-label="Zoom out" id="minus">−</button><button id="reset">Reset</button><button aria-label="Zoom in" id="plus">+</button></div>
      <div id="distance"></div>
      ${hidden.length ? `<p class="sub">Outside coverage · ${hidden.join(", ")}</p>` : ""}
      <p class="sub">${outside ? "" : new Date(t).toUTCString()}${when === "event" && !event.time ? " · Midnight assumed in the original zone" : ""}</p>
      <p class="sub">${event && tracks.some((o) => !o.origin) ? "Original positions and trails require a covered event date." : event && when !== "event" ? "Solid dots show the selected instant. Rings mark original positions. Bright trails show the orbit completed since the last return." : "Solid dots show the selected instant."}</p>
      <p class="sub">JPL DE440 planets and sampled Horizons estimates · J2000 ecliptic plane. Only covered arcs are shown. Physical returns can differ from calendar celebrations. ${scale ? "Paths use true projected distances." : "Rings are evenly spaced by orbital period, shortest first. Distances are not to scale."} Markers are enlarged. Drag to pan, pinch to zoom or choose a body.</p>
    </div></div></div>`;
  const $ = (s) => output.querySelector(s);
  const refresh = () => space(output, events, position, preferred, enabled);
  if (event) {
    $("#mapEvent").onchange = (e) => {
      selected = e.target.value;
      refresh();
    };
    $("#birth").onclick = () => {
      when = "event";
      refresh();
    };
  }
  $("#now").onclick = () => {
    when = "now";
    refresh();
  };
  $("#mapdate").onchange = (e) => {
    if (!e.target.validity.valid || !e.target.value) return;
    custom = e.target.value;
    when = "date";
    refresh();
  };
  $("#scale").onchange = (e) => {
    scale = !!+e.target.value;
    refresh();
  };
  if (outside) {
    for (const id of ["focus", "minus", "plus", "reset"])
      $("#" + id).disabled = true;
    return;
  }
  const box = $(".space");
  let zoom = 1,
    dx = 0,
    dy = 0;
  // Use a fixed viewBox. At 140x only coordinates grow, never the bitmap or page.
  function project(p, v) {
    const r = scale ? 1 / (maxAU * AU) : ring(p) / Math.hypot(v.x, v.y);
    return [v.x * r * 445, -v.y * r * 445];
  }
  const path = (p, points) =>
    points
      .map((v) =>
        project(p, v)
          .map((n) => n.toFixed(4))
          .join(","),
      )
      .join(" ");
  const reversed = [...tracks].reverse();
  box.innerHTML = `<svg viewBox="0 0 1000 1000" aria-label="Solar system">
    <g id="paths" fill="none">${reversed
      .map(
        ({ p, points, traveled }) => `<g stroke="${colors[p]}">
      ${scale ? `<polyline opacity=".31" points="${path(p, points)}"/>` : `<circle opacity=".28" r="${445 * ring(p)}"/>`}
      ${traveled.length > 1 ? `<polyline class="trail" data-id="${p}" opacity=".85" points="${path(p, traveled)}"/>` : ""}</g>`,
      )
      .join("")}</g>
    <g id="markers"></g></svg>`;
  const screen = (p, v) =>
    project(p, v).map((n, i) => 500 + n * zoom + (i ? dy : dx));
  function paint() {
    const size = 1000 / Math.max(1, box.clientWidth);
    $("#paths").setAttribute(
      "transform",
      `translate(${500 + dx} ${500 + dy}) scale(${zoom})`,
    );
    $("#paths").setAttribute("stroke-width", (1.25 * size) / zoom);
    box
      .querySelectorAll(".trail")
      .forEach((el) =>
        el.setAttribute(
          "stroke-width",
          ((+el.dataset.id === focus ? 3.5 : 2.2) * size) / zoom,
        ),
      );
    $("#markers").innerHTML =
      reversed
        .map(({ p, origin }) =>
          origin && when !== "event"
            ? `<circle transform="translate(${screen(p, origin)})" r="${5.5 * size}" stroke="${colors[p]}" stroke-width="${1.5 * size}" fill="none"/>`
            : "",
        )
        .join("") +
      `<g transform="translate(${500 + dx} ${500 + dy}) scale(${size})" fill="#ffd27a"><circle r="15" opacity=".12"/><circle r="7"/></g>` +
      reversed
        .map(
          ({ p, current }) =>
            `<g data-planet="${p}" transform="translate(${screen(p, current)}) scale(${size})"><circle r="9" fill="transparent" stroke="${p === focus ? "#fff5dd" : "none"}" stroke-width="1.4"/><circle r="4.5" fill="${colors[p]}"/><circle cx="-1.5" cy="-1.5" r="1.5" fill="white" opacity=".7"/><title>${names[p]}</title></g>`,
        )
        .join("");
    const { current, progress } = tracks.find((o) => o.p === focus);
    $("#distance").innerHTML =
      `${mascot(focus)}<div><b>${names[focus]} · ${au(current).toFixed(3)} AU</b>${scale ? "" : `<span class="sub">Ring ${rings.get(focus)} of ${rings.size} from the Sun</span>`}<span class="sub">${zoom.toFixed(1)}× zoom${progress ? " · " + (100 * progress.progress).toFixed(1) + "% of orbit" : ""}</span></div>`;
  }
  const clamp = (z) => Math.min(140, Math.max(0.7, z));
  function center() {
    const [x, y] = project(focus, tracks.find((o) => o.p === focus).current);
    dx = zoom > 1 ? -x * zoom : 0;
    dy = zoom > 1 ? -y * zoom : 0;
    paint();
  }
  $("#plus").onclick = () => {
    zoom = clamp(zoom * 1.65);
    center();
  };
  $("#minus").onclick = () => {
    zoom = clamp(zoom / 1.65);
    center();
  };
  $("#reset").onclick = () => {
    zoom = 1;
    center();
  };
  $("#focus").onchange = (e) => {
    focus = +e.target.value;
    center();
  };
  const pointers = new Map();
  function gesture() {
    const [a, b = a] = pointers.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }
  function pointer(e) {
    const bounds = box.getBoundingClientRect();
    return {
      x: ((e.clientX - bounds.left) / bounds.width) * 1000 - 500,
      y: ((e.clientY - bounds.top) / bounds.height) * 1000 - 500,
    };
  }
  box.onpointerdown = (e) => {
    const marker = e.target.closest("[data-planet]");
    if (marker) {
      focus = +marker.dataset.planet;
      $("#focus").value = focus;
      paint();
    }
    box.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, pointer(e));
  };
  box.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const before = gesture();
    pointers.set(e.pointerId, pointer(e));
    const after = gesture(),
      z = before.d ? clamp((zoom * after.d) / before.d) : zoom;
    dx = after.x + ((dx - before.x) * z) / zoom;
    dy = after.y + ((dy - before.y) * z) / zoom;
    zoom = z;
    paint();
  };
  box.onlostpointercapture =
    box.onpointercancel =
    box.onpointerup =
      (e) => pointers.delete(e.pointerId);
  paint();
}
