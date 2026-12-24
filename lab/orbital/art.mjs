import { portraitRotation, patterns } from "./portrait.mjs?v=0.8.2-web.2";
import { colors } from "./core.mjs?v=0.8.2-web.2";

// Direct SVG translation of PartyArt.kt in its original 100-unit coordinates.
let nextId = 0;
export function mascot(p, party = true) {
  const id = "party" + nextId++,
    color = colors[p];
  const [[x, y], [mx, my], [px, py]] = patterns[p];
  const ring = p === 5 || p === 6;
  let features;
  switch (p) {
    case 9:
      features =
        '<path fill="#fff5dd" d="M55 54C26 37 48 29 55 39C61 28 84 37 55 54Z"/>';
      break;
    case 8:
    case 12:
      features =
        '<circle cx="34" cy="48" r="8" opacity=".2"/><g fill="#fff5dd"><circle cx="35" cy="48" r="4"/><circle cx="59" cy="78" r="3"/></g>';
      break;
    case 10:
    case 11:
      features =
        '<path d="M20 52L80 41" stroke="#fff5dd" stroke-width="8" opacity=".65"/><path d="M25 83L86 73" stroke="#141127" stroke-width="6" opacity=".2"/>';
      break;
    case 2:
      features = `<g fill="#548e72"><ellipse cx="37" cy="46" rx="10" ry="14"/><ellipse cx="62.5" cy="67.5" rx="11.5" ry="9.5"/><ellipse cx="33" cy="82" rx="7" ry="8"/></g>`;
      break;
    case 4:
    case 5:
      features = `<path d="M17 42H83" stroke="#141127" stroke-opacity=".18" stroke-width="7"/>
        <path d="M20 77H80" stroke="#141127" stroke-opacity=".2" stroke-width="5"/>
        <ellipse cx="64" cy="76.5" rx="7" ry="3.5" fill="#b56863" opacity=".65"/>`;
      break;
    case 0:
    case 3:
      features = `<circle cx="33" cy="44" r="7" opacity=".15"/><circle cx="67" cy="76" r="4" opacity=".12"/><circle cx="28" cy="70" r="3" opacity=".14"/>`;
      break;
    default:
      features = `<ellipse cx="48.5" cy="44" rx="31.5" ry="6" fill="white" opacity=".19"/><ellipse cx="58" cy="80.5" rx="35" ry="8.5" opacity=".13"/>`;
  }
  return `<svg class="mascot" viewBox="0 0 100 100" aria-hidden="true" fill="#141127">
    <clipPath id="${id}"><circle cx="50" cy="59" r="29"/></clipPath>
    ${p >= 13 ? `<path d="M95 22L56 58" stroke="${color}" stroke-width="17" opacity=".4"/><path d="M96 33L52 60" stroke="#fff5dd" stroke-width="5"/><path d="M84 18L60 49" stroke="${color}" stroke-width="4"/><circle cx="94" cy="48" r="2" fill="#fff5dd"/>` : ""}
    <g transform="rotate(${portraitRotation(p)} 50 ${party ? 50 : 59})">
    ${ring ? `<ellipse cx="50" cy="59" rx="45" ry="15" fill="none" stroke="${color}" stroke-width="5" opacity=".7"/>` : ""}
    <circle cx="50" cy="59" r="29" fill="${color}"/>
    <g clip-path="url(#${id})">${features}<circle cx="38" cy="39" r="14" fill="white" opacity=".2"/></g>
    ${ring ? '<path d="M95 59A45 15 0 0 1 5 59" fill="none" stroke="#fff5dd" stroke-width="4" opacity=".8"/>' : ""}
    <circle cx="41" cy="61" r="3.3"/><circle cx="59" cy="61" r="3.3"/>
    <path d="M54.924 67.695 A5 4 0 0 1 45.076 67.695" fill="none" stroke="#141127" stroke-width="2"/>
    <g fill="#f38598" opacity=".6"><circle cx="33" cy="67" r="4"/><circle cx="67" cy="67" r="4"/></g>
    ${
      party
        ? `<clipPath id="${id}hat"><path d="M34 36L55 6L69 37Z"/></clipPath>
      <g clip-path="url(#${id}hat)"><rect width="100" height="40" fill="#c3b5ff"/>
      <path d="M34 20L70 29" stroke="#ffc0a8" stroke-width="6"/><path d="M36 32L70 40" stroke="#fff5dd" stroke-width="4"/></g>
      <circle cx="55" cy="6" r="5" fill="#ffc0a8"/>`
        : ""
    }
    </g>
    ${
      party
        ? `<path d="M${x - 3} ${y}h6M${x} ${y - 4}v8" stroke="#fff5dd" stroke-width="1.8"/>
      <circle cx="${mx}" cy="${my}" r="2.2" fill="#9ce8d8"/><circle cx="${px}" cy="${py}" r="2" fill="#ffc0a8"/>`
        : ""
    }
  </svg>`;
}
