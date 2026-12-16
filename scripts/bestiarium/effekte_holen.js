/**
 * Holt ausgewählte CC0-Effekte aus der HTML-Seite von Leira PixelFX (nur die Bilder, kein Code) ins Spiel:
 *   node scripts/bestiarium/effekte_holen.js <pfad/zu/index.html>      (vom Ordner TeachingTools aus)
 * Ergebnis: frontend/public/bestiarium/effekte/<name>.png, CREDITS.md daneben, frontend/src/lib/bestiarium/effekte.json.
 * Nur Einträge mit license:"CC0" werden genommen.
 */
const fs = require("fs"), path = require("path");
const WAHL = { "Star Burst": "stern", "Smoke Poof": "rauch", "Spark Hit": "funke" };

const seite = fs.readFileSync(process.argv[2], "utf8");
const bilder = "frontend/public/bestiarium/effekte";
fs.mkdirSync(bilder, { recursive: true });
const daten = {}, zeilen = [];
for (const [name, kurz] of Object.entries(WAHL)) {
  const ab = seite.indexOf(`name:"${name}"`);
  const kopf = seite.slice(ab, seite.indexOf("url:", ab));
  const feld = f => kopf.match(new RegExp(`${f}:"([^"]*)"`))[1];
  if (ab < 0 || feld("license") !== "CC0") throw new Error(`${name}: nicht gefunden oder nicht CC0`);
  const u = seite.indexOf("url:", ab) + 4, zeichen = seite[u], ende = seite.indexOf(zeichen, u + 1);
  const [, b64] = seite.slice(u + 1, ende).split("base64,");
  fs.writeFileSync(path.join(bilder, `${kurz}.png`), Buffer.from(b64, "base64"));
  const l = seite.slice(ende, ende + 160).match(/frameW:(\d+),frameH:(\d+),columns:(\d+),rows:(\d+),count:(\d+)/);
  const fps = Number(kopf.match(/fps:(\d+)/)[1]);
  daten[kurz] = { breite: +l[1], hoehe: +l[2], spalten: +l[3], reihen: +l[4], bilder: +l[5], fps };
  zeilen.push(`| ${kurz}.png | ${name} | ${feld("author")} | ${feld("source")} |`);
}
fs.writeFileSync("frontend/src/lib/bestiarium/effekte.json", JSON.stringify(daten, null, 1));
fs.writeFileSync(path.join(bilder, "CREDITS.md"),
  "# Effekte\n\nAlle Bilder hier stehen unter CC0 1.0 (gemeinfrei); eine Nennung ist nicht verlangt, wir nennen die Urheber gern.\n" +
  "Zusammengestellt aus der Sammlung von Leira PixelFX (nur die CC0-Bilder, kein Code).\n\n| Datei | Effekt | Urheber | Quelle |\n|---|---|---|---|\n" + zeilen.join("\n") + "\n");
console.log(Object.keys(daten).join(" "), "geholt");
