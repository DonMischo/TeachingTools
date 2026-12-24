// Vorschau der Mikroskop-Pixelbilder als PNG. In frontend/ starten:
//   node ../scripts/mikroskop/vorschau.mjs --b 250 --x 0 --y 0 --s 4 --tag 1 --aus bild.png
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { crc32, deflateSync } from "node:zlib";

const arg = { b: 250, x: 0, y: 0, s: 4, tag: 1, seed: 1, n: 1, spalt: -1, aus: "gewebe.png" };
for (let i = 2; i < process.argv.length; i += 2) {
  const name = process.argv[i].slice(2);
  arg[name] = name === "aus" ? process.argv[i + 1] : Number(process.argv[i + 1]);
}

// vite liegt in frontend/node_modules, nicht neben diesem Skript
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
  const { erzeugeGewebe, zeichneGewebe, zeichneSpalt } = await server.ssrLoadModule("/src/lib/mikroskop/gewebe.ts");
  const { BREIT, HOCH, Stift, neuesBild } = await server.ssrLoadModule("/src/lib/mikroskop/raster.ts");
  const { lut } = await server.ssrLoadModule("/src/lib/mikroskop/palette.ts");

  const gewebe = erzeugeGewebe(arg.seed);
  const bild = neuesBild();
  const zeiten = [];
  // --n 40 misst, sonst genügt ein Lauf
  for (let i = 0; i < arg.n; i++) {
    const anfang = performance.now();
    const stift = new Stift(bild, { x: arg.x, y: arg.y, b: arg.b });
    zeichneGewebe(stift, gewebe, { spalt: arg.spalt < 0 });
    if (arg.spalt >= 0) zeichneSpalt(stift, gewebe, arg.spalt);
    zeiten.push(performance.now() - anfang);
  }
  const rest = zeiten.slice(zeiten.length >> 1).sort((a, b) => a - b);
  console.log(`b=${arg.b}: Median ${rest[rest.length >> 1].toFixed(1)} ms`);

  const tabelle = lut(arg.tag), s = arg.s;
  const gross = new Uint32Array(BREIT * s * HOCH * s);
  for (let y = 0; y < HOCH * s; y++) {
    for (let x = 0; x < BREIT * s; x++) gross[y * BREIT * s + x] = tabelle[bild.farbe[((y / s) | 0) * BREIT + ((x / s) | 0)]];
  }
  writeFileSync(arg.aus, png(BREIT * s, HOCH * s, Buffer.from(gross.buffer)));
} finally {
  await server.close();
}
