import { catalog } from "./catalog.mjs?v=0.8.2-web.1";

// Degrees from the orbit normal. Portraits only. See README for sources.
const tilts = {
  MERCURY: 0.034,
  VENUS: 177.4,
  EARTH: 23.4,
  MARS: 25.2,
  JUPITER: 3.1,
  SATURN: 26.7,
  URANUS: 97.8,
  NEPTUNE: 28.3,
  CERES: 4,
  PLUTO: 119.5,
  HAUMEA: null,
  MAKEMAKE: null,
  ERIS: null,
  HALLEY: null,
  ENCKE: null,
  CHURYUMOV: 52,
  TEMPEL: 16,
  SWIFT_TUTTLE: null,
};
export function obliquity(p) {
  return tilts[catalog[p].id];
}

// A portrait has no fixed observer. Only the direction on the page varies.
const clockwise = new Set([
  "VENUS",
  "MARS",
  "JUPITER",
  "URANUS",
  "PLUTO",
  "TEMPEL",
]);
export function portraitRotation(p) {
  const magnitude = obliquity(p);
  if (magnitude == null) return 0;
  return clockwise.has(catalog[p].id) ? magnitude : -magnitude;
}

// Keep in sync with PortraitStars. Never seed artwork with event data.
export function portraitStars(bodies) {
  let state = 1;
  for (const p of bodies) {
    for (const c of catalog[p].id)
      state = (state * 31 + c.charCodeAt(0)) % 65521;
    state = (state * 31) % 65521;
  }
  return (bound) => {
    state = (25173 * state + 13849) % 65521;
    return state % bound;
  };
}

export const patterns = catalog.map(({ index: p, family }) => {
  const stars = portraitStars([p]);
  const start = family === "Comets" ? 2 : stars(4);
  return Array.from({ length: 3 }, (_, i) => {
    const corner = (start + i) % 4,
      dx = 7 + stars(17),
      dy = 7 + stars(26 - dx);
    return [
      corner === 0 || corner === 3 ? dx : 100 - dx,
      corner < 2 ? dy : 100 - dy,
    ];
  });
});
