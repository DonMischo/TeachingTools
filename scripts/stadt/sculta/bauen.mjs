// Baut die Stadtmodelle: *.haus → sculta → .glb, Farbfassungen mit palettekit (Nachbar-Repository),
// alles zusammen als frontend/public/modelle/stadt/neu.glb.
//   node scripts/stadt/sculta/bauen.mjs [zwischenordner]
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packen } from "./packen.mjs";

const hier = dirname(fileURLToPath(import.meta.url));
const zwischen = resolve(process.argv[2] ?? join(tmpdir(), "stadt-sculta"));
const kit = resolve(hier, "../../../../palettekit/src/cli.mjs");
const spiel = resolve(hier, "../../../frontend/public/modelle/stadt/neu.glb");
mkdirSync(zwischen, { recursive: true });
const kopf = readFileSync(join(hier, "bausteine.sculta"), "utf8");
const fassungen = JSON.parse(readFileSync(join(hier, "paletten.json"), "utf8"));
const rufe = (befehl, args) => execFileSync("node", [kit, befehl, ...args], { stdio: "pipe" });

const eintraege = [];
let fehler = 0;
for (const datei of readdirSync(hier).filter(f => f.endsWith(".haus")).sort()) {
  const name = datei.replace(".haus", "");
  writeFileSync(join(zwischen, `${name}.sculta`), kopf + "\n" + readFileSync(join(hier, datei), "utf8"));
  const aus = execFileSync("npx", ["-y", "-p", "sculta-3d", "sculta", "eval", "--no-strict", "--scene", "--out", `${name}.glb`, `${name}.sculta`],
    { cwd: zwischen, shell: process.platform === "win32", encoding: "utf8" });
  if (!/^OK/m.test(aus)) { fehler++; console.log(name, aus); continue; }
  const roh = join(zwischen, `${name}.glb`), basis = join(zwischen, `${name}.palette.json`);
  rufe("extract", [roh, basis]);
  // die Grundfassung geht denselben Weg wie die anderen; "" steht für sie
  for (const [fassung, farben] of [["", {}], ...Object.entries(fassungen[name] ?? {})]) {
    const p = JSON.parse(readFileSync(basis, "utf8"));
    for (const s of p.strips) {
      const neu = farben[s.name];
      if (!neu) continue;
      delete s.color; delete s.gradient;
      Object.assign(s, typeof neu === "string" ? { color: neu } : { gradient: neu, axis: "y" });
    }
    const id = fassung ? `${name}-${fassung}` : name, pf = join(zwischen, `${id}.palette.json`), ziel = join(zwischen, `${id}.fertig.glb`);
    writeFileSync(pf, JSON.stringify(p, null, 1));
    rufe("apply", [roh, pf, ziel]);
    eintraege.push({ name: id, datei: ziel });
  }
}
if (fehler) process.exit(1);
const ecken = await packen(kit, eintraege, spiel);
console.log(`${eintraege.length} Netze, ${ecken} Ecken, ${Math.round(statSync(spiel).size / 1024)} kB → ${spiel}`);
