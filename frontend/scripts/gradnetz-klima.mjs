/**
 * Klimakarte für den Globus im Reiter »Gradnetz«: aus den Atlaskacheln »welt-klima-typen«
 * (Mercator, Beck et al. 2023, 0,1°) ein Bild in Plattkarte, 3600 × 1800.
 * Grauwert = Nummer des Klimatyps (1 = Af … 30 = EF, Reihenfolge wie in ebenen.json), 0 = Meer.
 * Aufruf: node scripts/gradnetz-klima.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HIER = dirname(fileURLToPath(import.meta.url));
const KACHELN = resolve(HIER, "../public/karten/welt-klima-typen");
const ZIEL = resolve(HIER, "../public/karten/welt-klima-globus.png");
const [B, H, Z, K] = [3600, 1800, 5, 256];
const N = 2 ** Z;

const katalog = JSON.parse(readFileSync(resolve(HIER, "../../data/karten/ebenen.json"), "utf8"));
const werte = katalog.ebenen.find((e) => e.id === "welt-klima-typen").darstellung.werte;
const nummer = new Map(werte.map((w, i) => [w.farbe.match(/\d+/g).join(","), i + 1]));

const kacheln = new Map();
for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
  const datei = join(KACHELN, String(Z), String(x), `${y}.png`);
  if (existsSync(datei)) kacheln.set(y * N + x, await sharp(datei).ensureAlpha().raw().toBuffer());
}

const aus = Buffer.alloc(B * H);
const unbekannt = new Set();
for (let j = 0; j < H; j++) {
  // Mercator endet bei 85°: die Antarktis bis zum Pol mit der letzten Zeile füllen
  const lat = Math.max(-85, Math.min(85, 90 - ((j + 0.5) * 180) / H)) * (Math.PI / 180);
  const py = Math.floor(((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * N * K);
  for (let i = 0; i < B; i++) {
    const px = Math.floor(((i + 0.5) / B) * N * K);
    const k = kacheln.get(Math.floor(py / K) * N + Math.floor(px / K));
    if (!k) continue;
    const o = ((py % K) * K + (px % K)) * 4;
    if (k[o + 3] < 128) continue;
    const farbe = `${k[o]},${k[o + 1]},${k[o + 2]}`;
    if (!nummer.has(farbe)) unbekannt.add(farbe);
    aus[j * B + i] = nummer.get(farbe) ?? 0;
  }
}
if (unbekannt.size) throw new Error(`Farben ohne Klasse: ${[...unbekannt].slice(0, 5).join(" | ")}`);
const info = await sharp(aus, { raw: { width: B, height: H, channels: 1 } }).toColourspace("b-w").png({ compressionLevel: 9 }).toFile(ZIEL);
console.log(`${ZIEL}: ${info.size} Bytes, ${kacheln.size} Kacheln`);
