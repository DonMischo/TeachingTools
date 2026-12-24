// Vorschau der bewegten Welt als PNG-Kontaktbogen. In frontend/ starten:
//   node ../scripts/mikroskop/film.mjs <auftrag.json>
// Auftrag: { "aus": "bild.png", "s": 2, "spalten": 2, "felder": [{ "b": 250, "licht": 800, "nach": 4 }] }
// Feld: b (µm), x, y (sonst Zoomweg), licht, co2, temp, nach (Sekunden), ruhig, waehle (Teil-Id),
//       bilder/abstand (Folge), spur (Art: Weg eines Teilchens), symbole (Legende).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { crc32, deflateSync } from "node:zlib";

const auftrag = JSON.parse(readFileSync(process.argv[2], "utf8"));
const wurzel = process.cwd();
const braucht = createRequire(resolve(wurzel, "package.json"));
const { createServer } = await import(pathToFileURL(braucht.resolve("vite")).href);
const server = await createServer({
  root: wurzel, configFile: false, appType: "custom", logLevel: "error",
  server: { middlewareMode: true, hmr: false, watch: null },
  resolve: { alias: { "@": resolve(wurzel, "src") } },
  optimizeDeps: { noDiscovery: true },
});

function png(breite, hoehe, rgba) {
  const stueck = (art, daten) => {
    const kopf = Buffer.concat([Buffer.from(art), daten]);
    const laenge = Buffer.alloc(4), pruef = Buffer.alloc(4);
    laenge.writeUInt32BE(daten.length);
    pruef.writeUInt32BE(crc32(kopf));
    return Buffer.concat([laenge, kopf, pruef]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(breite, 0);
  ihdr.writeUInt32BE(hoehe, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const zeilen = Buffer.alloc((breite * 4 + 1) * hoehe);
  for (let y = 0; y < hoehe; y++) rgba.copy(zeilen, y * (breite * 4 + 1) + 1, y * breite * 4, (y + 1) * breite * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    stueck("IHDR", ihdr), stueck("IDAT", deflateSync(zeilen)), stueck("IEND", Buffer.alloc(0)),
  ]);
}

try {
  const lade = (m) => server.ssrLoadModule(`/src/lib/mikroskop/${m}.ts`);
  const { neueWelt } = await lade("welt");
  const { neuesBild, BREIT, HOCH } = await lade("raster");
  const { lut } = await lade("palette");
  const { neuerHaushalt, schritt } = await lade("modell");
  const { sichtBei } = await lade("zoom");
  const { symbolBild } = await lade("symbole");
  const { TEIL_NR } = await lade("teile");

  const s = auftrag.s ?? 2, spalten = auftrag.spalten ?? 1;
  const bilder = [];
  const nimm = (bild, licht) => bilder.push({ farbe: bild.farbe.slice(), tabelle: lut(licht <= 60 ? 0.35 * licht / 60 : 0.35 + 0.65 * Math.min(1, (licht - 60) / 840)) });

  for (const f of auftrag.felder) {
    const bild = neuesBild();
    if (f.symbole) {
      bild.farbe.fill(9);
      let y = 8;
      for (const g of [0, 1, 2]) {
        let x = 6, hoch = 0;
        for (const art of ["co2", "o2", "wasser", "zucker", "licht", "dampf", "energie"]) {
          const z = symbolBild(art, g);
          for (let j = 0; j < z.h; j++) for (let i = 0; i < z.b; i++) if (z.farbe[j * z.b + i] !== 255) bild.farbe[(y + j) * BREIT + x + i] = z.farbe[j * z.b + i];
          x += z.b + 8;
          hoch = Math.max(hoch, z.h);
        }
        y += hoch + 6;
      }
      nimm(bild, 800);
      continue;
    }
    const welt = neueWelt();
    const u = { licht: f.licht ?? 800, co2: f.co2 ?? 420, temp: f.temp ?? 22 };
    const m = sichtBei(f.b / 1e6);
    const sicht = { x: f.x ?? m.x * 1e6, y: f.y ?? m.y * 1e6, b: f.b };
    let h = neuerHaushalt(), t = 0;
    const z = () => ({ u, h, t, gewaehlt: f.waehle ? TEIL_NR[f.waehle] : 0, ruhig: !!f.ruhig });
    const weiter = (sek, je) => {
      for (let i = 0; i < Math.round(sek * 30); i++) {
        const r = schritt(h, u, 1 / 30);
        h = r.h;
        t += 1 / 30;
        welt.schritt(1 / 30, sicht, r.ereignisse, z());
        je?.();
      }
    };
    welt.zeichne(bild, sicht, z());
    weiter(f.nach ?? 4);
    welt.zeichne(bild, sicht, z());
    if (f.spur) {
      // ein Teilchen verfolgen: immer das nächste am letzten Ort
      const punkte = [];
      let letzter = welt.teilchen().filter((p) => p.art === f.spur && (f.start === undefined || p.y > f.start))[0];
      weiter(f.sek ?? 4, () => {
        if (!letzter) return;
        const da = welt.teilchen().filter((p) => p.art === f.spur && p.stufe === letzter.stufe)
          .sort((a, b) => Math.hypot(a.x - letzter.x, a.y - letzter.y) - Math.hypot(b.x - letzter.x, b.y - letzter.y))[0];
        if (da && Math.hypot(da.x - letzter.x, da.y - letzter.y) < sicht.b / 40) { letzter = da; punkte.push(da); }
        else letzter = null;
      });
      const px = sicht.b / BREIT;
      for (const p of punkte) {
        const x = Math.floor((p.x - sicht.x) / px + BREIT / 2), y = Math.floor((p.y - sicht.y) / px + HOCH / 2);
        if (x >= 0 && y >= 0 && x < BREIT && y < HOCH) bild.farbe[y * BREIT + x] = 27;
      }
    }
    nimm(bild, u.licht);
    for (let k = 1; k < (f.bilder ?? 1); k++) {
      weiter(f.abstand ?? 0.25);
      welt.zeichne(bild, sicht, z());
      nimm(bild, u.licht);
    }
    // Zeit der bewegten Schicht (ruhendes Bild liegt im Speicher)
    if (f.messen) {
      const zeiten = [];
      for (let i = 0; i < 60; i++) {
        const r = schritt(h, u, 1 / 30);
        h = r.h; t += 1 / 30;
        const a = performance.now();
        welt.schritt(1 / 30, sicht, r.ereignisse, z());
        welt.zeichne(bild, sicht, z());
        zeiten.push(performance.now() - a);
      }
      zeiten.sort((a, b) => a - b);
      console.log(`b=${f.b}: bewegt Median ${zeiten[30].toFixed(1)} ms (vite, ungebündelt)`);
    }
  }

  const zeilen = Math.ceil(bilder.length / spalten), luecke = 4;
  const B = spalten * BREIT * s + (spalten - 1) * luecke, H = zeilen * HOCH * s + (zeilen - 1) * luecke;
  const gross = new Uint32Array(B * H).fill(0xffffffff);
  bilder.forEach((b, n) => {
    const ox = (n % spalten) * (BREIT * s + luecke), oy = Math.floor(n / spalten) * (HOCH * s + luecke);
    for (let y = 0; y < HOCH * s; y++) {
      for (let x = 0; x < BREIT * s; x++) gross[(oy + y) * B + ox + x] = b.tabelle[b.farbe[((y / s) | 0) * BREIT + ((x / s) | 0)]];
    }
  });
  writeFileSync(auftrag.aus, png(B, H, Buffer.from(gross.buffer)));
} finally {
  await server.close();
}
