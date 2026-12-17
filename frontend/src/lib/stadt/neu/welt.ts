/**
 * Neuer Aufbau (Prototyp): Bauen, Stadtwachstum, Wirtschaft. Reine Spiellogik ohne Oberfläche.
 * Der Spieler setzt nur wichtige Gebäude und Betriebe; Häuser und Straßen entstehen um sie herum.
 */
import { neigungBei, type Gelaende } from "@/lib/gelaende/gelaende";
import { waldMaske } from "@/lib/gelaende/wald";
import { bau, BAUTEN, DOMBAU, ERWERB, LAGER_MAX, PYRAMIDE, RAENGE, STAENDE, START_LAGER, START_TALER, TAKT, WAREN, ZUKAUF, ZUZUG, type BauArt, type Dienst, type Ware } from "./regeln";
import { strassenPlan, teileParzellen, type Kasten, type Parzelle } from "./viertel";

export interface Gebaeude extends Kasten { id: number; art: BauArt; guete: number; /** nur Dom: Baufortschritt 0 … 1 */ fort?: number }
export interface Haus { stand: number; ew: number; zufrieden: number; mangel: number; fehlt: string[] }

export interface Welt {
  g: Gelaende;
  seed: number;
  /** freies Bauen: alles sofort und umsonst, Waren und Siedler gehen nie aus — die Dienste zählen weiter */
  sandkasten: boolean;
  taler: number;
  lager: Record<Ware, number>;
  bauten: Gebaeude[];
  /** Häuser je Parzellen-Kennung */
  haeuser: Map<number, Haus>;
  /** vom Bauen verdrängte Bewohner, die sofort neu untergebracht werden */
  obdachlos: Haus[];
  frei: Set<BauArt>;
  tick: number;
  naechste: number;
  /** erreichter Rang (Index in RAENGE, -1 = keiner) */
  rang: number;
  /** Leute wollen kommen, aber keine Parzelle in Reichweite eines Markts ist frei */
  keinBauland: boolean;
  /** neue Siedler bleiben aus, weil der Fisch nicht für mehr Leute reicht — das muss die Oberfläche sagen */
  nahrungKnapp: boolean;
  /** zuletzt erfüllter Anteil je Ware (geglättet) */
  versorgung: Record<Ware, number>;
  ereignisse: { t: number; was: string }[];
  // abgeleitet
  plan: Uint8Array | null;
  /** Gründungsstelle: von hier geht der Straßenplan aus (bleibt, auch wenn der erste Markt abgerissen wird) */
  planAb: [number, number] | null;
  strasse: Uint8Array;
  parzellen: Parzelle[];
  nachId: Map<number, Parzelle>;
  /** Weg vom Markt je Straßenfeld (Felder), -1 = nicht erreichbar */
  weg: Int32Array;
  erreicht: Map<Dienst, Uint8Array>;
}

// ------------------------------------------------------------------ Gelände

/** größtes zusammenhängendes Bauland, ab dem sich eine Stadt lohnt (Felder) */
export const BAULAND_MIN = 12000;

interface Land { flach: Uint8Array; /** Felder in einem genügend großen Stück trockenen Baulands */ weit: Uint8Array; groesste: number; grenze: number }
const laender = new WeakMap<Gelaende, Land>();

/** wo man bauen kann; in engem Hügelland darf es etwas steiler sein */
export function bauland(g: Gelaende): Land {
  let l = laender.get(g);
  if (l) return l;
  const n = g.n, steil = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) steil[j * n + i] = g.wasser[j * n + i] ? 999 : neigungBei(g, (i + 0.5) * g.zelle, (j + 0.5) * g.zelle);
  const messen = (grenze: number): Land => {
    const flach = new Uint8Array(n * n), weit = new Uint8Array(n * n), gesehen = new Uint8Array(n * n), q = new Int32Array(n * n);
    for (let k = 0; k < n * n; k++) if (steil[k] < grenze) flach[k] = 1;
    let groesste = 0;
    for (let start = 0; start < n * n; start++) {
      if (!flach[start] || g.aue[start] || gesehen[start]) continue;
      let von = 0, bis = 0;
      q[bis++] = start; gesehen[start] = 1;
      while (von < bis) {
        const k = q[von++], x = k % n;
        for (const nb of [x > 0 ? k - 1 : -1, x < n - 1 ? k + 1 : -1, k - n, k + n]) if (nb >= 0 && nb < n * n && flach[nb] && !g.aue[nb] && !gesehen[nb]) { gesehen[nb] = 1; q[bis++] = nb; }
      }
      if (bis >= BAULAND_MIN) for (let z = 0; z < bis; z++) weit[q[z]] = 1;
      groesste = Math.max(groesste, bis);
    }
    return { flach, weit, groesste, grenze };
  };
  l = messen(25);
  if (l.groesste < 40000) l = messen(32);
  laender.set(g, l);
  return l;
}
const flach = (g: Gelaende) => bauland(g).flach;

/** was es auf der ganzen Karte gar nicht gibt, geht behelfsweise überall (Fischteich, Lehmkuhle, …) */
const vorhanden = new WeakMap<Gelaende, Record<string, boolean>>();
function gibtEs(g: Gelaende, lage: "ufer" | "hang" | "wald"): boolean {
  let v = vorhanden.get(g);
  if (!v) {
    let ufer = false, hang = false, waldDa = 0;
    for (let k = 0; k < g.n * g.n; k++) if (g.wasser[k]) { ufer = true; break; }
    const m = wald(g);
    for (let k = 0; k < g.n * g.n; k += 7) {
      if (m[k] > 0.3) waldDa++;
      if (!hang && neigungBei(g, (k % g.n + 0.5) * g.zelle, (Math.floor(k / g.n) + 0.5) * g.zelle) > 10) hang = true;
    }
    vorhanden.set(g, v = { ufer, hang, wald: waldDa > 200 });
  }
  return v[lage];
}
/** Behelf: ohne passendes Gelände arbeitet der Betrieb überall, aber nur mit dieser Güte */
export const BEHELF = 0.6;
const waelder = new WeakMap<Gelaende, Float32Array>();
const wald = (g: Gelaende) => { let m = waelder.get(g); if (!m) waelder.set(g, m = waldMaske(g)); return m; };

const um = (g: Gelaende, b: Kasten, r: number, f: (k: number) => void) => {
  for (let y = b.j - r; y < b.j + b.h + r; y++) for (let x = b.i - r; x < b.i + b.w + r; x++) if (x >= 0 && y >= 0 && x < g.n && y < g.n) f(y * g.n + x);
};

/** wie gut die Lage zum Betrieb passt (0 = geht nicht) */
export function guete(g: Gelaende, art: BauArt, b: Kasten): number {
  const lage = bau(art).lage;
  if (!lage) return 1;
  if (!gibtEs(g, lage === "lehm" ? "ufer" : lage)) return BEHELF;
  if (lage === "wald") { let n = 0, z = 0; um(g, b, 7, k => { z++; if (wald(g)[k] > 0.3) n++; }); return n / z < 0.08 ? 0 : Math.min(1, 0.4 + n / z * 2); }
  if (lage === "ufer") { let nass = false; um(g, b, 3, k => { if (g.wasser[k]) nass = true; }); return nass ? 1 : 0; }
  if (lage === "lehm") { const d = g.abstandWasser[b.j * g.n + b.i]; return d < 200 ? 1 : d < 500 ? 0.6 : 0; }
  let steil = 0;
  um(g, b, 14, k => { if ((k % 5) === 0) steil = Math.max(steil, neigungBei(g, (k % g.n + 0.5) * g.zelle, (Math.floor(k / g.n) + 0.5) * g.zelle)); });
  return steil > 14 ? 1 : steil > 8 ? 0.6 : 0;
}

// ------------------------------------------------------------------ Aufbau der abgeleiteten Daten

const nullVorrat = () => Object.fromEntries(Object.keys(WAREN).map(w => [w, 0])) as Record<Ware, number>;

export function neueWelt(g: Gelaende, seed: number, sandkasten = false): Welt {
  const w: Welt = {
    g, seed, sandkasten, taler: START_TALER, lager: { ...nullVorrat(), ...START_LAGER }, bauten: [], haeuser: new Map(), obdachlos: [],
    frei: new Set(), tick: 0, naechste: 1, rang: -1, keinBauland: false, nahrungKnapp: false, versorgung: Object.fromEntries(Object.keys(WAREN).map(x => [x, 1])) as Record<Ware, number>,
    ereignisse: [], plan: null, planAb: null, strasse: new Uint8Array(g.n * g.n), parzellen: [], nachId: new Map(), weg: new Int32Array(g.n * g.n), erreicht: new Map(),
  };
  // im Sandkasten ist alles von Anfang an frei, ohne Meldungen
  if (sandkasten) { for (const art of Object.keys(BAUTEN) as BauArt[]) w.frei.add(art); fuelle(w); }
  freischalten(w);
  return w;
}

function fuelle(w: Welt) {
  w.taler = START_TALER;
  for (const x of Object.keys(WAREN) as Ware[]) { w.lager[x] = LAGER_MAX; w.versorgung[x] = 1; }
}

const PLAN_RADIUS = 130;

/** nach jedem Bauen oder Abreißen: Straßenplan, Parzellen, Wege und Einzugsbereiche neu; Häuser wandern mit */
export function neuOrdnen(w: Welt) {
  const g = w.g, n = g.n, markt = w.bauten.find(b => b.art === "markt");
  const belegt = new Uint8Array(n * n);
  for (const b of w.bauten) um(g, b, 0, k => { belegt[k] = 1; });
  const strasse = new Uint8Array(n * n);
  if (w.plan) for (let k = 0; k < n * n; k++) if (w.plan[k] && !belegt[k] && flach(g)[k]) strasse[k] = 1;
  // jedes Gebäude hat einen Ring aus Straßen: so kann ein Neubau nie das Wegenetz zerschneiden
  for (const b of w.bauten) if (!bau(b.art).draussen) um(g, b, 1, k => { if (!belegt[k] && !g.wasser[k]) strasse[k] = 1; });
  w.strasse = strasse;

  const alt = w.parzellen, alteHaeuser = w.haeuser;
  w.parzellen = w.plan ? teileParzellen(n, strasse, k => !belegt[k] && flach(g)[k] === 1 && !g.aue[k] && g.abstandWasser[k] >= 8 && inPlan(w, k)) : [];
  w.nachId = new Map(w.parzellen.map(p => [p.id, p]));
  // Häuser bleiben auf ihrer Parzelle; wurde sie überbaut, ziehen die Leute in die neue Parzelle mit den meisten
  // gemeinsamen Feldern oder sofort an den Stadtrand
  const vonFeld = new Map<number, number>();
  for (const p of w.parzellen) for (const k of p.felder) vonFeld.set(k, p.id);
  w.haeuser = new Map();
  for (const a of alt) {
    const h = alteHaeuser.get(a.id);
    if (!h) continue;
    const treffer = new Map<number, number>();
    for (const k of a.felder) { const id = vonFeld.get(k); if (id !== undefined && !w.haeuser.has(id)) treffer.set(id, (treffer.get(id) ?? 0) + 1); }
    const ziel = [...treffer].sort((x, y) => y[1] - x[1])[0];
    if (ziel && ziel[1] >= a.felder.length / 3) w.haeuser.set(ziel[0], h);
    else w.obdachlos.push(h);
  }
  wege(w, markt);
  einzug(w);
  unterbringen(w);
}

function inPlan(w: Welt, k: number) {
  const [i, j] = w.planAb!, n = w.g.n;
  return ((k % n) - i - 1) ** 2 + (Math.floor(k / n) - j - 1) ** 2 <= (PLAN_RADIUS - 2) ** 2;
}

/** Breitensuche auf den Straßen; liefert Entfernung je Feld (-1 = unerreichbar) */
function breite(w: Welt, starts: number[], grenze = Infinity): Int32Array {
  const n = w.g.n, d = new Int32Array(n * n).fill(-1), schlange: number[] = [];
  for (const k of starts) if (d[k] < 0) { d[k] = 0; schlange.push(k); }
  for (let q = 0; q < schlange.length; q++) {
    const k = schlange[q], x = k % n;
    if (d[k] >= grenze) continue;
    for (const nb of [x > 0 ? k - 1 : -1, x < n - 1 ? k + 1 : -1, k - n, k + n]) if (nb >= 0 && nb < n * n && d[nb] < 0 && w.strasse[nb]) { d[nb] = d[k] + 1; schlange.push(nb); }
  }
  return d;
}

const ring = (w: Welt, b: Kasten) => { const aus: number[] = []; um(w.g, b, 1, k => { if (w.strasse[k]) aus.push(k); }); return aus; };

function wege(w: Welt, markt?: Gebaeude) {
  w.weg = markt ? breite(w, ring(w, markt)) : new Int32Array(w.g.n * w.g.n).fill(-1);
}

function einzug(w: Welt) {
  w.erreicht = new Map();
  for (const b of w.bauten) for (const d of bau(b.art).dienst ?? []) {
    let r = w.erreicht.get(d.gut);
    if (!r) w.erreicht.set(d.gut, r = new Uint8Array(w.g.n * w.g.n));
    const dist = breite(w, ring(w, b), d.radius);
    for (let k = 0; k < dist.length; k++) if (dist[k] >= 0) r[k] = 1;
  }
}

export const hatDienst = (w: Welt, p: Parzelle, d: Dienst) => p.front.some(k => w.erreicht.get(d)?.[k]);

/** Straßenfelder, die ein Dienstgebäude an dieser Stelle erreichen würde (für die Vorschau beim Bauen) */
export function reichweite(w: Welt, b: Kasten, radius: number): Uint8Array {
  const starts: number[] = [];
  um(w.g, b, 2, k => { if (w.strasse[k]) starts.push(k); });
  const d = breite(w, starts, radius), aus = new Uint8Array(d.length);
  for (let k = 0; k < d.length; k++) if (d[k] >= 0) aus[k] = 1;
  return aus;
}

// ------------------------------------------------------------------ Bauen

export interface Pruefung { ok: boolean; grund?: string; guete: number; taler: number; zukauf: number; verdraengt: number }

export function pruefe(w: Welt, art: BauArt, i: number, j: number): Pruefung {
  const g = w.g, a = bau(art), k0: Kasten = { i, j, w: a.w, h: a.h };
  let zukauf = 0;
  for (const [ware, x] of Object.entries(a.stoffe) as [Ware, number][]) zukauf += Math.max(0, x - w.lager[ware]) * WAREN[ware].preis * ZUKAUF;
  if (w.sandkasten) zukauf = 0;
  const aus: Pruefung = { ok: false, guete: 0, taler: w.sandkasten ? 0 : a.taler + Math.ceil(zukauf), zukauf: Math.ceil(zukauf), verdraengt: 0 };
  if (!w.frei.has(art)) return { ...aus, grund: "noch nicht freigeschaltet" };
  if (art !== "markt" && !w.bauten.some(b => b.art === "markt")) return { ...aus, grund: "erst der Marktplatz" };
  if (i < 2 || j < 2 || i + a.w >= g.n - 2 || j + a.h >= g.n - 2) return { ...aus, grund: "zu nah am Kartenrand" };
  const e = flach(g);
  for (let y = j; y < j + a.h; y++) for (let x = i; x < i + a.w; x++) if (!e[y * g.n + x]) return { ...aus, grund: g.wasser[y * g.n + x] ? "im Wasser" : "zu steil" };
  // zwischen zwei Gebäuden bleibt Platz für die Straße
  if (w.bauten.some(b => i < b.i + b.w + 1 && i + a.w + 1 > b.i && j < b.j + b.h + 1 && j + a.h + 1 > b.j)) return { ...aus, grund: "hier steht schon etwas" };
  // wo keine Häuser wachsen dürfen, stehen auch keine Stadtgebäude: sonst bleiben leere Straßenschleifen
  if (!a.draussen) { let nass = false; um(g, k0, 0, k => { if (g.aue[k]) nass = true; }); if (nass) return { ...aus, grund: "Überschwemmungsgebiet" }; }
  if (art === "markt" && !bauland(g).weit[(j + 2) * g.n + i + 2]) return { ...aus, grund: "ringsum zu wenig Bauland" };
  const q = guete(g, art, k0);
  if (art !== "markt" && !a.draussen) { let nah = false; um(g, k0, 4, k => { if (w.weg[k] >= 0) nah = true; }); if (!nah) return { ...aus, grund: "kein Weg vom Markt" }; }
  if (!q) return { ...aus, grund: { wald: "kein Wald in der Nähe", ufer: "braucht das Ufer", hang: "braucht einen Hang", lehm: "Lehm gibt es nur nahe am Wasser" }[a.lage!] };
  if (w.taler < aus.taler) return { ...aus, guete: q, grund: `zu teuer (${aus.taler} Taler)` };
  let verdraengt = 0;
  for (const p of w.parzellen) { const h = w.haeuser.get(p.id); if (h && p.felder.some(k => { const x = k % g.n, y = Math.floor(k / g.n); return x >= i - 1 && x <= i + a.w && y >= j - 1 && y <= j + a.h; })) verdraengt += h.ew; }
  return { ...aus, ok: true, guete: q, verdraengt };
}

export function baue(w: Welt, art: BauArt, i: number, j: number): Gebaeude | null {
  const pr = pruefe(w, art, i, j);
  if (!pr.ok) return null;
  const a = bau(art);
  w.taler -= pr.taler;
  if (!w.sandkasten) for (const [ware, x] of Object.entries(a.stoffe) as [Ware, number][]) w.lager[ware] = Math.max(0, w.lager[ware] - x);
  const neu: Gebaeude = { id: w.naechste++, art, i, j, w: a.w, h: a.h, guete: pr.guete };
  w.bauten.push(neu);
  if (art === "markt" && !w.plan) legePlan(w, i - 1, j - 1);
  neuOrdnen(w);
  return neu;
}

export function legePlan(w: Welt, i: number, j: number) {
  w.planAb = [i, j];
  w.plan = strassenPlan(w.g.n, w.seed, i, j, PLAN_RADIUS);
}

/** der letzte Marktplatz bleibt stehen, sonst gäbe es keine Wege mehr */
export const abreissbar = (w: Welt, b: Gebaeude) => b.art !== "markt" || w.bauten.filter(x => x.art === "markt").length > 1;

export function reisseAb(w: Welt, id: number): boolean {
  const b = w.bauten.find(x => x.id === id);
  if (!b || !abreissbar(w, b)) return false;
  w.bauten = w.bauten.filter(x => x.id !== id);
  w.taler += bau(b.art).taler * 0.25;
  neuOrdnen(w);
  return true;
}

// ------------------------------------------------------------------ Wachstum

/** freie Parzellen in Wachstumsreihenfolge: nah am Markt und zwischen Nachbarn zuerst (kompakt, ohne Löcher) */
function freiePlaetze(w: Welt, anzahl: number): Parzelle[] {
  const n = w.g.n, besetzt = new Uint8Array(n * n);
  for (const id of w.haeuser.keys()) for (const k of w.nachId.get(id)!.felder) besetzt[k] = 1;
  // auch Gebäude zählen als Nachbarn: die Häuser schließen die Lücken um sie herum
  for (const b of w.bauten) if (!bau(b.art).draussen) um(w.g, b, 0, k => { besetzt[k] = 1; });
  const markt = w.erreicht.get("markt");
  const aus: { p: Parzelle; wert: number }[] = [];
  for (const p of w.parzellen) {
    if (w.haeuser.has(p.id) || !p.front.some(k => markt?.[k])) continue;
    let dist = Infinity;
    for (const k of p.front) if (w.weg[k] >= 0 && w.weg[k] < dist) dist = w.weg[k];
    if (!Number.isFinite(dist)) continue;
    let um2 = 0;
    for (const k of p.felder) for (const nb of [k - 1, k + 1, k - n, k + n, k - 2 * n, k + 2 * n, k - 2, k + 2]) if (besetzt[nb]) um2++;
    aus.push({ p, wert: dist - Math.min(12, um2) * 1.2 });
  }
  aus.sort((a, b) => a.wert - b.wert);
  return aus.slice(0, anzahl).map(x => x.p);
}

function unterbringen(w: Welt) {
  if (!w.obdachlos.length) return;
  for (const p of freiePlaetze(w, w.obdachlos.length)) w.haeuser.set(p.id, w.obdachlos.shift()!);
}

// ------------------------------------------------------------------ Kennzahlen

export function bewohner(w: Welt): number[] {
  const aus = STAENDE.map(() => 0);
  for (const h of w.haeuser.values()) aus[h.stand] += h.ew;
  return aus;
}

/** Stellen besetzen: erst der eigene Stand, höhere Stände helfen aus */
export function besetzung(w: Welt, ew = bewohner(w)) {
  const kraft = ew.map(x => x * ERWERB), quote = new Map<number, number>();
  let stellen = 0, offen = 0;
  // Essen geht vor: sonst kann ein neuer Fischer in einer verbauten Stadt leer bleiben und niemand zieht mehr zu
  const reihe = [...w.bauten].sort((a, b) => Number("fisch" in (bau(b.art).aus ?? {})) - Number("fisch" in (bau(a.art).aus ?? {})));
  for (const stand of [3, 2, 1, 0]) for (const b of reihe) {
    const a = bau(b.art).arbeit;
    if (!a || a.stand !== stand) continue;
    let rest = a.n;
    for (let s = stand; s < kraft.length && rest > 0; s++) { const x = Math.min(rest, kraft[s]); kraft[s] -= x; rest -= x; }
    stellen += a.n; offen += rest;
    quote.set(b.id, 1 - rest / a.n);
  }
  return { quote, stellen, offen, kraft };
}

/** Verbrauch je Ware und Schritt */
export function bedarf(ew: number[]): Record<Ware, number> {
  const aus = nullVorrat();
  STAENDE.forEach((s, k) => { for (const [ware, x] of Object.entries(s.waren) as [Ware, number][]) aus[ware] += ew[k] * x / 100; });
  return aus;
}

function freischalten(w: Welt, ew = bewohner(w)) {
  for (const art of Object.keys(BAUTEN) as BauArt[]) {
    const ab = bau(art).ab;
    if (w.frei.has(art) || (ab && ew[ab.stand] < ab.ew)) continue;
    w.frei.add(art);
    if (ab) w.ereignisse.push({ t: w.tick, was: `frei: ${bau(art).name}` });
  }
}

/** die nächsten Freischaltungen — das ist das Ziel, das die Oberfläche immer zeigt */
export function naechsteZiele(w: Welt) {
  const ew = bewohner(w);
  const offen = (Object.keys(BAUTEN) as BauArt[]).filter(a => !w.frei.has(a)).map(a => ({ art: a, ab: bau(a).ab!, hat: ew[bau(a).ab!.stand] }));
  if (!offen.length) return [];
  const erster = offen.sort((a, b) => a.ab.stand - b.ab.stand || a.ab.ew - b.ab.ew)[0];
  return offen.filter(x => x.ab.stand === erster.ab.stand && x.ab.ew === erster.ab.ew);
}

// ------------------------------------------------------------------ ein Schritt

export function schritt(w: Welt) {
  w.tick++;
  if (w.sandkasten) fuelle(w);
  const ew = bewohner(w), bes = besetzung(w, ew);
  // Erzeugung (Rohstoffe stehen in der Liste vor den Verarbeitern)
  const reihe = Object.keys(BAUTEN);
  for (const b of [...w.bauten].sort((a, c) => reihe.indexOf(a.art) - reihe.indexOf(c.art))) {
    const a = bau(b.art);
    if (!a.aus) continue;
    let kraft = (bes.quote.get(b.id) ?? 1) * b.guete;
    // bei vollem Lager ruht der Betrieb
    if ((Object.keys(a.aus) as Ware[]).every(x => w.lager[x] >= LAGER_MAX)) continue;
    for (const [ware, x] of Object.entries(a.ein ?? {}) as [Ware, number][]) kraft = Math.min(kraft, w.lager[ware] / x);
    for (const [ware, x] of Object.entries(a.ein ?? {}) as [Ware, number][]) w.lager[ware] -= x * kraft;
    for (const [ware, x] of Object.entries(a.aus) as [Ware, number][]) w.lager[ware] = Math.min(LAGER_MAX, w.lager[ware] + x * kraft);
  }
  for (const b of w.bauten) {
    if (b.art !== "dom" || (b.fort ?? 0) >= 1) continue;
    const teile = Object.entries(DOMBAU.rate) as [Ware, number][];
    // der Bau braucht alle drei Stoffe zugleich
    const anteil = Math.min(1, w.taler / DOMBAU.lohn, ...teile.map(([ware, x]) => w.lager[ware] / x));
    if (anteil <= 0) continue;
    for (const [ware, x] of teile) w.lager[ware] -= x * anteil;
    w.taler -= DOMBAU.lohn * anteil;
    const vorher = b.fort ?? 0;
    b.fort = Math.min(1, vorher + anteil * DOMBAU.rate.ziegel! / DOMBAU.gesamt.ziegel!);
    DOMBAU.abschnitte.forEach((was, k) => { const bei = (k + 1) / DOMBAU.abschnitte.length; if (vorher < bei && b.fort! >= bei) w.ereignisse.push({ t: w.tick, was }); });
  }
  // Verbrauch
  const will = bedarf(ew);
  for (const ware of Object.keys(will) as Ware[]) {
    if (!will[ware]) continue;
    const bekommt = Math.min(will[ware], w.lager[ware]);
    w.lager[ware] -= bekommt;
    w.versorgung[ware] = w.versorgung[ware] * 0.9 + (bekommt / will[ware]) * 0.1;
  }
  // Häuser
  let steuern = 0;
  for (const [id, h] of w.haeuser) {
    const p = w.nachId.get(id)!, s = STAENDE[h.stand];
    const fehlt: string[] = [];
    let summe = 0, z = 0;
    for (const d of s.dienste) { z++; if (hatDienst(w, p, d)) summe++; else fehlt.push(d); }
    for (const ware of Object.keys(s.waren) as Ware[]) { z++; const v = w.versorgung[ware]; summe += v; if (v < 0.8) fehlt.push(ware); }
    h.zufrieden = summe / z;
    h.fehlt = fehlt;
    h.mangel = h.zufrieden < 0.55 ? h.mangel + 1 : 0;
    const ziel = Math.round(s.plaetze * (0.35 + 0.65 * h.zufrieden));
    if (w.tick % TAKT.einzug === 0) h.ew += Math.sign(ziel - h.ew);
    steuern += h.ew * s.steuer * h.zufrieden;
    if (h.mangel > 90 && h.stand > 0) { h.stand--; h.mangel = 0; h.ew = Math.min(h.ew, STAENDE[h.stand].plaetze); }
  }
  if (w.tick % TAKT.aufstieg === 0) aufsteigen(w, bes);
  // Zuzug: die Stadt wächst mit ihren Arbeitsplätzen
  if (w.tick % TAKT.haus === 0 && w.plan) {
    unterbringen(w);
    const fang = w.bauten.reduce((a, b) => a + (bau(b.art).aus?.fisch ?? 0) * b.guete, 0);
    const oben = ew.reduce((a, x, k) => a + (k ? x * (STAENDE[k].waren.fisch ?? 0) / 100 : 0), 0);
    const satt = Math.max(ZUZUG.ohneFischer, Math.max(0, fang * ZUZUG.nahrung - oben) / STAENDE[0].waren.fisch! * 100);
    const wollen = w.sandkasten ? Infinity : Math.min(satt, ZUZUG.sockel + bes.stellen * ZUZUG.jeStelle + ew.reduce((a, x, k) => a + x * ZUZUG.jeOberem[k], 0));
    const hungrig = ew[0] > 30 && w.versorgung.fisch < 0.6;
    w.nahrungKnapp = !w.sandkasten && (hungrig || (wollen === satt && ew[0] >= satt - STAENDE[0].plaetze));
    // Plätze in halbleeren Häusern zählen mit, damit nicht Häuser auf Vorrat entstehen
    let kommend = 0;
    for (const h of w.haeuser.values()) if (h.stand === 0) kommend += Math.max(0, STAENDE[0].plaetze - h.ew);
    if (!hungrig && ew[0] + kommend * 0.6 < wollen) {
      // im Sandkasten wachsen mehrere Häuser zugleich, damit man schnell sieht, was ein Plan bewirkt
      const neu = freiePlaetze(w, w.sandkasten ? 3 : 1);
      for (const p of neu) w.haeuser.set(p.id, { stand: 0, ew: 2, zufrieden: 1, mangel: 0, fehlt: [] });
      w.keinBauland = !neu.length;
    } else w.keinBauland = false;
  }
  // Geld: Steuern, Unterhalt; volle Lager werden nach außen verkauft
  let unterhalt = 0;
  for (const b of w.bauten) unterhalt += bau(b.art).unterhalt * (bau(b.art).arbeit ? 0.2 + 0.8 * (bes.quote.get(b.id) ?? 1) : 1);
  let verkauf = 0;
  for (const ware of Object.keys(WAREN) as Ware[]) {
    const zuviel = w.lager[ware] - LAGER_MAX * 0.75;
    if (zuviel > 0) { const x = Math.min(0.5, zuviel); w.lager[ware] -= x; verkauf += x * WAREN[ware].preis * 0.08; }
  }
  // nie mehr Unterhalt als 80 % der Einnahmen: auch eine verbaute Stadt spart wieder etwas an und bleibt rettbar
  unterhalt = Math.min(unterhalt, (steuern + verkauf) * 0.8);
  w.taler += steuern + verkauf - unterhalt;
  freischalten(w);
  const alle = ew.reduce((a, x) => a + x, 0);
  while (w.rang + 1 < RAENGE.length && alle >= RAENGE[w.rang + 1].ew) {
    const r = RAENGE[++w.rang];
    w.taler += r.taler;
    w.ereignisse.push({ t: w.tick, was: `Rang: ${r.name}` });
  }
  return { steuern, unterhalt, verkauf };
}

/** höchstens ein Haus je Aufstiegstakt: sichtbar, und die Betriebe behalten ihre Leute */
function aufsteigen(w: Welt, bes: ReturnType<typeof besetzung>) {
  const ew = bewohner(w);
  // zuerst die Häuser nah am Markt: so liegen die höheren Stände in der Mitte
  const nah = (id: number) => Math.min(...w.nachId.get(id)!.front.map(k => (w.weg[k] >= 0 ? w.weg[k] : Infinity)));
  for (const [id, h] of [...w.haeuser].sort((a, b) => nah(a[0]) - nah(b[0]))) {
    const s = STAENDE[h.stand], nx = STAENDE[h.stand + 1];
    if (!nx || h.zufrieden < 0.95 || h.ew < s.plaetze - 1) continue;
    if (ew[h.stand + 1] + nx.plaetze > (ew[h.stand] - h.ew) * PYRAMIDE[h.stand + 1]) continue;
    const p = w.nachId.get(id)!;
    if (!nx.dienste.every(d => hatDienst(w, p, d))) continue;
    // neue Waren des nächsten Standes müssen im Lager liegen
    if ((Object.keys(nx.waren) as Ware[]).some(x => !s.waren[x] && w.lager[x] < 5)) continue;
    // jede Ware, die der nächste Stand braucht, muss auch für die schon Aufgestiegenen reichen
    if ((Object.keys(nx.waren) as Ware[]).some(x => w.versorgung[x] < 0.9)) continue;
    if ((Object.entries(nx.ausbau) as [Ware, number][]).some(([ware, x]) => w.lager[ware] < x)) continue;
    // der untere Stand muss seine Betriebe besetzt halten
    let unten = 0;
    for (let k = 0; k <= h.stand; k++) unten += ew[k] * ERWERB;
    let noetig = 0;
    for (const b of w.bauten) { const a = bau(b.art).arbeit; if (a && a.stand <= h.stand) noetig += a.n; }
    if (!w.sandkasten && bes.offen < 1 && h.stand === 0 && unten - h.ew * ERWERB < noetig) continue;
    for (const [ware, x] of Object.entries(nx.ausbau) as [Ware, number][]) w.lager[ware] -= x;
    h.stand++;
    if (ew[h.stand] === 0) w.ereignisse.push({ t: w.tick, was: `erster ${nx.name}-Haushalt` });
    return;
  }
}

/** Straßen, die man sieht: an bewohnten Parzellen, um die Gebäude und der Weg dorthin */
export function gebauteStrassen(w: Welt): Uint8Array {
  const n = w.g.n, aus = new Uint8Array(n * n);
  const bis = (start: number) => {
    let k = start;
    while (k >= 0 && !aus[k]) {
      aus[k] = 1;
      let naechst = -1;
      for (const nb of [k - 1, k + 1, k - n, k + n]) if (w.weg[nb] >= 0 && w.weg[nb] === w.weg[k] - 1) { naechst = nb; break; }
      k = naechst;
    }
  };
  for (const b of w.bauten) if (!bau(b.art).draussen) for (const k of ring(w, b)) bis(k);
  for (const id of w.haeuser.keys()) for (const k of w.nachId.get(id)!.front) bis(k);
  return aus;
}
