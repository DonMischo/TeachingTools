/** Lädt die in bildwahl.txt und tonwahl.txt gewählten Dateien von Wikimedia Commons, verkleinert sie und schreibt medien.json.
 *    node medien.mjs laden  <arbeitsordner>    Nachweise und Originale holen, ton.sh schreiben (schon Geladenes bleibt)
 *    docker run --rm -v <arbeitsordner>:/a python:3.12-slim-bookworm sh /a/ton.sh        Aufnahmen kürzen (ffmpeg)
 *    node medien.mjs fertig <arbeitsordner>    Bilder als WebP, medien.json; danach bauen.mjs
 *  Aufnahmen von anderen Archiven stehen mit Nachweis in tonwahl-extern.txt. Hinter dem Arbeitsordner darf eine Liste
 *  von Kennungen stehen (gitarre,zither): Dann werden nur diese Aufnahmen erneuert, Bilder und übrige Nachweise bleiben.
 *  Nur freie Lizenzen kommen durch, alles andere bricht ab. */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hier = join(dirname(fileURLToPath(import.meta.url)), ".."), front = join(hier, "../../frontend"), ziel = join(front, "public/musik");
const [schritt, a, wahl] = process.argv.slice(2), nur = wahl?.split(",");
const UA = { "User-Agent": "OpenMediaFetch/1.0" }, FREI = /^(CC0|CC BY(-SA)? [\d.]+|Public domain|gemeinfrei)/;
const warte = ms => new Promise(r => setTimeout(r, ms));
const zeilen = d => readFileSync(join(hier, d), "utf8").split(/\r?\n/).filter(z => z && z[0] !== "#").map(z => z.split("|"));
const BILD = (nur ? [] : zeilen("bildwahl.txt")).map(([id, datei, text, wer]) => ({ id, datei, text, wer }));
const TON = zeilen("tonwahl.txt").map(([id, datei, ab, lang, text, wer]) => ({ id, datei, ab, lang, text, wer })).filter(x => !nur || nur.includes(x.id));
const EXTERN = zeilen("tonwahl-extern.txt").map(([id, datei, seite, titel, urheber, lizenz, lizenzUrl, ab, lang, text]) => ({ id, datei, seite, titel, urheber, lizenz, lizenzUrl, ab, lang, text })).filter(x => !nur || nur.includes(x.id));
/** Nachhilfe in Dezibel, wo die Angleichung danebenliegt */
const PEGEL = { cello: 9, glasharmonika: 4, synthesizer: 5 };
/** Commons nennt bei diesen zuerst die Freigabe des Stücks (gemeinfrei). Für die Aufnahme gilt laut Dateiseite: */
const by = (l, v) => [`CC ${l.toUpperCase()} ${v}`, `https://creativecommons.org/licenses/${l}/${v}/`];
const AUFNAHME = { orgel: by("by-sa", "4.0"), kastagnetten: by("by-sa", "4.0"), moderne: by("by-sa", "2.0"), oboe: by("by", "3.0"),
  sinfonie: ["EFF Open Audio License 1.0", "https://web.archive.org/web/20070208085151/http://www.eff.org/IP/Open_licenses/20010421_eff_oal_1.0.html"] };
const metaDatei = join(a, "meta.json"), meta = existsSync(metaDatei) ? JSON.parse(readFileSync(metaDatei, "utf8")) : {};
const klar = s => (s ?? "").replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;|\s+/g, " ").trim();
const roh = (art, id, datei) => join(a, art, id + extname(datei).toLowerCase());

async function hole(url, wie) {
  for (let v = 1; v <= 25; v++) {
    try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(wie === "json" ? 12000 : 60000) }); if (r.ok) return await r[wie](); if (r.status === 404 || r.status === 400) break;
      if (r.status === 429) { const s = Number(r.headers.get("retry-after")) || 30; console.log("Commons bremst, Pause", s, "s"); await warte(s * 1000 + 2000); continue; } } catch { /* nochmal */ }
    await warte(Math.min(1500 * v, 6000));
  }
  throw new Error("nicht geladen: " + url);
}
async function nebeneinander(liste, n, tu) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < liste.length) await tu(liste[i++]); })); }

if (schritt === "laden") {
  for (const o of ["bild", "ton", "mp3"]) mkdirSync(join(a, o), { recursive: true });
  const fehlt = [...new Set([...BILD, ...TON].map(x => x.datei))].filter(d => !meta[d]);
  await nebeneinander(Array.from({ length: Math.ceil(fehlt.length / 10) }, (_, i) => fehlt.slice(i * 10, i * 10 + 10)), 2, async teil => {
    const j = await hole("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", titles: teil.map(d => "File:" + d).join("|"),
      prop: "imageinfo", iiprop: "url|user|extmetadata", iiurlwidth: "960", iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist" }), "json");
    const zurueck = Object.fromEntries((j.query.normalized ?? []).map(n => [n.to, n.from]));
    for (const p of Object.values(j.query.pages)) {
      const i = p.imageinfo?.[0], x = i?.extmetadata ?? {}; if (!i) { console.log("fehlt auf Commons:", p.title); continue; }
      meta[(zurueck[p.title] ?? p.title).slice(5)] = { url: i.url, klein: i.thumburl, seite: i.descriptionurl, wer: klar(x.Artist?.value), nutzer: i.user, liz: klar(x.LicenseShortName?.value), lizUrl: x.LicenseUrl?.value };
    }
    writeFileSync(metaDatei, JSON.stringify(meta, null, 1));
  });
  const unfrei = [...BILD, ...TON].filter(x => !FREI.test(meta[x.datei]?.liz ?? "")); unfrei.push(...EXTERN.filter(x => !FREI.test(x.lizenz))); if (unfrei.length) throw new Error("nicht frei: " + unfrei.map(x => x.id + " " + meta[x.datei]?.liz).join(", "));
  const offen = (art, l) => l.map(x => [roh(art, x.id, x.datei), x]).filter(([p]) => !existsSync(p)), schlecht = [];
  const lade = async (p, url) => { try { writeFileSync(p, Buffer.from(await hole(url, "arrayBuffer"))); } catch (e) { schlecht.push(e.message); } };
  // Vorschaubilder gehen flott, Originale bremst Commons: Bilder als Vorschau, Aufnahmen als fertige MP3-Fassung, einzeln mit Pause
  const original = x => meta[x.datei].url.split("?")[0];
  const klein = (x, breite) => /\/thumb\//.test(meta[x.datei].klein ?? "") ? meta[x.datei].klein : original(x).replace("upload.wikimedia.org/wikipedia/commons/", "thumb.wikimedia.org/wikipedia/commons/thumb/").replace(/([^/]+)$/, `$1/${breite}px-$1`);
  await nebeneinander(offen("bild", BILD), 3, async ([p, x]) => { for (const b of [500, 330, 250]) if (!existsSync(p)) await lade(p, klein(x, b)); });
  console.log("Bilder fertig, Fehler:", schlecht);
  const mp3 = u => /\.mp3$/i.test(u) ? u : u.replace("/commons/", "/commons/transcoded/").replace(/([^/]+)$/, "$1/$1.mp3");
  for (const [p, x] of offen("ton", EXTERN)) await lade(p, x.datei);
  let n = 0; const toene = offen("ton", TON);
  for (const [p, x] of toene) { await lade(p, mp3(original(x))); await warte(8000); if (!existsSync(p)) { await lade(p, original(x)); await warte(8000); } if (++n % 10 === 0) console.log(n, "von", toene.length); }
  writeFileSync(join(a, "ton.sh"), "command -v ffmpeg >/dev/null || (apt-get update -qq && apt-get install -yqq ffmpeg >/dev/null)\ncd /a\nxargs -P4 -d '\\n' -n1 sh -c <<'EOF'\n" +
    [...TON, ...EXTERN].map(({ id, datei, ab, lang }) => `test -s mp3/${id}.mp3 || ffmpeg -v error -y -ss ${ab} -i ton/${id}${extname(datei).toLowerCase()} -t ${lang} -vn -ac 1 -ar 32000 -af "loudnorm=I=-18:TP=-2,volume=${PEGEL[id] ?? 0}dB,afade=t=in:d=0.05,areverse,afade=t=in:d=1.2,areverse" -c:a libmp3lame -b:a 48k mp3/${id}.mp3`).join("\n") + "\nEOF\n");
  console.log("geladen, Fehler:", schlecht);
} else {
  const sharp = createRequire(join(front, "package.json"))("sharp"), aus = nur ? JSON.parse(readFileSync(join(hier, "medien.json"), "utf8")) : {};
  for (const id of nur ?? []) delete aus[id]?.ton;
  mkdirSync(ziel, { recursive: true });
  const urheber = (x, m) => {
    const wer = m.wer.replace(/https?:\/\/\S+|\( *talk *\)|\( *Uploads *\)|\[ *\d+ *\]|User:|\(UTC\)|\( *\)/g, "").replace(/\s+/g, " ").trim();
    if (x.wer) return x.wer;
    if (!/^(unknown|anonymous|own work|no machine|not (listed|indicated))|^$/i.test(wer)) return wer;
    return /^Public/.test(m.liz) ? `unbekannt, hochgeladen von ${m.nutzer}` : `Wikimedia-Nutzer ${m.nutzer}`;
  };
  const nachweis = (x, ton) => { const m = meta[x.datei]; return { titel: x.datei.replace(/\.\w+$/, ""), urheber: urheber(x, m), lizenz: m.liz.replace("Public domain", "gemeinfrei"),
    ...(m.lizUrl && !/^Public/.test(m.liz) && { lizenzUrl: m.lizUrl }), ...(ton && AUFNAHME[x.id] && { lizenz: AUFNAHME[x.id][0], lizenzUrl: AUFNAHME[x.id][1] }), seite: m.seite, ...(x.text && { text: x.text }), ...(ton && { ausschnitt: true }) }; };
  const da = (l, pfad) => l.filter(x => existsSync(pfad(x)) || console.log("fehlt noch:", x.id));
  const bilder = da(BILD, x => roh("bild", x.id, x.datei)), toene = da([...TON, ...EXTERN], x => join(a, "mp3", x.id + ".mp3"));
  await nebeneinander(bilder, 6, async x => {
    const s = sharp(roh("bild", x.id, x.datei), { pages: 1 }).rotate(), g = await s.clone().toBuffer({ resolveWithObject: true });
    await s.clone().resize(720, 720, { fit: "inside", withoutEnlargement: true }).webp({ quality: 62 }).toFile(join(ziel, x.id + ".webp"));
    await s.clone().resize(320, 320, { fit: "inside", withoutEnlargement: true }).webp({ quality: 60 }).toFile(join(ziel, x.id + "-k.webp"));
    (aus[x.id] ??= {}).bild = { datei: `/musik/${x.id}.webp`, ...nachweis(x), ...(g.info.height > 1.45 * g.info.width && { hoch: true }) };
  });
  for (const x of toene) { copyFileSync(join(a, "mp3", x.id + ".mp3"), join(ziel, x.id + ".mp3")); (aus[x.id] ??= {}).ton = { datei: `/musik/${x.id}.mp3`, ...(x.seite ? { titel: x.titel, urheber: x.urheber, lizenz: x.lizenz, ...(x.lizenzUrl && { lizenzUrl: x.lizenzUrl }), seite: x.seite, text: x.text, ausschnitt: true } : nachweis(x, true)) }; }
  writeFileSync(join(hier, "medien.json"), JSON.stringify(Object.fromEntries(Object.keys(aus).sort().map(k => [k, aus[k]])), null, 1) + "\n");
  const d = readdirSync(ziel), mb = r => (d.filter(f => r.test(f)).reduce((s, f) => s + statSync(join(ziel, f)).size, 0) / 1e6).toFixed(1);
  console.log(bilder.length, "Bilder", mb(/webp$/), "MB,", toene.length, "Aufnahmen", mb(/mp3$/), "MB; verwaist:", d.filter(f => !aus[f.replace(/(-k)?\.\w+$/, "")]));
}
