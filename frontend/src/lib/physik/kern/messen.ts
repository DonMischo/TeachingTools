/**
 * Was sich an einem Aufbau messen lässt — und wie es auf den Messbus kommt.
 *
 * Im Baukasten gibt es keine Geräte mehr, die ihre eigenen Messwerte melden;
 * es gibt Teile und Verbinder, und der Löser weiß über jedes davon alles.
 * Diese Datei sagt, *was davon eine Messgröße ist*: die Höhe eines Gewichts,
 * die Kraft in einem Seil, das Moment in einer Achse, die Energie in einem
 * schwingenden Pendel. Jede Größe trägt ihre Einheit und, wo es eine gibt,
 * die Formel dahinter — denn im Unterricht ist die Formel die halbe Messung.
 *
 * Gelesen wird über `lies(welt)`; dadurch hängt hier nichts am Löser selbst,
 * und dieselbe Liste dient dem Auswählen, dem Aufzeichnen und dem Anzeigen.
 *
 * Aufgezeichnet wird alles auf einmal, nicht erst nach dem Ankreuzen: wer
 * einen Versuch laufen lässt, weiß vorher selten, welche Kurve er hinterher
 * sehen will — und ein zweiter Lauf ist nie ganz derselbe.
 */
import { G, grad, type AnzeigeEinheit, type Einheit } from "../einheiten";
import { Messbus, signalId, type SignalId } from "../messbus";
import type { Aufbau, Teil, Verbinder } from "./modell";
import { leerlaufspannung, LICHTAUSBEUTE, maximaleLeistung } from "./halbleiter";
import { C_ZEITLUPE } from "./echo";
import { istKondensator } from "./kondensator";
import { istElektrisch, teilMasse, teilTyp } from "./teile";
import { C_TIEF, HINDERNIS } from "./wanne";
import type { Welt } from "./welt";

export interface Messgroesse {
  id: SignalId;
  /** Woher der Wert kommt: »Massestück 2«, »Seil 1«. */
  quelle: string;
  /** Was gemessen wird: »Höhe«, »Seilkraft«. */
  name: string;
  einheit: Einheit;
  anzeige?: AnzeigeEinheit;
  /** Die Formel dahinter, wenn es eine gibt. */
  formel?: string;
  lies: (w: Welt) => number | undefined;
}

/**
 * Teile und Verbinder haben keine Namen, nur Kennungen.
 *
 * Für die Liste zählt deshalb je Art durch: »Massestück 1«, »Massestück 2«.
 * Das ist das, was man auch auf dem Tisch sagen würde.
 */
function benenner() {
  const gezaehlt = new Map<string, number>();
  return (art: string, name: string) => {
    const n = (gezaehlt.get(art) ?? 0) + 1;
    gezaehlt.set(art, n);
    return `${name} ${n}`;
  };
}

/** Unter einem Tausendstel gilt als Ruhe — sonst zittert jedes liegende Teil. */
const still = (x: number) => (Math.abs(x) < 1e-3 ? 0 : x);

function fuerTeil(t: Teil, quelle: string): Messgroesse[] {
  const masse = teilMasse(t);
  const g = (schluessel: string, name: string, einheit: Einheit, lies: (w: Welt) => number | undefined,
    formel?: string, anzeige?: AnzeigeEinheit): Messgroesse =>
    ({ id: signalId(t.id, schluessel), quelle, name, einheit, anzeige, formel, lies });

  // Ein elektrisches Bauteil misst man an seinen Klemmen, nicht an seiner Lage.
  // Die Batterie zeigt, was sie *abgibt* — U, I und P dann gleichsinnig positiv,
  // solange sie liefert; ein Motor, der zum Dynamo wird, kehrt sein Zeichen um
  // und zeigt genau dadurch, dass er jetzt Leistung hergibt.
  // Warm wird alles, und messen will man es auch an allem.
  const waerme = [
    g("temperatur", "Temperatur", "K", w => w.temperatur(t.id), undefined, "°C"),
    g("waerme", "Wärme über der Umgebung", "J", w => w.waermemenge(t.id), "Q = m · c · ΔT"),
    g("strahlung", "Aufgenommenes Licht", "W", w => w.strahlung(t.id)),
  ];

  const gas = t.art === "gaszylinder" ? [
    g("druck", "Gasdruck", "Pa", w => w.gas(t.id)?.druck, "p = n·R·T / V"),
    g("volumen", "Gasvolumen", "m^3", w => w.gas(t.id)?.volumen, "V = A · h"),
    g("kolben", "Kolbenhöhe", "m", w => w.gas(t.id)?.h),
    g("arbeit", "Arbeit des Gases", "J", w => w.gas(t.id)?.arbeit, "W = ∫ p dV"),
  ] : t.art === "dampfzylinder" ? [
    g("druck", "Druck im Zylinder", "Pa", w => w.gas(t.id)?.druck, "p = p_Luft + p_Dampf"),
    g("dampfdruck", "Dampfdruck", "Pa", w => w.gas(t.id)?.dampf?.pDampf, "p_D(T) nach Antoine"),
    g("kolben", "Kolbenhöhe", "m", w => w.gas(t.id)?.h),
    g("arbeit", "Arbeit des Dampfes", "J", w => w.gas(t.id)?.arbeit, "W = ∫ p dV"),
    g("zugefuehrt", "Zugeführte Wärme", "J", w => w.gas(t.id)?.dampf?.waerme),
    g("verdampfung", "Verdampfungsleistung", "W", w => w.gas(t.id)?.dampf?.verdampfung, "P = L · Δn / Δt"),
    g("wirkungsgrad", "Wirkungsgrad", "", w => {
      const z = w.gas(t.id), m = (t.werte.last ?? 0) + 0.05;
      return z?.dampf && z.dampf.waerme > 1 ? Math.max(0, m * 9.81 * (z.h - z.start)) / z.dampf.waerme : undefined;
    }, "η = m·g·Δh / Q", "%"),
  ] : [];
  const licht = t.art === "ldr" ? [
    g("beleuchtung", "Beleuchtungsstärke", "lx", w => w.beleuchtung(t.id), "E = P / A · 100 lm/W"),
  ] : t.art === "solarzelle" ? [
    g("beleuchtung", "Beleuchtungsstärke", "lx", w => w.beleuchtung(t.id), "E = P / A · 100 lm/W"),
    g("photostrom", "Photostrom", "A", w => w.photostromVon(t.id), "I_ph = S · P_Licht / n"),
    g("leerlauf", "Leerlaufspannung", "V", w => {
      const i = w.photostromVon(t.id);
      return leerlaufspannung(i, t.werte.fluss ?? 0.4, Math.max(1, Math.round(t.werte.zellen ?? 1)));
    }, "U_oc = n · UT · ln(I_ph / I_S + 1)"),
    g("mpp", "Größte Leistung (MPP)", "W", w => maximaleLeistung(w.photostromVon(t.id), t.werte.fluss ?? 0.4, Math.max(1, Math.round(t.werte.zellen ?? 1))).p),
    g("wirkungsgrad", "Wirkungsgrad", "", w => {
      const p = -w.stromMessung(t.id).leistung;
      const licht = w.strahlung(t.id) + ((w.teilWert(t.id, "zusatz") ?? 0) * (t.werte.flaeche ?? 0.01)) / LICHTAUSBEUTE;
      return licht > 1e-6 ? Math.max(0, p) / licht : undefined;
    }, "η = P_el / P_Licht", "%"),
  ] : [];
  const welle = t.art === "wellenseil" ? [
    g("c", "Wellengeschwindigkeit", "m/s", w => w.seil(t.id)?.c, "c = √(F / μ)"),
    g("lambda", "Wellenlänge (Erreger links)", "m", w => {
      const s = w.seil(t.id), f = w.teilWert(t.id, "frequenz") ?? 1;
      return s ? s.c / f : undefined;
    }, "λ = c / f"),
    g("hub", "Größte Auslenkung", "m", w => {
      const s = w.seil(t.id);
      return s ? Math.max(...s.huelle) : undefined;
    }),
    g("knoten", "Knoten im Seil", "", w => w.seil(t.id)?.knoten),
    g("seilenergie", "Schwingungsenergie", "J", w => w.seilEnergie(t.id), "E = ½μ∫v² + ½F∫(∂y/∂x)²"),
  ] : [];
  const wanne = t.art === "wellenwanne" ? [
    g("c", "Wellengeschwindigkeit", "m/s", w => w.wanne(t.id) ? C_TIEF : undefined, "c = λ · f"),
    g("lambda", "Wellenlänge", "m", w => w.wanne(t.id)?.lambda, "λ = c / f"),
    g("periode", "Periode", "s", w => 1 / (w.teilWert(t.id, "frequenz") ?? t.werte.frequenz ?? 2), "T = 1 / f"),
    g("lambdaflach", "Wellenlänge im Flachen", "m", w => {
      const f = w.wanne(t.id);
      return f && Math.round(w.teilWert(t.id, "hindernis") ?? t.werte.hindernis ?? 0) === HINDERNIS.flach
        ? f.lambda * (w.teilWert(t.id, "verhaeltnis") ?? t.werte.verhaeltnis ?? 0.5) : undefined;
    }, "λ₂ = λ₁ · c₂ / c₁"),
    g("beugung", "Erstes Minimum hinter dem Spalt", "rad", w => {
      const f = w.wanne(t.id);
      if (!f || Math.round(w.teilWert(t.id, "hindernis") ?? t.werte.hindernis ?? 0) !== HINDERNIS.spalt) return undefined;
      const b = w.teilWert(t.id, "spalt") ?? t.werte.spalt ?? 0.08;
      return f.lambda < b ? Math.asin(f.lambda / b) : undefined;
    }, "sin α₁ = λ / b", "grad"),
    g("hub", "Größte Auslenkung", "m", w => {
      const f = w.wanne(t.id);
      return f ? f.u.reduce((m, v) => Math.max(m, Math.abs(v)), 0) : undefined;
    }),
  ] : [];
  const oszi = t.art === "oszilloskop" ? [
    g("osziF", "Frequenz (Oszilloskop)", "Hz", w => w.oszi(t.id)?.f ?? undefined, "f = 1 / T"),
    g("osziT", "Periode (Oszilloskop)", "s", w => w.oszi(t.id)?.periode ?? undefined, "T = Zeit zwischen zwei steigenden Flanken"),
    g("osziUss", "Spitze-Spitze", "V", w => w.oszi(t.id)?.upp, "U_ss = 2 · Û"),
    g("osziUeff", "Effektivwert (Oszilloskop)", "V", w => w.oszi(t.id)?.ueff, "U_eff = Û / √2"),
    g("osziPhase", "Phase von Kanal 2 gegen Kanal 1", "rad", w => {
      const p = w.oszi(t.id)?.phase;
      return p == null ? undefined : (p * Math.PI) / 180;
    }, "Δφ = 360° · Δt / T", "grad"),
  ] : [];
  const carnot = t.art === "carnotmaschine" ? [
    g("carnotDruck", "Druck im Gas", "Pa", w => w.carnot(t.id)?.p, "p = n R T / V"),
    g("carnotV", "Volumen", "m^3", w => w.carnot(t.id)?.V),
    g("carnotT", "Gastemperatur", "K", w => w.carnot(t.id)?.T, "isotherm: T = const; adiabatisch: T V^(γ−1) = const", "°C"),
    g("carnotEta", "Wirkungsgrad (letzter Umlauf)", "", w => w.carnot(t.id)?.letzter?.eta ?? undefined, "η = W / Q_zu"),
    g("carnotGrenze", "Carnot-Grenze", "", w => w.carnot(t.id)?.letzter?.etaGrenze, "η_C = 1 − T_k / T_h"),
    g("carnotArbeit", "Nutzarbeit je Umlauf", "J", w => w.carnot(t.id)?.letzter?.arbeit, "W = Fläche im p-V-Diagramm"),
    g("carnotLeistung", "Leistung", "W", w => w.carnot(t.id)?.leistung, "P = W / Umlaufzeit"),
    g("carnotEntropie", "Erzeugte Entropie je Umlauf (J/K)", "", w => w.carnot(t.id)?.letzter?.entropie, "ΔS = Q_ab / T_k − Q_zu / T_h"),
  ] : [];
  const echo = t.art === "horcher" ? [
    g("echoF", "Gehörte Frequenz", "Hz", w => w.empfang(t.id)?.f ?? undefined, "f′ = f · (c + v_B) / (c − v_Q)"),
    g("echoFsend", "Gesendete Frequenz", "Hz", w => w.empfang(t.id)?.fSend ?? undefined),
    g("echoVerz", "Echo: Verzögerung", "s", w => w.empfang(t.id)?.verzoegerung ?? w.empfang(t.id)?.laufzeit ?? undefined, "Δt = 2s / c"),
    g("echoWand", "Abstand zur Wand aus dem Echo", "m", w => {
      const e = w.empfang(t.id);
      const dt = e?.verzoegerung ?? e?.laufzeit;
      return dt == null ? undefined : (C_ZEITLUPE * dt) / 2;
    }, "s = c · Δt / 2"),
  ] : t.art === "schallquelle" ? [
    g("quellTempo", "Geschwindigkeit der Sirene", "m/s", w => w.quelltempo(t.id), "Mach 1 bei c = 2 m/s (Zeitlupe)"),
  ] : [];
  const schall = t.art === "mikrofon" ? [
    g("pegel", "Schallpegel", "dB", w => w.hoert(t.id)?.pegel, "L = 10 · lg(I / I₀)"),
    g("intensitaet", "Schallintensität", "W/m^2", w => w.hoert(t.id)?.intensitaet, "I = P / (4π r²)"),
  ] : t.art === "stimmgabel" || t.art === "glocke" ? [
    g("schwingung", "Schwingungsenergie", "J", w => w.schwingungsenergie(t.id)),
    g("schallleistung", "Schallleistung", "W", w => w.schallLeistung(t.id), "P = E / τ"),
  ] : t.art === "lautsprecher" ? [
    g("schallleistung", "Schallleistung", "W", w => w.schallLeistung(t.id), "P_Schall = η · P_el"),
  ] : [];
  if (istElektrisch(t.art)) {
    const quelle = t.art === "batterie" || t.art === "wechselquelle";
    const dreh = quelle ? -1 : 1;
    // Bei Wechselspannung zählen die Effektivwerte: der Augenblickswert geht ständig durch null.
    const wechsel = [
      g("ueff", "Spannung (effektiv)", "V", w => w.effektiv(t.id)?.u, "U_eff = √(Mittel von u²) = û / √2"),
      g("ieff", "Strom (effektiv)", "A", w => w.effektiv(t.id)?.i),
      g("pmittel", "Wirkleistung (Mittel)", "W", w => {
        const p = w.effektiv(t.id)?.p;
        return p === undefined ? undefined : dreh * p;
      }, "P = U_eff · I_eff · cos φ"),
    ];
    const kond = istKondensator(t.art) ? [
      g("kapazitaet", "Kapazität", "F", w => w.kondensator(t.id)?.c, "C = Q / U"),
      g("ladung", "Ladung", "C", w => w.kondensator(t.id)?.q, "Q = C · U"),
      g("energie", "Gespeicherte Energie", "J", w => w.kondensator(t.id)?.energie, "E = ½ · C · U²"),
      g("f0", "Eigenfrequenz mit der Spule", "Hz", w => w.schwingkreis(t.id)?.f0, "f₀ = 1 / (2π · √(L · C))"),
      g("guete", "Güte des Schwingkreises", "", w => w.schwingkreis(t.id)?.guete, "Q = √(L/C) / R"),
      g("fg", "Grenzfrequenz mit dem Widerstand", "Hz", w => w.rcGlied(t.id)?.fg, "f_g = 1 / (2π · R · C)"),
      g("xc", "Blindwiderstand", "Ohm", w => w.kondensatorWechsel(t.id)?.xc, "X_C = 1 / (2π · f · C)"),
      g("phase", "Phase Strom gegen Spannung", "rad", w => { const x = w.kondensatorWechsel(t.id); return x ? (x.phi * Math.PI) / 180 : undefined; }, "cos φ = P / (U · I)", "grad"),
      ...(t.art === "plattenkondensator" ? [
        g("feld", "Feldstärke zwischen den Platten", "V/m", w => w.kondensator(t.id)?.feld, "E = U / d"),
        g("kraft", "Anziehung der Platten", "N", w => w.kondensator(t.id)?.kraft, "F = ½ · Q · E"),
      ] : []),
    ] : [];
    const spule = t.art === "spule" ? [
      g("induktivitaet", "Induktivität", "H", w => w.induktivitaet(t.id), "L = μ₀ μ N² A / l"),
      g("feld", "Energie im Magnetfeld", "J", w => w.feldEnergie(t.id), "E = ½ · L · I²"),
      g("blind", "Blindwiderstand", "Ohm", w => {
        const f = w.teilWert(w.wechselquelleId() ?? "", "frequenz");
        return f ? 2 * Math.PI * f * w.induktivitaet(t.id) : undefined;
      }, "X_L = 2π · f · L"),
    ] : [];
    return [
      g("u", "Spannung", "V", w => w.stromMessung(t.id).spannung),
      g("i", quelle ? "Abgegebener Strom" : "Strom", "A",
        w => dreh * w.stromMessung(t.id).strom),
      g("p", "Leistung", "W", w => dreh * w.stromMessung(t.id).leistung, "P = U · I"),
      ...wechsel,
      ...spule,
      ...kond,
      ...schall,
      ...waerme,
    ];
  }

  const statik = t.art === "reibstab" || t.art === "reibtuch" ? [
    g("ladung", "Ladung", "C", w => w.ladung(t.id) * 1e-9, "Q"),
    g("fel", "Elektrische Kraft", "N", w => w.elektroKraft(t.id).gesamt),
  ] : t.art === "ladung" ? [
    g("ladung", "Ladung", "C", w => w.ladung(t.id) * 1e-9, "Q"),
    g("fel", "Elektrische Kraft", "N", w => w.elektroKraft(t.id).gesamt),
  ] : t.art === "schnipsel" ? [
    g("fel", "Elektrische Kraft", "N", w => w.elektroKraft(t.id).gesamt),
  ] : t.art === "elektroskop" ? [
    g("ladung", "Eigene Ladung", "C", w => w.ladung(t.id) * 1e-9),
    g("spannung", "Spannung gegen die Umgebung", "V", w => w.elektroskop(t.id)?.spannung, "V = V_außen + Q / C"),
    g("ausschlag", "Ausschlag der Blättchen", "rad", w => w.elektroskop(t.id)?.ausschlag, undefined, "grad"),
  ] : [];
  const strahlung = t.art === "praeparat" ? [
    g("kerne", "Radioaktive Kerne", "", w => w.praeparat(t.id)?.kerne),
    g("aktivitaet", "Aktivität", "1/s", w => w.aktivitaet(t.id), "A = λ · N"),
  ] : t.art === "zaehlrohr" ? [
    g("zaehlstand", "Zählstand", "", w => w.zaehlrohr(t.id)?.stand),
    g("rate", "Impulse in der letzten Sekunde", "1/s", w => w.zaehlrohr(t.id)?.rate),
  ] : [];

  return [
    ...statik,
    ...gas,
    ...licht,
    ...welle,
    ...wanne,
    ...oszi,
    ...echo,
    ...carnot,
    ...schall,
    ...strahlung,
    ...waerme,
    g("y", "Höhe", "m", w => w.zustand(t.id)?.y),
    g("x", "Ort waagerecht", "m", w => w.zustand(t.id)?.x),
    g("v", "Geschwindigkeit", "m/s", w => {
      const z = w.zustand(t.id);
      return z && still(Math.hypot(z.vx, z.vy));
    }),
    g("vy", "Geschwindigkeit senkrecht", "m/s", w => {
      const z = w.zustand(t.id);
      return z && still(z.vy);
    }),
    g("drehung", "Drehung", "rad", w => w.zustand(t.id)?.umdrehung, undefined, "grad"),
    g("omega", "Winkelgeschwindigkeit", "1/s", w => {
      const z = w.zustand(t.id);
      return z && still(z.omega);
    }),
    g("ekin", "Bewegungsenergie", "J", w => {
      const z = w.zustand(t.id);
      if (!z) return undefined;
      const v = still(Math.hypot(z.vx, z.vy)), omega = still(z.omega);
      return 0.5 * masse * v * v + 0.5 * w.traegheit(t.id) * omega * omega;
    }, "E = ½·m·v² + ½·J·ω²"),
    g("epot", "Lageenergie", "J", w => {
      const z = w.zustand(t.id);
      return z && masse * G * Math.max(0, z.y);
    }, "E = m·g·h"),
  ];
}

function fuerVerbinder(v: Verbinder, quelle: string): Messgroesse[] {
  const g = (schluessel: string, name: string, einheit: Einheit, lies: (w: Welt) => number | undefined,
    formel?: string): Messgroesse =>
    ({ id: signalId(v.id, schluessel), quelle, name, einheit, formel, lies });

  const kraftName = v.art === "seil" ? "Seilkraft" : v.art === "feder" ? "Federkraft" : "Kraft im Lager";
  const groessen = [g("kraft", kraftName, "N", w => w.kraft(v.id)?.betrag)];
  if (v.art === "achse" || v.art === "schraube") {
    groessen.push(g("moment", "Drehmoment", "Nm", w => w.kraft(v.id)?.moment));
  }
  if (v.art === "achse" && (v.werte.motorMoment ?? 0) > 0) {
    // Was der Antrieb aufbringen muss — beim Dynamo steigt es, sobald Strom fließt: Lenz.
    groessen.push(g("antrieb", "Antriebsmoment", "Nm", w => w.antriebsmoment(v.id), "P = M · ω"));
  }
  if (v.art === "seil" || v.art === "feder") {
    groessen.push(g("laenge", "Länge", "m", w => {
      const bahn = w.seilBahn(v.id);
      if (bahn) {
        let s = 0;
        for (let i = 0; i + 1 < bahn.length; i++) s += Math.hypot(bahn[i + 1].x - bahn[i].x, bahn[i + 1].y - bahn[i].y);
        return s;
      }
      const enden = w.verbinderEnden(v.id);
      return enden && Math.hypot(enden[1].x - enden[0].x, enden[1].y - enden[0].y);
    }));
  }
  return groessen;
}

/** Alles, was sich an diesem Aufbau messen lässt — in der Reihenfolge des Aufbaus. */
export function messgroessen(aufbau: Aufbau): Messgroesse[] {
  const nenne = benenner();
  const aus: Messgroesse[] = [];
  for (const t of aufbau.teile) {
    aus.push(...fuerTeil(t, nenne(t.art, teilTyp(t.art)?.name ?? t.art)));
  }
  for (const v of aufbau.verbinder) {
    aus.push(...fuerVerbinder(v, nenne(v.art, v.art[0].toUpperCase() + v.art.slice(1))));
  }
  return aus;
}

/** Wie oft je Sekunde ein Wert festgehalten wird. */
export const MESSTAKT = 1 / 30;

/**
 * Schreibt die Messgrößen eines Versuchs mit.
 *
 * Nicht bei jedem Rechenschritt: 60 Werte je Sekunde und Größe füllen den
 * Speicher viermal so schnell, ohne dass eine Kurve dadurch anders aussähe.
 * Was älter ist als der Vorrat, fällt vorn heraus — ein Labor, das eine
 * Schulstunde lang offensteht, soll den Browser nicht auffressen.
 */
export class Aufzeichnung {
  readonly bus = new Messbus(4096);
  private naechste = 0;

  constructor(private readonly groessen: Messgroesse[]) {}

  /** Nimmt einen Punkt, wenn seit dem letzten genug Zeit vergangen ist. */
  nimmAuf(w: Welt) {
    // Auf einem festen Raster, nicht vom letzten Punkt aus: zwei Takte von je
    // 1/60 sind in Fließkomma um ein Haar kürzer als 1/30, und dann fiele jeder
    // dritte Punkt aus.
    if (w.t + 1e-9 < this.naechste) return;
    this.naechste += MESSTAKT;
    const werte: [SignalId, number][] = [];
    for (const m of this.groessen) {
      const x = m.lies(w);
      if (x !== undefined && Number.isFinite(x)) werte.push([m.id, x]);
    }
    this.bus.schreibe(w.t, werte);
  }
}

/** Die aufgezeichneten Größen als CSV — Zeit in der ersten Spalte. */
export function alsCsv(bus: Messbus, groessen: Messgroesse[]): string {
  const verlaeufe = groessen.map(m => bus.verlauf(m.id));
  const zeit = verlaeufe.find(v => v && v.t.length)?.t ?? [];
  const kopf = ["t (s)", ...groessen.map(m => {
    const einheit = m.anzeige === "grad" ? "°" : m.einheit;
    return `${m.quelle} ${m.name}${einheit ? ` (${einheit})` : ""}`;
  })];
  const zeilen = zeit.map((t, i) => [
    t.toFixed(3),
    ...verlaeufe.map((v, k) => {
      const roh = v?.v[i];
      if (roh === undefined) return "";
      return (groessen[k].anzeige === "grad" ? grad(roh) : roh).toFixed(6);
    }),
  ].join(";"));
  return [kopf.join(";"), ...zeilen].join("\n");
}
