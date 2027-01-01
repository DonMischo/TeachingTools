/**
 * Ein Takt der Station.
 *
 * Jeder Raum ist ein gut durchmischter Knoten. Luft und Wärme zwischen den
 * Räumen sind dasselbe Netz wie ein Stromkreis (lib/bausteine/netz.ts):
 * Konzentration oder Temperatur statt Spannung, Volumenstrom oder
 * Wärmeleitwert statt Leitwert. Speicher werden wie Kondensatoren mit dem
 * impliziten Euler-Verfahren gerechnet; das bleibt auch bei großen Takten stabil.
 *
 * Reihenfolge: Regler lesen → Strom verteilen → Stoffe und Luft → Wärme → Ereignisse → Boot.
 */
import { loeseNetz, type Zweig } from "@/lib/bausteine/netz";
import { anteil, celsius, NULLPUNKT, STUNDE, stundeVon, TAG, TAKT } from "./basis";
import { GERAETE } from "./geraete";
import { ATMUNG, atome, GASE, molmasse, type Atom, type Gas, type Mengen, type Stoff } from "./stoffe";
import { regelnAnwenden } from "./automatik";
import { erforscht, forsche } from "./forschung";
import type { Ereignis, Geraet, LagerStoff, Messung, Person, Raum, RaumId, Rohstoff, Stoerung, Zustand } from "./typen";
import { ARBEIT_ATEM, betten, einsatz, ROH, TEILE, type Einsatz } from "./werkstatt";
export * from "./basis";

const R = 8.314;
export const P_NORMAL = 101_325;
export const FARADAY = 96_485;

export const MEER = NULLPUNKT + 4;
/** Mensch je Tag: 1,0 kg CO₂; der Sauerstoff folgt aus der Atmungsgleichung. */
export const CO2_JE_MENSCH = 1.0 / molmasse("CO2") / TAG;
export const WATT_JE_MENSCH = 120;
/** Energie in einem Mol Nahrung, J: So passen Atmung und Körperwärme zusammen. */
export const NAHRUNG_ENERGIE = WATT_JE_MENSCH / CO2_JE_MENSCH;
/** So lange lebt ein Mensch im Spiel von seinen Reserven, bevor abgebrochen wird. */
export const RESERVE_TAGE = 1.5;
/** Luftaustausch durch eine offene Tür und mit Lüfter, m³/s. */
export const TUER = 0.003;
export const TUER_LUEFTER = 0.03;
/** Luftstrom durch den Wäscher (m³/s) und der Anteil CO₂, der hängen bleibt. */
export const WAESCHER_STROM = 0.02;
export const WAESCHER_GUETE = 0.9;
/** Wärme aus der Reaktion Ca(OH)₂ + CO₂, J/mol. */
export const WAESCHER_WAERME = 113_000;
/** Zellspannung, mit der gearbeitet wird, und die, die im Wasserstoff steckt. */
export const ZELLE = 1.9;
export const ZELLE_CHEMISCH = 1.48;
/** Vom Strom des Kalkofens steckt am Ende so viel im gebrannten Kalk; der Rest ist Abwärme (Annahme). */
export const OFEN_GUETE = 0.4;
/** Vom Lampenstrom steckt am Ende so viel in den Algen. */
export const BECKEN_GUETE = 0.056;
/** Unter diesem Anteil CO₂ bremst nicht mehr das Licht, sondern das Kohlenstoffdioxid. */
export const BECKEN_CO2 = 0.004;
/** Das Kühlgerät holt vorn so viel Wärme aus der Luft, J je J Strom. */
export const KUEHL_FAKTOR = 2;
export const TURBINE = 800;
/** Mit roten und blauen Lampen wird vom selben Strom so viel mehr zu Algen (Annahme). */
export const ROTBLAU = 1.4;
export const beckenGuete = (z: Zustand) => BECKEN_GUETE * (erforscht(z, "rotblau") ? ROTBLAU : 1);
/** Energie in einem Mol Wasserstoff, J: dieselbe, die beim Spalten hineinging. */
export const H2_ENERGIE = 2 * FARADAY * ZELLE_CHEMISCH;
/** Ein Tank fasst 2 kg, mol. */
export const H2_TANK = 2 / molmasse("H2");
export const h2Max = (z: Zustand) => H2_TANK * z.geraete.filter(g => g.art === "h2tank").length;
/** Brennstoffzelle: Spannung unter Last und höchste Leistung. */
export const ZELLE_BRENN = 0.7;
export const BRENN_WATT = 1000;
/** Wärme der Sabatier-Reaktion, J je Mol CO₂: vier Mol Wasserstoff hinein, ein Mol Methan (890 kJ) hinaus. */
export const SABATIER_WAERME = 4 * H2_ENERGIE - 890_000;
/** Entsalzer: mol Wasser je Sekunde, und bei welchem Vorrat (kg) er an- und ausgeht. */
export const ENTSALZT = 20 / molmasse("H2O") / TAG;
export const TANK_VOLL = [250, 300] as const;
/** Thermogenerator: Strom, Abwärme im Raum und die Wärme, die er der Quelle entzieht, W. */
export const THERMO_WATT = 1200;
export const THERMO_RAUM = 500;
export const THERMO_QUELLE = 12_000;
export const AKKUBANK = 10 * 3.6e6;
const LUFT_WAERME = 1.2 * 1005;
/** Wände und Einrichtung speichern ein Vielfaches der Luft (Annahme). */
const EINRICHTUNG = 12;
/** In der wachsenden Station stehen Werkstatt und Lager voll Metall: Sie wird langsamer warm, und man kann reagieren. */
export const SPEICHER_STATION = 26;
/** Wärmeleitwerte in W/K: Außenwand je Raum (Normalfall), Zwischenwand, Wärmetauscher. */
export const UA_MEER = 18;
const UA_WAND = 20;
export const UA_TAUSCHER = 160;
export const GRUNDLAST = 400;

export const KAPSEL_CO2 = 0.04;
export const KAPSEL_O2 = 0.15;
export const KAPSEL_TEMP = 36;
/** Darüber stellen die Algen das Wachstum ein. */
export const ALGEN_TEMP = 38;
export const BRAND_O2 = 0.235;

export const molLuft = (volumen: number, temperatur: number) => P_NORMAL * volumen / (R * temperatur);
export const waermekapazitaet = (r: Raum) => r.volumen * LUFT_WAERME * (r.speicher ?? EINRICHTUNG);

/** Wo jemand um diese Uhrzeit ist, wenn nichts zu tun ist: nachts im Schlafraum, vormittags im Unterricht, sonst verteilt. */
export function ohneArbeit(z: Zustand, nr: number): RaumId {
  const h = stundeVon(z.t);
  const von = (...arten: Raum["art"][]) => z.raeume.filter(r => arten.includes(r.art)).map(r => r.id);
  const schlaf = von("schlaf"), klasse = von("klasse");
  if (h >= 21 || h < 7) return schlaf[nr % schlaf.length];
  if (h < 13) return klasse[nr % klasse.length];
  const alle = [...klasse, ...von("technik", "garten"), ...schlaf];
  return alle[(nr + (h < 17 ? 0 : 1)) % alle.length];
}
export const einsaetze = (z: Zustand): Einsatz[] => einsatz(z, nr => ohneArbeit(z, nr));
export const raumDerPerson = (z: Zustand, nr: number): RaumId => einsaetze(z)[nr].raum;

/** Zittern eines Messwerts, −1 bis 1: für denselben Takt immer gleich, damit sich ein Lauf nachrechnen lässt. */
function zittern(t: number, nr: number) {
  const x = Math.sin((t / TAKT) * 12.9898 + nr * 78.233) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
}

export const stoerungJetzt = (z: Zustand): Stoerung | undefined => z.stoerungen.find(s => z.t >= s.von && z.t < s.bis);
export const turbineJetzt = (z: Zustand) => TURBINE * (stoerungJetzt(z)?.stroemung ?? 1);
const zahlAn = (z: Zustand, a: Geraet["art"]) => z.geraete.filter(g => g.art === a && g.an && !g.defekt).length;
/** Was Kabel, Turbinen und heiße Quelle gerade liefern, W. */
const ohneZellen = (z: Zustand) => z.strom.versorgung * (stoerungJetzt(z)?.faktor ?? 1) + turbineJetzt(z) * zahlAn(z, "turbine") + THERMO_WATT * zahlAn(z, "thermo");
/** Alles, was gerade Strom liefern kann, W. */
export const versorgungJetzt = (z: Zustand) => ohneZellen(z) + BRENN_WATT * z.geraete.filter(g => g.art === "brennstoffzelle" && g.laeuft).length;

/** Was ein Gerät gerade braucht, W: Bei der Werkbank kommt es auf das Werkstück an. */
export const bedarf = (z: Zustand, g: Geraet) => (g.art === "werkbank" ? TEILE[z.bau?.baenke[g.id]?.teil ?? "platte"].leistung : GERAETE[g.art].leistung);

function regeln(z: Zustand, g: Geraet, r: Raum, besetzt: Set<string>) {
  const typ = GERAETE[g.art];
  if (g.art === "kalkofen") {
    // Erst anheizen, wenn sich eine Füllung lohnt.
    if (z.lager.CaCO3 > 20) g.regler = true;
    else if (z.lager.CaCO3 <= 0) g.regler = false;
    return;
  }
  if (g.art === "entsalzer") {
    const kg = z.lager.H2O * molmasse("H2O");
    g.regler = g.regler ? kg < TANK_VOLL[1] : kg < TANK_VOLL[0];
    return;
  }
  if (g.art === "sabatier") { g.regler = z.wasserstoff > 0; return; }
  if (g.art === "werkbank") { g.regler = !!z.bau?.baenke[g.id] && besetzt.has(g.id); return; }
  if (!typ.regler) { g.regler = true; return; }
  const nr = Number(g.id.slice(1)) || 0, o2 = typ.regler.groesse === "O2";
  const x = typ.regler.groesse === "akku" ? z.strom.akku / z.strom.akkuMax : o2 ? anteil(r, "O2") + z.rauschen * zittern(z.t, nr) : celsius(r.temperatur) + z.rauschen * 200 * zittern(z.t, nr);
  // »ueber« ist derselbe Regler mit umgekehrtem Vorzeichen.
  const v = typ.regler.richtung === "unter" ? 1 : -1;
  if (v * x < v * g.ein!) g.regler = true;
  else if (v * x > v * g.aus!) g.regler = false;
}

const mitLuefter = (z: Zustand, a: RaumId, b: RaumId) =>
  z.geraete.some(g => g.art === "luefter" && g.laeuft && (g.raum === a || g.raum === b));

function stromVerteilen(z: Zustand, dt: number, wo: Einsatz[]) {
  const besetzt = new Set(wo.flatMap(e => (e.arbeit?.was === "bank" ? [e.arbeit.bank] : [])));
  const raum = new Map(z.raeume.map(r => [r.id, r]));
  for (const g of z.geraete) {
    regeln(z, g, raum.get(g.raum)!, besetzt);
  }
  const versorgung = ohneZellen(z);
  // Brennstoffzellen springen ein, wenn der Akku leer wird, solange Wasserstoff da und die Luft gut genug ist.
  const zellen = z.geraete.filter(g => g.art === "brennstoffzelle");
  const bereit = zellen.filter(g => g.an && !g.defekt && g.regler && z.wasserstoff > 0 && anteil(raum.get(g.raum)!, "O2") > 0.165);
  const koennen = Math.min(BRENN_WATT * bereit.length, z.wasserstoff * 2 * FARADAY * ZELLE_BRENN / dt);
  let da = (versorgung + koennen) * dt + z.strom.akku;
  const licht = da >= z.strom.grund * dt ? z.strom.grund : 0;
  da -= licht * dt;
  let last = licht;
  z.strom.ausfall = !licht;
  const reihe = [...z.geraete].sort((a, b) => GERAETE[a.art].vorrang - GERAETE[b.art].vorrang || a.gebaut - b.gebaut);
  for (const g of reihe) {
    if (g.art === "brennstoffzelle") continue;
    const p = bedarf(z, g);
    const braucht = GERAETE[g.art].braucht, lief = g.laeuft;
    const will = g.an && !g.defekt && g.regler && (!braucht || z.lager[braucht] > 0)
      && (g.art !== "becken" || celsius(raum.get(g.raum)!.temperatur) < ALGEN_TEMP);
    g.laeuft = will && da >= p * dt;
    if (g.laeuft && !lief && GERAETE[g.art].regler) {
      g.starts++;
      if (z.bau) g.startzeiten = [...(g.startzeiten ?? []).filter(t => z.t - t < TAG), z.t];
      if (z.startsMax && GERAETE[g.art].regler!.verschleiss && g.starts > z.startsMax) {
        g.laeuft = false;
        g.defekt = true;
        z.ereignisse.push({ t: z.t, art: "strom", schluessel: `defekt-${g.id}`, schwere: 2, text: `${GERAETE[g.art].name} defekt: Nach ${z.startsMax} Starts ist der Schalter verschlissen.` });
      }
    }
    if (will && !g.laeuft && !g.defekt) z.strom.ausfall = true;
    g.leistung = g.laeuft ? p : 0;
    g.umsatz = 0;
    da -= g.leistung * dt;
    last += g.leistung;
  }
  const vorher = z.strom.akku;
  // Die Zellen liefern nur, was fehlt.
  const zelle = Math.min(koennen, Math.max(0, last - versorgung + (z.strom.akkuMax - vorher) / dt));
  for (const g of zellen) {
    g.laeuft = zelle > 0 && bereit.includes(g);
    g.leistung = 0;
    g.umsatz = g.laeuft ? zelle / bereit.length / (4 * FARADAY * ZELLE_BRENN) : 0;
  }
  z.strom.akku = Math.min(z.strom.akkuMax, Math.max(0, vorher + (versorgung + zelle - last) * dt));
  z.strom.last = last;
  // Nur was gebraucht oder gespeichert wird, kommt auch aus dem Kabel.
  z.energie.geliefert += (last - zelle) * dt + z.strom.akku - vorher;
  return licht;
}

/** Löst ein Netz mit Speichern: neue Potenziale je Raum. */
function netz(z: Zustand, dt: number, speicher: number[], alt: number[], quelle: number[], tuer: (a: RaumId, b: RaumId) => number, senke: number[]) {
  const nr = new Map(z.raeume.map((r, i) => [r.id, i + 1]));
  const zweige: Zweig[] = [];
  z.raeume.forEach((_, i) => {
    const c = speicher[i] / dt;
    zweige.push({ art: "leitwert", a: 0, b: i + 1, wert: c + senke[i] });
    zweige.push({ art: "strom", a: 0, b: i + 1, wert: c * alt[i] + quelle[i] });
  });
  for (const [a, b] of z.tueren) zweige.push({ art: "leitwert", a: nr.get(a)!, b: nr.get(b)!, wert: tuer(a, b) });
  return loeseNetz({ knoten: z.raeume.length + 1, zweige }).potenzial.slice(1);
}

/** Gesetz vom Minimum: Licht oder Kohlenstoffdioxid, das Knappere bestimmt das Wachstum. mol CO₂/s. */
export const beckenUmsatz = (watt: number, co2: number, guete = BECKEN_GUETE) => watt * guete / NAHRUNG_ENERGIE * Math.min(1, co2 / BECKEN_CO2);

function luft(z: Zustand, dt: number, koepfe: number[]) {
  const nr = new Map(z.raeume.map((r, i) => [r.id, i]));
  const v = z.raeume.map(r => r.volumen);
  const null_ = () => z.raeume.map(() => 0);
  const quelle: Record<Gas, number[]> = { O2: null_(), CO2: null_(), N2: null_() };
  // Wer arbeitet, zählt mehr als einmal: Er atmet, isst und wärmt mehr.
  const menschen = koepfe.reduce((a, b) => a + b, 0), ruhend = z.crew.length;
  koepfe.forEach((n, i) => {
    quelle.CO2[i] += n * CO2_JE_MENSCH;
    quelle.O2[i] -= n * CO2_JE_MENSCH * ATMUNG.hinein.O2!;
  });
  // Gegessen wird aus dem Lager; ist es leer, zehrt die Crew von ihren Reserven und füllt sie später wieder auf.
  const bedarf = menschen * CO2_JE_MENSCH * dt;
  z.reserve -= bedarf;
  const isst = Math.min(z.lager.Nahrung, 1.5 * bedarf, ruhend * CO2_JE_MENSCH * RESERVE_TAGE * TAG - z.reserve);
  z.lager.Nahrung -= isst;
  z.reserve += isst;
  z.lager.H2O += menschen * CO2_JE_MENSCH * dt;
  z.energie.nahrung += menschen * WATT_JE_MENSCH * dt;

  for (const g of z.geraete) {
    if (!g.laeuft) continue;
    const i = nr.get(g.raum)!;
    if (g.art === "elektrolyseur") {
      g.umsatz = Math.min(g.leistung / (4 * FARADAY * ZELLE), z.lager.H2O / 2 / dt);
      quelle.O2[i] += g.umsatz;
      z.lager.H2O -= 2 * g.umsatz * dt;
      const h2 = 2 * g.umsatz * dt, auf = Math.min(h2, Math.max(0, h2Max(z) - z.wasserstoff));
      z.wasserstoff += auf;
      z.draussen.H2 += h2 - auf;
    } else if (g.art === "brennstoffzelle") {
      quelle.O2[i] -= g.umsatz;
      z.wasserstoff = Math.max(0, z.wasserstoff - 2 * g.umsatz * dt);
      z.lager.H2O += 2 * g.umsatz * dt;
    } else if (g.art === "entsalzer") {
      g.umsatz = ENTSALZT;
      z.lager.H2O += ENTSALZT * dt;
      liefere(z, "H2O", ENTSALZT * dt);
    } else if (g.art === "kalkofen") {
      g.umsatz = Math.min(g.leistung * OFEN_GUETE / WAESCHER_WAERME, z.lager.CaCO3 / dt, z.lager.H2O / dt);
      z.lager.CaCO3 = Math.max(0, z.lager.CaCO3 - g.umsatz * dt);
      z.lager.H2O -= g.umsatz * dt;
      z.lager.CaOH2 += g.umsatz * dt;
      z.draussen.CO2 += g.umsatz * dt;
    } else if (g.art === "becken") {
      g.umsatz = Math.min(beckenUmsatz(g.leistung, anteil(z.raeume[i], "CO2"), beckenGuete(z)), z.lager.H2O / dt);
      quelle.CO2[i] -= g.umsatz;
      quelle.O2[i] += g.umsatz * ATMUNG.hinein.O2!;
      z.lager.H2O -= g.umsatz * dt;
      z.lager.Nahrung += g.umsatz * dt;
      z.ernte += g.umsatz * dt;
    }
  }

  const tuer = (a: RaumId, b: RaumId) => (mitLuefter(z, a, b) ? TUER_LUEFTER : TUER);
  // Zwei Geräte fangen Kohlenstoffdioxid: eines mit Löschkalk, eines mit Wasserstoff.
  const waescher = z.geraete.filter(g => (g.art === "waescher" || g.art === "sabatier") && g.laeuft);
  for (const gas of GASE) {
    const alt = z.raeume.map(r => r.luft[gas] / r.volumen);
    let senke = null_();
    if (gas === "CO2") for (const g of waescher) senke[nr.get(g.raum)!] += WAESCHER_STROM * WAESCHER_GUETE;
    let neu = netz(z, dt, v, alt, quelle[gas], tuer, senke);
    if (gas === "CO2" && waescher.length) {
      const je = (g: Geraet) => WAESCHER_STROM * WAESCHER_GUETE * neu[nr.get(g.raum)!];
      const fang = (a: Geraet["art"], f: (g: Geraet) => number) => waescher.reduce((n, g) => n + (g.art === a ? f(g) : 0), 0) * dt;
      const reicht = (vorrat: number, bedarf: number) => (bedarf > 0 ? Math.min(1, vorrat / bedarf) : 1);
      const kalk = reicht(z.lager.CaOH2, fang("waescher", je)), h2 = reicht(z.wasserstoff / 4, fang("sabatier", je));
      for (const g of waescher) g.umsatz = je(g) * (g.art === "waescher" ? kalk : h2);
      if (kalk < 1 || h2 < 1) {
        // Der letzte Rest Kalk oder Wasserstoff: Umsatz festhalten und ohne Senke neu rechnen, sonst fehlen Atome.
        const q = [...quelle.CO2];
        for (const g of waescher) q[nr.get(g.raum)!] -= g.umsatz;
        senke = null_();
        neu = netz(z, dt, v, alt, q, tuer, senke);
      }
      const weg = fang("waescher", g => g.umsatz), methan = fang("sabatier", g => g.umsatz);
      z.lager.CaOH2 = kalk < 1 ? 0 : z.lager.CaOH2 - weg;
      z.lager.CaCO3 += weg;
      z.lager.H2O += weg + 2 * methan;
      z.wasserstoff = h2 < 1 ? 0 : z.wasserstoff - 4 * methan;
      z.draussen.CH4 += methan;
    }
    z.raeume.forEach((r, i) => { r.luft[gas] = neu[i] * r.volumen; });
  }
}

/** Was je Mol Umsatz im Produkt steckt statt den Raum zu wärmen, J/mol. */
export const CHEMISCH: Partial<Record<Geraet["art"], number>> = {
  elektrolyseur: 4 * FARADAY * ZELLE_CHEMISCH, kalkofen: WAESCHER_WAERME, becken: NAHRUNG_ENERGIE,
};

function waerme(z: Zustand, dt: number, koepfe: number[], licht: number) {
  const nr = new Map(z.raeume.map((r, i) => [r.id, i]));
  const quelle = z.raeume.map((_, i) => koepfe[i] * WATT_JE_MENSCH + licht / z.raeume.length);
  const wand = z.wand * (stoerungJetzt(z)?.kuehlung ?? 1), senke = z.raeume.map(() => wand);
  for (const g of z.geraete) {
    const i = nr.get(g.raum)!;
    let w = g.leistung;
    if (g.art === "brennstoffzelle" && g.umsatz) {
      // Was im Wasserstoff steckte, wird zu Strom und Abwärme.
      w += g.umsatz * 4 * FARADAY * (ZELLE_CHEMISCH - ZELLE_BRENN);
      z.energie.chemisch -= g.umsatz * 2 * H2_ENERGIE * dt;
    } else if (g.art === "sabatier") {
      w += g.umsatz * SABATIER_WAERME;
      z.energie.chemisch -= g.umsatz * SABATIER_WAERME * dt;
    } else if (g.art === "thermo" && g.laeuft) {
      w += THERMO_RAUM;
      z.energie.geliefert += THERMO_RAUM * dt;
    } else if (g.umsatz && CHEMISCH[g.art]) {
      const chemisch = g.umsatz * CHEMISCH[g.art]!;
      w -= chemisch;
      z.energie.chemisch += chemisch * dt;
    }
    if (g.art === "waescher") {
      w += g.umsatz * WAESCHER_WAERME;
      z.energie.reaktion += g.umsatz * WAESCHER_WAERME * dt;
    }
    if (g.art === "tauscher" && g.laeuft) senke[i] += UA_TAUSCHER;
    quelle[i] += w;
  }
  const neu = netz(z, dt, z.raeume.map(waermekapazitaet), z.raeume.map(r => r.temperatur - MEER), quelle,
    (a, b) => UA_WAND + (mitLuefter(z, a, b) ? TUER_LUEFTER : TUER) * LUFT_WAERME, senke);
  z.raeume.forEach((r, i) => {
    r.temperatur = MEER + neu[i];
    z.energie.meer += senke[i] * neu[i] * dt;
  });
}

const STUFEN: { schluessel: string; art: "luft" | "waerme"; schwere: 1 | 2; wann: (r: Raum) => boolean; text: (r: Raum) => string }[] = [
  { schluessel: "co2-1", art: "luft", schwere: 1, wann: r => anteil(r, "CO2") > 0.01, text: r => `Die Crew wird müde (${r.name}).` },
  { schluessel: "co2-2", art: "luft", schwere: 2, wann: r => anteil(r, "CO2") > 0.02, text: r => `Die Crew atmet schneller und hat Kopfschmerzen (${r.name}).` },
  { schluessel: "co2-3", art: "luft", schwere: 2, wann: r => anteil(r, "CO2") > 0.03, text: r => `Starke Kopfschmerzen und Schwindel (${r.name}).` },
  { schluessel: "o2-18", art: "luft", schwere: 1, wann: r => anteil(r, "O2") < 0.18, text: r => `Der Sauerstoff sinkt unter 18 % (${r.name}).` },
  { schluessel: "o2-16", art: "luft", schwere: 2, wann: r => anteil(r, "O2") < 0.16, text: r => `Zu wenig Sauerstoff, die Crew macht Fehler (${r.name}).` },
  { schluessel: "o2-hoch", art: "luft", schwere: 2, wann: r => anteil(r, "O2") > BRAND_O2, text: r => `Zu viel Sauerstoff, über 23,5 %: Brandgefahr (${r.name}).` },
  { schluessel: "warm", art: "waerme", schwere: 1, wann: r => celsius(r.temperatur) > 28, text: r => `Zu heiß: über 28 °C (${r.name}).` },
  { schluessel: "kalt", art: "waerme", schwere: 1, wann: r => celsius(r.temperatur) < 16, text: r => `Zu kalt: unter 16 °C (${r.name}).` },
];

function ereignisse(z: Zustand, koepfe: number[]) {
  // Eine Warnung kommt, wenn ihr Grund neu auftritt, aber höchstens einmal am Tag.
  const melde = (e: Omit<Ereignis, "t">, wahr: boolean) => {
    const war = z.aktiv.includes(e.schluessel);
    if (wahr === war) return;
    if (!wahr) { z.aktiv = z.aktiv.filter(k => k !== e.schluessel); return; }
    z.aktiv = [...z.aktiv, e.schluessel];
    if (!z.ereignisse.some(x => x.schluessel === e.schluessel && z.t - x.t < 1.5 * TAG)) z.ereignisse.push({ t: z.t, ...e });
  };
  const besetzt = z.raeume.filter((_, i) => koepfe[i] > 0);
  for (const s of STUFEN) {
    const r = besetzt.find(s.wann);
    melde({ art: s.art, schluessel: s.schluessel, schwere: s.schwere, text: r ? s.text(r) : "" }, !!r);
  }
  // Hitze meldet die Station überall, auch wo gerade niemand ist: Sonst liefe die Crew ahnungslos hinein.
  const heiss = z.raeume.find(r => celsius(r.temperatur) > 32);
  melde({ art: "waerme", schluessel: "heiss", schwere: 2, text: `Hitze: über 32 °C, lange hält das niemand aus (${heiss?.name}).` }, !!heiss);
  melde({ art: "strom", schluessel: "strom", schwere: 2, text: "Der Strom reicht nicht mehr für alle Geräte." }, z.strom.ausfall);
  melde({ art: "stoff", schluessel: "kalk", schwere: 2, text: "Der Löschkalk ist verbraucht." }, z.lager.CaOH2 <= 0 && z.geraete.some(g => g.art === "waescher"));
  melde({ art: "stoff", schluessel: "hunger", schwere: 2, text: "Das Essen ist aufgebraucht. Die Crew zehrt von ihren Reserven." }, z.reserve < 0.9 * z.crew.length * CO2_JE_MENSCH * RESERVE_TAGE * TAG);
  melde({ art: "stoff", schluessel: "wasser", schwere: 2, text: "Das Wasser ist aufgebraucht." }, z.lager.H2O <= 0);
  const s = stoerungJetzt(z);
  melde({ art: "strom", schluessel: "stoerung", schwere: 1, text: s?.text ?? "" }, !!s);
  for (const r of besetzt) {
    z.co2Spitze = Math.max(z.co2Spitze, anteil(r, "CO2"));
    z.o2Tief = Math.min(z.o2Tief, anteil(r, "O2"));
    z.tempSpitze = Math.max(z.tempSpitze, celsius(r.temperatur));
  }
  const grund = besetzt.find(r => anteil(r, "CO2") > KAPSEL_CO2) ? "zu viel Kohlenstoffdioxid"
    : besetzt.find(r => anteil(r, "O2") < KAPSEL_O2) ? "zu wenig Sauerstoff"
    : besetzt.find(r => celsius(r.temperatur) > KAPSEL_TEMP) ? "zu große Hitze"
    : z.reserve <= 0 ? "nichts mehr zu essen" : null;
  if (grund) {
    if (z.bau && !z.see) { hilfe(z, grund); return; }
    z.ende = "kapsel";
    z.ereignisse.push({ t: z.t, art: "ende", schluessel: "kapsel", schwere: 3, text: `Die Crew steigt in die Rettungskapsel: ${grund}.` });
  }
}

/** Die Luft eines Raums austauschen und Buch darüber führen. */
function lueften(z: Zustand, r: Raum, grad: number) {
  const neu = luftFuer(r.volumen, grad);
  for (const g of GASE) { liefere(z, g, neu[g] - r.luft[g]); r.luft[g] = neu[g]; }
  z.zufuhr.waerme += waermekapazitaet(r) * (NULLPUNKT + grad - r.temperatur);
  r.temperatur = NULLPUNKT + grad;
}
export const luftFuer = (volumen: number, grad: number, o2 = 0.2095, co2 = 0.0004): Record<Gas, number> => {
  const n = molLuft(volumen, NULLPUNKT + grad);
  return { O2: o2 * n, CO2: co2 * n, N2: (1 - o2 - co2) * n };
};
export const liefere = (z: Zustand, s: Stoff, mol: number) => { z.zufuhr.stoffe[s] = (z.zufuhr.stoffe[s] ?? 0) + mol; };
export const insLager = (z: Zustand, s: LagerStoff, kg: number) => { const mol = kg / molmasse(s); z.lager[s] += mol; liefere(z, s, mol); };
/** Ein neuer Raum bringt seine Luft und Wärme mit. */
export function raumGeliefert(z: Zustand, r: Raum) {
  for (const g of GASE) liefere(z, g, r.luft[g]);
  z.zufuhr.waerme += waermekapazitaet(r) * (r.temperatur - MEER);
}

/** In der Station ist nie Schluss: Das Festland hilft aus, und das kostet Arbeitszeit. */
function hilfe(z: Zustand, grund: string) {
  // Ohne Boot muss der Vorrat bis zum Ende der Stürme reichen.
  const b = z.bau!;
  // Bei Hitze gehen die großen Verbraucher aus, sonst wäre es morgen wieder so weit.
  if (z.raeume.some(r => celsius(r.temperatur) > KAPSEL_TEMP)) for (const g of z.geraete) if (GERAETE[g.art].leistung >= 300 && g.art !== "elektrolyseur" && g.art !== "werkbank") g.an = false;
  for (const r of z.raeume) lueften(z, r, 21);
  insLager(z, "Nahrung", Math.max(0, z.crew.length * 0.65 * (z.boot ? 7 : 12) - z.lager.Nahrung * molmasse("Nahrung")));
  insLager(z, "H2O", Math.max(0, 100 - z.lager.H2O * molmasse("H2O")));
  b.hilfen.push(b.etappe);
  b.pauseBis = (Math.floor(z.t / TAG - 7 / 24) + 1) * TAG + 7 * STUNDE;
  z.ereignisse.push({ t: z.t, art: "boot", schluessel: "hilfe", schwere: 2, text: `Das Festland hilft aus (${grund}) und pumpt frische Luft in die Station. Bis zum Morgen ruht die Arbeit.` });
}

export const messwert = (z: Zustand, r: Raum): Messung => ({ t: z.t, o2: anteil(r, "O2"), co2: anteil(r, "CO2"), temp: celsius(r.temperatur) });
const messen = (z: Zustand) => { for (const r of z.raeume) z.verlauf[r.id].push(messwert(z, r)); };

/** Unterricht wirkt nur bei guter Luft: ab 1 % CO₂ halb, ab 2 % gar nicht. */
function lernen(z: Zustand, dt: number) {
  const h = stundeVon(z.t);
  if (h < 7 || h >= 13 || (z.bau && (z.bau.vormittags || z.t < z.bau.pauseBis))) return;
  let gelernt = 0;
  z.crew.forEach((_, i) => {
    const r = z.raeume.find(x => x.id === ohneArbeit(z, i))!, c = anteil(r, "CO2"), t = celsius(r.temperatur);
    if (anteil(r, "O2") > 0.17 && t > 15 && t < 30) gelernt += (c < 0.01 ? 1 : c < 0.02 ? 0.5 : 0) * dt / STUNDE;
  });
  z.lernstunden += gelernt;
  forsche(z, gelernt);
}

export const LEUTE: readonly Person[] = [
  { id: "mira", name: "Mira", farbe: "#e7b34a" }, { id: "jonte", name: "Jonte", farbe: "#58a7d6" },
  { id: "safi", name: "Safi", farbe: "#cf5f6a" }, { id: "lou", name: "Lou", farbe: "#7ac07a" },
  { id: "noor", name: "Noor", farbe: "#b58ae0" }, { id: "emil", name: "Emil", farbe: "#e08a4f" },
  { id: "tuva", name: "Tuva", farbe: "#5fc9b8" }, { id: "ben", name: "Ben", farbe: "#c9c25f" },
];

/** Die nächste Person zieht ein und bringt ihre Körperreserven mit. */
export function einziehen(z: Zustand): Person {
  const neu = LEUTE[z.crew.length], mol = CO2_JE_MENSCH * RESERVE_TAGE * TAG;
  z.crew.push(neu);
  z.reserve += mol;
  liefere(z, "Nahrung", mol);
  return neu;
}

/** Alle paar Tage legt ein Boot an: Vorräte, Rohstoffe, und wenn ein Bett frei ist, jemand Neues. */
function boot(z: Zustand) {
  const b = z.boot;
  if (!b || z.ende || z.t % (b.alleTage * TAG) !== 0) return;
  for (const [s, kg] of Object.entries(b.kg) as [LagerStoff, number][]) insLager(z, s, kg);
  if (z.bau) for (const r of ROH as Rohstoff[]) { z.bau.roh[r] += b.roh[r]; z.bau.geborgen[r] += b.roh[r]; }
  const platz = z.crew.length < Math.min(b.hoechstens, LEUTE.length), neu = platz && z.crew.length < betten(z) ? LEUTE[z.crew.length] : null;
  if (neu) einziehen(z);
  z.ereignisse.push({ t: z.t, art: "boot", schluessel: `boot-${z.t}`, schwere: neu ? 1 : 0,
    text: `Das Boot bringt Vorräte und Rohstoffe.${neu ? ` ${neu.name} zieht ein.` : platz ? " Jemand wollte einziehen, aber es ist kein Bett frei." : ""}` });
}

/** Rechnet einen Takt weiter und verändert `z` dabei. */
export function schritt(z: Zustand, dt = TAKT) {
  if (z.ende) return;
  if (z.raeume.some(r => !z.verlauf[r.id].length)) for (const r of z.raeume) if (!z.verlauf[r.id].length) z.verlauf[r.id].push(messwert(z, r));
  const koepfe = z.raeume.map(() => 0), wo = einsaetze(z);
  for (const e of wo) koepfe[z.raeume.findIndex(r => r.id === e.raum)] += e.arbeit ? ARBEIT_ATEM : 1;
  lernen(z, dt);
  regelnAnwenden(z);
  const licht = stromVerteilen(z, dt, wo);
  luft(z, dt, koepfe);
  waerme(z, dt, koepfe, licht);
  z.t += dt;
  if (z.t % STUNDE === 0) messen(z);
  ereignisse(z, koepfe);
  boot(z);
}

/** Alle Atome in Station, Lager und draußen, ohne das Gelieferte. Bleibt vom ersten bis zum letzten Takt gleich. */
export function alleAtome(z: Zustand): Record<Atom, number> {
  const m: Mengen = { ...z.lager, Nahrung: z.lager.Nahrung + z.reserve, H2: z.draussen.H2 + z.wasserstoff, CO2: z.draussen.CO2, CH4: z.draussen.CH4 };
  for (const [s, n] of Object.entries(z.zufuhr.stoffe) as [Stoff, number][]) m[s] = (m[s] ?? 0) - n;
  for (const g of GASE) m[g] = (m[g] ?? 0) + z.raeume.reduce((n, r) => n + r.luft[g], 0);
  return atome(m);
}

/** In Räumen und Akku gespeicherte Energie, J. */
export const gespeichert = (z: Zustand) =>
  z.strom.akku + z.raeume.reduce((n, r) => n + waermekapazitaet(r) * (r.temperatur - MEER), 0);
