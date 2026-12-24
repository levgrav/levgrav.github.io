import { portraitRotation, portraitStars } from "./portrait.mjs?v=0.8.2-web.1";
import { colors, names } from "./core.mjs?v=0.8.2-web.1";

// Match CelebrationCards.kt. Never give the renderer an event or an original date.
export function milestone({ e, p, n }) {
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? "th"
      : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  const ordinal = n + suffix;
  const occasion =
    names[p] + (e.kind === "Birthday" ? " birthday" : " anniversary");
  return {
    name: e.title,
    p,
    ordinal,
    occasion,
    label: ordinal + " " + occasion,
  };
}

const paper = "#fff1da",
  purple = "#c4afff",
  peach = "#ffbe96",
  mint = "#87edd1",
  ink = "#281c40";
const rad = (degrees) => (degrees * Math.PI) / 180;
const graphemes =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
function wrap(ctx, value, width) {
  const lines = [];
  for (const paragraph of value.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      let next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > width) {
        if (line) lines.push(line);
        next = word;
        if (ctx.measureText(word).width > width) {
          next = "";
          const units = graphemes
            ? Array.from(graphemes.segment(word), (x) => x.segment)
            : [...word];
          for (const unit of units) {
            if (next && ctx.measureText(next + unit).width > width) {
              lines.push(next);
              next = "";
            }
            next += unit;
          }
        }
      }
      line = next;
    }
    lines.push(line);
  }
  return lines;
}

// CardArtwork.kt uses a 1080px canvas. Keep its layout, palette and draw order.
export function drawCard(canvas, items, message) {
  const h = 1350 + 350 * Math.max(0, items.length - 2);
  if (h > 6750) throw Error("Choose up to 17 celebrations.");
  if (!items.length || items.some((x) => !x.name))
    throw Error("Add a name for each celebration.");
  canvas.width = 1080;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) throw Error("This browser cannot draw the card.");
  c.lineCap = "round";
  c.textAlign = "center";
  c.textBaseline = "middle";
  function text(
    value,
    x,
    y,
    w,
    limit,
    size,
    color,
    font = "900 SIZEpx system-ui, sans-serif",
  ) {
    if (!value) return;
    for (let s = size; s >= 24; s -= 2) {
      c.font = font.replace("SIZE", s);
      const lines = wrap(c, value, w);
      const height = s * 1.22;
      if (
        lines.length * height > limit ||
        lines.some((line) => c.measureText(line).width > w)
      )
        continue;
      c.fillStyle = color;
      lines.forEach((line, i) =>
        c.fillText(line, x, y + height * (i - (lines.length - 1) / 2)),
      );
      return;
    }
    throw Error("Shorten the name or message to fit the card.");
  }
  function paint(color, stroke = 0) {
    if (stroke) {
      c.lineWidth = stroke;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function oval(x, y, rx, ry, color, stroke = 0, start = 0, end = 360) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, rad(start), rad(end));
    paint(color, stroke);
  }
  const dot = (x, y, r, color) => oval(x, y, r, r, color);
  function rect(x, y, w, h, r, color, stroke) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(color, stroke);
  }
  function line(x, y, u, v, color, w) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    paint(color, w);
  }
  function spark(x, y, r, color) {
    c.beginPath();
    c.moveTo(x, y - r);
    for (const [dx, dy] of [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ]) {
      c.quadraticCurveTo(
        x + dx * 0.12 * r,
        y + dy * 0.12 * r,
        x + (dx !== dy ? dx * 0.86 * r : 0),
        y + (dx === dy ? dy * r : 0),
      );
    }
    paint(color);
  }
  function planet(p, x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(r / 100, r / 100);
    function ring(front) {
      if (p !== 5 && p !== 6) return;
      c.save();
      oval(0, 8, 162, 39, front ? paper : purple, 13, 0, front ? 180 : 360);
      c.restore();
    }
    if (p >= 13) {
      c.save();
      c.translate(0, 32);
      line(36, -15, 168, -102, colors[p] + "66", 43);
      line(30, -12, 155, -122, paper, 9);
      line(47, 4, 167, -65, colors[p], 12);
      spark(129, -125, 12, mint);
      c.restore();
    }
    c.rotate(rad(portraitRotation(p)));
    c.translate(0, 32);
    ring(false);
    dot(0, 6, 101, "#22183a44");
    dot(0, 0, 100, colors[p]);
    c.save();
    c.clip();
    switch (p) {
      case 8:
      case 12:
        dot(-51, -46, 26, "#1a173540");
        dot(-49, -45, 12, paper);
        dot(51, 53, 17, "#1a173540");
        dot(48, 51, 6, paper);
        if (p === 12) oval(-5, 85, 85, 20, paper);
        break;
      case 9:
        c.beginPath();
        c.moveTo(23, -27);
        c.bezierCurveTo(-55, -70, 8, -100, 23, -70);
        c.bezierCurveTo(40, -103, 96, -65, 23, -27);
        paint(paper);
        oval(-47.5, 69, 62.5, 14, "#a5534866");
        break;
      case 10:
      case 11:
        line(-102, -18, 95, -66, "#fff1da99", 24);
        line(-101, 89, 104, 48, "#281c4040", 16);
        if (p === 11) dot(-42, -47, 24, "#82383870");
        break;
      case 13:
      case 14:
      case 15:
      case 16:
      case 17:
        dot(-53, -40, 20, "#39225a40");
        dot(-25, -55, 9, "#39225a50");
        dot(50, 54, 18, "#39225a40");
        spark(-49, 50, 12, paper);
        break;
      case 0:
        for (const [a, b, s] of [
          [-63, -27, 18],
          [53, 58, 21],
          [-27, 74, 9],
          [63, -45, 11],
        ]) {
          dot(a, b, s, "#0f0e2648");
          dot(a + 2, b + 4, s - 3, "#fff0ce50");
        }
        break;
      case 1:
        for (let i = -2; i <= 2; i++) {
          const v = i * 35;
          c.beginPath();
          c.moveTo(-111, v);
          c.bezierCurveTo(-40, v + 50, 38, v - 50, 109, v + 10);
          paint("#fff2c073", 14);
        }
        break;
      case 2: {
        dot(0, 0, 100, "#65b8ed");
        const land = "#7ed6a6";
        rect(-105, -81, 86, 63, 25, land);
        dot(-66, -17, 27, land);
        oval(77.5, -22.5, 41.5, 32.5, land);
        oval(-33, 79.5, 37, 40.5, land);
        break;
      }
      case 3:
        oval(-34.5, 65.5, 85.5, 14.5, "#a1242532");
        dot(-60, -41, 20, "#ad323240");
        dot(-30, -55, 8, "#ad323250");
        dot(67, 48, 15, "#ad323240");
        oval(9, -94.5, 68, 20.5, paper);
        break;
      case 4:
      case 5:
        for (let i = -4; i <= 4; i++)
          rect(-100, i * 22, 200, 11, 0, i % 2 ? "#8b423230" : "#fff8d54a");
        if (p === 4) oval(43.5, 63.5, 35.5, 15.5, "#c96e50");
        break;
      case 6:
        oval(9.5, 21, 106.5, 34, "#9bfff945");
        oval(-10, 67.5, 95, 5.5, "#8c7ccd44");
        break;
      case 7:
        dot(0, 0, 100, "#7589ee");
        for (let i = -2; i <= 2; i++)
          oval(-17.5, i * 32 + 7.5, 152.5, 7.5, "#554abe63");
        oval(-41, -42.5, 36, 12.5, "#5458b1");
        break;
    }
    const glow = c.createRadialGradient(-30, -45, 0, -30, -45, 144);
    glow.addColorStop(0, "#ffffff42");
    glow.addColorStop(0.67, "#ffffff00");
    glow.addColorStop(1, "#2c124138");
    dot(0, 0, 100, glow);
    c.restore();
    ring(true);
    for (const side of [-1, 1]) {
      dot(side * 51, 16, 10, "#ff6b8799");
      dot(side * 31, -3, 9, ink);
      dot(side * 31 - 2, -6, 2.6, paper);
    }
    oval(0, 10.5, 15, 12.5, ink, 6, 10, 170);
    c.translate(14, -80);
    c.rotate(rad(13));
    c.beginPath();
    c.moveTo(-48, 0);
    c.lineTo(0, -85);
    c.lineTo(48, 0);
    c.quadraticCurveTo(0, 13, -48, 0);
    paint("#fa7b9a");
    c.save();
    c.clip();
    line(-49, -69, 50, -26, purple, 15);
    line(-40, -37, 47, -2, paper, 11);
    c.restore();
    dot(0, -85, 11, "#ffdd7b");
    line(-47, 1, 47, 1, paper, 7);
    c.restore();
  }
  const bg = c.createLinearGradient(0, 0, 450, h);
  bg.addColorStop(0, "#17132e");
  bg.addColorStop(0.5, "#392762");
  bg.addColorStop(1, "#211934");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1080, h);
  const stars = portraitStars(items.map((item) => item.p));
  for (let i = 0; i < 125; i++) {
    const sx = stars(1080),
      sy = stars(h);
    if (sx < 70 || sx > 1010 || sy < 660)
      dot(sx, sy, 1 + stars(301) / 100, "#ffeed755");
  }
  rect(30, 30, 1020, h - 60, 65, "#cbb0ff50", 3);
  const serif = "bold SIZEpx Georgia, serif";
  if (items.length === 1) {
    const item = items[0];
    const halo = c.createRadialGradient(540, 406, 0, 540, 406, 482);
    halo.addColorStop(0, colors[item.p] + "73");
    halo.addColorStop(1, "transparent");
    dot(540, 406, 482, halo);
    c.save();
    c.translate(540, 382);
    c.rotate(rad(-18));
    c.translate(-540, -382);
    oval(540, 382, 478, 176, "#dfcaff60", 4);
    dot(89, 440, 17, mint);
    dot(978, 311, 12, peach);
    c.restore();
    const sparks = portraitStars([item.p]);
    for (const right of [false, true]) {
      c.save();
      if (right) {
        c.translate(1080, 0);
        c.scale(-1, 1);
      }
      c.translate(sparks(75) - 37, sparks(61) - 30);
      spark(180, 215, 40, right ? peach : mint);
      spark(280 + sparks(61) - 30, 116, 17, paper);
      spark(142, 417 + sparks(61) - 30, 21, purple);
      spark(250 + sparks(61) - 30, 625, 22, paper);
      line(190, 524, 208, 499, right ? purple : peach, 13);
      line(284, 263, 264, 246, right ? "#ff82ab" : paper, 12);
      dot(126, 301, 10, peach);
      c.restore();
    }
    planet(item.p, 540, 352, item.p === 6 ? 174 : 210);
    text(item.name, 540, 747, 880, 142, 94, paper);
    text("Happy " + item.ordinal, 540, 882, 870, 116, 82, purple, serif);
    text(item.occasion + "!", 540, 987, 932, 127, 92, peach);
  } else {
    spark(132, 140, 32, mint);
    spark(948, 140, 32, peach);
    text("A cosmic", 540, 121, 760, 110, 76, purple, serif);
    text("coincidence!", 540, 219, 900, 128, 108, paper);
    items.forEach((item, i) => {
      const y = 469 + i * 350,
        even = i % 2 === 0,
        x = even ? 703 : 377;
      rect(69, y - 159, 942, 318, 54, "#cec0ff17");
      planet(
        item.p,
        even ? 264 : 816,
        y,
        item.p >= 13 ? 84 : item.p === 6 || item.p === 5 ? 86 : 97,
      );
      text(item.name, x, y - 52, 538, 142, 75, paper);
      text(
        item.label,
        x,
        y + 77,
        535,
        112,
        48,
        even ? peach : mint,
        "bold SIZEpx system-ui, sans-serif",
      );
      const sparks = portraitStars([item.p]),
        inset = 110 + sparks(32);
      spark(even ? inset : 1080 - inset, y - 124 + sparks(43), 15, purple);
    });
  }
  const top = h - 282;
  line(225, top, 478, top, "#d9c6ff66", 2);
  line(602, top, 855, top, "#d9c6ff66", 2);
  spark(540, top, 23, peach);
  text(
    message,
    540,
    top + 104,
    898,
    154,
    50,
    paper,
    "500 SIZEpx system-ui, sans-serif",
  );
  text("O R B I T A L", 540, h - 81, 400, 60, 29, purple);
  dot(392, h - 81, 5, mint);
  dot(688, h - 81, 5, mint);
}
