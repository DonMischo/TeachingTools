/** Testspieler je Auftrag: wer nichts tut, wer in die Falle tappt, wer es richtig macht. */
import { auftragNach } from "@/lib/tiefblau/auftraege";
import { etappen, etappeVon, geraeteIn } from "@/lib/tiefblau/etappen";
import { bereit, waehlbar } from "@/lib/tiefblau/forschung";
import { befehle, weiter, type Lauf } from "@/lib/tiefblau/lauf";
import { celsius, STUNDE, TAG } from "@/lib/tiefblau/schritt";
import { funkspruch, laderaum, naechstesBoot, wetterbericht } from "@/lib/tiefblau/see";
import { molmasse } from "@/lib/tiefblau/stoffe";
import type { Befehl, Geraet, GeraetArt, RaumArt, Seegang, Zustand } from "@/lib/tiefblau/typen";

export const bau = (geraet: GeraetArt, raum: string, t = 0): Befehl => ({ t, art: "bauen", geraet, raum });
export const regel = (id: string, ein: number, aus: number, t = 0): Befehl => ({ t, art: "regeln", id, ein, aus });
export interface Spieler { name: string; befehle: Befehl[]; ende: "geschafft" | "kapsel"; grund?: string; gut?: boolean }

export const SPIELER: Record<string, Spieler[]> = {
  "dicke-luft": [
    { name: "tut nichts", befehle: [], ende: "kapsel", grund: "Kohlenstoffdioxid" },
    { name: "Falle: macht nur Sauerstoff", befehle: [bau("elektrolyseur", "klasse"), bau("luefter", "klasse")], ende: "kapsel", grund: "Kohlenstoffdioxid" },
    { name: "Lösung", befehle: [bau("sensor", "schlaf"), bau("waescher", "technik", TAG), bau("luefter", "klasse", TAG)], ende: "geschafft", gut: true },
  ],
  "wasser-spalten": [
    { name: "tut nichts", befehle: [], ende: "kapsel", grund: "Sauerstoff" },
    { name: "Falle: noch ein Wäscher", befehle: [bau("waescher", "schlaf")], ende: "kapsel", grund: "Sauerstoff" },
    { name: "Lösung", befehle: [bau("sensor", "schlaf"), bau("elektrolyseur", "klasse", TAG / 2)], ende: "geschafft", gut: true },
    { name: "Lösung spät", befehle: [bau("elektrolyseur", "klasse", 3 * TAG)], ende: "geschafft", gut: false },
  ],
  "der-kalk": [
    { name: "tut nichts", befehle: [], ende: "kapsel", grund: "Kohlenstoffdioxid" },
    { name: "Falle: noch ein Wäscher", befehle: [bau("waescher", "klasse")], ende: "kapsel", grund: "Kohlenstoffdioxid" },
    { name: "Lösung", befehle: [bau("sensor", "schlaf"), bau("kalkofen", "technik", TAG)], ende: "geschafft", gut: true },
    { name: "Lösung spät", befehle: [bau("kalkofen", "technik", 5 * TAG)], ende: "geschafft", gut: false },
  ],
  heiss: [
    { name: "tut nichts", befehle: [], ende: "kapsel", grund: "Hitze" },
    { name: "Falle: zwei Kühlgeräte", befehle: [bau("kuehlgeraet", "technik"), bau("kuehlgeraet", "klasse")], ende: "kapsel", grund: "Hitze" },
    { name: "Tauscher weit weg von der Hitze", befehle: [bau("tauscher", "schlaf", TAG / 4)], ende: "kapsel", grund: "Hitze" },
    { name: "Tauscher nebenan", befehle: [bau("tauscher", "klasse", TAG / 4)], ende: "geschafft", gut: false },
    { name: "Lösung", befehle: [bau("tauscher", "technik", TAG / 4)], ende: "geschafft", gut: true },
  ],
  regler: [
    { name: "tut nichts", befehle: [], ende: "kapsel", grund: "Sauerstoff" },
    { name: "Falle: noch enger geht nicht, nur verschoben", befehle: [regel("g3", 0.208, 0.208)], ende: "kapsel", grund: "Sauerstoff" },
    { name: "Lösung", befehle: [regel("g3", 0.2, 0.215, 2 * STUNDE)], ende: "geschafft", gut: true },
    { name: "zu weit", befehle: [regel("g3", 0.17, 0.25)], ende: "geschafft", gut: false },
  ],
  licht: [
    { name: "tut nichts", befehle: [], ende: "kapsel", grund: "essen" },
    { name: "Falle: Becken ohne Kühlung", befehle: [bau("becken", "garten"), bau("becken", "garten"), bau("becken", "garten")], ende: "kapsel", grund: "Hitze" },
    { name: "Lösung", befehle: [bau("becken", "garten", TAG / 4), bau("becken", "garten", TAG / 4), bau("becken", "garten", TAG / 4), bau("tauscher", "garten", TAG / 4), bau("luefter", "garten", TAG / 4)], ende: "geschafft", gut: false },
    { name: "Lösung mit Kohlenstoffdioxid für die Algen", befehle: [bau("becken", "garten", TAG / 4), bau("becken", "garten", TAG / 4), bau("becken", "garten", TAG / 4), bau("tauscher", "garten", TAG / 4), bau("luefter", "garten", TAG / 4), { t: TAG / 4, art: "schalten", id: "g1", an: false }, { t: 5 * TAG, art: "schalten", id: "g1", an: true }], ende: "geschafft", gut: true },
  ],
  allein: [
    { name: "tut nichts", befehle: [], ende: "kapsel" },
    { name: "nur Luft", befehle: [bau("waescher", "technik"), bau("luefter", "klasse"), bau("elektrolyseur", "technik")], ende: "kapsel" },
    { name: "Lösung", befehle: [bau("sensor", "schlaf"), bau("waescher", "technik"), bau("luefter", "klasse"), bau("elektrolyseur", "technik"), bau("kalkofen", "technik"), bau("tauscher", "technik"),
      bau("becken", "garten"), bau("becken", "garten"), bau("becken", "garten"), bau("tauscher", "garten"), bau("luefter", "garten")], ende: "geschafft", gut: false },
    { name: "Lösung mit Kohlenstoffdioxid für die Algen", befehle: [bau("sensor", "schlaf"), bau("waescher", "technik"), bau("luefter", "klasse"), bau("elektrolyseur", "technik"), bau("kalkofen", "technik"), bau("tauscher", "technik"),
      bau("becken", "garten"), bau("becken", "garten"), bau("becken", "garten"), bau("tauscher", "garten"), bau("luefter", "garten"),
      ...[0.2, 5].map(t => ({ t: t * TAG, art: "schalten" as const, id: "g2", an: false })), ...[2.2, 7].map(t => ({ t: t * TAG, art: "schalten" as const, id: "g2", an: true }))], ende: "geschafft", gut: true },
  ],
};

/** Spielt die wachsende Station: Einmal je Stunde schaut `politik` hin und gibt Befehle. Alles wird mitgeschrieben. */
export type Politik = (z: Zustand, tu: (b: OhneZeit<Befehl>) => void) => void;
type OhneZeit<T> = T extends unknown ? Omit<T, "t"> : never;
export function spieleStation(politik: Politik, tage: number): { z: Zustand; befehle: Befehl[]; fehler: string[] } {
  const z = auftragNach("station").start(), liste: Befehl[] = [], fehler: string[] = [];
  while (z.t < tage * TAG && !z.ende && etappeVon(z)) {
    if (z.t % STUNDE === 0) politik(z, b => {
      const voll = { ...b, t: z.t } as Befehl, f = befehle(z, voll);
      if (f) fehler.push(`${(z.t / TAG).toFixed(1)} ${b.art}: ${f}`); else liste.push(voll);
    });
    weiter(z);
  }
  return { z, befehle: liste, fehler };
}

const da = (z: Zustand, g: GeraetArt, raum?: string) => z.geraete.filter(x => x.art === g && (!raum || x.raum === raum)).length
  + z.bau!.projekte.filter(p => p.art === "geraet" && p.geraet === g && (!raum || p.raum === raum)).length;
const raeume = (z: Zustand, a: RaumArt) => z.raeume.filter(r => r.art === a).length + z.bau!.projekte.filter(p => p.art === "raum" && p.raumart === a).length;
type Wunsch = [GeraetArt, string] | [RaumArt, number, number];
/** Baut in jeder Etappe der Reihe nach, was auf der Wunschliste steht; `wann` entscheidet, ob es schon so weit ist. */
const nachPlan = (plan: Record<string, Wunsch[]>, wann: (z: Zustand) => boolean = () => true): Politik => (z, tu) => {
  const e = etappeVon(z);
  if (!e || !wann(z)) return;
  const zaehl: Record<string, number> = {};
  for (const x of etappen().slice(0, z.bau!.etappe + 1).flatMap(y => plan[y.id] ?? [])) {
    if (x.length === 3) { const n = (zaehl[x[0]] = (zaehl[x[0]] ?? 0) + 1); if (raeume(z, x[0]) <= n - (["garten"].includes(x[0]) ? 1 : 0)) tu({ art: "anbauen", raumart: x[0], spalte: x[1], zeile: x[2] }); }
    else if (z.raeume.some(r => r.id === x[1])) { const k = x.join(), n = (zaehl[k] = (zaehl[k] ?? 0) + 1); if (da(z, x[0], x[1]) < n) tu({ art: "bauen", geraet: x[0], raum: x[1] }); }
  }
  // Zwei Schwellen mit Abstand, sobald man sie stellen darf.
  if (e.id === "regler") for (const g of z.geraete) if (g.art === "elektrolyseur" && g.aus! - g.ein! < 0.005) tu({ art: "regeln", id: g.id, ein: 0.2, aus: 0.212 });
  for (const g of z.geraete) if (!g.an && !g.defekt && celsius(z.raeume.find(r => r.id === g.raum)!.temperatur) < 27 && z.geraete.some(t => t.art === "tauscher" && t.raum === g.raum)) tu({ art: "schalten", id: g.id, an: true });
  if (z.geraete.some(g => g.defekt) && !z.bau!.teile.platine && !z.bau!.projekte.some(p => p.art === "vorrat") && !Object.values(z.bau!.baenke).some(b => b?.teil === "platine")) tu({ art: "vorrat", teil: "platine" });
  for (const g of z.geraete) if (g.defekt && z.bau!.teile.platine) tu({ art: "reparieren", id: g.id });
};
export const PLAN: Record<string, Wunsch[]> = {
  luft: [["waescher", "technik"], ["sensor", "schlaf"], ["luefter", "klasse"]],
  sauerstoff: [["turbine", "technik"], ["elektrolyseur", "klasse"]],
  platz: [["werkbank", "klasse"], ["schlaf", 0, 1], ["turbine", "klasse"], ["luefter", "schlaf"]],
  waerme: [["tauscher", "technik"], ["elektrolyseur", "technik"], ["tauscher", "klasse"], ["turbine", "schlaf"], ["waescher", "schlaf2"]],
  kalk: [["kalkofen", "technik"], ["klasse", 1, 1], ["luefter", "schlaf2"]],
  regler: [["turbine", "schlaf2"], ["technik", 2, 1]],
  garten: [["garten", 3, 0], ["tauscher", "garten1"], ["becken", "garten1"], ["becken", "garten1"], ["becken", "garten1"], ["luefter", "garten1"], ["garten", 3, 1], ["tauscher", "garten2"], ["becken", "garten2"], ["becken", "garten2"], ["becken", "garten2"], ["luefter", "garten2"]],
};
const verkehrt = Object.fromEntries(Object.entries(PLAN).map(([k, v]) => [k, [...v].reverse()]));

/** Spielt die Offene See bis zum Ende oder bis `tage`. */
export function spieleSee(politik: Politik, tage: number, saat = 1, stufe: Seegang = "rau"): { z: Zustand; lauf: Lauf; fehler: string[] } {
  const z = auftragNach("offen").start({ saat, stufe }), liste: Befehl[] = [], fehler: string[] = [];
  while (z.t < tage * TAG && !z.ende) {
    if (z.t % STUNDE === 0) politik(z, b => {
      const voll = { ...b, t: z.t } as Befehl, f = befehle(z, voll);
      if (f) fehler.push(`${(z.t / TAG).toFixed(1)} ${b.art}: ${f}`); else liste.push(voll);
    });
    weiter(z);
  }
  return { z, lauf: { auftrag: "offen", befehle: liste, t: z.t, saat, stufe }, fehler };
}
interface Stil { themen: string[]; wunsch: Wunsch[]; /** Höchstens so viele Vorhaben zugleich */ zugleich?: number; leute?: number; antwort?: Record<string, string[]> }
const ANTWORT: Record<string, string[]> = { schiffbruch: ["vorrat", "signal"], wrack: ["metall"], fieber: ["trennen"], riss: ["platte", "stahl", "kalt"], algenpest: ["sorten"], messreihe: ["messen"], tausch: ["nein"], mail: ["fragen"], vertrag: ["nein"] };
/** Ein Mensch mit Plan: baut der Reihe nach, bestellt nach Bedarf, forscht an einem Weg. */
export const seemann = (stil: Stil): Politik => (z, tu) => {
  const b = z.bau!, s = z.see!, kg = (x: "Nahrung" | "CaOH2" | "H2O") => z.lager[x] * molmasse(x);
  if (s.frage) {
    const f = funkspruch(s.frage.id);
    for (const w of [...(stil.antwort?.[f.id] ?? []), ...ANTWORT[f.id]]) { const a = f.antworten.find(x => x.id === w)!; if (!a.geht || a.geht(z)) { tu({ art: "antworten", wahl: w }); break; } }
  }
  for (const id of stil.themen) if (bereit(z, id)) tu({ art: "verstanden", thema: id });
  if (!b.forschung.thema) { const id = stil.themen.find(x => waehlbar(z, x)); if (id) tu({ art: "forschen", thema: id }); }
  // Bestellen am Tag vor dem Boot: erst Essen, Kalk und Wasser für zehn Tage, dann Rohstoffe.
  if (Math.abs(naechstesBoot(z) - z.t - 12 * STUNDE) < 1) {
    const n = z.crew.length, platz = laderaum(z), k: Record<string, number> = {};
    const fehlt = { essen: Math.ceil((n * 0.57 * 13 - kg("Nahrung")) / 10), kalk: z.geraete.some(g => g.art === "kalkofen" && !g.defekt) ? (kg("CaOH2") < 15 ? 1 : 0) : Math.ceil((n * 1.7 * 9 - kg("CaOH2")) / 12), wasser: Math.ceil((60 - kg("H2O")) / 25) };
    let rest = platz;
    for (const [w, x] of Object.entries(fehlt)) { k[w] = Math.min(rest, Math.max(0, x)); rest -= k[w]; }
    for (let i = 0; i < rest; i++) { const r = (["metall", "kupfer", "sand"] as const).map(x => [x, (b.roh[x] + (k[x] ?? 0) * (x === "kupfer" ? 6 : 12)) / (x === "kupfer" ? 0.45 : x === "sand" ? 0.6 : 1)] as const).sort((p, q) => p[1] - q[1])[0][0]; k[r] = (k[r] ?? 0) + 1; }
    tu({ art: "bestellen", kisten: k, einladen: n < (stil.leute ?? 3) });
  }
  const zaehl: Record<string, number> = {};
  // Wird es warm oder ist warmes Wasser angesagt, kommt zuerst ein Wärmetauscher in den heißesten Raum.
  const heiss = [...z.raeume].filter(r => !da(z, "tauscher", r.id)).sort((p, q) => q.temperatur - p.temperatur)[0];
  if (stil.zugleich !== 1 && heiss && (celsius(heiss.temperatur) > 27 || (wetterbericht(z).some(w => (w.kuehlung ?? 1) < 1) && celsius(heiss.temperatur) > 22)) && !b.projekte.some(p => p.art === "geraet" && p.geraet === "tauscher")) {
    tu({ art: "bauen", geraet: "tauscher", raum: heiss.id });
    tu({ art: "vorziehen", id: b.projekte.at(-1)!.id });
  }
  for (const x of stil.wunsch) {
    if (b.projekte.length >= (stil.zugleich ?? 3)) break;
    if (x.length === 3) { const n = (zaehl[x[0]] = (zaehl[x[0]] ?? 0) + 1); if (raeume(z, x[0]) <= n - (x[0] === "garten" ? 1 : 0)) tu({ art: "anbauen", raumart: x[0], spalte: x[1], zeile: x[2] }); }
    else if (z.raeume.some(r => r.id === x[1]) && geraeteIn(z).includes(x[0])) { const key = x.join(), n = (zaehl[key] = (zaehl[key] ?? 0) + 1); if (da(z, x[0], x[1]) < n) tu({ art: "bauen", geraet: x[0], raum: x[1] }); }
  }
  for (const g of z.geraete) if (g.art === "elektrolyseur" && g.aus! - g.ein! < 0.005) tu({ art: "regeln", id: g.id, ein: 0.2, aus: 0.212 });
  // Strom sparen: Die Lampen der Algen sind der größte Verbraucher.
  const akku = z.strom.akku / z.strom.akkuMax;
  for (const g of z.geraete) if (g.art === "becken") { const an = g.an ? akku > 0.35 : akku > 0.8; if (an !== g.an) tu({ art: "schalten", id: g.id, an }); }
  const kaputt = z.geraete.filter(g => g.defekt || g.klappert), vorrat = stil.zugleich === 1 ? 0 : 1;
  if ((b.teile.platine ?? 0) < (z.geraete.some(g => g.defekt) ? 1 : vorrat) && z.t > 4 * TAG && !b.projekte.some(p => p.art === "vorrat") && !Object.values(b.baenke).some(x => x?.teil === "platine")) { tu({ art: "vorrat", teil: "platine" }); if (kaputt.length) tu({ art: "vorziehen", id: b.projekte.at(-1)!.id }); }
  // Der Kalkofen heizt kräftig: Wird es zu warm, macht er Pause.
  for (const g of z.geraete) if (g.art === "kalkofen" && !g.defekt) { const t = celsius(z.raeume.find(r => r.id === g.raum)!.temperatur), an = g.an ? t < 29 : t < 25; if (an !== g.an) tu({ art: "schalten", id: g.id, an }); }
  const platine = b.projekte.findIndex(p => p.art === "vorrat" && p.teil === "platine");
  if (kaputt.length && vorrat && platine > 0) tu({ art: "vorziehen", id: b.projekte[platine].id });
  const wichtig = (g: Geraet) => ["waescher", "elektrolyseur", "sabatier", "kalkofen", "turbine", "tauscher", "becken"].indexOf(g.art) + (g.defekt ? 0 : 20);
  for (const g of kaputt.sort((p, q) => wichtig(p) - wichtig(q))) if (b.teile.platine && (g.defekt || vorrat)) tu({ art: "reparieren", id: g.id });
};
const ANFANG: Wunsch[] = [["waescher", "technik"], ["sensor", "schlaf"], ["luefter", "klasse"], ["turbine", "technik"], ["elektrolyseur", "klasse"]];
export const SEE: Record<string, Politik> = {
  /** Kalk im Kreis, Algen, Akkus: viel Strom aus der Strömung. */
  algen: seemann({ themen: ["rotblau", "stromspeicher", "werkzeug", "tiefenwaerme", "meerwasser"], wunsch: [...ANFANG, ["kalkofen", "technik"], ["turbine", "klasse"], ["turbine", "schlaf"], ["luefter", "schlaf"], ["garten", 3, 0], ["tauscher", "garten1"], ["becken", "garten1"], ["luefter", "garten1"], ["turbine", "garten1"], ["akkubank", "schlaf"], ["becken", "garten1"], ["tauscher", "technik"], ["akkubank", "schlaf"], ["becken", "garten1"], ["thermo", "technik"], ["entsalzer", "technik"], ["technik", 2, 1], ["turbine", "technik2"], ["akkubank", "technik2"], ["thermo", "technik2"], ["garten", 3, 1], ["tauscher", "garten2"], ["becken", "garten2"], ["turbine", "garten2"], ["becken", "garten2"]] }),
  /** Ohne Kalk: Wasserstoff auffangen, Sabatier-Reaktor und Brennstoffzelle. */
  wasserstoff: seemann({ themen: ["wasserstoff", "sabatier", "tiefenwaerme", "rotblau", "werkzeug"], wunsch: [...ANFANG, ["turbine", "klasse"], ["h2tank", "technik"], ["luefter", "schlaf"], ["sabatier", "klasse"], ["brennstoffzelle", "schlaf"], ["turbine", "schlaf"], ["h2tank", "klasse"], ["tauscher", "technik"], ["kalkofen", "technik"], ["thermo", "technik"], ["garten", 3, 0], ["tauscher", "garten1"], ["luefter", "garten1"], ["turbine", "garten1"], ["becken", "garten1"], ["becken", "garten1"], ["technik", 2, 1], ["thermo", "technik2"], ["turbine", "technik2"], ["becken", "garten1"]] }),
  /** Viele Hände: lädt alle ein und baut schnell. */
  gross: seemann({ leute: 8, zugleich: 4, antwort: { schiffbruch: ["auf"] }, themen: ["werkzeug", "tiefenwaerme", "stromspeicher", "rotblau"], wunsch: [...ANFANG, ["kalkofen", "technik"], ["turbine", "klasse"], ["werkbank", "klasse"], ["schlaf", 0, 1], ["turbine", "schlaf"], ["luefter", "schlaf"], ["tauscher", "technik"], ["elektrolyseur", "technik"], ["waescher", "schlaf2"], ["luefter", "schlaf2"], ["turbine", "schlaf2"], ["thermo", "technik"], ["garten", 3, 0], ["tauscher", "garten1"], ["luefter", "garten1"], ["becken", "garten1"], ["becken", "garten1"], ["becken", "garten1"], ["akkubank", "klasse"], ["turbine", "garten1"]] }),
  /** Baut nur das Nötigste und sorgt nicht vor. */
  sorglos: seemann({ zugleich: 1, themen: [], wunsch: ANFANG }),
  "tut nichts": () => {},
};
export const STATION: Record<string, Politik> = {
  vorausschauend: nachPlan(PLAN),
  /** Wartet in jeder Etappe zwei Tage, bevor etwas geschieht. */
  gemuetlich: (() => { let e = -1, seit = 0; return nachPlan(PLAN, z => { if (z.bau!.etappe !== e) { e = z.bau!.etappe; seit = z.t; } return z.t - seit >= 2 * TAG; }); })(),
  /** Baut das Richtige, aber in der falschen Reihenfolge. */
  verkehrt: nachPlan(verkehrt),
  "tut nichts": () => {},
};
