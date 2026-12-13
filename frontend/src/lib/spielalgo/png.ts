/**
 * PNG schreiben ohne Canvas (für Scratch-Kostüme, auch in Tests): Signatur,
 * IHDR, IDAT (zlib aus fflate) und IEND, je Block mit CRC-32.
 */
import { zlibSync } from "fflate";

const TABELLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(d: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < d.length; i++) c = TABELLE[(c ^ d[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function block(typ: string, daten: Uint8Array): Uint8Array {
  const aus = new Uint8Array(12 + daten.length);
  const v = new DataView(aus.buffer);
  v.setUint32(0, daten.length);
  for (let i = 0; i < 4; i++) aus[4 + i] = typ.charCodeAt(i);
  aus.set(daten, 8);
  v.setUint32(8 + daten.length, crc32(aus.subarray(4, 8 + daten.length)));
  return aus;
}

/** RGBA-Pixel (Zeile für Zeile) als PNG-Datei */
export function pngAus(b: number, h: number, rgba: Uint8Array | Uint8ClampedArray): Uint8Array {
  const zeile = b * 4 + 1;
  const roh = new Uint8Array(zeile * h);
  for (let y = 0; y < h; y++) roh.set(rgba.subarray(y * b * 4, (y + 1) * b * 4), y * zeile + 1); // Filter 0
  const kopf = new Uint8Array(13);
  const v = new DataView(kopf.buffer);
  v.setUint32(0, b);
  v.setUint32(4, h);
  kopf[8] = 8; // Bit je Kanal
  kopf[9] = 6; // RGBA
  const teile = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), block("IHDR", kopf), block("IDAT", zlibSync(roh, { level: 9 })), block("IEND", new Uint8Array(0))];
  const aus = new Uint8Array(teile.reduce((s, t) => s + t.length, 0));
  let o = 0;
  for (const t of teile) { aus.set(t, o); o += t.length; }
  return aus;
}
