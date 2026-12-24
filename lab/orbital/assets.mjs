// Fixed public data. Check the full payload before mapping it to orbital positions.
const assets = new Map([
  [
    "de440xy.eph",
    [
      53438668,
      "31d0efabd661f51ef87da8d3600bdd3c7ba95def82dca19c278685c9315f19dd",
    ],
  ],
  [
    "horizons.eph",
    [
      7811968,
      "5d6bbb3cd53dceb8596d9974cb74407b4f4c7c3d2fda9be262764bf47f679f06",
    ],
  ],
]);
export async function loadAsset(name, request = fetch) {
  if (!assets.has(name)) throw Error("Unknown data file");
  const [size, expected] = assets.get(name);
  const response = await request(name, {
    credentials: "omit",
    redirect: "error",
    mode: "same-origin",
    cache: "no-cache",
  });
  if (!response.ok) throw Error("Data unavailable");
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength !== size) throw Error("Wrong data size");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
  const actual = Array.from(digest, (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== expected) throw Error("Data checksum mismatch");
  return buffer;
}
