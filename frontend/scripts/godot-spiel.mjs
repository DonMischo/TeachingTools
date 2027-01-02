/**
 * Baut ein Godot-Spiel aus seinem eigenen Repository für TT:
 *
 *   GODOT=<Pfad zu Godot> node scripts/godot-spiel.mjs shroomworld ../../ShroomWorld
 *
 * Nimmt den letzten Commit (nicht das Arbeitsverzeichnis), exportiert ohne Threads
 * und legt ab:
 *
 *   public/godot/godot.js, godot.wasm, …   die Engine, einmal für alle Spiele
 *   public/godot/<slug>.pck                das Spiel
 *   public/godot/spiele.json               Version der Engine, Größen, Commit je Spiel
 *   public/godot/LIZENZ.txt                Lizenz der Engine und ihrer Bibliotheken
 *
 * Ohne Threads, weil Threads im Browser HTTPS und besondere Kopfzeilen verlangen,
 * die TT im Schulnetz nicht hat. Was ein Spiel im Hintergrund rechnet, hält dann
 * das Bild an.
 */
import { spawnSync } from "child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import JSZip from "jszip";

/**
 * ohne: was nicht ins Spiel gehört; mit: Dateien, die Godot nicht von selbst mitnimmt;
 * bilder: Güte von 0 bis 1, mit der Bilder verkleinert werden (ohne Angabe verlustfrei, aus einem JPG wird dann leicht das Dreifache).
 */
const SPIELE = {
  shroomworld: { ohne: "tests/*,tools/*,docs/*,shots/*" },
  runoff: { ohne: "tools/*,docs/*,build/*,content/routes/course_*.json", mit: "content/*.json,content/courses/*.txt,content/routes/*.json,art/objects.json", bilder: 0.85 },
};

const ZIEL = resolve(dirname(fileURLToPath(import.meta.url)), "../public/godot");
const [slug, projekt] = process.argv.slice(2);
const godot = process.env.GODOT ?? "godot";
const spiel = SPIELE[slug];
if (!spiel || !projekt) throw new Error(`Aufruf: node scripts/godot-spiel.mjs <${Object.keys(SPIELE).join("|")}> <Projektordner>`);

function lauf(programm, args, ordner) {
  const r = spawnSync(programm, args, { cwd: ordner, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${programm} ${args.join(" ")}\n${r.stdout}\n${r.stderr}`);
  return r.stdout.trim();
}

const version = lauf(godot, ["--version"]).split("\n").pop().trim();
const commit = lauf("git", ["-C", projekt, "rev-parse", "--short", "HEAD"]);
const LISTE = join(ZIEL, "spiele.json");
const liste = existsSync(LISTE) ? JSON.parse(readFileSync(LISTE, "utf8")) : { engine: version, groessen: {}, spiele: {} };
const andere = Object.keys(liste.spiele).filter(s => s !== slug);
if (liste.engine !== version && andere.length) throw new Error(`Engine ${version} statt ${liste.engine}: Dann müssen auch ${andere.join(", ")} neu gebaut werden.`);

const tmp = mkdtempSync(join(tmpdir(), "godot-spiel-"));
try {
  const quelle = join(tmp, "quelle"), web = join(tmp, "web");
  mkdirSync(web);
  lauf("git", ["-C", projekt, "archive", "--format=zip", "-o", join(tmp, "quelle.zip"), "HEAD"]);
  const zip = await JSZip.loadAsync(readFileSync(join(tmp, "quelle.zip")));
  for (const e of Object.values(zip.files)) {
    const ziel = resolve(quelle, e.name);
    if (!ziel.startsWith(quelle)) throw new Error(`Pfad außerhalb: ${e.name}`);
    if (e.dir) { mkdirSync(ziel, { recursive: true }); continue; }
    mkdirSync(dirname(ziel), { recursive: true });
    writeFileSync(ziel, await e.async("nodebuffer"));
  }
  writeFileSync(join(quelle, "export_presets.cfg"), `[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
include_filter="${spiel.mit ?? ""}"
exclude_filter="${spiel.ohne}"
export_path=""
[preset.0.options]
variant/extensions_support=false
variant/thread_support=false
vram_texture_compression/for_desktop=true
vram_texture_compression/for_mobile=false
`);
  if (spiel.bilder) appendFileSync(join(quelle, "project.godot"), `\n[importer_defaults]\n\ntexture={\n"compress/mode": 1,\n"compress/lossy_quality": ${spiel.bilder}\n}\n`);
  console.log(`${slug} ${commit} mit Godot ${version} …`);
  lauf(godot, ["--headless", "--path", quelle, "--export-release", "Web", join(web, "index.html")]);

  // Die Lizenztexte kennt die Engine selbst.
  const leer = join(tmp, "lizenz");
  mkdirSync(leer);
  writeFileSync(join(leer, "project.godot"), "config_version=5\n");
  writeFileSync(join(leer, "lizenz.gd"), `extends SceneTree
func _init() -> void:
	var s := "Godot Engine ${version}, https://godotengine.org\\n\\n" + Engine.get_license_text() + "\\n\\nEnthaltene Bibliotheken\\n-----------------------\\n"
	for teil in Engine.get_copyright_info():
		for p in teil.parts:
			s += "\\n%s\\n  (c) %s\\n  Lizenz: %s\\n" % [teil.name, "\\n  (c) ".join(p.copyright), p.license]
	var texte := Engine.get_license_info()
	for name in texte:
		s += "\\n\\n== %s ==\\n\\n%s\\n" % [name, texte[name]]
	FileAccess.open("res://LIZENZ.txt", FileAccess.WRITE).store_string(s)
	quit()
`);
  lauf(godot, ["--headless", "--path", leer, "--script", "res://lizenz.gd"]);

  mkdirSync(ZIEL, { recursive: true });
  const teile = { "index.js": "godot.js", "index.wasm": "godot.wasm", "index.audio.worklet.js": "godot.audio.worklet.js",
    "index.audio.position.worklet.js": "godot.audio.position.worklet.js", "index.pck": `${slug}.pck` };
  for (const [von, nach] of Object.entries(teile)) copyFileSync(join(web, von), join(ZIEL, nach));
  copyFileSync(join(leer, "LIZENZ.txt"), join(ZIEL, "LIZENZ.txt"));
  liste.engine = version;
  for (const d of ["godot.wasm", `${slug}.pck`]) liste.groessen[d] = statSync(join(ZIEL, d)).size;
  liste.spiele[slug] = { commit };
  writeFileSync(LISTE, `${JSON.stringify(liste, null, 2)}\n`);
  for (const [d, n] of Object.entries(liste.groessen)) console.log(`  ${d}: ${(n / 1048576).toFixed(1)} MB`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
