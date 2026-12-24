import { names } from "./core.mjs?v=0.8.2-web.2";
export function download(blob, name) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
export function calendarFile(
  a,
  uuid = () => crypto.randomUUID(),
  now = Date.now,
) {
  const stamp = (t) =>
    new Date(t).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const title = a.e.title
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .replace(/[\\;,]/g, (c) => "\\" + c);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Orbital//EN",
    "BEGIN:VEVENT",
    "UID:" + uuid() + "@orbital",
    "DTSTAMP:" + stamp(now()),
    "DTSTART:" + stamp(a.t),
    "DTEND:" + stamp(a.t + 3600000),
    "SUMMARY:" + title + " - " + names[a.p] + " " + a.e.kind + " " + a.n,
    "DESCRIPTION:" + a.basis,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-P1D",
    "DESCRIPTION:Orbital celebration",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  return new Blob([lines.map(foldLine).join("\r\n")], {
    type: "text/calendar",
  });
}

// RFC 5545 uses 75 octets per content line, including continuation spaces.
function foldLine(line) {
  const utf8 = new TextEncoder();
  let result = "",
    length = 0;
  for (const ch of line) {
    const size = utf8.encode(ch).length;
    if (length + size > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += ch;
    length += size;
  }
  return result;
}

export const webAppUrl = "https://levgrav.github.io/lab/orbital/";

// Keep explicit downloads and unsupported-browser fallback separate from failed shares.
export async function deliverCard(
  blob,
  text,
  send,
  transport,
  save = download,
) {
  if (send) {
    const file = new File([blob], "orbital.png", { type: "image/png" });
    const payload = { files: [file], ...(text ? { text } : {}) };
    try {
      if (transport.canShare?.(payload)) {
        await transport.share(payload);
        return "";
      }
    } catch (e) {
      return e.name === "AbortError"
        ? ""
        : "Sharing failed. Use Download PNG to save a copy.";
    }
  }
  save(blob, "orbital.png");
  return send
    ? "Sharing unavailable. Downloading the PNG." +
        (text ? " Copy the link separately from the share text." : "")
    : "";
}
