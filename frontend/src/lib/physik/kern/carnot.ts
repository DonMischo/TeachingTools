/**
 * Der Carnot-Kreisprozess: die beste Wärmekraftmaschine, die es zwischen zwei Temperaturen geben kann.
 *
 * Ein ideales Gas im Zylinder durchläuft vier Takte, abwechselnd isotherm (am Wärmebad)
 * und adiabatisch (ohne Wärmeaustausch):
 *
 *     1  isotherm expandieren bei T_heiß:   Gas nimmt Q_zu aus dem heißen Bad auf, W = Q_zu
 *     2  adiabatisch expandieren:            Gas kühlt sich ab, T V^(γ−1) = const
 *     3  isotherm komprimieren bei T_kalt:  Gas gibt Q_ab an das kalte Bad ab
 *     4  adiabatisch komprimieren:           Gas erwärmt sich wieder auf T_heiß
 *
 * Die Fläche im p-V-Diagramm ist die Nutzarbeit W = Q_zu − Q_ab. Der Wirkungsgrad
 *
 *     η = W / Q_zu = 1 − Q_ab / Q_zu = 1 − T_kalt / T_heiß
 *
 * hängt nur von den beiden Temperaturen ab, nicht vom Gas und nicht vom Hub — und
 * keine Maschine zwischen denselben Temperaturen ist besser (zweiter Hauptsatz).
 *
 * **Wie hier gerechnet wird.** Der Zylinder läuft nicht nach Formel: die Bahn im
 * (V, T)-Raum ist vorgegeben, p = n R T / V kommt aus dem Gasgesetz, und Arbeit
 * W = ∫p dV, Energie dU = n·c_V·dT und Wärme dQ = dU + dW werden **in jedem Takt
 * aufsummiert**. Dass nach einem Umlauf dU = 0 ist, dass Q_zu − Q_ab = W gilt und dass
 * η genau 1 − T_k/T_h ergibt, wenn alles ideal ist, folgt aus dieser Buchführung — es wird
 * nirgends eingesetzt.
 *
 * **Warum keine Maschine die Grenze erreicht.** Wärme fließt nur bei einem Temperaturgefälle:
 * mit dem Wärmeübergang G (W/K) muss das Gas beim Aufnehmen etwas kälter sein als das heiße
 * Bad und beim Abgeben etwas wärmer als das kalte. Je schneller der Takt, desto größer der
 * Wärmestrom Q̇ = n R T · dlnV/dt und desto größer der Abstand:
 *
 *     T_gas,heiß = T_heiß / (1 + x),    T_gas,kalt = T_kalt / (1 − x),    x = n R · (dlnV/dt) / G
 *
 * Der Wirkungsgrad des Gases ist 1 − T_gas,kalt/T_gas,heiß und liegt darunter. Er sinkt mit der
 * Drehzahl, die Leistung steigt — und die dabei erzeugte Entropie ΔS = Q_ab/T_k − Q_zu/T_h
 * ist das Maß für den Verlust. Im Grenzfall G → ∞ oder sehr langsam ist ΔS = 0.
 *
 * Läuft die Maschine rückwärts, ist sie eine **Wärmepumpe** oder **Kältemaschine**: sie nimmt
 * Arbeit auf und pumpt Wärme vom kalten zum heißen Bad. Die Leistungszahlen
 * ε_heizen = Q_ab / W und ε_kühlen = Q_zu / W haben dann die Grenzen
 * T_h/(T_h − T_k) und T_k/(T_h − T_k).
 */
import type { Aufbau, Teil } from "./modell";
import { R_GAS } from "./gas";

export const istCarnotteil = (art: string) => art === "carnotmaschine";

/** Stoffmenge im Zylinder in mol. */
export const N_MOL = 0.05;
/** Volumen am Anfang des Hubs (V₁) in m³. */
export const V_ANFANG = 0.0005;
/** Wie die Zeit eines Umlaufs auf die vier Takte aufgeteilt ist: isotherm, adiabatisch, isotherm, adiabatisch. */
const ANTEIL = { iso: 0.35, ad: 0.15 } as const;
const UNTERSCHRITTE = 8;
const SPUR_MAX = 360;

export type Kontakt = "heiss" | "kalt" | null;

interface Segment {
  von: number;
  bis: number;
  /** Temperatur am Anfang des Segments in K. */
  t0: number;
  iso: boolean;
  kontakt: Kontakt;
  dauer: number;
  name: string;
}

export interface Eingabe {
  heiss: number;
  kalt: number;
  verhaeltnis: number;
  zeit: number;
  leitwert: number;
  gamma: number;
  /** +1 Kraftmaschine, −1 Wärmepumpe. */
  richtung: 1 | -1;
}

export interface Geometrie {
  /** Temperatur des Gases bei den beiden isothermen Takten in K. */
  tgh: number;
  tgc: number;
  /** x = n R (dlnV/dt) / G: wie weit der Wärmeübergang hinterherhinkt. */
  x: number;
  segmente: Segment[];
  /** Läuft der Kreisprozess überhaupt? Sonst steht die Maschine (zu schnell, oder kein Gefälle). */
  laeuft: boolean;
  grund?: string;
  v: [number, number, number, number];
}

/** Die vier Eckvolumina und Gastemperaturen für diese Einstellungen. */
export function geometrie(e: Eingabe): Geometrie {
  const k = 1 / (e.gamma - 1);
  const r = Math.max(1.05, e.verhaeltnis);
  const vRel = Math.log(r) / (ANTEIL.iso * Math.max(0.5, e.zeit));
  const x = (N_MOL * R_GAS * vRel) / Math.max(1e-3, e.leitwert);
  const vorwaerts = e.richtung === 1;
  let tgh: number, tgc: number;
  let laeuft = true, grund: string | undefined;
  if (x >= 0.9) {
    // Der Wärmestrom wäre größer als der Wärmeübergang schaffen kann: die Gastemperatur läuft weg.
    laeuft = false; grund = "zu schnell für den Wärmeübergang";
  }
  const xx = Math.min(x, 0.89);
  if (vorwaerts) { tgh = e.heiss / (1 + xx); tgc = e.kalt / (1 - xx); }
  else { tgh = e.heiss / (1 - xx); tgc = e.kalt / (1 + xx); }
  if (vorwaerts && tgh <= tgc * 1.001) { laeuft = false; grund = grund ?? "kein Temperaturgefälle im Gas"; }
  if (e.heiss <= e.kalt * 1.001) { laeuft = false; grund = "heiß ist nicht heißer als kalt"; }
  const lauf = laeuft || tgh > tgc;
  const v1 = V_ANFANG, v2 = v1 * r;
  const v3 = v2 * (Math.max(tgh, tgc * 1.001) / tgc) ** k, v4 = v3 / r;
  const f: Segment[] = [
    { von: v1, bis: v2, t0: tgh, iso: true, kontakt: "heiss", dauer: ANTEIL.iso, name: "isotherm expandieren (heißes Bad)" },
    { von: v2, bis: v3, t0: tgh, iso: false, kontakt: null, dauer: ANTEIL.ad, name: "adiabatisch expandieren" },
    { von: v3, bis: v4, t0: tgc, iso: true, kontakt: "kalt", dauer: ANTEIL.iso, name: "isotherm komprimieren (kaltes Bad)" },
    { von: v4, bis: v1, t0: tgc, iso: false, kontakt: null, dauer: ANTEIL.ad, name: "adiabatisch komprimieren" },
  ];
  const segmente = vorwaerts ? f : [
    { von: v1, bis: v4, t0: tgh, iso: false, kontakt: null as Kontakt, dauer: ANTEIL.ad, name: "adiabatisch expandieren" },
    { von: v4, bis: v3, t0: tgc, iso: true, kontakt: "kalt" as Kontakt, dauer: ANTEIL.iso, name: "isotherm expandieren (kaltes Bad)" },
    { von: v3, bis: v2, t0: tgc, iso: false, kontakt: null as Kontakt, dauer: ANTEIL.ad, name: "adiabatisch komprimieren" },
    { von: v2, bis: v1, t0: tgh, iso: true, kontakt: "heiss" as Kontakt, dauer: ANTEIL.iso, name: "isotherm komprimieren (heißes Bad)" },
  ];
  return { tgh, tgc, x, segmente, laeuft: laeuft && lauf, grund, v: [v1, v2, v3, v4] };
}

/** Volumen und Temperatur an der Stelle u ∈ [0,1] eines Segments. */
function punkt(s: Segment, u: number, gamma: number): { V: number; T: number } {
  const V = s.von * (s.bis / s.von) ** u;
  return { V, T: s.iso ? s.t0 : s.t0 * (s.von / V) ** (gamma - 1) };
}

export interface Zyklus {
  /** Nutzarbeit der Maschine in J (negativ, wenn sie Arbeit aufnimmt: Wärmepumpe). */
  arbeit: number;
  /** Wärme, die das Gas vom heißen / vom kalten Bad aufgenommen hat, in J (negativ = abgegeben). */
  qHeiss: number;
  qKalt: number;
  /** Wirkungsgrad (Kraftmaschine) und seine Grenze 1 − T_k/T_h. */
  eta: number | null;
  etaGrenze: number;
  /** Leistungszahlen (Wärmepumpe) und ihre Grenzen. */
  copHeizen: number | null;
  copKuehlen: number | null;
  copHeizenGrenze: number;
  copKuehlenGrenze: number;
  /** Erzeugte Entropie in J/K. */
  entropie: number;
  /** Dauer des Umlaufs in s. */
  zeit: number;
  richtung: 1 | -1;
}

export interface CarnotBild {
  laeuft: boolean;
  grund?: string;
  richtung: 1 | -1;
  V: number; p: number; T: number;
  /** 0…1 im Umlauf, Nummer des Takts (0…3) in Laufrichtung, und was dabei geschieht. */
  phase: number;
  takt: number;
  taktName: string;
  kontakt: Kontakt;
  heiss: number; kalt: number;
  tgh: number; tgc: number;
  x: number;
  zyklen: number;
  letzter: Zyklus | null;
  /** Was im laufenden Umlauf bisher geflossen ist. */
  laufend: { arbeit: number; qHeiss: number; qKalt: number };
  /** Leistung der letzten Umläufe in W (Arbeit je Zeit). */
  leistung: number;
  /** Die Bahn des laufenden und des letzten Umlaufs als (V, p). */
  spur: [number, number][];
  spurAlt: [number, number][];
  /** Der ideale Umriss des Kreisprozesses als (V, p). */
  umriss: [number, number][];
  /** Achsen des p-V-Diagramms. */
  vmax: number; pmax: number;
  gamma: number;
  zeit: number;
  leitwert: number;
}

interface Stand {
  phase: number;
  v: number; t: number;
  schluessel: string;
  zyklen: number;
  arbeit: number; qh: number; qk: number;
  sauber: boolean;
  letzter: Zyklus | null;
  spur: [number, number][];
  spurAlt: [number, number][];
  bild: CarnotBild | null;
  zaehler: number;
}

const VORGABE = { heiss: 500, kalt: 300, verhaeltnis: 2, zeit: 8, leitwert: 4, gamma: 1.4, richtung: 1, an: 1 } as const;

export class Carnots {
  private readonly teile: Teil[];
  private readonly st = new Map<string, Stand>();

  constructor(aufbau: Aufbau) {
    this.teile = aufbau.teile.filter(t => t.art === "carnotmaschine");
    for (const t of this.teile) {
      this.st.set(t.id, {
        phase: 0, v: V_ANFANG, t: 500, schluessel: "", zyklen: 0, arbeit: 0, qh: 0, qk: 0,
        sauber: false, letzter: null, spur: [], spurAlt: [], bild: null, zaehler: 0,
      });
    }
  }

  get leer(): boolean { return this.teile.length === 0; }

  rechne(dt: number, wert: (id: string, k: string) => number | undefined): void {
    for (const t of this.teile) {
      const s = this.st.get(t.id)!;
      const w = (k: keyof typeof VORGABE) => wert(t.id, k) ?? t.werte[k] ?? VORGABE[k];
      const e: Eingabe = {
        heiss: w("heiss"), kalt: w("kalt"), verhaeltnis: w("verhaeltnis"), zeit: w("zeit"),
        leitwert: w("leitwert"), gamma: w("gamma"), richtung: w("richtung") > 0.5 ? 1 : -1,
      };
      const an = w("an") > 0.5;
      const geo = geometrie(e);
      const schluessel = JSON.stringify(e);
      const neu = schluessel !== s.schluessel;
      // Der erste Umlauf beginnt sauber am Anfang; wer mitten im Lauf etwas verstellt, verfälscht den laufenden Umlauf.
      if (neu) { const erst = s.schluessel === ""; s.schluessel = schluessel; s.sauber = erst; s.arbeit = s.qh = s.qk = 0; }

      const stelle = (phase: number) => {
        let rest = phase;
        for (let i = 0; i < geo.segmente.length; i++) {
          const sg = geo.segmente[i];
          if (rest < sg.dauer || i === geo.segmente.length - 1) {
            const p = punkt(sg, Math.min(1, rest / sg.dauer), e.gamma);
            return { ...p, takt: i, seg: sg };
          }
          rest -= sg.dauer;
        }
        throw new Error("unerreichbar");
      };

      let cur = stelle(s.phase);
      if (neu) { s.v = cur.V; s.t = cur.T; }
      const laufend = an && geo.laeuft;
      if (laufend) {
        const dPhase = dt / Math.max(0.5, e.zeit);
        const d = dPhase / UNTERSCHRITTE;
        const cv = (N_MOL * R_GAS) / (e.gamma - 1);
        for (let i = 0; i < UNTERSCHRITTE; i++) {
          s.phase += d;
          let umlauf = false;
          if (s.phase >= 1) { s.phase -= 1; umlauf = true; }
          const nach = stelle(s.phase);
          // Ein Umlauf endet dort, wo er begann; die Buchführung läuft über die Naht (V, T bleiben stetig).
          const pm = (N_MOL * R_GAS * (s.t + nach.T)) / (s.v + nach.V);
          const dW = pm * (nach.V - s.v);
          const dU = cv * (nach.T - s.t);
          const dQ = dU + dW;
          s.arbeit += dW;
          if (nach.seg.kontakt === "heiss") s.qh += dQ;
          else if (nach.seg.kontakt === "kalt") s.qk += dQ;
          s.v = nach.V; s.t = nach.T;
          if (++s.zaehler % 3 === 0) {
            s.spur.push([nach.V, (N_MOL * R_GAS * nach.T) / nach.V]);
            if (s.spur.length > SPUR_MAX) s.spur.shift();
          }
          if (umlauf) this.schliesse(s, e, geo);
        }
        cur = stelle(s.phase);
      }
      s.bild = this.bild(t, s, e, geo, cur, laufend);
    }
  }

  private schliesse(s: Stand, e: Eingabe, geo: Geometrie) {
    if (s.sauber) {
      s.zyklen++;
      const th = e.heiss, tk = e.kalt;
      const vorwaerts = e.richtung === 1;
      const zu = vorwaerts ? s.qh : s.qk;
      const ab = vorwaerts ? -s.qk : -s.qh;
      const wNutz = s.arbeit;
      s.letzter = {
        arbeit: wNutz, qHeiss: s.qh, qKalt: s.qk,
        eta: vorwaerts && zu > 0 ? wNutz / zu : null,
        etaGrenze: 1 - tk / th,
        copHeizen: !vorwaerts && wNutz < 0 ? ab / -wNutz : null,
        copKuehlen: !vorwaerts && wNutz < 0 ? zu / -wNutz : null,
        copHeizenGrenze: th / (th - tk), copKuehlenGrenze: tk / (th - tk),
        // Das Gas kehrt zum Anfang zurück: die Entropie ändert sich nur bei den beiden Bädern.
        entropie: -s.qh / th - s.qk / tk,
        zeit: e.zeit, richtung: e.richtung,
      };
      s.spurAlt = s.spur.slice();
    }
    s.sauber = true;
    s.arbeit = s.qh = s.qk = 0;
    s.spur = s.spur.slice(-1);
    void geo;
  }

  private bild(t: Teil, s: Stand, e: Eingabe, geo: Geometrie, cur: { V: number; T: number; takt: number; seg: Segment }, laufend: boolean): CarnotBild {
    const umriss: [number, number][] = [];
    for (const sg of geo.segmente) {
      for (let i = 0; i <= 24; i++) {
        const p = punkt(sg, i / 24, e.gamma);
        umriss.push([p.V, (N_MOL * R_GAS * p.T) / p.V]);
      }
    }
    const vmax = Math.max(...geo.v) * 1.08;
    const pmax = Math.max(...umriss.map(q => q[1])) * 1.1;
    const l = s.letzter;
    return {
      laeuft: laufend, grund: geo.laeuft ? undefined : geo.grund, richtung: e.richtung,
      V: cur.V, p: (N_MOL * R_GAS * cur.T) / cur.V, T: cur.T,
      phase: s.phase, takt: cur.takt, taktName: cur.seg.name, kontakt: cur.seg.kontakt,
      heiss: e.heiss, kalt: e.kalt, tgh: geo.tgh, tgc: geo.tgc, x: geo.x,
      zyklen: s.zyklen, letzter: l,
      laufend: { arbeit: s.arbeit, qHeiss: s.qh, qKalt: s.qk },
      leistung: l ? l.arbeit / l.zeit : 0,
      spur: s.spur, spurAlt: s.spurAlt, umriss, vmax, pmax,
      gamma: e.gamma, zeit: e.zeit, leitwert: e.leitwert,
    };
    void t;
  }

  carnot(id: string): CarnotBild | undefined { return this.st.get(id)?.bild ?? undefined; }
}
