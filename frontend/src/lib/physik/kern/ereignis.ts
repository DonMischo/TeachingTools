/**
 * Ereignisse an den Übergängen: der Stoß, der den Schalter umlegt; der Strom,
 * der die Lampe zum Leuchten bringt; das Licht, das etwas erwärmt.
 *
 * Die Rechenwerke (Mechanik, Strom, Optik, Wärme) wissen nichts voneinander;
 * sie teilen sich nur die Welt. Ein **Beobachter** schaut ihnen nach jedem Takt
 * über die Schulter und merkt sich Flanken: *wann* etwas anfängt (Strom fließt,
 * Licht fällt ein, ein Teil wird warm) und nicht, dass es noch immer so ist. Jedes
 * Ereignis trägt Werte und eine **Rechnung mit eingesetzten Zahlen** — das ist,
 * was hinter dem Pin im Bild steht.
 *
 * Reine Beobachtung: der Beobachter ändert die Welt nie, und derselbe Versuch
 * liefert dieselben Ereignisse in derselben Reihenfolge (die Welt ist
 * deterministisch), sodass man eine Kettenreaktion zurückspulen kann.
 */
import type { Punkt } from "../typen";
import { formatiere } from "../einheiten";
import { istKondensator } from "./kondensator";
import { E_LADUNG } from "./reibung";
import type { Aufbau } from "./modell";
import { UMGEBUNG } from "./waerme";
import { verdampfungswaerme } from "./gas";
import { C_TIEF, HINDERNIS, QUELLE, Wannen } from "./wanne";
import { EMPFINDLICHKEIT, LDR_GAMMA, LICHTAUSBEUTE, leerlaufspannung, maximaleLeistung } from "./halbleiter";
import { C_LUFT, C_ZEITLUPE } from "./echo";
import type { Welt } from "./welt";

export type EreignisArt =
  | "stoss" | "bruch" | "geloest" | "kontakt" | "strom" | "licht" | "waerme"
  | "magnet" | "induktion" | "schwingung" | "zerfall" | "ladung" | "druck";

export interface Wert { name: string; wert: number; einheit: string }

export interface Rechnung {
  /** Die Formel in Zeichen: `E = ½·m·v²`. */
  formel: string;
  /** Mit Zahlen: `½ · 0,20 kg · (3,1 m/s)²`. */
  eingesetzt: string;
  /** Das Ergebnis mit Einheit: `0,96 J`. */
  ergebnis: string;
}

export interface LaborEreignis {
  /** Laufende Nummer im Versuch, von 1. */
  nr: number;
  /** Sekunden seit Versuchsbeginn. */
  t: number;
  art: EreignisArt;
  /** Wo das Icon im Bild steht, in Weltkoordinaten. */
  ort: Punkt;
  /** Teil, von dem es ausgeht, und — wenn es eins gibt — das, worauf es wirkt. */
  von: string;
  nach?: string;
  titel: string;
  werte: Wert[];
  rechnung: Rechnung;
}

/** Schwellen. Der Wiedereinschaltwert liegt darunter, damit nichts flackert. */
export const SCHWELLE = {
  /** Stoß: ab dieser Annäherungsgeschwindigkeit in m/s. */
  stoss: 0.5,
  /** Gleiches Paar meldet frühestens nach dieser Zeit wieder, in s. */
  stossPause: 0.25,
  /** Strom: ab 1 mA, wieder scharf unter 0,5 mA. */
  strom: [1e-3, 5e-4] as const,
  /** Licht: ab 1 mW Strahlungsleistung. */
  licht: [1e-3, 5e-4] as const,
  /** Wärme: ab 2 K Übertemperatur, wieder scharf unter 1 K. */
  waerme: [2, 1] as const,
  /** Transformator: beide Seiten ab 0,1 V effektiv, wieder scharf unter 0,05 V. */
  trafo: [0.1, 0.05] as const,
  /** Induktion: ab 50 mV Spannung, wieder scharf unter 20 mV. */
  induktion: [0.05, 0.02] as const,
  /** Magnetkraft: ab 50 mN, wieder scharf unter 20 mN. */
  magnet: [0.05, 0.02] as const,
  /** Ein Pendel am Magneten schaltet ständig an und aus: je Teil höchstens alle so viele Sekunden. */
  feldPause: 3,
  /** Gas: Kolben ab 1 cm von der Anfangshöhe, wieder scharf unter 3 mm. */
  gasHub: [0.01, 0.003] as const,
  /** Fotowiderstand: es ist hell ab 100 lx, wieder scharf unter 30 lx. */
  hell: [100, 30] as const,
  /** Solarzelle: sie liefert ab 5 mW, wieder scharf unter 1 mW. */
  solar: [0.005, 0.001] as const,
  /** Sieden: der Dampfdruck erreicht 98 % des Außendrucks, wieder scharf unter 90 %. */
  siedet: [0.98, 0.9] as const,
  /** Lautsprecher: ab 0,1 mW Schallleistung. */
  spielt: [1e-4, 2e-5] as const,
  /** Mikrofon: ab 50 dB, wieder scharf unter 40 dB. */
  pegel: [50, 40] as const,
  /** Resonanz: eine Gabel, die ohne Schlag über 10 µW abstrahlt. */
  resonanz: [1e-5, 3e-6] as const,
  /** Elektrische Kraft auf ein Teil: ab 2 mN, wieder scharf unter 1 mN. */
  elektroKraft: [0.002, 0.001] as const,
  /** Ausschlag eines Elektroskop-Blättchens: ab 10°, wieder scharf unter 5°. */
  ausschlag: [0.1745, 0.0873] as const,
  /** Zählrohr: ab 5 Impulsen je Sekunde, wieder scharf unter 2. */
  zaehlrate: [5, 2] as const,
};

/** Zahl für Menschen: wenige gültige Stellen, Komma statt Punkt. */
export function zahl(x: number, stellen = 3): string {
  if (!isFinite(x)) return "–";
  if (x === 0) return "0";
  const v = Math.abs(x);
  const nachkomma = Math.max(0, stellen - 1 - Math.floor(Math.log10(v)));
  return x.toFixed(Math.min(nachkomma, 6)).replace(".", ",");
}

const NAMEN: Record<string, string> = {
  kugel: "Kugel", klotz: "Klotz", brett: "Brett", stange: "Stange", scheibe: "Scheibe", zahnrad: "Zahnrad",
  massestueck: "Massestück", batterie: "Batterie", widerstand: "Widerstand", lampe: "Lampe",
  schalter: "Schalter", motor: "Motor", strahler: "Strahler", linse: "Linse", spiegel: "Spiegel", thermometer: "Thermometer", zaehler: "Stromzähler", voltmeter: "Voltmeter", amperemeter: "Amperemeter", prisma: "Prisma", glasblock: "Glasblock", gitter: "Beugungsgitter",
  bimetall: "Bimetall", glocke: "Glocke", magnet: "Magnet", spule: "Spule", praeparat: "Präparat", zaehlrohr: "Zählrohr",
  ldr: "Fotowiderstand", solarzelle: "Solarzelle", wechselquelle: "Wechselspannung", wellenseil: "Wellenseil", wellenwanne: "Wellenwanne", oszilloskop: "Oszilloskop", tastkopf: "Tastkopf", schallquelle: "Sirene", carnotmaschine: "Carnot-Maschine", kondensator: "Kondensator", plattenkondensator: "Plattenkondensator", reibstab: "Reibstab", reibtuch: "Reibtuch", schallwand: "Echowand", horcher: "Ohr", gaszylinder: "Gaszylinder", dampfzylinder: "Dampfzylinder", stimmgabel: "Stimmgabel", mikrofon: "Mikrofon", lautsprecher: "Lautsprecher",
  diode: "Diode", led: "Leuchtdiode", ladung: "Geladene Kugel", schnipsel: "Papierschnipsel", elektroskop: "Elektroskop",
};

/** Die Schallgeschwindigkeit in Luft bei 20 °C, in m/s. */
const SCHALL = 343;
/** Der Takt, in dem `beobachte` aufgerufen wird — dieselbe Zahl wie in `welt.ts`. */
const TAKT_BEO = 1 / 60;

export class Beobachter {
  private nr = 0;
  private zuletzt = new Map<string, number>();
  /** Flankenzustand je Messgröße (`strom:lampe1`): schon ausgelöst? */
  private scharf = new Map<string, boolean>();
  private schalter = new Map<string, number>();
  private umgesprungen = new Map<string, boolean>();
  /** Kondensatoren: Spitze des Stroms im laufenden Vorgang, Energie dabei und Ruhelage der Kapazität. */
  /** Schwingkreis: die Zeiten, zu denen die Kondensatorspannung durch null ging, und ihr letztes Vorzeichen. */
  private kondSchwing = new Map<string, { kreuz: number[]; vz: number }>();
  private kondVorgang = new Map<string, { spitze: number; emax: number; cLetzt: number; cAnker: number; qAnker: number; still: number }>();
  /** Wellenseil: wie viele Knoten zuletzt gezählt wurden und seit wie vielen Takten das so ist. */
  private seilKnoten = new Map<string, { k: number; n: number; gemeldet: number }>();

  constructor(private aufbau: Aufbau) {
    for (const t of aufbau.teile) if (t.art === "schalter") this.schalter.set(t.id, t.werte.geschlossen ?? 1);
  }

  private name(id: string | null | undefined): string {
    if (!id) return "Wand";
    if (id === "boden") return "Boden";
    const t = this.aufbau.teile.find(x => x.id === id);
    if (t?.art === "schalter" && t.werte.betaetigung === 1) return "Taster";
    return t ? (NAMEN[t.art] ?? t.art) : id;
  }

  private ort(welt: Welt, id: string): Punkt {
    const z = welt.zustand(id);
    return z ? { x: z.x, y: z.y } : (this.aufbau.teile.find(x => x.id === id)?.pos ?? { x: 0, y: 0 });
  }

  /** Steigende Flanke mit Hysterese. */
  private flanke(schluessel: string, wert: number, [an, aus]: readonly [number, number]): boolean {
    const war = this.scharf.get(schluessel) ?? false;
    if (!war && wert >= an) { this.scharf.set(schluessel, true); return true; }
    if (war && wert < aus) this.scharf.set(schluessel, false);
    return false;
  }

  /** Ob seit der letzten Meldung unter diesem Schlüssel genug Zeit vergangen ist. */
  private ruhig(schluessel: string, t: number): boolean {
    return t - (this.zuletzt.get(schluessel) ?? -Infinity) >= SCHWELLE.feldPause;
  }

  /** Einmal nach jedem `welt.schritt()` aufrufen. Gibt die neuen Ereignisse zurück. */
  beobachte(welt: Welt): LaborEreignis[] {
    const neu: LaborEreignis[] = [];
    const t = welt.t;
    const mach = (e: Omit<LaborEreignis, "nr" | "t">) => neu.push({ nr: ++this.nr, t, ...e });

    // Mechanik: was die Welt selbst meldet, mit Rechnung versehen.
    for (const e of welt.holeEreignisse()) {
      if (e.art === "stoss") {
        if (e.tempo < SCHWELLE.stoss) continue;
        const paar = [e.a, e.b].sort().join("|");
        if (t - (this.zuletzt.get(paar) ?? -Infinity) < SCHWELLE.stossPause) continue;
        this.zuletzt.set(paar, t);
        const ma = welt.masse(e.a), mb = welt.masse(e.b);
        // Gegen die Wand (Masse 0 = kein Teil) zählt nur die bewegte Masse.
        const m = ma > 0 && mb > 0 ? (ma * mb) / (ma + mb) : Math.max(ma, mb);
        const ek = 0.5 * m * e.tempo ** 2;
        // Wer sich schneller bewegt, trifft: »Kugel trifft Brett«, nicht umgekehrt.
        // Eine Wippe dreht sich nur: ihre Drehung zählt mit, grob mit dem Hebelarm einer halben Armlänge.
        const schnell = (id: string) => { const z = welt.zustand(id); return z ? Math.hypot(z.vx, z.vy) + Math.abs(z.omega) * 0.3 : 0; };
        const [wer, wen] = schnell(e.b) > schnell(e.a) ? [e.b, e.a] : [e.a, e.b];
        mach({
          art: "stoss", ort: e.ort, von: wer, nach: wen,
          titel: `${this.name(wer)} trifft ${this.name(wen)}`,
          werte: [
            { name: "Aufprallgeschwindigkeit", wert: e.tempo, einheit: "m/s" },
            { name: "wirksame Masse", wert: m, einheit: "kg" },
            { name: "Bewegungsenergie", wert: ek, einheit: "J" },
          ],
          rechnung: {
            formel: "E = ½·m·v²",
            eingesetzt: `½ · ${zahl(m)} kg · (${zahl(e.tempo)} m/s)²`,
            ergebnis: `${zahl(ek)} J`,
          },
        });
        // Eine Glocke, die getroffen wird, klingt: ihre Tonhöhe steht an ihr.
        const glocke = [e.a, e.b].map(id => this.aufbau.teile.find(x => x.id === id)).find(x => x?.art === "glocke" || x?.art === "stimmgabel");
        if (glocke) {
          const f = glocke.werte.frequenz ?? 880;
          mach({
            art: "schwingung", ort: e.ort, von: glocke.id,
            titel: glocke.art === "glocke" ? "Glocke klingt" : "Stimmgabel klingt",
            werte: [
              { name: "Tonhöhe", wert: f, einheit: "Hz" },
              { name: "Schwingungsdauer", wert: 1 / f, einheit: "s" },
              { name: "Wellenlänge in Luft", wert: SCHALL / f, einheit: "m" },
            ],
            rechnung: {
              formel: "λ = c / f",
              eingesetzt: `${zahl(SCHALL)} m/s / ${zahl(f)} Hz`,
              ergebnis: `${zahl(SCHALL / f)} m`,
            },
          });
        }
      } else if (e.art === "bruch") {
        mach({
          art: "bruch", ort: e.ort, von: e.verbinder,
          titel: "Verbindung reißt",
          werte: [{ name: "Kraft", wert: e.kraft, einheit: "N" }],
          rechnung: { formel: "F ≥ F_Bruch", eingesetzt: `${zahl(e.kraft)} N ≥ Bruchkraft`, ergebnis: "reißt" },
        });
      } else if (e.art === "funke") {
        mach({
          art: "ladung", ort: e.ort, von: e.a, nach: e.b,
          titel: `Funke springt über: ${this.name(e.a)} und ${this.name(e.b)}`,
          werte: [
            { name: "Spannung vor dem Funken", wert: Math.abs(e.u), einheit: "V" },
            { name: "Luftspalt", wert: e.spalt, einheit: "m" },
            { name: "Feldstärke im Spalt", wert: e.e, einheit: "V/m" },
            { name: "Energie des Funkens", wert: e.energie, einheit: "J" },
            { name: `${this.name(e.a)} danach`, wert: e.nachher[0], einheit: "nC" },
            { name: `${this.name(e.b)} danach`, wert: e.nachher[1], einheit: "nC" },
          ],
          rechnung: {
            formel: "E = U / d ≥ E_Durchschlag ≈ 3 MV/m (Luft);   W = ½·Q·U",
            eingesetzt: `E = ${formatiere(Math.abs(e.u), "V")} / ${formatiere(e.spalt, "m")} = ${formatiere(e.e, "V/m")} ≥ 3 MV/m`,
            ergebnis: `Die Luft wird leitend, die Ladung fließt über den Funken, bis beide Kugeln dasselbe Potential haben (${zahl(e.nachher[0])} nC und ${zahl(e.nachher[1])} nC); die Ladungssumme bleibt, ${formatiere(e.energie, "J")} werden zu Licht, Schall und Wärme`,
          },
        });
      } else if (e.art === "ladung") {
        const [qa, qb] = e.vorher, [na, nb] = e.nachher;
        mach({
          art: "ladung", ort: e.ort, von: e.a, nach: e.b,
          titel: `Ladung gleicht sich aus: ${this.name(e.a)} und ${this.name(e.b)}`,
          werte: [
            { name: "Ladung vorher", wert: qa + qb, einheit: "nC" },
            { name: `${this.name(e.a)} danach`, wert: na, einheit: "nC" },
            { name: `${this.name(e.b)} danach`, wert: nb, einheit: "nC" },
          ],
          rechnung: {
            formel: "Q = Q₁ + Q₂ bleibt; Q₁ : Q₂ = C₁ : C₂ = R₁ : R₂",
            eingesetzt: `${zahl(qa)} nC + ${zahl(qb)} nC = ${zahl(qa + qb)} nC`,
            ergebnis: `${zahl(na)} nC und ${zahl(nb)} nC`,
          },
        });
      } else {
        mach({
          art: "geloest", ort: e.ort, von: e.verbinder,
          titel: "Verbindung löst sich",
          werte: [],
          rechnung: { formel: "Auslöser", eingesetzt: "Zeit, Kraft oder Drehwinkel erreicht", ergebnis: "gelöst" },
        });
      }
    }

    // Schalter: jede Stellungsänderung ist ein Kontakt.
    for (const [id, vorher] of this.schalter) {
      const jetzt = welt.teilWert(id, "geschlossen") ?? 1;
      if (jetzt === vorher) continue;
      this.schalter.set(id, jetzt);
      mach({
        art: "kontakt", ort: this.ort(welt, id), von: id,
        titel: this.aufbau.teile.find(x => x.id === id)?.werte.betaetigung === 1
          ? (jetzt ? "Taster wird gedrückt" : "Taster springt zurück")
          : (jetzt ? "Schalter schließt" : "Schalter öffnet"),
        werte: [{ name: "Stellung", wert: jetzt, einheit: "" }],
        rechnung: jetzt
          ? { formel: "R_Schalter ≈ 0", eingesetzt: "Kontakt geschlossen", ergebnis: "Strom kann fließen" }
          : { formel: "R_Schalter → ∞", eingesetzt: "Kontakt offen", ergebnis: "Stromkreis unterbrochen" },
      });
    }

    // Bimetall: der Streifen springt um, sobald seine Schwelle erreicht ist.
    for (const teil of this.aufbau.teile) {
      if (teil.art !== "bimetall") continue;
      const jetzt = welt.bimetallSchnappt(teil.id);
      if (jetzt === (this.umgesprungen.get(teil.id) ?? false)) continue;
      this.umgesprungen.set(teil.id, jetzt);
      const dT = welt.uebertemperatur(teil.id);
      const schwelle = teil.werte.schwelle ?? 30;
      mach({
        art: "kontakt", ort: this.ort(welt, teil.id), von: teil.id,
        titel: jetzt ? "Bimetall springt um" : "Bimetall springt zurück",
        werte: [
          { name: "Erwärmung", wert: dT, einheit: "K" },
          { name: "Schwelle", wert: schwelle, einheit: "K" },
        ],
        rechnung: jetzt
          ? { formel: "ΔT ≥ ΔT_Schwelle", eingesetzt: `${zahl(dT)} K ≥ ${zahl(schwelle)} K`, ergebnis: "springt um" }
          : { formel: "ΔT ≤ ΔT_Schwelle − 8 K", eingesetzt: `${zahl(dT)} K ≤ ${zahl(schwelle - 8)} K`, ergebnis: "springt zurück" },
      });
    }

    for (const teil of this.aufbau.teile) {
      // Strom: ein Bauteil, durch das zu fließen beginnt.
      if (teil.art !== "schalter" && teil.art !== "oszilloskop" && teil.art !== "tastkopf" && teil.art !== "voltmeter" && teil.art !== "amperemeter" && teil.art !== "zaehler") {
        const m = welt.stromMessung(teil.id);
        // Bei Wechselstrom geht der Strom ständig durch null; da zählt der Effektivwert, sonst feuerte es bei jedem Nulldurchgang.
        const eff = welt.effektiv(teil.id);
        if (this.flanke(`strom:${teil.id}`, eff ? eff.i : Math.abs(m.strom), SCHWELLE.strom)) {
          const p = m.spannung * m.strom;
          // Wechselstrom: Effektivwerte, und die Wirkleistung ist U·I·cos φ — bei Spulen deutlich weniger als U·I.
          const u = eff ? eff.u : Math.abs(m.spannung), i = eff ? eff.i : Math.abs(m.strom), pw = eff ? Math.abs(eff.p) : Math.abs(p);
          mach({
            art: "strom", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `Strom fließt durch ${this.name(teil.id)}`,
            werte: [
              { name: eff ? "Spannung (effektiv)" : "Spannung", wert: u, einheit: "V" },
              { name: eff ? "Stromstärke (effektiv)" : "Stromstärke", wert: i, einheit: "A" },
              { name: eff ? "Wirkleistung" : "Leistung", wert: pw, einheit: "W" },
            ],
            rechnung: eff ? {
              formel: "P = U_eff · I_eff · cos φ",
              eingesetzt: `${zahl(u)} V · ${zahl(i)} A · ${zahl(u * i > 1e-12 ? Math.min(1, pw / (u * i)) : 0)}`,
              ergebnis: `${zahl(pw)} W`,
            } : {
              formel: "P = U·I",
              eingesetzt: `${zahl(Math.abs(m.spannung))} V · ${zahl(Math.abs(m.strom))} A`,
              ergebnis: `${zahl(Math.abs(p))} W`,
            },
          });
        }
      }

      // Fotowiderstand: es wird hell, der Widerstand sinkt.
      if (teil.art === "ldr") {
        const e = welt.beleuchtung(teil.id);
        if (this.flanke(`hell:${teil.id}`, e, SCHWELLE.hell)) {
          const r10 = teil.werte.r10 ?? 10000;
          const ohm = Math.max(50, r10 * (e / 10) ** -LDR_GAMMA);
          mach({
            art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)}: Es wird hell, der Widerstand sinkt`,
            werte: [
              { name: "Beleuchtungsstärke", wert: e, einheit: "lx" },
              { name: "Widerstand", wert: ohm, einheit: "Ohm" },
              { name: "Widerstand bei 10 lx", wert: r10, einheit: "Ohm" },
            ],
            rechnung: {
              formel: "R = R₁₀ · (E / 10 lx)^−γ,  γ = 0,8",
              eingesetzt: `R = ${zahl(r10)} Ω · (${zahl(e)} lx / 10 lx)^−0,8`,
              ergebnis: `R = ${zahl(ohm)} Ω — mehr Licht setzt Ladungsträger frei, der Widerstand fällt`,
            },
          });
        }
      }

      // Solarzelle: sie liefert Strom aus Licht.
      if (teil.art === "solarzelle") {
        const m = welt.stromMessung(teil.id);
        const abgabe = -m.leistung;
        if (this.flanke(`solar:${teil.id}`, abgabe, SCHWELLE.solar)) {
          const n = Math.max(1, Math.round(teil.werte.zellen ?? 1)), fluss = teil.werte.fluss ?? 0.4;
          const iph = welt.photostromVon(teil.id);
          const lichtP = welt.strahlung(teil.id) + ((welt.teilWert(teil.id, "zusatz") ?? 0) * (teil.werte.flaeche ?? 0.01)) / LICHTAUSBEUTE;
          const uoc = leerlaufspannung(iph, fluss, n), mpp = maximaleLeistung(iph, fluss, n);
          mach({
            art: "strom", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} liefert Strom`,
            werte: [
              { name: "Photostrom", wert: iph, einheit: "A" },
              { name: "Leerlaufspannung", wert: uoc, einheit: "V" },
              { name: "Spannung", wert: m.spannung, einheit: "V" },
              { name: "Strom", wert: -m.strom, einheit: "A" },
              { name: "Abgegebene Leistung", wert: abgabe, einheit: "W" },
              { name: "Größte Leistung (MPP)", wert: mpp.p, einheit: "W" },
            ],
            rechnung: {
              formel: "I_ph = S · P_Licht / n,  P = U · I,  η = P / P_Licht  (S = 0,35 A/W, n Zellen in Reihe)",
              eingesetzt: `I_ph = ${EMPFINDLICHKEIT} A/W · ${zahl(lichtP)} W / ${n} = ${zahl(iph)} A; P = ${zahl(m.spannung)} V · ${zahl(-m.strom)} A`,
              ergebnis: `P = ${zahl(abgabe)} W, η = ${zahl(lichtP > 0 ? (100 * abgabe) / lichtP : 0)} % (am MPP wären es ${zahl(mpp.p)} W)`,
            },
          });
        }
      }

      // Licht: ein Teil, auf das Strahlung fällt.
      const strahlung = welt.strahlung(teil.id);
      if (strahlung > 0 && this.flanke(`licht:${teil.id}`, strahlung, SCHWELLE.licht)) {
        mach({
          art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
          titel: `Licht trifft ${this.name(teil.id)}`,
          werte: [{ name: "Strahlungsleistung", wert: strahlung, einheit: "W" }],
          rechnung: {
            formel: "P_Licht = η · P_el",
            eingesetzt: `aufgenommene Leistung des Strahls`,
            ergebnis: `${zahl(strahlung)} W`,
          },
        });
      }

      // Beugungsgitter: Licht läuft in Ordnungen auseinander, und lange Wellen werden stärker gebeugt.
      if (teil.art === "gitter") {
        const durch = welt.gitter(teil.id).filter(g => g.erste !== null);
        if (this.flanke(`gitter:${teil.id}`, durch.length ? 1 : 0, [1, 0.5])) {
          const grad = (r: number) => (r * 180) / Math.PI;
          const striche = teil.werte.striche ?? 300;
          const g = 1000 / striche;
          const kurz = durch[0], lang = durch[durch.length - 1];
          if (durch.length >= 2) {
            mach({
              art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)} fächert das Licht in Spektren auf`,
              werte: [
                { name: "Gitterkonstante g", wert: g, einheit: "µm" },
                { name: `1. Ordnung ${zahl(kurz.lambda)} nm (violett)`, wert: grad(kurz.erste!), einheit: "°" },
                { name: `1. Ordnung ${zahl(lang.lambda)} nm (rot)`, wert: grad(lang.erste!), einheit: "°" },
                { name: "Ordnungen", wert: lang.ordnungen, einheit: "" },
              ],
              rechnung: {
                formel: "sin θ_k = sin θ_ein + k · λ / g",
                eingesetzt: `g = ${zahl(g)} µm; sin θ₁ = ${zahl(lang.lambda)} nm / ${zahl(g * 1000)} nm = ${zahl(Math.sin(lang.erste!))}`,
                ergebnis: `Rot (${zahl(grad(lang.erste!))}°) wird stärker gebeugt als Violett (${zahl(grad(kurz.erste!))}°) — beim Prisma ist es umgekehrt. In der 0. Ordnung bleibt das Licht weiß`,
              },
            });
          } else if (kurz) {
            const lam = (Math.sin(kurz.erste!) - Math.sin(kurz.einfall)) * g * 1000;
            mach({
              art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)} beugt das Licht`,
              werte: [
                { name: "Gitterkonstante g", wert: g, einheit: "µm" },
                { name: "Wellenlänge", wert: kurz.lambda, einheit: "nm" },
                { name: "Winkel der 1. Ordnung", wert: grad(kurz.erste!), einheit: "°" },
                { name: "Ordnungen", wert: kurz.ordnungen, einheit: "" },
              ],
              rechnung: {
                formel: "sin θ_k = sin θ_ein + k · λ / g   ⇒   λ = g · sin θ₁ / 1",
                eingesetzt: `λ = ${zahl(g)} µm · sin ${zahl(grad(kurz.erste!))}°`,
                ergebnis: `λ = ${zahl(lam)} nm: so misst man die Wellenlänge, wenn man den Winkel der 1. Ordnung kennt`,
              },
            });
          }
        }
      }

      // Stromzähler: die Leistung, hochgerechnet auf Tag und Jahr, und was das kostet.
      if (teil.art === "zaehler") {
        const z = welt.zaehler(teil.id);
        if (z && t >= 1 && this.flanke(`zaehler:${teil.id}`, z.p, [1, 0.5])) {
          const euro = (x: number) => `${zahl(x)} €`;
          mach({
            art: "strom", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)}: ${formatiere(z.p, "W")} — ${zahl(z.kwhTag)} kWh am Tag`,
            werte: [
              { name: "Leistung", wert: z.p, einheit: "W" },
              { name: "Energie pro Tag", wert: z.kwhTag, einheit: "kWh" },
              { name: "Kosten pro Tag", wert: z.kostenTag, einheit: "€" },
              { name: "Kosten pro Jahr", wert: z.kostenJahr, einheit: "€" },
            ],
            rechnung: {
              formel: "P = U · I,   E = P · t,   1 kWh = 3,6 MJ,   Kosten = E · Preis",
              eingesetzt: `E = ${formatiere(z.p, "W")} · 24 h = ${zahl(z.kwhTag)} kWh;  Kosten = ${zahl(z.kwhTag)} kWh · ${zahl(z.preis)} €/kWh`,
              ergebnis: `Läuft das Gerät den ganzen Tag, kostet es ${euro(z.kostenTag)}, im Jahr ${euro(z.kostenJahr)}. Eine Kilowattstunde ist die Energie, die ein 1000-W-Gerät in einer Stunde braucht`,
            },
          });
        }
      }

      // Wechselstrom-Leistung: Wirk-, Blind- und Scheinleistung der Quelle und der Leistungsfaktor.
      if (teil.art === "wechselquelle") {
        const e = welt.effektiv(teil.id);
        const f = teil.werte.frequenz ?? 1;
        const hatSpule = this.aufbau.teile.some(x => x.art === "spule");
        const hatKond = this.aufbau.teile.some(x => x.art === "kondensator");
        if (e && (hatSpule || hatKond) && t >= 3 / f && e.i > 1e-3) {
          const S = e.u * e.i, P = Math.min(S, Math.abs(e.p));
          const cos = S > 0 ? P / S : 1;
          const Q = Math.sqrt(Math.max(0, S * S - P * P));
          const kompensiert = hatSpule && hatKond && cos >= 0.9;
          if (this.flanke(`leistung:${teil.id}:${kompensiert ? "k" : "l"}`, e.i, SCHWELLE.strom)) {
            mach({
              art: "strom", ort: this.ort(welt, teil.id), von: teil.id,
              titel: kompensiert
                ? `Blindleistung kompensiert: cos φ = ${zahl(cos)}`
                : `Leistungsdreieck: cos φ = ${zahl(cos)}`,
              werte: [
                { name: "Scheinleistung S", wert: S, einheit: "VA" },
                { name: "Wirkleistung P", wert: P, einheit: "W" },
                { name: "Blindleistung Q", wert: Q, einheit: "var" },
                { name: "Leistungsfaktor cos φ", wert: cos, einheit: "" },
                { name: "Strom aus der Quelle", wert: e.i, einheit: "A" },
              ],
              rechnung: {
                formel: "S = U · I,   P = U · I · cos φ,   Q = √(S² − P²)",
                eingesetzt: `S = ${formatiere(e.u, "V")} · ${formatiere(e.i, "A")} = ${zahl(S)} VA;  cos φ = ${zahl(P)} W / ${zahl(S)} VA`,
                ergebnis: kompensiert
                  ? `cos φ = ${zahl(cos)}: der Kondensator liefert die Blindleistung, die die Spule braucht, direkt vor Ort. Die Quelle muss nur noch ${formatiere(e.i, "A")} liefern, für dieselbe Wirkleistung — dünnere Leitungen, weniger Verlust (so kompensieren Betriebe ihre Motoren)`
                  : `Nur P = ${zahl(P)} W leisten Arbeit; Q = ${zahl(Q)} var pendeln zwischen Quelle und Spule hin und her und belasten trotzdem die Leitung (Strom ${formatiere(e.i, "A")} statt ${formatiere(P / Math.max(e.u, 1e-9), "A")} bei cos φ = 1)`,
              },
            });
          }
        }
      }

      // Glasblock: der Strahl kommt parallel versetzt heraus.
      if (teil.art === "glasblock") {
        const durch = welt.prisma(teil.id);
        if (this.flanke(`block:${teil.id}`, durch.length ? 1 : 0, [1, 0.5])) {
          const grad = (r: number) => (r * 180) / Math.PI;
          const m = durch[Math.floor(durch.length / 2)];
          const alpha = m.einfall;
          const n = m.n;
          const sinB = Math.sin(alpha) / n;
          const beta = Math.asin(Math.min(1, sinB));
          mach({
            art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} versetzt den Strahl parallel`,
            werte: [
              { name: "Brechzahl", wert: n, einheit: "" },
              { name: "Einfallswinkel α", wert: grad(alpha), einheit: "°" },
              { name: "Brechungswinkel β", wert: grad(beta), einheit: "°" },
              { name: "Parallelverschiebung", wert: m.versatz * 100, einheit: "cm" },
            ],
            rechnung: {
              formel: "sin α = n · sin β;   v = d · sin(α − β) / cos β",
              eingesetzt: `sin β = sin ${zahl(grad(alpha))}° / ${zahl(n)} = ${zahl(sinB)} ⇒ β = ${zahl(grad(beta))}°`,
              ergebnis: `Der Strahl kommt ${zahl(m.versatz * 100)} cm neben seiner alten Linie heraus, aber in derselben Richtung: beide Flächen sind parallel, die zweite Brechung macht die erste rückgängig`,
            },
          });
        }
      }

      // Prisma: Licht wird zweimal gebrochen, und jede Farbe anders.
      if (teil.art === "prisma") {
        const durch = welt.prisma(teil.id);
        if (this.flanke(`prisma:${teil.id}`, durch.length ? 1 : 0, [1, 0.5])) {
          const grad = (r: number) => (r * 180) / Math.PI;
          const kurz = durch[0], lang = durch[durch.length - 1];
          const alpha = grad(teil.werte.winkel ?? Math.PI / 3);
          if (durch.length >= 2) {
            const streu = Math.abs(grad(kurz.delta - lang.delta));
            mach({
              art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)} zerlegt weißes Licht in Farben`,
              werte: [
                { name: `Brechzahl ${zahl(kurz.lambda)} nm (violett)`, wert: kurz.n, einheit: "" },
                { name: `Brechzahl ${zahl(lang.lambda)} nm (rot)`, wert: lang.n, einheit: "" },
                { name: "Ablenkung violett", wert: Math.abs(grad(kurz.delta)), einheit: "°" },
                { name: "Ablenkung rot", wert: Math.abs(grad(lang.delta)), einheit: "°" },
                { name: "Auffächerung", wert: streu, einheit: "°" },
              ],
              rechnung: {
                formel: "n₁ · sin α = n₂ · sin β  (an jeder Fläche);   n(λ) = A + B/λ²",
                eingesetzt: `n(${zahl(kurz.lambda)} nm) = ${zahl(kurz.n)}, n(${zahl(lang.lambda)} nm) = ${zahl(lang.n)}, brechender Winkel ${zahl(alpha)}°`,
                ergebnis: `Kurzwelliges Licht sieht die größere Brechzahl und wird stärker abgelenkt: Violett um ${zahl(Math.abs(grad(kurz.delta)))}°, Rot um ${zahl(Math.abs(grad(lang.delta)))}° — die Farben fächern sich um ${zahl(streu)}° auf (Dispersion)`,
              },
            });
          } else if (kurz && kurz.total > 0) {
            const grenz = grad(Math.asin(1 / kurz.n));
            mach({
              art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Totalreflexion`,
              werte: [
                { name: "Brechzahl", wert: kurz.n, einheit: "" },
                { name: "Grenzwinkel", wert: grenz, einheit: "°" },
                { name: "Totalreflexionen im Glas", wert: kurz.total, einheit: "" },
                { name: "Ablenkung insgesamt", wert: Math.abs(grad(kurz.delta)), einheit: "°" },
              ],
              rechnung: {
                formel: "sin α_g = n₂ / n₁ = 1 / n",
                eingesetzt: `sin α_g = 1 / ${zahl(kurz.n)}`,
                ergebnis: `Grenzwinkel ${zahl(grenz)}°. Das Licht trifft die Fläche im Glas steiler (45°) und kommt nicht mehr heraus: es wird ${kurz.total}-mal vollständig zurückgeworfen und dreht um ${zahl(Math.abs(grad(kurz.delta)))}° (Umkehrprisma, Fahrradrückstrahler, Glasfaser)`,
              },
            });
          } else if (kurz) {
            const nMin = kurz.n;
            const deltaMin = 2 * Math.asin(Math.min(1, nMin * Math.sin(((alpha / 2) * Math.PI) / 180))) * (180 / Math.PI) - alpha;
            mach({
              art: "licht", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)} lenkt Licht ab`,
              werte: [
                { name: "Brechzahl", wert: kurz.n, einheit: "" },
                { name: "Einfallswinkel", wert: grad(kurz.einfall), einheit: "°" },
                { name: "Ablenkung", wert: Math.abs(grad(kurz.delta)), einheit: "°" },
                { name: "Kleinste mögliche Ablenkung", wert: deltaMin, einheit: "°" },
              ],
              rechnung: {
                formel: "n₁ · sin α = n₂ · sin β  (zweimal);   δ_min = 2·arcsin(n · sin(γ/2)) − γ",
                eingesetzt: `n = ${zahl(kurz.n)}, brechender Winkel γ = ${zahl(alpha)}°, Einfall ${zahl(grad(kurz.einfall))}°`,
                ergebnis: `Das Licht wird zur dickeren Seite (Basis) hin um ${zahl(Math.abs(grad(kurz.delta)))}° abgelenkt; weniger als ${zahl(deltaMin)}° geht nie, das ist die Ablenkung bei symmetrischem Durchgang`,
              },
            });
          }
        }
      }

      // Transformator: zwei gekoppelte Spulen, auf der einen liegt Wechselspannung, auf der anderen entsteht eine.
      if (teil.art === "spule") {
        for (const andere of this.aufbau.teile) {
          if (andere.art !== "spule" || andere.id <= teil.id) continue;
          const mm = welt.gegeninduktivitaet(teil.id, andere.id);
          const ea = welt.effektiv(teil.id), eb = welt.effektiv(andere.id);
          if (!mm || !ea || !eb) continue;
          const la = welt.induktivitaet(teil.id), lb = welt.induktivitaet(andere.id);
          const k = Math.abs(mm) / Math.sqrt(la * lb);
          if (!this.flanke(`trafo:${teil.id}|${andere.id}`, k > 0.2 ? Math.min(ea.u, eb.u) : 0, SCHWELLE.trafo)) continue;
          // Primär ist die Spule, die Leistung aufnimmt; die andere gibt sie weiter.
          const [p, s, ep, es] = ea.p >= eb.p ? [teil, andere, ea, eb] : [andere, teil, eb, ea];
          const n1 = Math.max(1, Math.round(p.werte.windungen ?? 200)), n2 = Math.max(1, Math.round(s.werte.windungen ?? 200));
          mach({
            art: "induktion", ort: this.ort(welt, s.id), von: p.id, nach: s.id,
            titel: `Transformator: ${this.name(p.id)} speist ${this.name(s.id)}`,
            werte: [
              { name: "Primärspannung (effektiv)", wert: ep.u, einheit: "V" },
              { name: "Sekundärspannung (effektiv)", wert: es.u, einheit: "V" },
              { name: "Windungen primär / sekundär", wert: n2 / n1, einheit: "" },
              { name: "Kopplung k", wert: k, einheit: "" },
              { name: "Leistung primär", wert: Math.abs(ep.p), einheit: "W" },
              { name: "Leistung sekundär", wert: Math.abs(es.p), einheit: "W" },
            ],
            rechnung: {
              formel: "U₂ / U₁ = k · N₂ / N₁   (ohne Last);  I₂ / I₁ = N₁ / N₂",
              eingesetzt: `${zahl(k)} · ${n2} / ${n1}`,
              ergebnis: `U₂ = ${zahl(k * (n2 / n1) * ep.u)} V erwartet, ${zahl(es.u)} V gemessen`,
            },
          });
        }
      }

      // Induktion: der Fluss durch eine Spule ändert sich so schnell, dass eine Spannung entsteht.
      if (teil.art === "spule") {
        const { fluss, emk } = welt.induktion(teil.id);
        if (this.ruhig(`induktion:${teil.id}`, t) && this.flanke(`induktion:${teil.id}`, Math.abs(emk), SCHWELLE.induktion)) {
          this.zuletzt.set(`induktion:${teil.id}`, t);
          const n = Math.max(1, Math.round(teil.werte.windungen ?? 200));
          mach({
            art: "induktion", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `Induktionsspannung in ${this.name(teil.id)}`,
            werte: [
              { name: "Fluss durch alle Windungen", wert: fluss, einheit: "Wb" },
              { name: "Windungen", wert: n, einheit: "" },
              { name: "Änderung des Flusses", wert: -emk, einheit: "Wb/s" },
              { name: "Induktionsspannung", wert: emk, einheit: "V" },
            ],
            rechnung: {
              formel: "U = −N · ΔΦ/Δt   (Lenz: sie wirkt der Ursache entgegen)",
              eingesetzt: `−(${zahl(-emk)} Wb/s)`,
              ergebnis: `${zahl(emk)} V`,
            },
          });
        }
      }

      // Radioaktivität: das Zählrohr beginnt zu zählen, und das Präparat hat seine Hälfte verloren.
      if (teil.art === "zaehlrohr") {
        const z = welt.zaehlrohr(teil.id);
        if (z && this.flanke(`zaehlrate:${teil.id}`, z.rate, SCHWELLE.zaehlrate)) {
          mach({
            art: "zerfall", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} zählt`,
            werte: [
              { name: "Impulse in der letzten Sekunde", wert: z.rate, einheit: "1/s" },
              { name: "Zählstand", wert: z.stand, einheit: "" },
            ],
            rechnung: {
              formel: "p = A_Fenster / (4π r²) · Durchlass · Nachweis",
              eingesetzt: "Teilchen fliegen in alle Richtungen; nur die, die das Fenster treffen, zählen",
              ergebnis: `${zahl(z.rate)} Impulse/s`,
            },
          });
        }
      }
      if (teil.art === "praeparat") {
        const p = welt.praeparat(teil.id);
        if (p && p.kerne <= p.start / 2 && !this.scharf.get(`halb:${teil.id}`)) {
          this.scharf.set(`halb:${teil.id}`, true);
          const t12 = teil.werte.halbwertszeit ?? 8;
          mach({
            art: "zerfall", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `Die Hälfte von ${this.name(teil.id)} ist zerfallen`,
            werte: [
              { name: "Kerne übrig", wert: p.kerne, einheit: "" },
              { name: "Kerne zu Beginn", wert: p.start, einheit: "" },
              { name: "Halbwertszeit", wert: t12, einheit: "s" },
            ],
            rechnung: {
              formel: "N(t) = N₀ · 2^(−t/T½)",
              eingesetzt: `${zahl(p.start)} · 2^(−${zahl(t)} s / ${zahl(t12)} s)`,
              ergebnis: `≈ ${zahl(p.start * 2 ** (-t / t12))} Kerne erwartet, ${zahl(p.kerne)} gezählt`,
            },
          });
        }
      }

      // Wellenseil: die Welle erreicht das Ende, steht, oder zwei Wellen treffen sich.
      if (teil.art === "wellenseil") {
        const s = welt.seil(teil.id);
        if (s) {
          const v = (k: string, d: number) => welt.teilWert(teil.id, k) ?? teil.werte[k] ?? d;
          const a1 = v("amplitude", 0.03), a2 = v("amplitude2", 0), f1 = v("frequenz", 1), f2 = v("frequenz2", 1);
          const lose = v("ende", 0) > 0.5, L = s.laenge, c = s.c;
          const n = s.y.length, rand = Math.round(n * 0.04);
          const a = Math.max(a1, a2);

          // Die Welle kommt am anderen Ende an und wird zurückgeworfen.
          const kommt = a1 > 0 && a2 === 0 ? s.huelle[n - 1 - rand] : 0;
          if (a > 0 && this.flanke(`seilende:${teil.id}`, kommt, [0.4 * a1, 0.1 * a1])) {
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Die Welle erreicht das Ende`,
              werte: [
                { name: "Wellengeschwindigkeit", wert: c, einheit: "m/s" },
                { name: "Wellenlänge", wert: c / f1, einheit: "m" },
                { name: "Frequenz", wert: f1, einheit: "Hz" },
                { name: "Laufzeit", wert: L / c, einheit: "s" },
              ],
              rechnung: {
                formel: "c = √(F / μ),  λ = c / f,  t = L / c",
                eingesetzt: `c = √(${zahl(v("spannung", 0.2))} N / ${zahl(v("belag", 0.05))} kg/m) = ${zahl(c)} m/s; λ = ${zahl(c)} / ${zahl(f1)} Hz = ${zahl(c / f1)} m`,
                ergebnis: lose
                  ? "am losen Ende wird die Welle ohne Phasensprung zurückgeworfen"
                  : "am festen Ende wird die Welle mit Phasensprung π (umgekehrt) zurückgeworfen",
              },
            });
          }

          // Zwei Erreger: die Wellen treffen sich in der Mitte und addieren sich.
          if (a1 > 0 && a2 > 0 && this.flanke(`seiltreffen:${teil.id}`, welt.t >= L / (2 * c) ? 1 : 0, [1, 0.5])) {
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Zwei Wellen treffen sich (Interferenz)`,
              werte: [
                { name: "Auslenkung links", wert: a1, einheit: "m" },
                { name: "Auslenkung rechts", wert: a2, einheit: "m" },
                { name: "Frequenz links", wert: f1, einheit: "Hz" },
                { name: "Frequenz rechts", wert: f2, einheit: "Hz" },
              ],
              rechnung: {
                formel: "Überlagerung: y = y₁ + y₂;  größte Auslenkung a₁ + a₂, kleinste |a₁ − a₂|",
                eingesetzt: `a₁ + a₂ = ${zahl(a1)} m + ${zahl(a2)} m, |a₁ − a₂| = ${zahl(Math.abs(a1 - a2))} m`,
                ergebnis: Math.abs(f1 - f2) < 0.05
                  ? `gleiche Frequenz: das Muster steht (Knoten und Bäuche)`
                  : `verschiedene Frequenzen (${zahl(f1)} und ${zahl(f2)} Hz): das Muster wandert, Schwebung mit ${zahl(Math.abs(f1 - f2))} Hz`,
              },
            });
          }

          // Stehende Welle: die Knotenzahl bleibt über zwei Sekunden gleich.
          const st = this.seilKnoten.get(teil.id) ?? { k: 0, n: 0, gemeldet: 0 };
          if (s.knoten === st.k) st.n++; else { st.k = s.knoten; st.n = 0; }
          if (st.n === Math.round(2 / TAKT_BEO) && st.k >= 1 && st.k !== st.gemeldet) {
            st.gemeldet = st.k;
            const lambda = lose ? 4 * L / (2 * st.k + 1) : 2 * L / (st.k + 1);
            const fn = c / lambda;
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Stehende Welle mit ${st.k} ${st.k === 1 ? "Knoten" : "Knoten"}`,
              werte: [
                { name: "Knoten", wert: st.k, einheit: "" },
                { name: "Wellenlänge", wert: lambda, einheit: "m" },
                { name: "Eigenfrequenz", wert: fn, einheit: "Hz" },
                { name: "Knotenabstand", wert: lambda / 2, einheit: "m" },
              ],
              rechnung: lose
                ? {
                  formel: "ein festes und ein loses Ende: L = (2n − 1) · λ/4,  f = (2n − 1) · c / (4L)",
                  eingesetzt: `n = ${st.k + 1}: λ = 4 · ${zahl(L)} m / ${2 * st.k + 1} = ${zahl(lambda)} m, f = ${zahl(c)} / ${zahl(lambda)}`,
                  ergebnis: `f = ${zahl(fn)} Hz — die Welle läuft hin und her und überlagert sich mit sich selbst`,
                }
                : {
                  formel: "zwei feste Enden: L = n · λ/2,  f = n · c / (2L)",
                  eingesetzt: `n = ${st.k + 1}: λ = 2 · ${zahl(L)} m / ${st.k + 1} = ${zahl(lambda)} m, f = ${zahl(c)} m/s / ${zahl(lambda)} m`,
                  ergebnis: `f = ${zahl(fn)} Hz — Resonanz: hin- und rücklaufende Welle überlagern sich zu Knoten und Bäuchen`,
                },
            });
          } else if (st.k === 0 && st.n > 120) st.gemeldet = 0;
          this.seilKnoten.set(teil.id, st);
        }
      }

      // Oszilloskop: die Schwingung ist vermessen, und bei zwei Kanälen die Phase.
      if (teil.art === "oszilloskop") {
        const o = welt.oszi(teil.id);
        if (o && o.f && o.periode) {
          const spitze = o.upp / 2;
          if (this.flanke(`oszi:f:${teil.id}`, o.perioden >= 3 ? 1 : 0, [1, 0.5])) {
            const sinus = o.ueff > 1e-9 && Math.abs((spitze - Math.abs(o.mittel)) / o.ueff - Math.SQRT2) < 0.12;
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Schwingung vermessen`,
              werte: [
                { name: "Frequenz", wert: o.f, einheit: "Hz" }, { name: "Periode", wert: o.periode, einheit: "s" },
                { name: "Spitzenwert Û", wert: spitze, einheit: "V" }, { name: "Spitze-Spitze", wert: o.upp, einheit: "V" },
                { name: "Effektivwert", wert: o.ueff, einheit: "V" },
              ],
              rechnung: {
                formel: "f = 1 / T;   U_ss = 2 · Û;   U_eff = Û / √2",
                eingesetzt: `f = 1 / ${zahl(o.periode)} s = ${zahl(o.f)} Hz;  Û = ${zahl(spitze)} V;  Û / √2 = ${zahl(spitze / Math.SQRT2)} V`,
                ergebnis: sinus
                  ? `gemessen U_eff = ${zahl(o.ueff)} V: die Spannung ist sinusförmig (Û / U_eff = √2)`
                  : `gemessen U_eff = ${zahl(o.ueff)} V weicht von Û/√2 ab: die Kurve ist kein reiner Sinus (oder sie hat einen Gleichanteil)`,
              },
            });
          }
          if (o.phase !== null && this.flanke(`oszi:phase:${teil.id}`, o.perioden >= 4 ? 1 : 0, [1, 0.5])) {
            const phi = o.phase, T = o.periode, dt = (phi / 360) * T;
            const art = Math.abs(phi) < 10 ? "gleichphasig (Berge treffen zusammen)"
              : Math.abs(phi) > 170 ? "gegenphasig (Berg trifft Tal)"
              : Math.abs(Math.abs(phi) - 90) < 12 ? "um eine Viertelperiode versetzt (≈ 90°)"
              : `um ${zahl(Math.abs(phi))}° versetzt`;
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Phasenverschiebung gemessen`,
              werte: [
                { name: "Phasenwinkel", wert: phi, einheit: "°" }, { name: "Zeitversatz", wert: dt, einheit: "s" },
                { name: "Periode", wert: T, einheit: "s" },
              ],
              rechnung: {
                formel: "Δφ = 360° · Δt / T",
                eingesetzt: `Δφ = 360° · ${zahl(dt)} s / ${zahl(T)} s = ${zahl(phi)}°`,
                ergebnis: `Kanal 2 ist gegen Kanal 1 ${art}${phi < -10 && phi > -170 ? "; Kanal 2 eilt voraus" : phi > 10 && phi < 170 ? "; Kanal 2 hinkt nach" : ""}`,
              },
            });
          }
        }
      }

      // Wellenwanne: Ausbreitung, Beugung, Interferenz, Reflexion, Brechung — jeweils, wenn das Muster steht.
      if (teil.art === "wellenwanne") {
        const wa = welt.wanne(teil.id);
        if (wa) {
          const v = (k: string, d: number) => welt.teilWert(teil.id, k) ?? teil.werte[k] ?? d;
          const f = v("frequenz", 2), lambda = wa.lambda, amp = v("amplitude", 0.004);
          const quelle = Math.round(v("quelle", 0)), hind = Math.round(v("hindernis", 0));
          const abstand = v("abstand", 0.2), b = v("spalt", 0.08), a = v("spaltabstand", 0.2);
          const winkel = (v("winkel", Math.PI / 6) * 180) / Math.PI, verh = v("verhaeltnis", 0.5);
          // Das Muster steht, wenn die Welle hinter dem Hindernis angekommen ist und zwei Perioden vergangen sind.
          const steht = amp > 0 && wa.hintenSeit >= 0 && wa.t >= wa.hintenSeit + 2 / f ? 1 : 0;
          const ort = this.ort(welt, teil.id);
          const grund = { art: "schwingung" as const, ort, von: teil.id };
          const lam = { name: "Wellenlänge", wert: lambda, einheit: "m" };
          if (hind === HINDERNIS.frei && quelle !== QUELLE.zwei && this.flanke(`wanne:welle:${teil.id}`, steht, [1, 0.5])) {
            mach({
              ...grund,
              titel: `${this.name(teil.id)}: ${quelle === QUELLE.linie ? "Ebene" : "Kreis"}wellen breiten sich aus`,
              werte: [{ name: "Wellengeschwindigkeit", wert: C_TIEF, einheit: "m/s" }, { name: "Frequenz", wert: f, einheit: "Hz" }, lam, { name: "Periode", wert: 1 / f, einheit: "s" }],
              rechnung: {
                formel: "c = λ · f,   λ = c / f",
                eingesetzt: `λ = ${zahl(C_TIEF)} m/s / ${zahl(f)} Hz = ${zahl(lambda)} m`,
                ergebnis: `die Wellenberge haben ${zahl(lambda)} m Abstand und laufen mit ${zahl(C_TIEF)} m/s; je höher f, desto kürzer λ`,
              },
            });
          }
          if (hind === HINDERNIS.spalt && this.flanke(`wanne:spalt:${teil.id}`, steht, [1, 0.5])) {
            const al = Wannen.erstesMinimum(lambda, b);
            mach({
              ...grund,
              titel: `${this.name(teil.id)}: Beugung am Spalt`,
              werte: [lam, { name: "Spaltbreite", wert: b, einheit: "m" }, { name: "Verhältnis λ / b", wert: lambda / b, einheit: "" }, ...(al === null ? [] : [{ name: "Erstes Minimum", wert: al, einheit: "°" }])],
              rechnung: {
                formel: "sin α₁ = λ / b   (erstes Minimum; geht nur für b > λ)",
                eingesetzt: `sin α₁ = ${zahl(lambda)} m / ${zahl(b)} m = ${zahl(lambda / b)}`,
                ergebnis: al === null
                  ? "der Spalt ist enger als die Wellenlänge: hinter ihm läuft eine Kreiswelle (b < λ)"
                  : `α₁ = ${zahl(al)}° — je enger der Spalt, desto breiter der Fächer`,
              },
            });
          }
          const doppel = hind === HINDERNIS.doppel;
          if ((doppel || (quelle === QUELLE.zwei && hind === HINDERNIS.frei)) && this.flanke(`wanne:inter:${teil.id}`, steht, [1, 0.5])) {
            const d = doppel ? a : abstand;
            const s1 = Math.min(1, lambda / d);
            mach({
              ...grund,
              titel: `${this.name(teil.id)}: Interferenz von zwei Wellen`,
              werte: [lam, { name: doppel ? "Abstand der Spalte" : "Abstand der Erreger", wert: d, einheit: "m" }, { name: "Verstärkungslinien", wert: Wannen.maxima(d, lambda), einheit: "" }, { name: "Erstes Maximum", wert: (Math.asin(s1) * 180) / Math.PI, einheit: "°" }],
              rechnung: {
                formel: "Verstärkung: Δs = k · λ;  Auslöschung: Δs = (k + ½) · λ;  sin α_k = k · λ / d",
                eingesetzt: `sin α₁ = ${zahl(lambda)} m / ${zahl(d)} m = ${zahl(s1)}`,
                ergebnis: lambda >= d ? "d < λ: es gibt nur die mittlere Verstärkungslinie" : `es gibt ${Wannen.maxima(d, lambda)} Verstärkungslinien (k = 0, ±1, …); dazwischen löschen sich die Wellen aus`,
              },
            });
          }
          if (hind === HINDERNIS.spiegel && this.flanke(`wanne:refl:${teil.id}`, steht || wa.t > 2.2 / f + 1.2 ? 1 : 0, [1, 0.5])) {
            mach({
              ...grund,
              titel: `${this.name(teil.id)}: Reflexion an der Wand`,
              werte: [{ name: "Einfallswinkel", wert: winkel, einheit: "°" }, { name: "Ausfallswinkel", wert: winkel, einheit: "°" }, { name: "Drehung der Welle", wert: 2 * winkel, einheit: "°" }, lam],
              rechnung: {
                formel: "α = α′   (Einfallswinkel = Ausfallswinkel, beide zum Lot)",
                eingesetzt: `α = α′ = ${zahl(winkel)}°`,
                ergebnis: `die reflektierte Welle läuft um 2 · ${zahl(winkel)}° = ${zahl(2 * winkel)}° gedreht zurück; die Wellenlänge bleibt ${zahl(lambda)} m`,
              },
            });
          }
          if (hind === HINDERNIS.flach && this.flanke(`wanne:bruch:${teil.id}`, steht, [1, 0.5])) {
            const beta = Wannen.brechung(winkel, verh);
            mach({
              ...grund,
              titel: `${this.name(teil.id)}: Brechung im Flachwasser`,
              werte: [{ name: "Einfallswinkel α", wert: winkel, einheit: "°" }, { name: "Brechungswinkel β", wert: beta, einheit: "°" }, { name: "c im Flachen", wert: C_TIEF * verh, einheit: "m/s" }, { name: "λ im Flachen", wert: lambda * verh, einheit: "m" }],
              rechnung: {
                formel: "sin α / sin β = c₁ / c₂ = λ₁ / λ₂",
                eingesetzt: `sin β = sin ${zahl(winkel)}° · ${zahl(verh)} = ${zahl(Math.sin((winkel * Math.PI) / 180) * verh)}`,
                ergebnis: `β = ${zahl(beta)}° — beim Gang ins langsamere Wasser knickt die Welle zum Lot hin; f bleibt ${zahl(f)} Hz, λ schrumpft auf ${zahl(lambda * verh)} m`,
              },
            });
          }
        }
      }

      // Dampf: das Wasser siedet, und der Dampf hebt den Kolben.
      if (teil.art === "dampfzylinder") {
        const gz = welt.gas(teil.id);
        const dm = gz?.dampf;
        if (gz && dm) {
          // Es siedet, sobald der Dampfdruck den Druck von außen erreicht: Luft plus Last auf dem Kolben.
          const masse = (welt.teilWert(teil.id, "last") ?? teil.werte.last ?? 0) + 0.05;
          const aussen = 101325 + masse * 9.81 / gz.flaeche;
          const anteil = dm.pDampf / aussen;
          const wasser = dm.nWasser - dm.nDampf > 1e-9;
          if (this.flanke(`siedet:${teil.id}`, wasser ? anteil : 0, SCHWELLE.siedet)) {
            mach({
              art: "waerme", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Das Wasser siedet`,
              werte: [
                { name: "Temperatur", wert: gz.temperatur, einheit: "K" },
                { name: "Dampfdruck", wert: dm.pDampf, einheit: "Pa" },
                { name: "Verdampfungsleistung", wert: dm.verdampfung, einheit: "W" },
                { name: "Zugeführte Wärme", wert: dm.waerme, einheit: "J" },
              ],
              rechnung: {
                formel: "Sieden, wenn p_D(T) = p_außen (Antoine); Wärme zum Verdampfen: Q = L · n",
                eingesetzt: `p_D(${zahl(gz.temperatur)} K) = ${zahl(dm.pDampf)} Pa ≈ ${zahl(gz.druck)} Pa, L = ${zahl(verdampfungswaerme(gz.temperatur) / 1000)} kJ/mol`,
                ergebnis: `die Temperatur bleibt bei ${zahl(gz.temperatur - 273.15)} °C, bis das Wasser verdampft ist`,
              },
            });
          }
          const hub = gz.h - gz.start;
          for (const [vorzeichen, titel] of [[1, "Dampf hebt den Kolben"], [-1, "Dampf kondensiert, der Kolben sinkt"]] as const) {
            if (!this.flanke(`dampf${vorzeichen}:${teil.id}`, vorzeichen * hub, SCHWELLE.gasHub)) continue;
            const last = ((welt.teilWert(teil.id, "last") ?? teil.werte.last ?? 0) + 0.05);
            const nutz = Math.max(0, last * 9.81 * hub);
            mach({
              art: "druck", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: ${titel}`,
              werte: [
                { name: "Druck", wert: gz.druck, einheit: "Pa" },
                { name: "Temperatur", wert: gz.temperatur, einheit: "K" },
                { name: "Arbeit des Dampfes", wert: gz.arbeit, einheit: "J" },
                { name: "Zugeführte Wärme", wert: dm.waerme, einheit: "J" },
              ],
              rechnung: {
                formel: "Wirkungsgrad η = m · g · Δh / Q  (Obergrenze: Carnot, 1 − T_kalt / T_heiß)",
                eingesetzt: `η = ${zahl(last)} kg · 9,81 · ${zahl(hub * 100)} cm / ${zahl(dm.waerme)} J; Carnot ≤ ${zahl(100 * (1 - 293.15 / Math.max(293.16, gz.temperatur)))} %`,
                ergebnis: `η = ${zahl(dm.waerme > 1 ? 100 * nutz / dm.waerme : 0)} %`,
              },
            });
          }
        }
      }

      // Gas: der Kolben ist merklich gewandert.
      if (teil.art === "gaszylinder") {
        const gz = welt.gas(teil.id);
        if (gz) {
          const hub = gz.h - gz.start;
          for (const [vorzeichen, titel] of [[1, "Gas dehnt sich aus"], [-1, "Gas wird zusammengedrückt"]] as const) {
            if (!this.flanke(`gas${vorzeichen}:${teil.id}`, vorzeichen * hub, SCHWELLE.gasHub)) continue;
            const waermer = Math.abs(gz.temperatur - 293.15) > 2;
            const v0 = gz.start * gz.flaeche;
            mach({
              art: "druck", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: ${titel}`,
              werte: [
                { name: "Druck", wert: gz.druck, einheit: "Pa" },
                { name: "Volumen", wert: gz.volumen, einheit: "m³" },
                { name: "Temperatur", wert: gz.temperatur, einheit: "K" },
                { name: "Stoffmenge", wert: gz.n, einheit: "mol" },
                { name: "Arbeit des Gases", wert: gz.arbeit, einheit: "J" },
              ],
              rechnung: waermer
                ? {
                  formel: "bei konstantem Druck: V / T = const (Gay-Lussac), W = p · ΔV",
                  eingesetzt: `V = ${zahl(v0 * 1e6)} cm³ · ${zahl(gz.temperatur)} K / 293,15 K`,
                  ergebnis: `${zahl(gz.volumen * 1e6)} cm³, W = ${zahl(gz.arbeit)} J`,
                }
                : {
                  formel: "bei konstanter Temperatur: p₁ · V₁ = p₂ · V₂ (Boyle-Mariotte)",
                  eingesetzt: `${zahl(gz.druck0)} Pa · ${zahl(v0 * 1e6)} cm³ = p · ${zahl(gz.volumen * 1e6)} cm³`,
                  ergebnis: `p = ${zahl(gz.druck0 * v0 / gz.volumen)} Pa`,
                },
            });
          }
        }
      }

      // Schall: eine Gabel schwingt mit, ein Mikrofon hört.
      if (teil.art === "stimmgabel" && welt.gabelAnregung(teil.id) === "resonanz") {
        const p = welt.schallLeistung(teil.id);
        if (this.flanke(`resonanz:${teil.id}`, p, SCHWELLE.resonanz)) {
          const f0 = teil.werte.frequenz ?? 440;
          mach({
            art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} schwingt mit (Resonanz)`,
            werte: [
              { name: "Tonhöhe", wert: f0, einheit: "Hz" },
              { name: "Schwingungsenergie", wert: welt.schwingungsenergie(teil.id), einheit: "J" },
              { name: "Schallleistung", wert: p, einheit: "W" },
            ],
            rechnung: {
              formel: "Resonanz: f_Erreger = f_Eigen,  g(f) = 1 / (1 + (2Q·Δf/f₀)²)",
              eingesetzt: "die Gabel nimmt aus dem Schall mit ihrer Eigenfrequenz Leistung auf (A = λ²/4π) und strahlt sie wieder ab",
              ergebnis: `${zahl(p)} W Schallleistung`,
            },
          });
        }
      }
      if (teil.art === "lautsprecher") {
        const p = welt.schallLeistung(teil.id);
        if (this.flanke(`spielt:${teil.id}`, p, SCHWELLE.spielt)) {
          const f = welt.teilWert(teil.id, "frequenz") ?? 440;
          const eta = welt.teilWert(teil.id, "wirkungsgrad") ?? 0.005;
          mach({
            art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} spielt`,
            werte: [
              { name: "Tonhöhe", wert: f, einheit: "Hz" },
              { name: "Wellenlänge in Luft", wert: SCHALL / f, einheit: "m" },
              { name: "Schallleistung", wert: p, einheit: "W" },
            ],
            rechnung: {
              formel: "P_Schall = η · P_el,  λ = c / f",
              eingesetzt: `${zahl(eta * 100)} % der elektrischen Leistung; ${zahl(SCHALL)} m/s / ${zahl(f)} Hz`,
              ergebnis: `${zahl(p)} W Schall, λ = ${zahl(SCHALL / f)} m`,
            },
          });
        }
      }
      if (teil.art === "mikrofon") {
        const h = welt.hoert(teil.id);
        if (h && this.flanke(`pegel:${teil.id}`, h.pegel, SCHWELLE.pegel)) {
          const q = h.lauteste;
          mach({
            art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} hört ${zahl(h.pegel)} dB`,
            werte: [
              { name: "Schallpegel", wert: h.pegel, einheit: "dB" },
              { name: "Intensität", wert: h.intensitaet, einheit: "W/m²" },
              ...(q ? [
                { name: "Frequenz der lautesten Quelle", wert: q.frequenz, einheit: "Hz" },
                { name: "Abstand zu ihr", wert: q.abstand, einheit: "m" },
                { name: "Laufzeit des Schalls", wert: q.abstand / SCHALL, einheit: "s" },
              ] : []),
            ],
            rechnung: {
              formel: "L = 10 · lg(I / I₀),  I = P / (4π r²),  I₀ = 10⁻¹² W/m²",
              eingesetzt: `10 · lg(${zahl(h.intensitaet)} W/m² / 10⁻¹² W/m²)`,
              ergebnis: `${zahl(h.pegel)} dB`,
            },
          });
        }
      }

      // Carnot-Kreisprozess: ein Umlauf ist geschlossen, die Grenze ist fast erreicht, oder die Maschine steht.
      if (teil.art === "carnotmaschine") {
        const c = welt.carnot(teil.id);
        const z = c?.letzter;
        if (c && z) {
          const vor = z.richtung === 1;
          const th = c.heiss, tk = c.kalt;
          if (this.flanke(`carnot:zyklus:${teil.id}:${z.richtung}`, c.zyklen, [1, 0.5])) {
            const verloren = Math.abs(z.qHeiss + z.qKalt - z.arbeit);
            mach({
              art: "waerme", ort: this.ort(welt, teil.id), von: teil.id,
              titel: vor
                ? `${this.name(teil.id)}: Umlauf, η = ${zahl((z.eta ?? 0) * 100)} %`
                : `${this.name(teil.id)}: Wärmepumpe, ε = ${zahl(z.copHeizen ?? 0)}`,
              werte: vor ? [
                { name: "aufgenommene Wärme Q_zu", wert: z.qHeiss, einheit: "J" },
                { name: "abgegebene Wärme Q_ab", wert: -z.qKalt, einheit: "J" },
                { name: "Nutzarbeit W", wert: z.arbeit, einheit: "J" },
                { name: "Wirkungsgrad η", wert: z.eta ?? 0, einheit: "" },
                { name: "Carnot-Grenze 1 − T_k/T_h", wert: z.etaGrenze, einheit: "" },
                { name: "Leistung", wert: z.arbeit / z.zeit, einheit: "W" },
                { name: "erzeugte Entropie", wert: z.entropie, einheit: "J/K" },
              ] : [
                { name: "aufgenommene Arbeit", wert: -z.arbeit, einheit: "J" },
                { name: "dem kalten Bad entzogen", wert: z.qKalt, einheit: "J" },
                { name: "an das heiße Bad abgegeben", wert: -z.qHeiss, einheit: "J" },
                { name: "Leistungszahl Heizen ε", wert: z.copHeizen ?? 0, einheit: "" },
                { name: "Grenze T_h/(T_h − T_k)", wert: z.copHeizenGrenze, einheit: "" },
                { name: "Leistungszahl Kühlen", wert: z.copKuehlen ?? 0, einheit: "" },
                { name: "erzeugte Entropie", wert: z.entropie, einheit: "J/K" },
              ],
              rechnung: vor ? {
                formel: "η = W / Q_zu = 1 − Q_ab / Q_zu;   η_Carnot = 1 − T_k / T_h",
                eingesetzt: `η = ${zahl(z.arbeit)} J / ${zahl(z.qHeiss)} J = ${zahl((z.eta ?? 0) * 100)} %;   η_Carnot = 1 − ${zahl(tk)} K / ${zahl(th)} K = ${zahl(z.etaGrenze * 100)} %`,
                ergebnis: (z.eta ?? 0) > z.etaGrenze * 0.97
                  ? `fast an der Grenze: besser geht es zwischen diesen Temperaturen nicht (Energie bleibt erhalten: Q_zu − Q_ab − W = ${zahl(verloren)} J)`
                  : `${zahl(z.etaGrenze * 100 - (z.eta ?? 0) * 100)} Prozentpunkte unter der Grenze: der Wärmeübergang ist zu langsam, es entstehen ${zahl(z.entropie)} J/K Entropie`,
              } : {
                formel: "ε_heizen = Q_ab / W;   Grenze T_h / (T_h − T_k)",
                eingesetzt: `ε = ${zahl(-z.qHeiss)} J / ${zahl(-z.arbeit)} J = ${zahl(z.copHeizen ?? 0)};   Grenze = ${zahl(th)} K / (${zahl(th)} K − ${zahl(tk)} K) = ${zahl(z.copHeizenGrenze)}`,
                ergebnis: `je ${zahl(-z.arbeit)} J Arbeit werden ${zahl(-z.qHeiss)} J ins heiße Bad gepumpt, ${zahl(z.qKalt)} J stammen aus dem kalten`,
              },
            });
          }
          const nah = vor ? (z.eta ?? 0) / z.etaGrenze : (z.copHeizen ?? 0) / z.copHeizenGrenze;
          if (this.flanke(`carnot:nah:${teil.id}:${z.richtung}`, nah, [0.9, 0.8])) {
            mach({
              art: "waerme", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: nahe der Carnot-Grenze (${zahl(nah * 100)} %)`,
              werte: [{ name: "erreicht von der Grenze", wert: nah, einheit: "" }, { name: "erzeugte Entropie je Umlauf", wert: z.entropie, einheit: "J/K" }],
              rechnung: {
                formel: "ΔS = Q_ab / T_k − Q_zu / T_h ≥ 0",
                eingesetzt: `ΔS = ${zahl(z.entropie)} J/K`,
                ergebnis: "je kleiner die Entropie, desto näher an der Grenze; bei ΔS = 0 wäre der Prozess umkehrbar",
              },
            });
          }
        }
        if (c && this.flanke(`carnot:steht:${teil.id}`, !c.laeuft && c.grund ? 1 : 0, [1, 0.5])) {
          mach({
            art: "waerme", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} kann nicht laufen`,
            werte: [{ name: "heißes Bad", wert: c.heiss, einheit: "K" }, { name: "kaltes Bad", wert: c.kalt, einheit: "K" }],
            rechnung: {
              formel: "Wärme fließt nur bei einem Temperaturgefälle",
              eingesetzt: `T_h = ${zahl(c.heiss)} K, T_k = ${zahl(c.kalt)} K, Wärmeübergang ${zahl(c.leitwert)} W/K, Umlauf ${zahl(c.zeit)} s`,
              ergebnis: c.grund ?? "",
            },
          });
        }
      }

      // Echo und Doppler: der Schall in Zeitlupe (c = 2 m/s). Das Ohr merkt, wann ein Berg ankommt.
      if (teil.art === "horcher") {
        const h = welt.empfang(teil.id);
        const c = C_ZEITLUPE;
        if (h && h.echoN > 0 && h.laufzeit !== null && this.flanke(`echo:${teil.id}`, h.echoN, [1, 0.5])) {
          const dt = h.verzoegerung ?? h.laufzeit;
          const s = (c * dt) / 2;
          mach({
            art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)}: Echo nach ${zahl(dt)} s`,
            werte: [
              { name: "Verzögerung des Echos", wert: dt, einheit: "s" },
              { name: "Schallgeschwindigkeit (Zeitlupe)", wert: c, einheit: "m/s" },
              { name: "Weg hin und zurück", wert: c * dt, einheit: "m" },
              { name: "Abstand zur Wand (berechnet)", wert: s, einheit: "m" },
              ...(h.wandAbstand !== null ? [{ name: "Abstand zur Wand (wirklich)", wert: h.wandAbstand, einheit: "m" }] : []),
            ],
            rechnung: {
              formel: "s = c · Δt / 2   (der Schall läuft hin und zurück)",
              eingesetzt: `s = ${zahl(c)} m/s · ${zahl(dt)} s / 2`,
              ergebnis: `${zahl(s)} m${h.wandAbstand !== null ? `; die Wand steht wirklich ${zahl(h.wandAbstand)} m entfernt — das stimmt, wenn Sirene und Ohr nebeneinander stehen` : ""}`,
            },
          });
        }
        if (h && h.f && h.fSend && h.n >= 3) {
          const hoch = this.flanke(`doppler:hoch:${teil.id}`, h.f / h.fSend, [1.12, 1.05]);
          const tief = this.flanke(`doppler:tief:${teil.id}`, h.fSend / h.f, [1.12, 1.05]);
          if (hoch || tief) {
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Doppler-Effekt, Ton ${hoch ? "höher" : "tiefer"}`,
              werte: [
                { name: "gesendete Frequenz f", wert: h.fSend, einheit: "Hz" },
                { name: "gehörte Frequenz f′", wert: h.f, einheit: "Hz" },
                { name: "Quelle auf das Ohr zu", wert: h.vQ, einheit: "m/s" },
                { name: "Ohr auf die Quelle zu", wert: h.vB, einheit: "m/s" },
                { name: "Schallgeschwindigkeit (Zeitlupe)", wert: c, einheit: "m/s" },
              ],
              rechnung: {
                formel: "f′ = f · (c + v_B) / (c − v_Q)",
                eingesetzt: h.fTheorie !== null
                  ? `f′ = ${zahl(h.fSend)} Hz · (${zahl(c)} + ${zahl(h.vB)}) / (${zahl(c)} − ${zahl(h.vQ)}) = ${zahl(h.fTheorie)} Hz`
                  : "die Quelle ist schneller als der Schall: die Formel gilt nicht mehr",
                ergebnis: `gehört ${zahl(h.f)} Hz statt ${zahl(h.fSend)} Hz: ${hoch ? "die Wellenberge werden gestaucht, sie kommen dichter an" : "die Wellenberge werden gedehnt, sie kommen seltener an"}`,
              },
            });
          }
        }
      }
      if (teil.art === "schallquelle") {
        const v = welt.quelltempo(teil.id);
        if (this.flanke(`mach:${teil.id}`, v / C_ZEITLUPE, [1, 0.9])) {
          mach({
            art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} ist schneller als der Schall`,
            werte: [
              { name: "Geschwindigkeit der Quelle", wert: v, einheit: "m/s" },
              { name: "Schallgeschwindigkeit (Zeitlupe)", wert: C_ZEITLUPE, einheit: "m/s" },
              { name: "Machzahl", wert: v / C_ZEITLUPE, einheit: "" },
              { name: "Öffnungswinkel des Machschen Kegels", wert: (Math.asin(C_ZEITLUPE / v) * 180) / Math.PI, einheit: "°" },
            ],
            rechnung: {
              formel: "sin α = c / v   (Machscher Kegel)",
              eingesetzt: `sin α = ${zahl(C_ZEITLUPE)} m/s / ${zahl(v)} m/s`,
              ergebnis: `α = ${zahl((Math.asin(C_ZEITLUPE / v) * 180) / Math.PI)}°: die Wellenberge laufen der Quelle nicht mehr voraus, sondern bilden einen Kegel (in Luft wären es ${zahl(C_LUFT)} m/s; hier läuft der Schall in Zeitlupe)`,
            },
          });
        }
      }

      // Elko über der Nennspannung: das Dielektrikum schlägt durch, der Kondensator leitet.
      if (teil.art === "kondensator") {
        const d = welt.durchschlag(teil.id);
        if (this.flanke(`elkodurch:${teil.id}`, d ? 1 : 0, [1, 0.5])) {
          mach({
            art: "ladung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} ist durchgeschlagen`,
            werte: [
              { name: "Spannung beim Durchschlag", wert: d!.u, einheit: "V" },
              { name: "Nennspannung", wert: d!.nenn, einheit: "V" },
              { name: "Energie im Feld", wert: d!.energie, einheit: "J" },
            ],
            rechnung: {
              formel: "U > U_Nenn  ⇒  Durchschlag;   E = ½ · C · U²",
              eingesetzt: `${formatiere(d!.u, "V")} > ${formatiere(d!.nenn, "V")}`,
              ergebnis: `Das Dielektrikum hält die Feldstärke nicht mehr aus: es wird leitend, und ${formatiere(d!.energie, "J")} gehen als Wärme in die Zerstörung. Der Kondensator wirkt jetzt wie ein Draht — der Strom fließt dauerhaft (deshalb steht die Nennspannung auf jedem Elko)`,
            },
          });
        }
      }

      // Kondensator: geladen, entladen — und beim Plattenkondensator: was die Kapazität verändert hat.
      if (istKondensator(teil.art)) {
        const k = welt.kondensator(teil.id);
        if (k) {
          const st = this.kondVorgang.get(teil.id) ?? { spitze: 0, emax: k.energie, cLetzt: k.c, cAnker: k.c, qAnker: k.q, still: 0 };
          this.kondVorgang.set(teil.id, st);
          const i = Math.abs(k.i);
          if (i > st.spitze) st.spitze = i;
          st.emax = Math.max(st.emax, k.energie);
          // Ein Vorgang zählt, wenn die Spannung im Spitzenwert mit mehr als 0,1 V/s wandert (i = C·dU/dt);
          // er ist zu Ende, wenn der Strom auf 3 % seiner Spitze gefallen ist.
          const gross = st.spitze > 0.1 * k.c;
          if (this.flanke(`kond:${teil.id}`, gross ? 1 - i / st.spitze : 0, [0.97, 0.8]) && Math.abs(k.u) > 0.05) {
            const name = this.name(teil.id);
            const abgegeben = st.emax - k.energie;
            // Geladen oder entladen? Das Vorzeichen des Stroms sagt es nicht (beim Einschalten schwingt es kurz um),
            // die Energie schon: ist mehr als die Hälfte des Höchststands weg, war es ein Entladen.
            mach(k.energie >= 0.5 * st.emax
              ? {
                art: "ladung", ort: this.ort(welt, teil.id), von: teil.id,
                titel: `${name} ist geladen`,
                werte: [
                  { name: "Spannung", wert: Math.abs(k.u), einheit: "V" },
                  { name: "Ladung", wert: Math.abs(k.q), einheit: "C" },
                  { name: "Kapazität", wert: k.c, einheit: "F" },
                  { name: "Gespeicherte Energie", wert: k.energie, einheit: "J" },
                ],
                rechnung: {
                  formel: "Q = C · U,   E = ½ · C · U²",
                  eingesetzt: `Q = ${formatiere(k.c, "F")} · ${formatiere(Math.abs(k.u), "V")};  E = ½ · ${formatiere(k.c, "F")} · (${formatiere(Math.abs(k.u), "V")})²`,
                  ergebnis: `Q = ${formatiere(Math.abs(k.q), "C")}, E = ${formatiere(k.energie, "J")} — die Hälfte dessen, was die Quelle geliefert hat; die andere Hälfte ist im Widerstand Wärme geworden`,
                },
              }
              : {
                art: "ladung", ort: this.ort(welt, teil.id), von: teil.id,
                titel: `${name} hat sich entladen`,
                werte: [
                  { name: "Restspannung", wert: Math.abs(k.u), einheit: "V" },
                  { name: "Abgegebene Energie", wert: abgegeben, einheit: "J" },
                  { name: "Kapazität", wert: k.c, einheit: "F" },
                ],
                rechnung: {
                  formel: "E = ½ · C · (U₁² − U₂²)",
                  eingesetzt: `die Spannung ist auf ${formatiere(Math.abs(k.u), "V")} gefallen`,
                  ergebnis: `${formatiere(abgegeben, "J")} sind als Wärme und Licht im Verbraucher gelandet`,
                },
              });
            st.spitze = 0;
            st.emax = k.energie;
          }
          // Schwingkreis: freie Schwingung (Nulldurchgänge der Spannung) und Resonanz unter Antrieb.
          const sk = welt.schwingkreis(teil.id);
          if (sk && !welt.hatWechselstrom) {
            const s = this.kondSchwing.get(teil.id) ?? { kreuz: [], vz: 0 };
            this.kondSchwing.set(teil.id, s);
            if (Math.abs(k.u) > 0.1) {
              const vz = Math.sign(k.u);
              if (s.vz !== 0 && vz !== s.vz) s.kreuz.push(t);
              s.vz = vz;
            }
            if (s.kreuz.length && t - s.kreuz[s.kreuz.length - 1] > 3 / sk.f0 + 1) s.kreuz = [];
            if (this.flanke(`schwing:${teil.id}`, s.kreuz.length, [5, 1])) {
              const T = (2 * (s.kreuz[s.kreuz.length - 1] - s.kreuz[0])) / (s.kreuz.length - 1);
              mach({
                art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
                titel: `${this.name(teil.id)} und Spule schwingen`,
                werte: [
                  { name: "Gemessene Frequenz", wert: 1 / T, einheit: "Hz" },
                  { name: "Eigenfrequenz nach Thomson", wert: sk.f0, einheit: "Hz" },
                  { name: "Induktivität", wert: sk.l, einheit: "H" },
                  { name: "Kapazität", wert: sk.c, einheit: "F" },
                  { name: "Güte", wert: sk.guete, einheit: "" },
                ],
                rechnung: {
                  formel: "f₀ = 1 / (2π · √(L · C))   (Thomson-Formel),   Q = √(L/C) / R",
                  eingesetzt: `f₀ = 1 / (2π · √(${formatiere(sk.l, "H")} · ${formatiere(sk.c, "F")})) = ${formatiere(sk.f0, "Hz")}; Q = √(${formatiere(sk.l, "H")} / ${formatiere(sk.c, "F")}) / ${formatiere(sk.r, "Ohm")} = ${zahl(sk.guete)}`,
                  ergebnis: `gemessen ${formatiere(1 / T, "Hz")}. Die Energie pendelt zwischen dem elektrischen Feld des Kondensators (½·C·U²) und dem magnetischen der Spule (½·L·I²); der Drahtwiderstand verheizt sie, die Schwingung klingt ab`,
                },
              });
            }
          }
          const wk0 = welt.kondensatorWechsel(teil.id);
          const quelleId = welt.wechselquelleId();
          if (sk && wk0 && quelleId && t >= 3 / wk0.f) {
            const nah = 1 - Math.abs(wk0.f / sk.f0 - 1);
            if (this.flanke(`reso:${teil.id}`, nah, [0.92, 0.85]) && wk0.i > 1e-3) {
              const uq = welt.effektiv(quelleId)?.u ?? 0;
              mach({
                art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
                titel: `Resonanz im Schwingkreis (${this.name(teil.id)})`,
                werte: [
                  { name: "Antriebsfrequenz", wert: wk0.f, einheit: "Hz" },
                  { name: "Eigenfrequenz", wert: sk.f0, einheit: "Hz" },
                  { name: "Strom (effektiv)", wert: wk0.i, einheit: "A" },
                  { name: "Spannung am Kondensator (effektiv)", wert: wk0.u, einheit: "V" },
                  { name: "Spannung der Quelle (effektiv)", wert: uq, einheit: "V" },
                ],
                rechnung: {
                  formel: "X_L = 2π · f · L  und  X_C = 1 / (2π · f · C):  Resonanz bei X_L = X_C",
                  eingesetzt: `X_L = ${formatiere(sk.xl(wk0.f), "Ohm")}, X_C = ${formatiere(wk0.xc, "Ohm")}`,
                  ergebnis: `Beide heben sich auf, nur der Drahtwiderstand bremst: der Strom ist am größten. Am Kondensator liegt ${zahl(uq > 0 ? wk0.u / uq : 0)}-mal die Spannung der Quelle (Spannungsüberhöhung, etwa die Güte)`,
                },
              });
            }
          }

          // Wechselstrom: der Kondensator hat einen Blindwiderstand, und der Strom eilt der Spannung um 90° voraus.
          const wk = welt.kondensatorWechsel(teil.id);
          if (wk && t >= 1.5 / wk.f && this.flanke(`xc:${teil.id}`, wk.i, SCHWELLE.strom)) {
            mach({
              art: "strom", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)} im Wechselstrom: Blindwiderstand`,
              werte: [
                { name: "Blindwiderstand", wert: wk.xc, einheit: "Ohm" },
                { name: "Spannung (effektiv)", wert: wk.u, einheit: "V" },
                { name: "Stromstärke (effektiv)", wert: wk.i, einheit: "A" },
                { name: "Phase zwischen Strom und Spannung", wert: wk.phi, einheit: "°" },
              ],
              rechnung: {
                formel: "X_C = 1 / (2π · f · C),   I = U / X_C",
                eingesetzt: `X_C = 1 / (2π · ${formatiere(wk.f, "Hz")} · ${formatiere(k.c, "F")}) = ${formatiere(wk.xc, "Ohm")}`,
                ergebnis: `I = ${formatiere(wk.u, "V")} / ${formatiere(wk.xc, "Ohm")} = ${formatiere(wk.i, "A")}. Der Strom eilt der Spannung um ${zahl(wk.phi)}° voraus (I = C · dU/dt: am stärksten fließt er, wenn U durch null geht), die Wirkleistung ist null — der Kondensator speichert und gibt zurück`,
              },
            });
          }
          // RC-Glied: die Grenzfrequenz teilt die Frequenzen in solche, die durchkommen, und solche, die nicht.
          const rc = welt.rcGlied(teil.id);
          if (rc && wk && t >= 3 / rc.f && this.flanke(`rc:${teil.id}`, wk.i, SCHWELLE.strom)) {
            mach({
              art: "schwingung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `RC-Glied: Grenzfrequenz ${formatiere(rc.fg, "Hz")}`,
              werte: [
                { name: "Grenzfrequenz", wert: rc.fg, einheit: "Hz" },
                { name: "Antriebsfrequenz", wert: rc.f, einheit: "Hz" },
                { name: "Durchlass am Kondensator (Tiefpass)", wert: rc.tief * 100, einheit: "%" },
                { name: "Durchlass am Widerstand (Hochpass)", wert: rc.hoch * 100, einheit: "%" },
              ],
              rechnung: {
                formel: "f_g = 1 / (2π · R · C);   Tiefpass: U_C/U₀ = 1/√(1+(f/f_g)²);   Hochpass: U_R/U₀ = (f/f_g)/√(1+(f/f_g)²)",
                eingesetzt: `f_g = 1 / (2π · ${formatiere(rc.r, "Ohm")} · ${formatiere(rc.c, "F")}) = ${formatiere(rc.fg, "Hz")};   f/f_g = ${zahl(rc.f / rc.fg)}`,
                ergebnis: `Am Kondensator kommen ${zahl(rc.tief * 100)} % an (Tiefpass: tiefe Frequenzen kommen durch), am Widerstand ${zahl(rc.hoch * 100)} % (Hochpass: hohe Frequenzen kommen durch). Bei f = f_g sind es je 71 % und 45° Phase`,
              },
            });
          }
          // Plattenkondensator: C = ε₀·ε_r·A/d hat sich geändert, und die Hand ist von der Platte.
          st.still = Math.abs(k.c - st.cLetzt) / st.cLetzt > 1e-3 ? 0 : st.still + 1;
          st.cLetzt = k.c;
          if (teil.art === "plattenkondensator" && st.still >= 15 && Math.abs(k.c - st.cAnker) / st.cAnker > 0.1 && this.ruhig(`kondc:${teil.id}`, t)) {
            this.zuletzt.set(`kondc:${teil.id}`, t);
            const abgeklemmt = Math.abs(Math.abs(k.q) - Math.abs(st.qAnker)) < 0.05 * Math.abs(st.qAnker) + 1e-15;
            const d = welt.teilWert(teil.id, "abstand") ?? 0.002, a = welt.teilWert(teil.id, "flaeche") ?? 0.01, er = welt.teilWert(teil.id, "epsr") ?? 1;
            mach({
              art: "ladung", ort: this.ort(welt, teil.id), von: teil.id,
              titel: `${this.name(teil.id)}: Kapazität ${k.c > st.cAnker ? "wächst" : "sinkt"}`,
              werte: [
                { name: "Kapazität vorher", wert: st.cAnker, einheit: "F" },
                { name: "Kapazität jetzt", wert: k.c, einheit: "F" },
                { name: "Spannung", wert: Math.abs(k.u), einheit: "V" },
                { name: "Ladung", wert: Math.abs(k.q), einheit: "C" },
                { name: "Feldstärke", wert: Math.abs(k.feld), einheit: "V/m" },
              ],
              rechnung: {
                formel: "C = ε₀ · ε_r · A / d",
                eingesetzt: `C = 8,85·10⁻¹² F/m · ${zahl(er)} · ${zahl(a)} m² / ${formatiere(d, "m")}`,
                ergebnis: abgeklemmt
                  ? `C = ${formatiere(k.c, "F")}. Die Platten sind abgeklemmt: Q bleibt, also ändert sich U = Q / C (jetzt ${formatiere(Math.abs(k.u), "V")})`
                  : `C = ${formatiere(k.c, "F")}. Die Quelle hält U fest: also ändert sich die Ladung Q = C · U (jetzt ${formatiere(Math.abs(k.q), "C")})`,
              },
            });
            st.cAnker = k.c;
            st.qAnker = k.q;
          } else if (st.still >= 30) {
            st.cAnker = k.c;
            st.qAnker = k.q;
          }
        }
      }

      // Elektrostatik: eine Kraft zwischen Ladungen oder auf ein influenziertes Leichtgewicht.
      if (teil.art === "ladung" || teil.art === "schnipsel") {
        const fe = welt.elektroKraft(teil.id);
        if (fe.gesamt > 0 && this.ruhig(`ladung:${teil.id}`, t) && this.flanke(`ladung:${teil.id}`, fe.gesamt, SCHWELLE.elektroKraft)) {
          this.zuletzt.set(`ladung:${teil.id}`, t);
          const q = welt.ladung(teil.id);
          const influenz = fe.coulomb < fe.gesamt * 0.5;
          mach({
            art: "ladung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: influenz ? `${this.name(teil.id)} wird influenziert` : `Coulomb-Kraft auf ${this.name(teil.id)}`,
            werte: [
              { name: "Kraft", wert: fe.gesamt, einheit: "N" },
              ...(teil.art === "ladung" ? [{ name: "Ladung", wert: q, einheit: "nC" }] : []),
            ],
            rechnung: influenz
              ? { formel: "p = α·E, F = ½·α·∇|E|²", eingesetzt: "das Feld verschiebt die Ladungen im neutralen Körper; der Dipol wird zur stärkeren Stelle gezogen", ergebnis: `${zahl(fe.gesamt)} N` }
              : { formel: "F = k · Q₁ · Q₂ / r²", eingesetzt: "k = 9·10⁹ N·m²/C²; gleiche Vorzeichen stoßen sich ab, verschiedene ziehen sich an", ergebnis: `${zahl(fe.coulomb)} N` },
          });
        }
      }
      // Reibungselektrizität: das Tuch gleitet am Stab, die Ladung trennt sich nach der Spannungsreihe.
      if (teil.art === "reibstab") {
        const r = welt.reibung(teil.id);
        if (r && r.qMax > 0 && this.flanke(`reibe:${teil.id}`, r.anteil, [0.5, 0.2])) {
          const qs = welt.ladung(teil.id), qt = welt.ladung(r.tuch);
          const stabPlus = qs > 0;
          mach({
            art: "ladung", ort: this.ort(welt, teil.id), von: teil.id, nach: r.tuch,
            titel: `${this.name(teil.id)} und ${this.name(r.tuch)} laden sich durch Reiben auf: Stab ${stabPlus ? "positiv" : "negativ"}`,
            werte: [
              { name: `Ladung ${this.name(teil.id)} (${r.stabStoff})`, wert: qs, einheit: "nC" },
              { name: `Ladung ${this.name(r.tuch)} (${r.tuchStoff})`, wert: qt, einheit: "nC" },
              { name: "Summe der Ladungen", wert: qs + qt, einheit: "nC" },
              { name: "Reibweg", wert: r.weg, einheit: "m" },
              { name: "Überschüssige Elektronen", wert: Math.abs(qs * 1e-9) / E_LADUNG, einheit: "" },
            ],
            rechnung: {
              formel: "Spannungsreihe: der Stoff weiter oben gibt Elektronen ab (+), der weiter unten nimmt sie auf (−);   Q_Stab + Q_Tuch = 0",
              eingesetzt: `${r.stabStoff} gegen ${r.tuchStoff}: ${Math.abs(r.stufen)} Stufen auseinander, höchstens ±${zahl(r.qMax)} nC`,
              ergebnis: `${r.stabStoff} wird ${stabPlus ? "positiv" : "negativ"}, ${r.tuchStoff} ${stabPlus ? "negativ" : "positiv"}; ${zahl(Math.abs(qs * 1e-9) / E_LADUNG)} Elektronen mehr oder weniger — die Ladung ist nur getrennt, nicht erzeugt`,
            },
          });
        }
      }
      // Aufladen durch Berühren mit einem geladenen Stab.
      if (teil.art === "elektroskop" || teil.art === "ladung") {
        const bz = welt.beruehrAufladung(teil.id);
        if (bz && this.flanke(`beruehr:${teil.id}`, Math.abs(bz.menge), [5, 2])) {
          const rest = welt.ladung(bz.von);
          mach({
            art: "ladung", ort: this.ort(welt, teil.id), von: teil.id, nach: bz.von,
            titel: `${this.name(teil.id)} wird durch Berühren aufgeladen`,
            werte: [
              { name: "Übergegangene Ladung", wert: bz.menge, einheit: "nC" },
              { name: `Ladung ${this.name(teil.id)}`, wert: welt.ladung(teil.id), einheit: "nC" },
              { name: `Ladung ${this.name(bz.von)}`, wert: rest, einheit: "nC" },
            ],
            rechnung: {
              formel: "Q₁ + Q₂ bleibt; der Leiter bekommt Ladung vom Stab, bis das Potential passt (nur an der Berührstelle)",
              eingesetzt: `Der Stab gibt ${zahl(Math.abs(bz.menge))} nC ab; er behält ${zahl(rest)} nC`,
              ergebnis: `Der Leiter trägt jetzt ${zahl(welt.ladung(teil.id))} nC mit demselben Vorzeichen wie der Stab — nimmt man den Stab weg, bleibt die Ladung (Aufladen durch Berühren, gleichnamig)`,
            },
          });
        }
      }
      if (teil.art === "elektroskop") {
        const z = welt.elektroskop(teil.id);
        if (z && this.flanke(`ausschlag:${teil.id}`, z.ausschlag, SCHWELLE.ausschlag)) {
          mach({
            art: "ladung", ort: this.ort(welt, teil.id), von: teil.id,
            titel: `${this.name(teil.id)} schlägt aus`,
            werte: [
              { name: "Spannung gegen die Umgebung", wert: z.spannung, einheit: "V" },
              { name: "Ladung auf den Blättchen", wert: z.qBlatt / 1e-9, einheit: "nC" },
              { name: "Ausschlag", wert: z.ausschlag * 180 / Math.PI, einheit: "°" },
            ],
            rechnung: {
              formel: "V = V_außen + Q/C,  sin²θ·tanθ = k·(q/2)² / (4L²·m·g)",
              eingesetzt: "beide Blättchen tragen gleiche Ladung und stoßen sich ab, bis die Gewichtskraft gegenhält",
              ergebnis: `${zahl(z.ausschlag * 180 / Math.PI)} °`,
            },
          });
        }
      }

      // Magnetismus: eine Kraft, die ein Teil im Feld spürt.
      const fm = welt.magnetKraft(teil.id);
      if (fm > 0 && this.ruhig(`magnet:${teil.id}`, t) && this.flanke(`magnet:${teil.id}`, fm, SCHWELLE.magnet)) {
        this.zuletzt.set(`magnet:${teil.id}`, t);
        const eisen = teil.art !== "magnet" && teil.art !== "spule";
        mach({
          art: "magnet", ort: this.ort(welt, teil.id), von: teil.id,
          titel: `Magnetkraft auf ${this.name(teil.id)}`,
          werte: [{ name: "Kraft", wert: fm, einheit: "N" }],
          rechnung: eisen
            ? { formel: "F = χ·V/(2μ₀) · ∇|B|²", eingesetzt: "Eisen wird im Feld selbst zum Magneten", ergebnis: `${zahl(fm)} N` }
            : { formel: "F = ∇(m · B)", eingesetzt: "magnetisches Moment im Feld der anderen", ergebnis: `${zahl(fm)} N` },
        });
      }

      // Wärme: ein Teil, das merklich über die Umgebung steigt.
      const dT = welt.uebertemperatur(teil.id);
      if (this.flanke(`waerme:${teil.id}`, dT, SCHWELLE.waerme)) {
        const q = welt.waermemenge(teil.id);
        const c = dT > 0 ? q / dT : 0;
        mach({
          art: "waerme", ort: this.ort(welt, teil.id), von: teil.id,
          titel: `${this.name(teil.id)} wird warm`,
          werte: [
            { name: "Temperatur", wert: UMGEBUNG + dT - 273.15, einheit: "°C" },
            { name: "Erwärmung", wert: dT, einheit: "K" },
            { name: "Wärme", wert: q, einheit: "J" },
          ],
          rechnung: {
            formel: "Q = C·ΔT",
            eingesetzt: `${zahl(c)} J/K · ${zahl(dT)} K`,
            ergebnis: `${zahl(q)} J`,
          },
        });
      }
    }
    return neu;
  }
}
