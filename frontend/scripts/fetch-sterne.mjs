/**
 * Holt die Bilder der Simulation »Sternenleben« direkt bei den Raumfahrtagenturen und Sternwarten nach public/sterne/
 * und schreibt src/lib/sterne/bilder.json (Urheber, Lizenz, Quellseite). Die Bildtexte stehen in src/lib/sterne/galerie.ts.
 *
 *   ESA/Webb, ESA/Hubble, ESO   CC BY 4.0, Urheberzeile kommt von der Bildseite
 *   NASA (JPL, Goddard, SDO)    gemeinfrei, mit Nennung
 *
 * Aufruf:  node scripts/fetch-sterne.mjs [--force]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import sharp from "sharp";

const W = id => ({ art: "webb", id }), H = id => ({ art: "hubble", id }), E = id => ({ art: "eso", id }), N = id => ({ art: "nasa", id });
/** Sechs Blicke auf dieselbe Sonne, 10. Mai 2024 */
const S = datei => ({ art: "sdo", id: `2024/05/10/20240510_${datei}` });
export const BILDER = {
  "saeulen": W("weic2216b"), "klippen": W("weic2205a"), "l1527": W("weic2219a"), "hh211": W("weic2322b"), "orion": H("heic0601a"),
  "westerlund": W("potm2409a"), "omega": H("heic0809a"),
  "sonne-sichtbar": S("101500_1024_HMIIC.jpg"), "sonne-magnet": S("101500_1024_HMIB.jpg"), "sonne-304": S("100854_1024_0304.jpg"), "sonne-171": S("100722_1024_0171.jpg"), "sonne-193": S("100805_1024_0193.jpg"), "sonne-131": S("100556_1024_0131.jpg"),
  "auswurf": N("GSFC_20171208_Archive_e001660"),
  "beteigeuze-dunkel": E("eso2109a"), "beteigeuze-wolke": H("heic2014a"), "beteigeuze-begleiter": H("opo2602"), "antares": E("eso1726a"), "rdoradus": E("eso2412a"), "wohg64": E("eso2417a"), "wohg64-bild": E("eso2417b"),
  "ringnebel": W("weic2320a"), "suedring": W("weic2207b"), "schmetterling": W("weic2517b"), "helix": H("opo0432d"),
  "wr124": W("weic2307a"), "etacarinae": H("heic1912a"), "ngc1637": W("weic2604b"), "sn1987a": W("SN1987a-1"), "krebs-webb": W("weic2326a"), "krebs-hubble": H("heic0515a"), "casa": W("weic2330a"),
  "sirius": H("heic0516a"), "neutronensterne": N("PIA23863"), "magnetar": N("PIA26274"), "scheibe": { art: "svs", id: "13326", bild: "https://science.nasa.gov/wp-content/uploads/2023/06/bh-accretion-disk-sim-360-4k-prores.00001-print-jpg.webp", titel: "Black Hole Accretion Disk Visualization", urheber: "NASA’s Goddard Space Flight Center/Jeremy Schnittman" },
  "m87": E("eso1907a"), "sgra": E("eso2406a"),
};

const UA = { "User-Agent": "edu-simulation/1.0" }, force = process.argv.includes("--force"), ziel = "public/sterne", datei = "src/lib/sterne/bilder.json";
const warte = ms => new Promise(r => setTimeout(r, ms));
async function hol(url) { for (let v = 1; ; v++) { const r = await fetch(url, { headers: UA }).catch(e => ({ ok: false, status: e.message })); if (r.ok) return r; if (v > 4 || r.status === 404) throw new Error(`${r.status} ${url}`); await warte(3000 * v); } }
const text = s => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "’").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const CC = { lizenz: "CC BY 4.0", lizenzUrl: "https://creativecommons.org/licenses/by/4.0/" }, PD = { lizenz: "gemeinfrei (NASA)", lizenzUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/" };
const HAUS = { webb: ["https://esawebb.org/images/", "https://cdn.esawebb.org/archives/images/"], hubble: ["https://esahubble.org/images/", "https://cdn.esahubble.org/archives/images/"], eso: ["https://www.eso.org/public/images/", "https://cdn.eso.org/images/"] };
async function quelle({ art, id, ...fest }) {
  if (art === "svs") return { ...fest, seite: `https://svs.gsfc.nasa.gov/${id}/`, ...PD };
  if (art === "sdo") return { bild: `https://sdo.gsfc.nasa.gov/assets/img/browse/${id}`, titel: `SDO, 10. Mai 2024 (${id.split("_").pop().replace(".jpg", "")})`, urheber: "NASA/SDO and the AIA, EVE, and HMI science teams", seite: "https://sdo.gsfc.nasa.gov/data/aiahmi/", ...PD };
  if (art === "nasa") { const d = (await (await hol(`https://images-api.nasa.gov/search?nasa_id=${id}`)).json()).collection.items[0], m = d.data[0]; return { bild: d.links[0].href.replace("~thumb", "~medium"), titel: m.title, urheber: m.secondary_creator || `NASA/${m.center}`, seite: `https://images.nasa.gov/details/${id}`, ...PD }; }
  const [seite, cdn] = HAUS[art], h = (await (await hol(`${seite}${id}/`)).text()).replace(/\n/g, " "), titel = text(/<title>([^<|]*)/.exec(h)?.[1] ?? ""), c = /class="credit">(.*?)<\/div>/.exec(h)?.[1];
  if (!c) throw new Error(`Keine Urheberzeile: ${id}`);
  return { bild: `${cdn}screen/${id}.jpg`, titel, urheber: text(c), seite: `${seite}${id}/`, ...CC };
}
mkdirSync(ziel, { recursive: true }); mkdirSync("src/lib/sterne", { recursive: true });
const alt = existsSync(datei) ? JSON.parse(readFileSync(datei, "utf8")) : {}, neu = {}, fehler = [];
const liste = Object.entries(BILDER);
await Promise.all([0, 1, 2].map(async () => { for (let e; (e = liste.shift());) { const [name, q] = e, pfad = `${ziel}/${name}.webp`;
  if (alt[name] && existsSync(pfad) && !force) { neu[name] = alt[name]; continue; }
  try {
    const { bild, ...n } = await quelle(q), p = await sharp(Buffer.from(await (await hol(bild)).arrayBuffer())).resize({ width: 1200, height: 1000, fit: "inside", withoutEnlargement: true }).webp({ quality: 74 }).toBuffer();
    writeFileSync(pfad, p); neu[name] = { datei: `/sterne/${name}.webp`, ...n }; console.log(`${Math.round(p.length / 1024)} KB  ${name}: ${n.titel} · ${n.urheber.slice(0, 80)}`);
  } catch (x) { fehler.push(`${name}: ${x.message}`); }
  await warte(400);
} }));
writeFileSync(datei, JSON.stringify(Object.fromEntries(Object.entries(neu).sort(([a], [b]) => a.localeCompare(b))), null, 2) + "\n");
console.log(`${Object.keys(neu).length} Bilder`, fehler.length ? "\nFEHLER\n" + fehler.join("\n") : "");
