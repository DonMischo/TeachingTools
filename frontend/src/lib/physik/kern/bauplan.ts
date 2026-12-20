/**
 * Baupläne: einmal gebaut, immer wieder hinstellbar.
 *
 * Ein Bauplan ist nichts anderes als ein kleiner Aufbau, dessen Teile um den
 * Ursprung herum liegen. Beim Einfügen bekommt jedes Teil eine neue Id und
 * alles wird an die Stelle verschoben, auf die man tippt — auch die Punkte an
 * der Wand, sonst hinge ein eingefügtes Pendel an der Wand des Vorbilds.
 *
 * Die mitgelieferten Pläne sind genau die Maschinen, die in den Tests laufen:
 * Was im Schrank steht, ist damit nie eine Behauptung, sondern geprüft.
 */
import { bogen } from "../einheiten";
import type { Punkt } from "../typen";
import {
  amTeil, fuegeTeilHinzu, neuerAufbau, verbinde, wand,
  type Aufbau, type Ende, type TeilArt,
} from "./modell";
import { standardWerteTeil } from "./teile";
import { standardWerteVerbinder } from "./verbinder";

export interface Bauplan {
  id: string;
  name: string;
  icon: string;
  /** Ein Satz, der sagt, was man damit zeigen kann. */
  beschreibung: string;
  aufbau: Aufbau;
  /**
   * Der Plan gehört auf den Boden — etwa ein Trebuchet, dessen Stein dort
   * liegt. Beim Einfügen folgt er dem Finger dann nur zur Seite und behält
   * seine Höhe; sonst versänke der Stein im Boden und die Maschine klemmte.
   */
  amBoden?: boolean;
}

/** Legt ein Teil mit den Standardwerten und ein paar eigenen hin. */
function teil(a: Aufbau, art: TeilArt, pos: Punkt, werte: Record<string, number> = {}, winkel = 0) {
  return fuegeTeilHinzu(a, art, pos, { ...standardWerteTeil(art), ...werte }, winkel);
}

/**
 * Verschiebt einen Aufbau so, dass sein Aufhängepunkt im Ursprung liegt.
 *
 * Aufhängepunkt ist die Mitte oben: einen Bauplan setzt man dorthin, wo er an
 * der Wand hängen soll, nicht dorthin, wo sein Schwerpunkt landet.
 */
export function umDenUrsprung(aufbau: Aufbau): Aufbau {
  if (!aufbau.teile.length) return aufbau;
  // Die Wandpunkte zählen mit: beim Pendel ist der Haken an der Wand der
  // oberste Punkt, und *er* soll dort landen, wo man hintippt — nicht das
  // Gewicht, das einen Meter darunter hängt.
  const punkte = [
    ...aufbau.teile.map(t => t.pos),
    ...aufbau.verbinder.flatMap(v => [v.a, v.b]).filter(e => e.teil === null).map(e => e.punkt),
  ];
  const xs = punkte.map(p => p.x), ys = punkte.map(p => p.y);
  const um = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.max(...ys) };
  return verschiebe(aufbau, { x: -um.x, y: -um.y });
}

function verschiebe(aufbau: Aufbau, um: Punkt): Aufbau {
  const ende = (e: Ende): Ende => (e.teil === null ? { teil: null, punkt: { x: e.punkt.x + um.x, y: e.punkt.y + um.y } } : e);
  return {
    ...aufbau,
    teile: aufbau.teile.map(t => ({ ...t, pos: { x: t.pos.x + um.x, y: t.pos.y + um.y } })),
    verbinder: aufbau.verbinder.map(v => ({
      ...v, a: ende(v.a), b: ende(v.b), ...(v.ueber ? { ueber: v.ueber.map(ende) } : {}),
    })),
  };
}

/**
 * Fügt einen Bauplan in einen Aufbau ein — an der Stelle, auf die getippt wurde.
 *
 * Die Ids werden neu vergeben; sonst träfe das zweite eingefügte Pendel auf
 * die Teile des ersten.
 */
export function fuegeBauplanEin(aufbau: Aufbau, plan: Bauplan, ursprung: Punkt): { aufbau: Aufbau; neu: string[] } {
  const versetzt = verschiebe(plan.aufbau, { x: ursprung.x, y: plan.amBoden ? 0 : ursprung.y });
  let s = aufbau;
  const neueId = new Map<string, string>();
  for (const t of versetzt.teile) {
    const r = fuegeTeilHinzu(s, t.art, t.pos, t.werte, t.winkel);
    neueId.set(t.id, r.id);
    s = r.aufbau;
  }
  const ende = (e: Ende): Ende => (e.teil === null ? e : { teil: neueId.get(e.teil) ?? e.teil, punkt: e.punkt });
  for (const v of versetzt.verbinder) {
    s = verbinde(s, v.art, ende(v.a), ende(v.b), v.werte, (v.ueber ?? []).map(ende)).aufbau;
  }
  return { aufbau: s, neu: [...neueId.values()] };
}

// ── Die mitgelieferten Pläne ─────────────────────────────────────────────────

/** Ein Gewicht an einem Seil an der Wand: schwingt mit 2π√(L/g). */
function pendel(): Aufbau {
  const laenge = 1;
  let a = neuerAufbau();
  const m = teil(a, "massestueck", { x: 0, y: 2 - laenge }, { masse: 0.5 });
  a = verbinde(m.aufbau, "seil", wand({ x: 0, y: 2 }), amTeil(m.id), { laenge: 0 }).aufbau;
  return a;
}

/** Brett auf einer Achse: kippt zur schwereren Seite, schleudert die leichtere fort. */
function wippe(): Aufbau {
  let a = neuerAufbau();
  const brett = teil(a, "brett", { x: 0, y: 0.12 }, { laenge: 1, dicke: 0.02 });
  a = verbinde(brett.aufbau, "achse", amTeil(brett.id), wand({ x: 0, y: 0.12 })).aufbau;
  a = teil(a, "klotz", { x: -0.42, y: 0.16 }, { breite: 0.05, hoehe: 0.05, tiefe: 0.05 }).aufbau;
  return a;
}

/** Scheibe mit Motor, Seil vom Rand: hebt um Halbmesser mal Drehwinkel. */
function winde(): Aufbau {
  const r = 0.1;
  let a = neuerAufbau();
  const trommel = teil(a, "scheibe", { x: 0, y: 2 }, { durchmesser: r * 2, dicke: 0.03 });
  a = verbinde(trommel.aufbau, "achse", amTeil(trommel.id), wand({ x: 0, y: 2 }),
    { reibung: 0, motorMoment: 60, drehzahl: 1.5 }).aufbau;
  const last = teil(a, "massestueck", { x: r, y: 1 }, { masse: 2 });
  a = verbinde(last.aufbau, "seil", amTeil(trommel.id, { x: r, y: 0 }), amTeil(last.id),
    { laenge: 0, wickelt: 1, wickelrichtung: 1 }).aufbau;
  return a;
}

/**
 * Trebuchet: Stange auf einer Achse, Gegengewicht am kurzen Arm, Schlinge am
 * langen. Die Schlinge gibt frei, wenn der Arm weit genug herum ist.
 */
function trebuchet(): Aufbau {
  const kurz = 0.8, lang = 2.4, hoehe = 2.6, neigung = -0.35, schlinge = 1.2;
  const mitte = (lang - kurz) / 2;
  let a = neuerAufbau();
  const arm = teil(a, "stange", { x: 0, y: hoehe }, { laenge: kurz + lang, durchmesser: 0.04, stoff: 0 }, neigung);
  a = arm.aufbau;
  a = verbinde(a, "achse", amTeil(arm.id, { x: -mitte, y: 0 }), wand({ x: 0, y: hoehe })).aufbau;

  const kurzEnde = { x: -kurz * Math.cos(neigung), y: hoehe - kurz * Math.sin(neigung) };
  const gg = teil(a, "massestueck", { x: kurzEnde.x, y: kurzEnde.y - 0.3 }, { masse: 200 });
  a = verbinde(gg.aufbau, "achse", amTeil(arm.id, { x: -mitte - kurz, y: 0 }), amTeil(gg.id, { x: 0, y: 0.3 })).aufbau;

  const langEnde = { x: lang * Math.cos(neigung), y: hoehe + lang * Math.sin(neigung) };
  const stein = teil(a, "kugel", { x: langEnde.x + schlinge * 0.9, y: 0.03 }, { durchmesser: 0.06, stoff: 1 });
  a = verbinde(stein.aufbau, "seil", amTeil(arm.id, { x: -mitte + lang, y: 0 }), amTeil(stein.id),
    { laenge: schlinge, loestBeiWinkel: bogen(90) }).aufbau;
  return a;
}

/**
 * Flaschenzug mit Winde: eine feste Rolle lenkt um, eine lose trägt die Last.
 *
 * Zwei Stränge tragen die lose Rolle, also hält das Seil nur ihr halbes
 * Gewicht — und die Winde holt zwei Meter Seil ein, um die Last einen zu
 * heben. Beides lässt sich am Kraftmesser und am Weg ablesen.
 */
function flaschenzug(): Aufbau {
  const hoehe = 2.6, r = 0.1;
  let a = neuerAufbau();
  const trommel = teil(a, "scheibe", { x: 0.9, y: hoehe }, { durchmesser: r * 2, dicke: 0.03 });
  a = verbinde(trommel.aufbau, "achse", amTeil(trommel.id), wand({ x: 0.9, y: hoehe }),
    { reibung: 0, motorMoment: 120, drehzahl: 3 }).aufbau;

  const fest = teil(a, "scheibe", { x: 0.15, y: hoehe }, { durchmesser: 0.12, dicke: 0.03 });
  a = verbinde(fest.aufbau, "achse", amTeil(fest.id), wand({ x: 0.15, y: hoehe })).aufbau;

  const lose = teil(a, "scheibe", { x: 0, y: hoehe - 1 }, { durchmesser: 0.16, dicke: 0.05, masseVorgabe: 10 });
  a = lose.aufbau;

  a = verbinde(a, "seil", amTeil(trommel.id, { x: 0, y: r }), wand({ x: -0.15, y: hoehe }),
    { laenge: 0, wickelt: 1, wickelrichtung: 1 },
    [amTeil(fest.id), amTeil(lose.id)]).aufbau;
  return a;
}

/** Ein Bauteil an die Wand geschraubt — sonst fällt es herunter. */
function festAnDieWand(a: Aufbau, id: string, pos: Punkt): Aufbau {
  return verbinde(a, "schraube", amTeil(id), wand(pos), standardWerteVerbinder("schraube")).aufbau;
}

const linkerPol = (id: string): Ende => amTeil(id, { x: -0.03, y: 0 });
const rechterPol = (id: string): Ende => amTeil(id, { x: 0.03, y: 0 });

/** Batterie, Schalter, Lämpchen — der erste Stromkreis, den man baut. */
function stromkreis(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.35, y: 2 }, { spannung: 4.5, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.35, y: 2 });
  const schalter = teil(a, "schalter", { x: 0, y: 2.25 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0, y: 2.25 });
  const lampe = teil(a, "lampe", { x: 0.35, y: 2 }, { widerstand: 12, nennleistung: 1.5 });
  a = festAnDieWand(lampe.aufbau, lampe.id, { x: 0.35, y: 2 });

  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), linkerPol(lampe.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(lampe.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Strom und Spannung messen: das Amperemeter in Reihe, das Voltmeter parallel.
 *
 * Dieselbe Schaltung wie der einfache Stromkreis (4,5 V, 12-Ω-Lämpchen), dazu ein Amperemeter in der
 * Leitung und ein Voltmeter am Lämpchen. Im Versuch zeigen die Geräte an: I = U / (R + R_i) ≈ 0,36 A,
 * am Lämpchen liegen U = I · R ≈ 4,3 V, der Rest fällt am Innenwiderstand der Batterie ab.
 */
function stromkreisMessen(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.35, y: 2 }, { spannung: 4.5, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.35, y: 2 });
  const schalter = teil(a, "schalter", { x: 0, y: 2.25 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0, y: 2.25 });
  const ampere = teil(a, "amperemeter", { x: 0.4, y: 2.25 });
  a = festAnDieWand(ampere.aufbau, ampere.id, { x: 0.4, y: 2.25 });
  const lampe = teil(a, "lampe", { x: 0.8, y: 2 }, { widerstand: 12, nennleistung: 1.5 });
  a = festAnDieWand(lampe.aufbau, lampe.id, { x: 0.8, y: 2 });
  const volt = teil(a, "voltmeter", { x: 0.8, y: 1.6 });
  a = festAnDieWand(volt.aufbau, volt.id, { x: 0.8, y: 1.6 });

  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), linkerPol(ampere.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(ampere.id), linkerPol(lampe.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(lampe.id), linkerPol(bat.id)).aufbau;
  return parallel(a, volt.id, lampe.id);
}

/**
 * Schatten: Licht breitet sich geradlinig aus.
 *
 * Eine fast punktförmige Lampe sendet einen Fächer von Strahlen auf einen Schirm. Ein Klotz im Weg fängt die
 * mittleren Strahlen ab: auf dem Schirm bleibt ein dunkler Streifen, der Schatten. Weil die Strahlen vom
 * selben Punkt ausgehen, wächst er mit dem Abstand: Schattenbreite / Klotzbreite = Schirmabstand / Klotzabstand
 * (Strahlensatz). Rück den Klotz näher an die Lampe, und der Schatten wird größer.
 */
function schatten(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.9, y: 2.6 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.9, y: 2.6 });
  const schalter = teil(a, "schalter", { x: -0.4, y: 2.6 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: -0.4, y: 2.6 });
  const strahler = teil(a, "strahler", { x: -0.8, y: 2 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.002, oeffnung: bogen(40), strahlen: 15 });
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: -0.8, y: 2 });
  const klotz = teil(a, "klotz", { x: -0.2, y: 2 }, { breite: 0.02, hoehe: 0.12, tiefe: 0.1, stoff: 1 });
  a = festAnDieWand(klotz.aufbau, klotz.id, { x: -0.2, y: 2 });
  const schirm = teil(a, "brett", { x: 0.7, y: 2 }, { laenge: 1.4, dicke: 0.02, stoff: 0 }, Math.PI / 2);
  a = festAnDieWand(schirm.aufbau, schirm.id, { x: 0.7, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Rampe: eine Kugel rollt eine schiefe Ebene hinab und stößt einen Klotz an.
 *
 * Das Brett steht 20° geneigt, die Kugel liegt oben; unten schließt ein waagerechter Tisch an, auf dem der Klotz wartet. Die Hangabtriebskraft F = m·g·sin α treibt sie an;
 * unten hat sie die Lageenergie m·g·h in Bewegungsenergie verwandelt (v = √(2·g·h), wenn sie gleitet,
 * etwas weniger beim Rollen) und gibt beim Aufprall einen Teil davon an den Klotz ab.
 */
function rampe(): Aufbau {
  let a = neuerAufbau();
  const brett = teil(a, "brett", { x: 0, y: 0.8 }, { laenge: 0.8, dicke: 0.02, stoff: 0 }, -bogen(20));
  a = festAnDieWand(brett.aufbau, brett.id, { x: 0, y: 0.8 });
  const tisch = teil(a, "brett", { x: 0.9, y: 0.62 }, { laenge: 1, dicke: 0.02, stoff: 0 });
  a = festAnDieWand(tisch.aufbau, tisch.id, { x: 0.9, y: 0.62 });
  const kugel = teil(a, "kugel", { x: -0.3, y: 0.96 }, { durchmesser: 0.06, stoff: 1 });
  a = kugel.aufbau;
  const klotz = teil(a, "klotz", { x: 1.0, y: 0.68 }, { breite: 0.1, hoehe: 0.1, tiefe: 0.1, stoff: 5 });
  a = klotz.aufbau;
  return a;
}

/**
 * Stromzähler: was kostet ein 60-Watt-Gerät?
 *
 * Batterie (24 V), Stromzähler in der Zuleitung und ein Lämpchen mit rund 58 W. Der Zähler misst den Strom, kennt die
 * Spannung und rechnet P = U · I; Energie ist Leistung mal Zeit, und rund um die Uhr laufen 58 W für 24 h
 * zu etwa 1,4 kWh am Tag. Mit dem Strompreis (0,35 €/kWh) sind das rund 0,48 € am Tag.
 */
function zaehlerAlltag(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.5, y: 2 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.5, y: 2 });
  const z = teil(a, "zaehler", { x: -0.05, y: 2.2 }, { preis: 0.35 });
  a = festAnDieWand(z.aufbau, z.id, { x: -0.05, y: 2.2 });
  const lampe = teil(a, "lampe", { x: 0.4, y: 2 }, { widerstand: 9.6, nennleistung: 60 });
  a = festAnDieWand(lampe.aufbau, lampe.id, { x: 0.4, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(z.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(z.id), linkerPol(lampe.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(lampe.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Thermometer: ein Heizwiderstand wird warm, und das Thermometer an ihm zeigt es.
 *
 * Batterie (12 V) und ein Widerstand von 8 Ω: P = U²/R = 18 W heizen den Widerstand. Das Thermometer ist an ihm
 * festgeschraubt, die Schraube leitet Wärme; es nimmt dessen Temperatur an und zeigt sie in °C. Ein Thermometer
 * zeigt immer nur seine eigene Temperatur — deshalb muss es lange genug dran bleiben.
 */
function thermometerHeizen(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.5, y: 2 }, { spannung: 12, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.5, y: 2 });
  const r = teil(a, "widerstand", { x: 0, y: 2 }, { widerstand: 8 });
  a = festAnDieWand(r.aufbau, r.id, { x: 0, y: 2 });
  const th = teil(a, "thermometer", { x: 0, y: 2.1 });
  a = th.aufbau;
  a = verbinde(a, "schraube", amTeil(r.id, { x: 0, y: 0.03 }), amTeil(th.id, { x: 0, y: -0.07 }), standardWerteVerbinder("schraube")).aufbau;
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Leuchtdiode mit Vorwiderstand.
 *
 * 4,5 V an einer LED, die bei 2 V Flussspannung 10 mA zieht: der Widerstand muss
 * die übrigen 2,5 V tragen — R = U_R / I = 2,5 V / 15 mA ≈ 150 Ω. Ohne ihn
 * stiege der Strom, bis die Batterie oder die LED aufgibt; die Kennlinie ist so steil,
 * dass 0,1 V mehr den Strom verzehnfachen.
 */
function ledMitVorwiderstand(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.45, y: 2 }, { spannung: 4.5, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.45, y: 2 });
  const r = teil(a, "widerstand", { x: -0.1, y: 2 }, { widerstand: 150 });
  a = festAnDieWand(r.aufbau, r.id, { x: -0.1, y: 2 });
  const led = teil(a, "led", { x: 0.25, y: 2 }, { fluss: 2 });
  a = festAnDieWand(led.aufbau, led.id, { x: 0.25, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(r.id)).aufbau;
  // Die Anode ist der rechte Anschluss: der Strom kommt von rechts, durch die LED nach links.
  a = verbinde(a, "kabel", rechterPol(r.id), rechterPol(led.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(led.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Solarzelle mit Lämpchen: Licht macht Strom.
 *
 * Vier Zellen in Reihe, hundert Quadratzentimeter, 0,6 Sonnen Zusatzlicht — und ein
 * Lämpchen als Last. Die Zelle verhält sich wie eine Diode, die ein Licht-Strom antreibt:
 * die Kennlinie hängt vom Licht ab, und wie viel Leistung man herausholt, vom Widerstand
 * der Last. Tausch das Lämpchen gegen einen anderen Widerstand und suche den größten Wert.
 */
function solarlampe(): Aufbau {
  let a = neuerAufbau();
  const s = teil(a, "solarzelle", { x: -0.2, y: 2 }, { zusatz: 60000 });
  a = festAnDieWand(s.aufbau, s.id, { x: -0.2, y: 2 });
  const l = teil(a, "lampe", { x: 0.25, y: 2 }, { widerstand: 6 });
  a = festAnDieWand(l.aufbau, l.id, { x: 0.25, y: 2 });
  // Der Pluspol der Zelle ist die Anode, der rechte Anschluss.
  a = verbinde(a, "kabel", rechterPol(s.id), linkerPol(l.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(l.id), linkerPol(s.id)).aufbau;
  return a;
}

/**
 * Dämmerungsschalter: ein Fotowiderstand steuert eine LED.
 *
 * Im Dunkeln hat der LDR Megaohm: kein Strom, die LED bleibt aus. Dreh im Versuch das
 * Zusatzlicht auf — ab etwa 1000 lx fällt R auf unter 1 kΩ, und der Strom macht die LED hell.
 */
function ldrLicht(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.5, y: 2 }, { spannung: 4.5, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.5, y: 2 });
  const ldr = teil(a, "ldr", { x: -0.15, y: 2 }, { r10: 10000, zusatz: 0 });
  a = festAnDieWand(ldr.aufbau, ldr.id, { x: -0.15, y: 2 });
  const r = teil(a, "widerstand", { x: 0.15, y: 2 }, { widerstand: 100 });
  a = festAnDieWand(r.aufbau, r.id, { x: 0.15, y: 2 });
  const led = teil(a, "led", { x: 0.5, y: 2 }, { fluss: 2 });
  a = festAnDieWand(led.aufbau, led.id, { x: 0.5, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(ldr.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(ldr.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), rechterPol(led.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(led.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Motor mit Winde: Strom hebt eine Last.
 *
 * Der Aufbau, an dem sich die ganze Kopplung zeigt — schaltet man ein, steigt
 * das Gewicht; hängt man mehr daran, zieht der Motor mehr Strom und dreht
 * langsamer. Dieselbe Maschine wird zum Dynamo, wenn man die Batterie durch
 * ein Lämpchen ersetzt und das Rad von Hand anwirft.
 */
function motorwinde(): Aufbau {
  let a = neuerAufbau();
  const motor = teil(a, "motor", { x: 0, y: 2.2 }, { widerstand: 2, konstante: 0.3 });
  a = festAnDieWand(motor.aufbau, motor.id, { x: -0.06, y: 2.24 });
  const trommel = teil(a, "scheibe", { x: 0, y: 2.2 }, { durchmesser: 0.16, dicke: 0.03 }); a = trommel.aufbau;
  // Etwas Lagerreibung, sonst läuft die Trommel bei offenem Schalter rückwärts
  // und die Last fällt: eine Winde ohne Bremse tut das auch.
  a = verbinde(a, "achse", amTeil(motor.id), amTeil(trommel.id),
    { ...standardWerteVerbinder("achse"), reibung: 0.5 }).aufbau;

  const last = teil(a, "massestueck", { x: 0.08, y: 1.2 }, { masse: 0.5 }); a = last.aufbau;
  a = verbinde(a, "seil", amTeil(trommel.id, { x: 0.08, y: 0 }), amTeil(last.id),
    { ...standardWerteVerbinder("seil"), laenge: 0, wickelt: 1, wickelrichtung: 1 }).aufbau;

  const bat = teil(a, "batterie", { x: -0.45, y: 2.5 }, { spannung: 9, innenwiderstand: 0.3 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.45, y: 2.5 });
  const schalter = teil(a, "schalter", { x: 0.2, y: 2.5 }, { geschlossen: 0 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0.2, y: 2.5 });

  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(motor.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(motor.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Brennglas: Licht wird gebündelt, und am Brennpunkt wird es heiß.
 *
 * Der Aufbau, an dem drei Bereiche zusammenkommen — der Strahler hängt am
 * Stromkreis, die Linse sammelt, und was am Brennpunkt ankommt, steht danach
 * als Temperatur im Messschreiber. Dafür gibt es nirgends einen Sonderfall.
 */
function brennglas(): Aufbau {
  const f = 0.3;
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.5, y: 2.5 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.5, y: 2.5 });
  const schalter = teil(a, "schalter", { x: 0.1, y: 2.5 }, { geschlossen: 0 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0.1, y: 2.5 });

  const strahler = teil(a, "strahler", { x: -0.5, y: 2 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.14, strahlen: 7 });
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: -0.5, y: 2 });
  const linse = teil(a, "linse", { x: 0, y: 2 }, { durchmesser: 0.2, brennweite: f });
  a = festAnDieWand(linse.aufbau, linse.id, { x: 0, y: 2 });
  const span = teil(a, "klotz", { x: f, y: 2 }, { breite: 0.03, hoehe: 0.03, tiefe: 0.03, stoff: 0 });
  a = festAnDieWand(span.aufbau, span.id, { x: f, y: 2 });

  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Prisma: weißes Licht fächert sich in Farben auf.
 *
 * Ein Strahler (24 V, Batterie, Schalter) schickt einen dünnen Strahl, der in sieben Farben zerlegt
 * ist, auf ein Flintglas-Prisma (brechender Winkel 60°). Weil die Brechzahl mit der Wellenlänge
 * wächst (n = A + B/λ²), wird Violett stärker zur Basis hin abgelenkt als Rot. Das Prisma ist um 25°
 * gekippt, damit der Strahl unter 55° einfällt: bei flacherem Einfall träfe das Licht im Glas die
 * zweite Fläche zu steil und würde total reflektiert. Ein Schirm rechts
 * fängt das Spektrum auf. Wechsle am Prisma das Glas (Kronglas streut viel weniger) oder am
 * Strahler die Farbe: ein einfarbiger Strahl wird nur abgelenkt, nicht aufgefächert.
 */
function prismaSpektrum(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.9, y: 2.6 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.9, y: 2.6 });
  const schalter = teil(a, "schalter", { x: -0.4, y: 2.6 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: -0.4, y: 2.6 });
  const strahler = teil(a, "strahler", { x: -0.7, y: 2 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.002, strahlen: 1, licht: 1 });
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: -0.7, y: 2 });
  const prisma = teil(a, "prisma", { x: -0.05, y: 2 }, { winkel: Math.PI / 3, seite: 0.14, glas: 1 }, -bogen(25));
  a = festAnDieWand(prisma.aufbau, prisma.id, { x: -0.05, y: 2 });
  const schirm = teil(a, "brett", { x: 0.6, y: 1.5 }, { laenge: 1.4, dicke: 0.02, stoff: 0 }, Math.PI / 2);
  a = festAnDieWand(schirm.aufbau, schirm.id, { x: 0.6, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Spule am Wechselstrom, ohne und mit Kondensator.
 *
 * Eine Wechselquelle (8,5 V effektiv, 2 Hz) treibt eine Spule mit 0,62 H und 8 Ω Draht: X_L = 2π·f·L
 * = 7,8 Ω, der Strom hinkt der Spannung nach (cos φ ≈ 0,72). Mit dem Kondensator (4,7 mF, parallel zur
 * Spule) liefert dieser die Blindleistung, die die Spule braucht, vor Ort: die Quelle gibt weniger
 * Strom ab, und cos φ steigt Richtung 1 — Blindleistungskompensation.
 */
function spuleWechsel(mitKondensator: boolean): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.6, y: 1.5 }, { spitze: 12, frequenz: 2, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.6, y: 1.5 });
  const s = teil(a, "spule", { x: 0, y: 1.5 }, { windungen: 1000, durchmesser: 0.05, laenge: 0.08, widerstand: 8, kern: 1 });
  a = festAnDieWand(s.aufbau, s.id, { x: 0, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(s.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s.id), linkerPol(quelle.id)).aufbau;
  if (mitKondensator) {
    const c = teil(a, "kondensator", { x: 0.5, y: 1.5 }, { kapazitaet: 4.7e-3 });
    a = festAnDieWand(c.aufbau, c.id, { x: 0.5, y: 1.5 });
    a = verbinde(a, "kabel", linkerPol(c.id), linkerPol(s.id)).aufbau;
    a = verbinde(a, "kabel", rechterPol(c.id), rechterPol(s.id)).aufbau;
  }
  return a;
}

/**
 * Glasblock: der Strahl kommt parallel versetzt heraus.
 *
 * Ein Lichtstrahl trifft einen um 40° gedrehten Kronglas-Block (12 cm dick). An der ersten Fläche wird
 * er zum Lot hin gebrochen (sin α = n·sin β), an der zweiten wieder davon weg: er verlässt den Block
 * in derselben Richtung, aber um v = d·sin(α − β)/cos β zur Seite versetzt. Dreh den Block oder tausch
 * das Glas (Flint bricht stärker, Wasser schwächer) und beobachte den Versatz.
 */
function glasblock(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.9, y: 2.6 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.9, y: 2.6 });
  const schalter = teil(a, "schalter", { x: -0.4, y: 2.6 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: -0.4, y: 2.6 });
  const strahler = teil(a, "strahler", { x: -0.7, y: 2 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.002, strahlen: 1 });
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: -0.7, y: 2 });
  const block = teil(a, "glasblock", { x: -0.1, y: 2 }, { dicke: 0.12, hoehe: 0.3, glas: 0 }, bogen(40));
  a = festAnDieWand(block.aufbau, block.id, { x: -0.1, y: 2 });
  const schirm = teil(a, "brett", { x: 0.7, y: 2 }, { laenge: 1.0, dicke: 0.02, stoff: 0 }, Math.PI / 2);
  a = festAnDieWand(schirm.aufbau, schirm.id, { x: 0.7, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Beugungsgitter: weißes Licht läuft in Spektren auseinander — anders herum als beim Prisma.
 *
 * Das Gitter hat 300 Striche pro Millimeter, g = 3,33 µm. Hinter ihm läuft ein heller weißer Strahl
 * geradeaus (0. Ordnung), und beiderseits liegen Spektren: sin θ = k·λ/g. Rot (680 nm) liegt mit 12°
 * weiter außen als Violett (420 nm) mit 7°, im Gegensatz zum Prisma. Ändere die Strichzahl oder stell
 * den Strahler auf eine Farbe: aus dem Winkel der 1. Ordnung lässt sich die Wellenlänge ausrechnen.
 */
function gitterSpektrum(licht: number): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.9, y: 2.6 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.9, y: 2.6 });
  const schalter = teil(a, "schalter", { x: -0.4, y: 2.6 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: -0.4, y: 2.6 });
  const strahler = teil(a, "strahler", { x: -0.7, y: 2 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.002, strahlen: 1, licht });
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: -0.7, y: 2 });
  const gitter = teil(a, "gitter", { x: -0.1, y: 2 }, { durchmesser: 0.1, striche: 300 });
  a = festAnDieWand(gitter.aufbau, gitter.id, { x: -0.1, y: 2 });
  const schirm = teil(a, "brett", { x: 0.7, y: 2 }, { laenge: 1.4, dicke: 0.02, stoff: 0 }, Math.PI / 2);
  a = festAnDieWand(schirm.aufbau, schirm.id, { x: 0.7, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Totalreflexion im Umkehrprisma: der Strahl kommt von unten, tritt senkrecht durch die Grundseite
 * (keine Brechung) und trifft die beiden Schenkel unter 45°. Im Kronglas liegt der Grenzwinkel bei
 * arcsin(1/1,51) = 41,5°: 45° ist mehr, das Licht kann nicht hinaus, wird zweimal ganz zurückgeworfen
 * und läuft zurück, woher es kam — wie im Fahrradrückstrahler.
 */
function prismaTotal(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.9, y: 2.6 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.9, y: 2.6 });
  const schalter = teil(a, "schalter", { x: -0.4, y: 2.6 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: -0.4, y: 2.6 });
  const strahler = teil(a, "strahler", { x: -0.05, y: 1.4 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.04, strahlen: 3, licht: 3 }, Math.PI / 2);
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: -0.05, y: 1.4 });
  const prisma = teil(a, "prisma", { x: -0.05, y: 2.1 }, { winkel: Math.PI / 2, seite: 0.2, glas: 0 });
  a = festAnDieWand(prisma.aufbau, prisma.id, { x: -0.05, y: 2.1 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Die erste Kette: Kugel → Hebel → Taster → Strahler → Linse → Bimetall → Glocke.
 *
 * Eine Stahlkugel fällt auf das eine Ende einer Wippe; deren anderes Ende
 * hebt sich und drückt den Taster, der einrastet. Strom fließt durch den
 * Strahler, sein Licht läuft durch die Linse und trifft im Brennpunkt einen
 * Bimetallstreifen. Der erwärmt sich, springt um und schlägt die Glocke an.
 * Sieben Stationen, vier Teilgebiete — und jede Übergabe lässt sich anklicken.
 */
function kettenreaktion(): Aufbau {
  const f = 0.3;
  let a = neuerAufbau();

  // Mechanik: die Wippe und die Kugel, die auf ihr linkes Ende fällt.
  const hebel = teil(a, "brett", { x: -0.4, y: 0.45 }, { laenge: 0.7, dicke: 0.02, stoff: 0 }); a = hebel.aufbau;
  a = verbinde(a, "achse", amTeil(hebel.id), wand({ x: -0.4, y: 0.45 })).aufbau;
  a = teil(a, "kugel", { x: -0.7, y: 0.95 }, { durchmesser: 0.04, stoff: 1 }).aufbau;

  // Der Taster über dem rechten Ende: berührt, schließt er und rastet ein.
  const taster = teil(a, "schalter", { x: -0.12, y: 0.545 }, { geschlossen: 0, betaetigung: 1, rastet: 1 }); a = taster.aufbau;
  a = festAnDieWand(a, taster.id, { x: -0.12, y: 0.545 });

  // Strom und Licht.
  const bat = teil(a, "batterie", { x: 0, y: 1.3 }, { spannung: 24, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: 0, y: 1.3 });
  const strahler = teil(a, "strahler", { x: 0.1, y: 0.9 }, { widerstand: 8, wirkungsgrad: 0.9, breite: 0.1, strahlen: 9 });
  a = festAnDieWand(strahler.aufbau, strahler.id, { x: 0.1, y: 0.9 });
  const linse = teil(a, "linse", { x: 0.35, y: 0.9 }, { durchmesser: 0.2, brennweite: f });
  a = festAnDieWand(linse.aufbau, linse.id, { x: 0.35, y: 0.9 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(taster.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(taster.id), rechterPol(strahler.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(strahler.id), linkerPol(bat.id)).aufbau;

  // Wärme und Schall: der Streifen hängt im Brennpunkt, die Glocke daneben.
  const streifen = teil(a, "bimetall", { x: 0.35 + f, y: 0.92 }, {}, -Math.PI / 2); a = streifen.aufbau;
  a = verbinde(a, "achse", wand({ x: 0.35 + f, y: 1 }), amTeil(streifen.id, { x: -0.08, y: 0 })).aufbau;
  const glocke = teil(a, "glocke", { x: 0.75, y: 0.85 }, { frequenz: 880 });
  a = festAnDieWand(glocke.aufbau, glocke.id, { x: 0.75, y: 0.85 });
  return a;
}

/**
 * Pendelnder Magnet über einer Spule — die Lenzsche Regel zum Anfassen.
 *
 * Der Magnet hängt an einem Seil und schwingt über die Spule. Mit der Spule im
 * geschlossenen Kreis (Schalter zu) bremst der Induktionsstrom die Schwingung;
 * mit offenem Schalter schwingt er fast ungestört weiter. Der Unterschied ist
 * genau die Energie, die im Widerstand zu Wärme wird.
 */
function induktion(): Aufbau {
  let a = neuerAufbau();
  const magnet = teil(a, "magnet", { x: -0.25, y: 0.891 }, { moment: 10, laenge: 0.1, masseVorgabe: 0.01 }, Math.PI / 2); a = magnet.aufbau;
  a = verbinde(a, "seil", wand({ x: 0, y: 1.2 }), amTeil(magnet.id, { x: 0.05, y: 0 }),
    { ...standardWerteVerbinder("seil"), laenge: 0.36 }).aufbau;

  const spule = teil(a, "spule", { x: 0, y: 0.65 }, { windungen: 1000, durchmesser: 0.1, laenge: 0.08, widerstand: 6, kern: 1 }, Math.PI / 2);
  a = festAnDieWand(spule.aufbau, spule.id, { x: 0, y: 0.65 });
  // Der Kreis: Spule, Widerstand und ein Schalter, der ihn öffnen kann. Die Spule hat Induktivität:
  // mit zu viel Draht (und L/R länger als der Vorbeiflug) hebt ihr Strom die Bremswirkung wieder auf.
  const last = teil(a, "widerstand", { x: 0.3, y: 0.76 }, { widerstand: 6 });
  a = festAnDieWand(last.aufbau, last.id, { x: 0.3, y: 0.76 });
  const schalter = teil(a, "schalter", { x: 0.3, y: 0.6 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0.3, y: 0.6 });
  a = verbinde(a, "kabel", rechterPol(spule.id), linkerPol(last.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(last.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), linkerPol(spule.id)).aufbau;
  return a;
}

/**
 * Elektromagnet: Strom macht die Spule mit Eisenkern zum Magneten.
 *
 * Der Schalter ist offen. Schließt man ihn, springt die Stahlkugel an den Kern,
 * öffnet man ihn, fällt sie ab — derselbe Magnet, ein- und ausschaltbar.
 */
function elektromagnet(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.2, y: 1.1 }, { spannung: 12, innenwiderstand: 0.2 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.2, y: 1.1 });
  const schalter = teil(a, "schalter", { x: 0.05, y: 1.1 }, { geschlossen: 0 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0.05, y: 1.1 });
  const spule = teil(a, "spule", { x: 0.3, y: 0.8 }, { windungen: 800, durchmesser: 0.05, laenge: 0.08, widerstand: 8, kern: 1 });
  a = festAnDieWand(spule.aufbau, spule.id, { x: 0.3, y: 0.8 });
  const sockel = teil(a, "brett", { x: 0.3, y: 0.73 }, { laenge: 0.1, dicke: 0.02, stoff: 0 });
  a = festAnDieWand(sockel.aufbau, sockel.id, { x: 0.3, y: 0.73 });
  a = teil(a, "kugel", { x: 0.3, y: 0.75 }, { durchmesser: 0.02, stoff: 1 }).aufbau;
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), linkerPol(spule.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(spule.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Transformator: zwei Spulen auf einem Eisenjoch, Wechselspannung vorn, Lämpchen hinten.
 *
 * 1000 Windungen links, 500 rechts: die Spannung halbiert sich (U₂/U₁ = k · N₂/N₁),
 * der Strom verdoppelt sich ungefähr, und die Leistung bleibt bis auf Drahtverluste
 * dieselbe. Im Versuch dreht man die Frequenz: je kleiner sie ist, desto weniger
 * bremst der Blindwiderstand X_L = 2πfL den Strom in der Primärspule.
 */
function transformator(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.55, y: 1.2 }, { spitze: 6, frequenz: 2, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.55, y: 1.2 });
  const s1 = teil(a, "spule", { x: -0.12, y: 1.2 }, { windungen: 1000, durchmesser: 0.05, laenge: 0.08, widerstand: 2, kern: 1, joch: 1 });
  a = festAnDieWand(s1.aufbau, s1.id, { x: -0.12, y: 1.2 });
  const s2 = teil(a, "spule", { x: 0.12, y: 1.2 }, { windungen: 500, durchmesser: 0.05, laenge: 0.08, widerstand: 1, kern: 1, joch: 1 });
  a = festAnDieWand(s2.aufbau, s2.id, { x: 0.12, y: 1.2 });
  const lampe = teil(a, "lampe", { x: 0.55, y: 1.2 }, { widerstand: 12, nennleistung: 1 });
  a = festAnDieWand(lampe.aufbau, lampe.id, { x: 0.55, y: 1.2 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(s1.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s1.id), linkerPol(quelle.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s2.id), linkerPol(lampe.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(lampe.id), linkerPol(s2.id)).aufbau;
  return a;
}

/** Ein Messgerät parallel zu einem Bauteil: so verdrahtet, dass es den Spannungsabfall in Stromrichtung zeigt. */
function parallel(a: Aufbau, gerat: string, zu: string): Aufbau {
  a = verbinde(a, "kabel", rechterPol(gerat), linkerPol(zu)).aufbau;
  return verbinde(a, "kabel", linkerPol(gerat), rechterPol(zu)).aufbau;
}

/**
 * Oszilloskop: eine Wechselspannung vermessen.
 *
 * Eine Wechselquelle mit 6 V Spitze und 2 Hz treibt einen Widerstand. Das Oszilloskop liegt
 * parallel dazu und zeigt die Sinuskurve: die Spitze ist 3 Teilungen hoch (2 V / Div), zwei
 * Perioden füllen das Bild (0,2 s / Div). Aus dem Bild liest man f = 1/T, U_ss = 2·Û
 * und U_eff = Û/√2 ab.
 */
function oszi(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.45, y: 1.5 }, { spitze: 6, frequenz: 2, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.45, y: 1.5 });
  const r = teil(a, "widerstand", { x: 0.2, y: 1.5 }, { widerstand: 12 });
  a = festAnDieWand(r.aufbau, r.id, { x: 0.2, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(quelle.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.1, y: 0.95 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.1, y: 0.95 });
  return parallel(a, os.id, r.id);
}

/**
 * Oszilloskop mit zwei Kanälen: Spannung und Strom an einer Spule.
 *
 * Quelle, Vorwiderstand (10 Ω) und Spule (2 Ω Draht, 1000 Windungen auf Eisen) in Reihe. Kanal 1
 * liegt am Widerstand und zeigt den Strom (U = R·I), der Tastkopf an der Spule zeigt deren Spannung.
 * Wegen der Selbstinduktion eilt die Spannung dem Strom um fast 90° voraus: tan φ = ωL / R.
 * Stell auf XY, dann wird aus den beiden Kurven eine Ellipse.
 */
function oszi2(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.6, y: 1.5 }, { spitze: 6, frequenz: 1, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.6, y: 1.5 });
  const r = teil(a, "widerstand", { x: -0.1, y: 1.5 }, { widerstand: 10 });
  a = festAnDieWand(r.aufbau, r.id, { x: -0.1, y: 1.5 });
  const s = teil(a, "spule", { x: 0.35, y: 1.5 }, { windungen: 1000, durchmesser: 0.05, laenge: 0.08, widerstand: 2, kern: 1 });
  a = festAnDieWand(s.aufbau, s.id, { x: 0.35, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(s.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s.id), linkerPol(quelle.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.15, y: 0.95 }, { zeitbasis: 0.2, volt: 2, volt2: 2 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.15, y: 0.95 });
  const sonde = teil(a, "tastkopf", { x: 0.35, y: 1.1 });
  a = festAnDieWand(sonde.aufbau, sonde.id, { x: 0.35, y: 1.1 });
  return parallel(parallel(a, os.id, r.id), sonde.id, s.id);
}

/**
 * Schwingkreis: ein geladener Kondensator und eine Spule.
 *
 * Der Elko (4,7 mF) startet mit 9 V und entlädt sich über die Spule (0,62 H, Eisenkern). Der
 * Strom baut ein Magnetfeld auf, das den Kondensator wieder umlädt: die Energie pendelt zwischen
 * ½·C·U² und ½·L·I². Die Frequenz ist f₀ = 1/(2π·√(L·C)) ≈ 3 Hz; der Drahtwiderstand (1 Ω)
 * verheizt die Energie, die Schwingung klingt ab. Das Oszilloskop liegt am Kondensator.
 */
function schwingkreis(): Aufbau {
  let a = neuerAufbau();
  const c = teil(a, "kondensator", { x: -0.3, y: 1.5 }, { kapazitaet: 4.7e-3, vorspannung: 9 });
  a = festAnDieWand(c.aufbau, c.id, { x: -0.3, y: 1.5 });
  const s = teil(a, "spule", { x: 0.2, y: 1.5 }, { windungen: 1000, durchmesser: 0.05, laenge: 0.08, widerstand: 1, kern: 1 });
  a = festAnDieWand(s.aufbau, s.id, { x: 0.2, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(s.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s.id), linkerPol(c.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.3, y: 0.95 }, { zeitbasis: 0.05, volt: 5 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.3, y: 0.95 });
  return parallel(a, os.id, c.id);
}

/**
 * Resonanz: ein Schwingkreis wird angetrieben.
 *
 * Wechselquelle, Widerstand (2 Ω), Spule (0,62 H, 2 Ω Draht) und Elko (4,7 mF) in Reihe. Bei
 * der Eigenfrequenz f₀ ≈ 3 Hz heben sich X_L = 2π·f·L und X_C = 1/(2π·f·C) auf, nur noch
 * die 4 Ω bremsen: der Strom ist am größten, und am Kondensator steht ein Vielfaches der
 * Quellenspannung. Start bei 1 Hz — dreh die Frequenz zur Resonanz. Kanal 1 liegt am
 * Widerstand (Strom), der Tastkopf am Kondensator.
 */
function schwingkreisAntrieb(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.7, y: 1.5 }, { spitze: 6, frequenz: 1, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.7, y: 1.5 });
  const r = teil(a, "widerstand", { x: -0.3, y: 1.5 }, { widerstand: 2 });
  a = festAnDieWand(r.aufbau, r.id, { x: -0.3, y: 1.5 });
  const s = teil(a, "spule", { x: 0.1, y: 1.5 }, { windungen: 1000, durchmesser: 0.05, laenge: 0.08, widerstand: 2, kern: 1 });
  a = festAnDieWand(s.aufbau, s.id, { x: 0.1, y: 1.5 });
  const c = teil(a, "kondensator", { x: 0.5, y: 1.5 }, { kapazitaet: 4.7e-3 });
  a = festAnDieWand(c.aufbau, c.id, { x: 0.5, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(s.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s.id), linkerPol(c.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(quelle.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.3, y: 0.95 }, { zeitbasis: 0.1, volt: 2, volt2: 5 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.3, y: 0.95 });
  const sonde = teil(a, "tastkopf", { x: 0.5, y: 1.1 });
  a = festAnDieWand(sonde.aufbau, sonde.id, { x: 0.5, y: 1.1 });
  return parallel(parallel(a, os.id, r.id), sonde.id, c.id);
}

/**
 * Elko über der Nennspannung: der Durchschlag.
 *
 * Eine Batterie (9 V), ein Lämpchen und ein Elko (4,7 mF) in Reihe. Ein Kondensator sperrt Gleichstrom:
 * die Lampe bleibt dunkel, während sich der Elko lädt. Doch er trägt nur 6,3 V Nennspannung. Sobald
 * U_C diese Marke überschreitet, schlägt das Dielektrikum durch, der Elko leitet — und die Lampe
 * leuchtet, weil jetzt Dauerstrom fließt. Wechsle die Nennspannung am Elko auf 16 V: dann bleibt er heil.
 */
function elkoDurchschlag(): Aufbau {
  let a = neuerAufbau();
  const b = teil(a, "batterie", { x: -0.6, y: 1.5 }, { spannung: 9, innenwiderstand: 0.2 });
  a = festAnDieWand(b.aufbau, b.id, { x: -0.6, y: 1.5 });
  const l = teil(a, "lampe", { x: -0.1, y: 1.5 }, { widerstand: 10 });
  a = festAnDieWand(l.aufbau, l.id, { x: -0.1, y: 1.5 });
  const c = teil(a, "kondensator", { x: 0.4, y: 1.5 }, { kapazitaet: 4.7e-3, nennspannung: 6.3 });
  a = festAnDieWand(c.aufbau, c.id, { x: 0.4, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(b.id), linkerPol(l.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(l.id), linkerPol(c.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(b.id)).aufbau;
  return a;
}

/**
 * Kondensator am Wechselstrom: Strom und Spannung laufen auseinander.
 *
 * Quelle (6 V, 1 Hz), Vorwiderstand (100 Ω) und Kondensator (1 mF) in Reihe. Kanal 1 liegt am
 * Widerstand und zeigt den Strom (U = R·I), der Tastkopf am Kondensator zeigt dessen Spannung.
 * Weil I = C·dU/dt gilt, hinkt die Spannung dem Strom um genau 90° hinterher. Der Kondensator
 * setzt dem Wechselstrom den Blindwiderstand X_C = 1/(2π·f·C) = 159 Ω entgegen: Dreh die
 * Frequenz hoch, und X_C und der Strom ändern sich.
 */
function kondensatorWechsel(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.6, y: 1.5 }, { spitze: 6, frequenz: 1, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.6, y: 1.5 });
  const r = teil(a, "widerstand", { x: -0.1, y: 1.5 }, { widerstand: 100 });
  a = festAnDieWand(r.aufbau, r.id, { x: -0.1, y: 1.5 });
  const c = teil(a, "kondensator", { x: 0.35, y: 1.5 }, { kapazitaet: 1e-3 });
  a = festAnDieWand(c.aufbau, c.id, { x: 0.35, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(c.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(quelle.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.15, y: 0.95 }, { zeitbasis: 0.2, volt: 2, volt2: 2 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.15, y: 0.95 });
  const sonde = teil(a, "tastkopf", { x: 0.35, y: 1.1 });
  a = festAnDieWand(sonde.aufbau, sonde.id, { x: 0.35, y: 1.1 });
  return parallel(parallel(a, os.id, r.id), sonde.id, c.id);
}

/**
 * Tiefpass: Widerstand und Kondensator sieben die Frequenzen.
 *
 * R = 160 Ω und C = 1 mF ergeben die Grenzfrequenz f_g = 1/(2π·R·C) = 1 Hz. Genau dort ist die
 * Ausgangsspannung am Kondensator auf 1/√2 = 71 % gefallen und um 45° verschoben. Kanal 1 liegt
 * an der Quelle, der Tastkopf am Kondensator. Unter f_g kommt alles durch, darüber wird
 * es immer weniger: probier 0,2 Hz und 5 Hz.
 */
function tiefpass(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.6, y: 1.5 }, { spitze: 6, frequenz: 1, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.6, y: 1.5 });
  const r = teil(a, "widerstand", { x: -0.1, y: 1.5 }, { widerstand: 160 });
  a = festAnDieWand(r.aufbau, r.id, { x: -0.1, y: 1.5 });
  const c = teil(a, "kondensator", { x: 0.35, y: 1.5 }, { kapazitaet: 1e-3 });
  a = festAnDieWand(c.aufbau, c.id, { x: 0.35, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(c.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(quelle.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.6, y: 0.95 }, { zeitbasis: 0.2, volt: 2, volt2: 2 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.6, y: 0.95 });
  const sonde = teil(a, "tastkopf", { x: 0.35, y: 1.1 });
  a = festAnDieWand(sonde.aufbau, sonde.id, { x: 0.35, y: 1.1 });
  // An der Quelle selbst gleichsinnig anschließen (Plus an Plus): sonst zeigte Kanal 1 −U und die Phase käme um 180° versetzt.
  a = verbinde(a, "kabel", rechterPol(os.id), rechterPol(quelle.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(os.id), linkerPol(quelle.id)).aufbau;
  return parallel(a, sonde.id, c.id);
}

/**
 * Hochpass: Kondensator und Widerstand vertauscht.
 *
 * Der Kondensator sitzt vorn, abgegriffen wird am Widerstand (R = 160 Ω, C = 1 mF, f_g = 1 Hz). Tiefe Frequenzen
 * bleiben im Kondensator hängen (X_C ist groß), hohe kommen durch: bei f_g stehen 71 % am Widerstand, und
 * die Spannung dort eilt der Quelle um 45° voraus. Kanal 1 liegt an der Quelle, der Tastkopf am Widerstand.
 */
function hochpass(): Aufbau {
  let a = neuerAufbau();
  const quelle = teil(a, "wechselquelle", { x: -0.6, y: 1.5 }, { spitze: 6, frequenz: 1, innenwiderstand: 0.2 });
  a = festAnDieWand(quelle.aufbau, quelle.id, { x: -0.6, y: 1.5 });
  const c = teil(a, "kondensator", { x: -0.1, y: 1.5 }, { kapazitaet: 1e-3 });
  a = festAnDieWand(c.aufbau, c.id, { x: -0.1, y: 1.5 });
  const r = teil(a, "widerstand", { x: 0.35, y: 1.5 }, { widerstand: 160 });
  a = festAnDieWand(r.aufbau, r.id, { x: 0.35, y: 1.5 });
  a = verbinde(a, "kabel", rechterPol(quelle.id), linkerPol(c.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), linkerPol(quelle.id)).aufbau;
  const os = teil(a, "oszilloskop", { x: -0.6, y: 0.95 }, { zeitbasis: 0.2, volt: 2, volt2: 2 });
  a = festAnDieWand(os.aufbau, os.id, { x: -0.6, y: 0.95 });
  const sonde = teil(a, "tastkopf", { x: 0.35, y: 1.1 });
  a = festAnDieWand(sonde.aufbau, sonde.id, { x: 0.35, y: 1.1 });
  a = verbinde(a, "kabel", rechterPol(os.id), rechterPol(quelle.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(os.id), linkerPol(quelle.id)).aufbau;
  return parallel(a, sonde.id, r.id);
}

/**
 * RC-Glied: ein Kondensator lädt sich über einen Widerstand auf.
 *
 * 9 V, 470 Ω, 2,2 mF: die Zeitkonstante τ = R·C ≈ 1 s. Nach einer Zeitkonstante hat der
 * Kondensator 63 % der Spannung, nach fünf ist er (fast) voll. Der Strom ist anfangs U/R
 * und fällt im gleichen Takt, weil die Spannung am Widerstand mit der am Kondensator
 * zusammen immer die Batteriespannung ergibt (Maschenregel).
 */
function rcGlied(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.55, y: 2 }, { spannung: 9, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.55, y: 2 });
  const s = teil(a, "schalter", { x: -0.25, y: 2.25 });
  a = festAnDieWand(s.aufbau, s.id, { x: -0.25, y: 2.25 });
  const r = teil(a, "widerstand", { x: 0.05, y: 2 }, { widerstand: 470 });
  a = festAnDieWand(r.aufbau, r.id, { x: 0.05, y: 2 });
  const c = teil(a, "kondensator", { x: 0.4, y: 2 }, { kapazitaet: 2.2e-3 });
  a = festAnDieWand(c.aufbau, c.id, { x: 0.4, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(s.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s.id), linkerPol(r.id)).aufbau;
  // Der Pluspol des Kondensators ist der rechte Anschluss: U = V(rechts) − V(links) wird positiv.
  a = verbinde(a, "kabel", rechterPol(r.id), rechterPol(c.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(c.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Blitz: ein geladener Kondensator entlädt sich durch eine Leuchtdiode.
 *
 * Keine Batterie im Kreis: der Elko startet mit 9 V und gibt seine Energie ½·C·U² ab — in
 * Wärme im Widerstand und in Licht. Die LED leuchtet, solange die Spannung über ihrer
 * Flussspannung (2 V) liegt, dann ist Schluss: ein Blitz. Mit größerer Kapazität blitzt sie länger.
 */
function blitz(): Aufbau {
  let a = neuerAufbau();
  const c = teil(a, "kondensator", { x: -0.3, y: 2 }, { kapazitaet: 2.2e-3, vorspannung: 9 });
  a = festAnDieWand(c.aufbau, c.id, { x: -0.3, y: 2 });
  const r = teil(a, "widerstand", { x: 0.05, y: 2 }, { widerstand: 100 });
  a = festAnDieWand(r.aufbau, r.id, { x: 0.05, y: 2 });
  const led = teil(a, "led", { x: 0.4, y: 2 }, { fluss: 2 });
  a = festAnDieWand(led.aufbau, led.id, { x: 0.4, y: 2 });
  a = verbinde(a, "kabel", rechterPol(c.id), linkerPol(r.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(r.id), rechterPol(led.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(led.id), linkerPol(c.id)).aufbau;
  return a;
}

/**
 * Plattenkondensator an 9 V, mit Schalter.
 *
 * C = ε₀·ε_r·A/d: 100 cm² Plattenfläche und 2 mm Abstand ergeben 44 pF. Das Aufladen ist in
 * Mikrosekunden fertig, im Labor also sofort. Der Versuch beginnt danach: öffne den Schalter
 * (die Ladung hat nirgends mehr hin), ziehe die Platten auseinander — und die Spannung steigt,
 * denn Q bleibt und C fällt. Schiebe Glas dazwischen, und sie fällt wieder.
 */
function plattenkondensator(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.5, y: 2 }, { spannung: 9, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.5, y: 2 });
  const s = teil(a, "schalter", { x: -0.15, y: 2.25 });
  a = festAnDieWand(s.aufbau, s.id, { x: -0.15, y: 2.25 });
  const p = teil(a, "plattenkondensator", { x: 0.3, y: 2 });
  a = festAnDieWand(p.aufbau, p.id, { x: 0.3, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(s.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(s.id), rechterPol(p.id)).aufbau;
  a = verbinde(a, "kabel", linkerPol(p.id), linkerPol(bat.id)).aufbau;
  return a;
}

/**
 * Carnot-Maschine: die beste Wärmekraftmaschine zwischen 227 °C und 27 °C.
 *
 * Das Gas durchläuft isotherm-adiabatisch-isotherm-adiabatisch; die Fläche im p-V-Diagramm ist
 * die Nutzarbeit. Die Grenze 1 − T_k/T_h = 40 % erreicht keine Maschine: der Wärmeübergang
 * (4 W/K) lässt das Gas beim Aufnehmen kälter und beim Abgeben wärmer sein als die Bäder.
 * Dreh den Umlauf langsamer oder den Wärmeübergang größer, dann rückt η an die Grenze.
 */
function carnot(richtung = 1): Aufbau {
  let a = neuerAufbau();
  const m = teil(a, "carnotmaschine", { x: 0, y: 1.2 },
    richtung === 1 ? { richtung: 1 } : { richtung: 0, heiss: 350, kalt: 280, zeit: 10, leitwert: 6 });
  return festAnDieWand(m.aufbau, m.id, { x: 0, y: 1.2 });
}

/**
 * Echolot: eine Sirene knallt, das Ohr daneben hört den Knall und danach das Echo von der Wand.
 *
 * Der Schall läuft hier in Zeitlupe (c = 2 m/s). Die Wand steht 0,8 m entfernt, das Echo kommt
 * nach 2 · 0,8 m / 2 m/s = 0,8 s. Umgekehrt: aus der Verzögerung folgt der Abstand, s = c · Δt / 2 —
 * so misst ein Echolot die Wassertiefe. Schieb die Wand heran oder weg und miss neu.
 */
function echolot(): Aufbau {
  let a = neuerAufbau();
  const sirene = teil(a, "schallquelle", { x: -0.5, y: 1.3 }, { modus: 1, pause: 3 });
  a = festAnDieWand(sirene.aufbau, sirene.id, { x: -0.5, y: 1.3 });
  const ohr = teil(a, "horcher", { x: -0.38, y: 1.3 });
  a = festAnDieWand(ohr.aufbau, ohr.id, { x: -0.38, y: 1.3 });
  const wand = teil(a, "schallwand", { x: 0.3, y: 1.3 }, { laenge: 1 });
  return festAnDieWand(wand.aufbau, wand.id, { x: 0.3, y: 1.3 });
}

/**
 * Doppler-Effekt: eine Sirene kreist auf einer Scheibe, zwei Ohren stehen links und rechts.
 *
 * Die Sirene sendet 3 Hz in Zeitlupe-Schall (c = 2 m/s) und kreist mit etwa 0,8 m/s. Kommt sie auf ein Ohr zu,
 * ist der Ton dort höher, f′ = f · c / (c − v); fährt sie weg, tiefer, f′ = f · c / (c + v). Die beiden
 * Ohren hören das genau gegenläufig. Die Wellenberge zeigen warum: vor der Sirene liegen sie dichter.
 */
function doppler(drehzahl = 3.5): Aufbau {
  const r = 0.2;
  let a = neuerAufbau();
  const scheibe = teil(a, "scheibe", { x: 0, y: 1.3 }, { durchmesser: r * 2, dicke: 0.03, stoff: 0 }); a = scheibe.aufbau;
  a = verbinde(a, "achse", amTeil(scheibe.id), wand({ x: 0, y: 1.3 }),
    { reibung: 0, motorMoment: 2, drehzahl }).aufbau;
  const sirene = teil(a, "schallquelle", { x: r + 0.04, y: 1.3 }, { frequenz: 3, masseVorgabe: 0.05 }); a = sirene.aufbau;
  a = verbinde(a, "schraube", amTeil(scheibe.id, { x: r, y: 0 }), amTeil(sirene.id, { x: -0.04, y: 0 }), standardWerteVerbinder("schraube")).aufbau;
  for (const x of [-1.1, 1.1]) {
    const ohr = teil(a, "horcher", { x, y: 1.3 });
    a = festAnDieWand(ohr.aufbau, ohr.id, { x, y: 1.3 });
  }
  return a;
}

/**
 * Überschall: dieselbe Sirene, aber schneller als der Schall.
 *
 * Bei etwa 2,6 m/s ist die Sirene schneller als die 2 m/s des Schalls. Die Wellenberge kommen nicht mehr
 * voraus, sie werden von der Quelle überholt und legen sich zu einem Kegel, dem Machschen Kegel mit sin α = c / v.
 */
function ueberschall(): Aufbau { return doppler(11); }

/**
 * Fahrraddynamo: ein Magnet auf einer angetriebenen Scheibe, daneben eine Spule am Lämpchen.
 *
 * Der Magnet läuft am Rand um und wechselt für die Spule bei jeder Umdrehung die
 * Richtung des Flusses — Wechselspannung mit der Drehfrequenz. Macht man den
 * Schalter zu, bremst der Strom die Scheibe (Lenz): das Moment in der Achse steigt.
 */
function dynamo(): Aufbau {
  const r = 0.1;
  let a = neuerAufbau();
  // Aus Holz: eine Stahlscheibe würde der starke Magnet an sich ziehen.
  const scheibe = teil(a, "scheibe", { x: 0, y: 1.2 }, { durchmesser: r * 2, dicke: 0.03, stoff: 0 }); a = scheibe.aufbau;
  a = verbinde(a, "achse", amTeil(scheibe.id), wand({ x: 0, y: 1.2 }),
    { reibung: 0, motorMoment: 0.5, drehzahl: 20 }).aufbau;
  // Der Magnet sitzt außen am Rand, nicht halb in der Scheibe: sonst schieben sich beide Körper auseinander.
  const magnet = teil(a, "magnet", { x: r + 0.028, y: 1.2 }, { moment: 10, laenge: 0.05, dicke: 0.02, masseVorgabe: 0.02 }); a = magnet.aufbau;
  a = verbinde(a, "schraube", amTeil(scheibe.id, { x: r, y: 0 }), amTeil(magnet.id, { x: -0.025, y: 0 }), standardWerteVerbinder("schraube")).aufbau;

  // Wenige Windungen: mit vielen sperrt der Blindwiderstand 2πfL den Strom, und das Lämpchen bleibt dunkel.
  const spule = teil(a, "spule", { x: 0.22, y: 1.2 }, { windungen: 300, durchmesser: 0.06, laenge: 0.08, widerstand: 0.5, kern: 1 });
  a = festAnDieWand(spule.aufbau, spule.id, { x: 0.22, y: 1.2 });
  const lampe = teil(a, "lampe", { x: 0.55, y: 1.0 }, { widerstand: 4, nennleistung: 0.03 });
  a = festAnDieWand(lampe.aufbau, lampe.id, { x: 0.55, y: 1.0 });
  const schalter = teil(a, "schalter", { x: 0.55, y: 1.35 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: 0.55, y: 1.35 });
  a = verbinde(a, "kabel", rechterPol(spule.id), linkerPol(lampe.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(lampe.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), linkerPol(spule.id)).aufbau;
  return a;
}

/**
 * Kompass: eine drehbare Magnetnadel im Feld eines großen Magneten.
 *
 * Die Nadel steht quer und dreht sich in die Feldrichtung — das Drehmoment
 * m × B —, schwingt über und kommt zur Ruhe.
 */
function kompass(): Aufbau {
  let a = neuerAufbau();
  const gross = teil(a, "magnet", { x: -0.15, y: 0.9 }, { moment: 4, laenge: 0.15, dicke: 0.03 }); a = gross.aufbau;
  a = festAnDieWand(a, gross.id, { x: -0.15, y: 0.9 });
  const nadel = teil(a, "magnet", { x: 0.2, y: 0.9 }, { moment: 0.5, laenge: 0.06, dicke: 0.01, masseVorgabe: 0.01 }, Math.PI / 2); a = nadel.aufbau;
  a = verbinde(a, "achse", amTeil(nadel.id), wand({ x: 0.2, y: 0.9 }), { ...standardWerteVerbinder("achse"), reibung: 0.000005 }).aufbau;
  return a;
}

/**
 * Gaszylinder mit Last: Wärme hebt ein Gewicht — die einfachste Wärmekraftmaschine.
 *
 * Der Zylinder trägt 0,5 kg auf dem Kolben und wird mit 100 W geheizt. Das Gas
 * dehnt sich bei fast konstantem Druck aus (Gay-Lussac: V/T = const) und leistet
 * dabei Arbeit. Wirf in der Mitte des Versuchs die Last auf 15 kg hoch: bei gleicher
 * Temperatur wird das Gas zusammengedrückt, p·V bleibt gleich (Boyle-Mariotte).
 */
function gaskolben(): Aufbau {
  let a = neuerAufbau();
  const z = teil(a, "gaszylinder", { x: 0, y: 1.2 }, { heizung: 100, last: 0.5 });
  a = festAnDieWand(z.aufbau, z.id, { x: 0, y: 1.2 });
  return a;
}

/**
 * Wellenseil: ein Seil, vier Meter pro Sekunde zu schnell für die Hand, aber hier mit c = 2 m/s.
 *
 * Links sitzt ein Erreger mit 1 Hz, rechts ist das Ende fest. Die Welle läuft hin, wird
 * mit Phasensprung zurückgeworfen und überlagert sich mit sich selbst: bei 1 Hz passt
 * genau eine Wellenlänge (2 m) auf das 2 m lange Seil, also ein Knoten in der Mitte.
 * Stimm die Frequenz um 0,5 Hz hoch oder runter — jede Vielfache von 0,5 Hz ist eine
 * Eigenfrequenz; dazwischen zerfällt das Muster.
 */
function wellenseil(perioden = 0): Aufbau {
  let a = neuerAufbau();
  const s = teil(a, "wellenseil", { x: 0, y: 1.5 }, { frequenz: 1, amplitude: 0.03, perioden });
  a = festAnDieWand(s.aufbau, s.id, { x: 0, y: 1.5 });
  return a;
}

/**
 * Wellenwanne: ein Becken von 1,2 m × 0,8 m, von oben gesehen, mit Wasserwellen von c = 0,3 m/s.
 * Jede Einstellung ist ein Versuch aus dem Schulbuch: Ausbreitung, Reflexion, Beugung am Spalt,
 * Interferenz, Brechung. Die Wanne hängt an der Wand wie jedes andere Teil.
 */
function wellenwanne(werte: Record<string, number>): Aufbau {
  const a = neuerAufbau();
  const w = teil(a, "wellenwanne", { x: 0, y: 1.5 }, werte);
  return festAnDieWand(w.aufbau, w.id, { x: 0, y: 1.5 });
}

/**
 * Dampfmaschine: ein Gramm Wasser im Zylinder, 150 W darunter, ein Kilo auf dem Kolben.
 *
 * Luft ist keine im Zylinder, der Kolben liegt auf dem Wasser. Erst steigt die
 * Temperatur. Sobald der Dampfdruck den Außendruck erreicht, siedet das Wasser: die Temperatur bleibt stehen, die ganze Heizleistung geht in die
 * Verdampfungswärme, und der Dampf drückt den Kolben mit der Last nach oben. Ist das
 * Wasser verdampft, wird der Dampf wie ein Gas heißer.
 */
function dampfmaschine(): Aufbau {
  let a = neuerAufbau();
  const z = teil(a, "dampfzylinder", { x: 0, y: 1.2 }, { heizung: 150, last: 1 });
  a = festAnDieWand(z.aufbau, z.id, { x: 0, y: 1.2 });
  return a;
}

/**
 * Resonanz: ein Lautsprecher spielt 440 Hz, zwei Stimmgabeln hören zu.
 *
 * Die linke Gabel hat genau 440 Hz — sie nimmt aus dem Schall Leistung auf, schwingt
 * auf und klingt selbst. Die rechte hat 480 Hz, nur gut 9 % daneben, und bleibt fast
 * stumm: die Resonanzkurve ist schmal. Das Mikrofon in der Mitte zeigt den Pegel.
 * Dreh im Versuch die Tonhöhe des Lautsprechers auf 480 Hz — dann tauschen die Gabeln.
 */
function resonanz(): Aufbau {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: -0.4, y: 2 }, { spannung: 4.5, innenwiderstand: 0.5 });
  a = festAnDieWand(bat.aufbau, bat.id, { x: -0.4, y: 2 });
  const schalter = teil(a, "schalter", { x: -0.15, y: 2 }, { geschlossen: 1 });
  a = festAnDieWand(schalter.aufbau, schalter.id, { x: -0.15, y: 2 });
  const ls = teil(a, "lautsprecher", { x: 0.2, y: 2 }, { frequenz: 440 });
  a = festAnDieWand(ls.aufbau, ls.id, { x: 0.2, y: 2 });
  a = verbinde(a, "kabel", rechterPol(bat.id), linkerPol(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(schalter.id), linkerPol(ls.id)).aufbau;
  a = verbinde(a, "kabel", rechterPol(ls.id), linkerPol(bat.id)).aufbau;
  for (const [x, f] of [[-0.15, 440], [0.55, 480]] as const) {
    const g = teil(a, "stimmgabel", { x, y: 1.55 }, { frequenz: f });
    a = festAnDieWand(g.aufbau, g.id, { x, y: 1.55 });
  }
  const mik = teil(a, "mikrofon", { x: 0.2, y: 1.55 });
  a = festAnDieWand(mik.aufbau, mik.id, { x: 0.2, y: 1.55 });
  return a;
}

/**
 * Geladene Kugel über Papierschnipseln: der Klassiker der Elektrostatik.
 *
 * Die Kugel trägt 60 nC, die Schnipsel sind neutral. Trotzdem springen sie hoch:
 * das Feld verschiebt die Ladungen in ihnen (Influenz), und der entstandene Dipol
 * wird zur stärkeren Feldstelle gezogen. Dreh die Ladung auf −60 nC — es ändert
 * sich nichts, denn beide Vorzeichen influenzieren.
 */
function schnipselSpringen(): Aufbau {
  let a = neuerAufbau();
  const brett = teil(a, "brett", { x: 0, y: 1 }, { laenge: 0.3, dicke: 0.02, stoff: 0 });
  a = festAnDieWand(brett.aufbau, brett.id, { x: 0, y: 1 });
  for (const x of [-0.04, 0.03]) a = teil(a, "schnipsel", { x, y: 1.0115 }).aufbau;
  const kugel = teil(a, "ladung", { x: 0, y: 1.115 }, { ladung: 60, durchmesser: 0.04 });
  a = festAnDieWand(kugel.aufbau, kugel.id, { x: 0, y: 1.115 });
  return a;
}

/**
 * Elektroskop mit geladener Kugel in der Nähe: Influenz ohne Berührung.
 *
 * Die Kugel steht 25 cm entfernt, das Elektroskop ist selbst neutral — und schlägt
 * trotzdem aus, weil sein Potential V = k·Q/r nicht null ist. Schalte im Versuch
 * die Erdung ein: dann gleicht sich das Potential aus, die Blättchen fallen zusammen,
 * und das Elektroskop trägt jetzt die entgegengesetzte Ladung.
 */
function elektroskopInfluenz(): Aufbau {
  let a = neuerAufbau();
  const e = teil(a, "elektroskop", { x: 0, y: 1 });
  a = festAnDieWand(e.aufbau, e.id, { x: 0, y: 1 });
  const kugel = teil(a, "ladung", { x: 0.25, y: 1 }, { ladung: 300, durchmesser: 0.04 });
  a = festAnDieWand(kugel.aufbau, kugel.id, { x: 0.25, y: 1 });
  return a;
}

/**
 * Aufladen durch Berühren: ein geladener Stab liegt am Elektroskop an.
 *
 * Der Stab trägt +150 nC (zum Beispiel vom Reiben) und berührt das Elektroskop mit einem Ende. Ein Isolator gibt Ladung nur
 * an der berührten Stelle ab; das Elektroskop bekommt einen Teil, mit gleichem Vorzeichen. Zieh
 * den Stab mit dem Zeiger weg: die Blättchen bleiben gespreizt, weil die Ladung auf dem Leiter sitzt —
 * anders als bei der Influenz, wo sie beim Wegnehmen sofort zusammenfallen.
 */
function beruehrenLaden(): Aufbau {
  let a = neuerAufbau();
  const e = teil(a, "elektroskop", { x: 0, y: 1 });
  a = festAnDieWand(e.aufbau, e.id, { x: 0, y: 1 });
  const brett = teil(a, "brett", { x: 0.2, y: 0.98 }, { laenge: 0.3, dicke: 0.02, stoff: 0 });
  a = festAnDieWand(brett.aufbau, brett.id, { x: 0.2, y: 0.98 });
  a = teil(a, "reibstab", { x: 0.2005, y: 1.0 }, { material: 0, ladung: 150 }).aufbau;
  return a;
}

/**
 * Funkenstrecke: zwei entgegengesetzt geladene Kugeln kommen sich näher.
 *
 * Links hängt eine Kugel mit +200 nC an der Wand, rechts rollt eine mit −200 nC auf dem Brett auf sie
 * zu (die Anziehung zieht sie). Die Spannung zwischen den Kugeln beträgt knapp 170 kV. Erst wenn der
 * Luftspalt so schmal ist, dass E = U/d die 3 MV/m der Luft erreicht (etwa 6 cm), schlägt die Luft
 * durch und ein Funke gleicht die Ladungen aus: beide Kugeln sind danach neutral.
 */
function funkenstrecke(qa: number, qb: number): Aufbau {
  let a = neuerAufbau();
  const brett = teil(a, "brett", { x: 0, y: 1 }, { laenge: 0.6, dicke: 0.02, stoff: 0 });
  a = festAnDieWand(brett.aufbau, brett.id, { x: 0, y: 1 });
  const links = teil(a, "ladung", { x: -0.2, y: 1.03 }, { ladung: qa, durchmesser: 0.04 });
  a = festAnDieWand(links.aufbau, links.id, { x: -0.2, y: 1.03 });
  a = teil(a, "ladung", { x: 0.12, y: 1.03 }, { ladung: qb, durchmesser: 0.04 }).aufbau;
  return a;
}

/**
 * Reibungselektrizität: ein Tuch rutscht an einem schrägen Stab entlang.
 *
 * Der Stab liegt 30° geneigt an der Wand, das Tuch gleitet von selbst hinunter und reibt dabei
 * 25 cm an ihm entlang. Nach der Spannungsreihe gibt der Stoff weiter oben Elektronen ab:
 * Glas wird positiv, Seide negativ, beide gleich stark (Q_Stab + Q_Tuch = 0). Das Elektroskop
 * daneben schlägt erst aus, wenn das Tuch weg ist — solange beide beieinander liegen, wirken sie
 * nach außen neutral.
 */
function reibenRutsche(stab: number, tuch: number, mitElektroskop: boolean): Aufbau {
  let a = neuerAufbau();
  const theta = -Math.PI / 6;
  const s = teil(a, "reibstab", { x: 0, y: 1.2 }, { material: stab }, theta);
  a = festAnDieWand(s.aufbau, s.id, { x: 0, y: 1.2 });
  const u = -0.1, ax = Math.cos(theta), ay = Math.sin(theta);
  const abstand = 0.01 + 0.007 + 0.002;
  const t = teil(a, "reibtuch", { x: u * ax - abstand * ay, y: 1.2 + u * ay + abstand * ax }, { material: tuch }, theta);
  a = t.aufbau;
  if (mitElektroskop) {
    const e = teil(a, "elektroskop", { x: -0.38, y: 0.9 });
    a = festAnDieWand(e.aufbau, e.id, { x: -0.38, y: 0.9 });
  }
  return a;
}

/**
 * Reibungselektrizität von Hand: ein Tuch liegt auf einem waagerechten Stab.
 *
 * Zieh im Versuch das Tuch mit dem Zeiger mehrmals über den Stab hin und her — mit jedem Strich
 * wächst die Ladung, bis die Spannungsreihe die Grenze setzt. Dann halte das Elektroskop daneben
 * oder lege die Papierschnipsel unter den Stab. Wer ruhig auf dem Stab liegt, lädt sich nicht.
 */
function reibenHand(): Aufbau {
  let a = neuerAufbau();
  const s = teil(a, "reibstab", { x: 0, y: 1.2 }, { material: 0 });
  a = festAnDieWand(s.aufbau, s.id, { x: 0, y: 1.2 });
  const t = teil(a, "reibtuch", { x: -0.05, y: 1.2 + 0.01 + 0.007 + 0.002 }, { material: 0 });
  a = t.aufbau;
  const e = teil(a, "elektroskop", { x: 0.4, y: 1.0 });
  a = festAnDieWand(e.aufbau, e.id, { x: 0.4, y: 1.0 });
  for (const x of [-0.06, 0.04]) a = teil(a, "schnipsel", { x, y: 0.7115 }).aufbau;
  const brett = teil(a, "brett", { x: 0, y: 0.7 }, { laenge: 0.3, dicke: 0.02, stoff: 0 });
  a = festAnDieWand(brett.aufbau, brett.id, { x: 0, y: 0.7 });
  return a;
}

/**
 * Zählrohr vor einem Präparat: Zerfall ist Zufall, aber nicht beliebig.
 *
 * β-Strahler mit 20 000 Kernen und 8 s Halbwertszeit, das Zählrohr 15 cm davor.
 * Der Zählstand wächst zuerst schnell und flacht ab — und zittert dabei, weil
 * jeder einzelne Zerfall ausgewürfelt ist. Nach 8 s ist die Hälfte der Kerne weg.
 */
function zaehlrohrAmPraeparat(): Aufbau {
  let a = neuerAufbau();
  const p = teil(a, "praeparat", { x: -0.12, y: 0.8 }, { kerne: 20000, halbwertszeit: 8, art: 1 });
  a = festAnDieWand(p.aufbau, p.id, { x: -0.12, y: 0.8 });
  const z = teil(a, "zaehlrohr", { x: 0.12, y: 0.8 });
  a = festAnDieWand(z.aufbau, z.id, { x: 0.12, y: 0.8 });
  return a;
}

export const BAUPLAENE: Bauplan[] = [
  {
    id: "wellenseil", name: "Wellenseil: stehende Welle", icon: "〰️",
    beschreibung: "Ein Erreger schüttelt das Seil mit 1 Hz, das andere Ende ist fest. Die Welle wird zurückgeworfen und überlagert sich zu einer stehenden Welle. Verstimm die Frequenz oder schalte rechts einen zweiten Erreger zu.",
    aufbau: umDenUrsprung(wellenseil()),
  },
  {
    id: "wellenpuls", name: "Wellenseil: ein einzelner Puls", icon: "〰️",
    beschreibung: "Der Erreger sendet nur eine Periode. Sieh zu, wie der Puls am festen Ende umgekehrt zurückläuft — und stell das Ende auf lose, dann kommt er aufrecht zurück.",
    aufbau: umDenUrsprung(wellenseil(1)),
  },
  {
    id: "wanne", name: "Wellenwanne: Kreiswellen", icon: "🌊",
    beschreibung: "Ein Erreger tippt mit 2 Hz aufs Wasser. Die Wellen laufen als Ringe nach außen: Wellenlänge λ = c / f = 0,15 m. Dreh an der Frequenz und sieh, wie λ schrumpft. Mit »zwei Punkte« siehst du Interferenz.",
    aufbau: umDenUrsprung(wellenwanne({ quelle: 0, frequenz: 2 })),
  },
  {
    id: "wanne-zwei", name: "Wellenwanne: zwei Erreger", icon: "🌊",
    beschreibung: "Zwei Erreger im Abstand 0,3 m schwingen im Gleichtakt. Wo sich Berg und Berg treffen, verstärken die Wellen sich; wo Berg auf Tal trifft, löschen sie sich aus. Stell die Anzeige auf »Intensität«, dann siehst du die Linien als helle und dunkle Streifen.",
    aufbau: umDenUrsprung(wellenwanne({ quelle: 1, abstand: 0.3, frequenz: 2 })),
  },
  {
    id: "wanne-spalt", name: "Wellenwanne: Beugung am Spalt", icon: "🌊",
    beschreibung: "Ebene Wellen treffen auf eine Wand mit einem Spalt. Ist der Spalt breit, geht der Strahl fast geradeaus; wird er enger als die Wellenlänge, läuft dahinter eine Kreiswelle. Dreh an der Spaltbreite.",
    aufbau: umDenUrsprung(wellenwanne({ quelle: 2, hindernis: 1, spalt: 0.08, frequenz: 2 })),
  },
  {
    id: "wanne-doppel", name: "Wellenwanne: Doppelspalt", icon: "🌊",
    beschreibung: "Zwei enge Spalte wirken wie zwei Erreger im Gleichtakt: dahinter entstehen Verstärkungs- und Auslöschungslinien mit sin α = k · λ / d. Stell die Anzeige auf »Intensität«.",
    aufbau: umDenUrsprung(wellenwanne({ quelle: 2, hindernis: 2, spalt: 0.04, spaltabstand: 0.3, frequenz: 2 })),
  },
  {
    id: "wanne-brechung", name: "Wellenwanne: Brechung im Flachwasser", icon: "🌊",
    beschreibung: "Rechts der schrägen Grenze ist das Wasser flach: c sinkt auf die Hälfte, die Wellenlänge schrumpft mit, und die Wellenfronten knicken zum Lot hin ab: sin α / sin β = c₁ / c₂. Verstell das Verhältnis c₂ / c₁ und die Schräge.",
    aufbau: umDenUrsprung(wellenwanne({ quelle: 2, hindernis: 4, verhaeltnis: 0.5, winkel: bogen(30), frequenz: 2 })),
  },
  {
    id: "wanne-spiegel", name: "Wellenwanne: Reflexion", icon: "🌊",
    beschreibung: "Ebene Wellen treffen schräg auf eine Wand und werden zurückgeworfen: Einfallswinkel gleich Ausfallswinkel. Die Welle dreht dabei um das Doppelte des Winkels, um den die Wand gekippt ist.",
    aufbau: umDenUrsprung(wellenwanne({ quelle: 2, hindernis: 3, winkel: bogen(20), frequenz: 2, rand: 0 })),
  },
  {
    id: "beruehren-laden", name: "Aufladen durch Berühren: Stab am Elektroskop", icon: "🤝",
    beschreibung: "Ein Stab mit +150 nC liegt am Elektroskop an. Ein Teil der Ladung geht hinüber; zieh den Stab mit dem Zeiger weg, und die Blättchen bleiben gespreizt. Vergleich mit der Influenz: dort fallen sie beim Wegnehmen zusammen.",
    aufbau: umDenUrsprung(beruehrenLaden()),
  },
  {
    id: "funkenstrecke", name: "Funkenstrecke: die Luft schlägt durch", icon: "⚡",
    beschreibung: "Zwei Kugeln mit +200 nC und −200 nC, die rechte rollt auf die linke zu. Bei etwa 6 cm Luftspalt erreicht die Feldstärke E = U/d die 3 MV/m der Luft: ein Funke gleicht die Ladung aus, beide Kugeln sind neutral. Das Labor rechnet Spannung, Feldstärke und Funkenenergie vor.",
    aufbau: umDenUrsprung(funkenstrecke(200, -200)),
  },
  {
    id: "funke-teilt", name: "Funke teilt die Ladung: geladene und neutrale Kugel", icon: "✨",
    beschreibung: "Eine Kugel mit +300 nC, daneben eine neutrale auf einem Brett. Zieh die neutrale mit dem Zeiger näher: bei kleinem Spalt schlägt ein Funke über, und die Ladung verteilt sich so, dass beide dasselbe Potential haben — bei gleich großen Kugeln je zur Hälfte.",
    aufbau: umDenUrsprung(funkenstrecke(300, 0)),
  },
  {
    id: "reiben-rutsche", name: "Reiben: Glas und Seide laden sich auf", icon: "🪄",
    beschreibung: "Ein Seidentuch rutscht an einem schrägen Glasstab entlang. Glas steht in der Spannungsreihe weiter oben und wird positiv, Seide negativ — gleich viel, nur getrennt. Das Elektroskop schlägt aus, sobald das Tuch weg ist.",
    aufbau: umDenUrsprung(reibenRutsche(0, 0, true)),
  },
  {
    id: "reiben-minus", name: "Reiben: Hartgummi und Fell (Stab negativ)", icon: "🧣",
    beschreibung: "Dieselbe Rutsche, aber mit Hartgummi und Fell. Fell steht in der Spannungsreihe weiter oben als Hartgummi: jetzt wird der Stab negativ und das Tuch positiv. Tausch im Versuch die Stoffe und sieh, wie sich die Vorzeichen drehen.",
    aufbau: umDenUrsprung(reibenRutsche(2, 2, false)),
  },
  {
    id: "reiben-hand", name: "Reiben von Hand: Tuch über den Stab ziehen", icon: "🖐️",
    beschreibung: "Zieh im Versuch das Tuch mit dem Zeiger hin und her über den Stab. Mit jedem Strich wächst die Ladung bis zur Grenze der Spannungsreihe. Elektroskop und Papierschnipsel zeigen, dass der Stab geladen ist.",
    aufbau: umDenUrsprung(reibenHand()),
  },
  {
    id: "schwingkreis", name: "Schwingkreis: Kondensator und Spule schwingen", icon: "🔁",
    beschreibung: "Ein Elko (4,7 mF, 9 V) entlädt sich über eine Spule (0,62 H). Strom und Magnetfeld laden ihn wieder um: die Energie pendelt zwischen ½·C·U² und ½·L·I², mit f₀ = 1/(2π·√(L·C)) ≈ 3 Hz. Der Drahtwiderstand dämpft. Tausch die Kapazität: vierfaches C halbiert f₀.",
    aufbau: umDenUrsprung(schwingkreis()),
  },
  {
    id: "schwingkreis-resonanz", name: "Resonanz: Schwingkreis antreiben", icon: "📻",
    beschreibung: "Quelle, Widerstand, Spule und Elko in Reihe. Dreh die Frequenz zur Eigenfrequenz f₀ ≈ 3 Hz: dort ist X_L = X_C, der Strom wird am größten, und am Kondensator liegt ein Vielfaches der Quellenspannung. Darüber und darunter bremst der Blindwiderstand.",
    aufbau: umDenUrsprung(schwingkreisAntrieb()),
  },
  {
    id: "kondensator-wechsel", name: "Kondensator am Wechselstrom: Strom eilt voraus", icon: "📺",
    beschreibung: "Wechselquelle (6 V, 1 Hz), Widerstand (100 Ω) und Elko (1 mF) in Reihe. Kanal 1 zeigt den Strom, der Tastkopf die Spannung am Kondensator: sie hinkt 90° hinterher. Blindwiderstand X_C = 1/(2π·f·C) = 159 Ω; stell die Frequenz höher, dann wird er kleiner und der Strom größer.",
    aufbau: umDenUrsprung(kondensatorWechsel()),
  },
  {
    id: "elko-durchschlag", name: "Elko über der Nennspannung: Durchschlag", icon: "💥",
    beschreibung: "Batterie (9 V), Lämpchen und ein Elko (4,7 mF, Nennspannung 6,3 V) in Reihe. Erst bleibt die Lampe dunkel, der Elko lädt sich. Bei 6,3 V schlägt er durch, leitet, und die Lampe leuchtet. Stell am Elko 16 V Nennspannung ein: dann bleibt er heil und die Lampe dunkel.",
    aufbau: umDenUrsprung(elkoDurchschlag()),
  },
  {
    id: "hochpass", name: "Hochpass: Grenzfrequenz 1 Hz", icon: "📶",
    beschreibung: "Kondensator vor dem Widerstand (160 Ω, 1 mF): f_g = 1/(2π·R·C) = 1 Hz. Der Tastkopf misst am Widerstand: bei f_g sind es 71 % der Quellenspannung und die Spannung eilt 45° voraus. Probier 0,2 Hz (wird gesperrt) und 5 Hz (kommt fast ganz durch).",
    aufbau: umDenUrsprung(hochpass()),
  },
  {
    id: "tiefpass", name: "Tiefpass: Grenzfrequenz 1 Hz", icon: "〰️",
    beschreibung: "R = 160 Ω, C = 1 mF: f_g = 1/(2π·R·C) = 1 Hz. Kanal 1 ist die Eingangsspannung, der Tastkopf zeigt die am Kondensator: bei f_g auf 71 % gefallen und 45° verschoben. Probier 0,2 Hz (fast alles kommt durch) und 5 Hz (fast nichts).",
    aufbau: umDenUrsprung(tiefpass()),
  },
  {
    id: "rc-glied", name: "RC-Glied: Kondensator laden", icon: "🥫",
    beschreibung: "Batterie, Schalter, Widerstand (470 Ω) und Elko (2,2 mF): schließt du den Schalter, lädt sich der Kondensator auf — erst schnell, dann immer langsamer. Die Zeitkonstante τ = R·C beträgt etwa 1 s; nach 5 τ ist er voll. Q = C·U, E = ½·C·U².",
    aufbau: umDenUrsprung(rcGlied()),
  },
  {
    id: "blitz", name: "Blitz: Kondensator entlädt sich über eine LED", icon: "⚡",
    beschreibung: "Der Elko startet mit 9 V und hat keine Batterie: er gibt seine gespeicherte Energie ½·C·U² an Widerstand und LED ab. Die LED blitzt, solange die Spannung über 2 V liegt. Wechsle die Kapazität, und der Blitz wird länger oder kürzer.",
    aufbau: umDenUrsprung(blitz()),
  },
  {
    id: "plattenkondensator", name: "Plattenkondensator: Abstand und Dielektrikum", icon: "▥",
    beschreibung: "Ein Plattenkondensator an 9 V (C = ε₀·ε_r·A/d, hier 44 pF). Öffne den Schalter, dann bleibt die Ladung Q: ziehst du die Platten auseinander, fällt C und die Spannung U = Q/C steigt; ein Dielektrikum (Glas) senkt sie wieder.",
    aufbau: umDenUrsprung(plattenkondensator()),
  },
  {
    id: "carnot", name: "Carnot-Maschine: beste Wärmekraftmaschine", icon: "♻️",
    beschreibung: "Ein Gas im Zylinder, zwei Wärmebäder (227 °C und 27 °C): isotherm expandieren, adiabatisch expandieren, isotherm komprimieren, adiabatisch komprimieren. Die Fläche im p-V-Diagramm ist die Arbeit. η = 1 − T_k/T_h ist die Grenze für jede Maschine. Der Wärmeübergang bremst: Wärme fließt nur bei einem Gefälle.",
    aufbau: umDenUrsprung(carnot()),
  },
  {
    id: "carnot-pumpe", name: "Carnot rückwärts: Wärmepumpe", icon: "♨️",
    beschreibung: "Dieselbe Maschine rückwärts: Arbeit hinein, Wärme vom kalten (7 °C) ins heiße Bad (77 °C). Die Leistungszahl ε = Q_ab/W ist am größten, wenn die Temperaturen dicht beieinander liegen: T_h/(T_h − T_k).",
    aufbau: umDenUrsprung(carnot(-1)),
  },
  {
    id: "echolot", name: "Echolot: Abstand aus dem Echo", icon: "🧱",
    beschreibung: "Die Sirene knallt, das Ohr daneben hört erst den Knall, dann das Echo von der Wand. Der Schall läuft hier in Zeitlupe (2 m/s). Miss die Verzögerung Δt und rechne den Abstand: s = c · Δt / 2. Schieb die Wand heran oder weg.",
    aufbau: umDenUrsprung(echolot()),
  },
  {
    id: "doppler", name: "Doppler-Effekt: kreisende Sirene", icon: "🚨",
    beschreibung: "Eine Sirene kreist auf einer Scheibe, zwei Ohren stehen links und rechts. Wo sie sich nähert, ist der Ton höher, wo sie sich entfernt, tiefer: f′ = f · c / (c ∓ v). Die Wellenberge liegen vor der Sirene dichter.",
    aufbau: umDenUrsprung(doppler()),
  },
  {
    id: "ueberschall", name: "Überschall: Machscher Kegel", icon: "💥",
    beschreibung: "Dieselbe Sirene, aber mit 11 rad/s: sie ist schneller als der Schall und überholt ihre eigenen Wellenberge. Sie legen sich zu einem Kegel, sin α = c / v.",
    aufbau: umDenUrsprung(ueberschall()),
  },
  {
    id: "oszi", name: "Oszilloskop: Wechselspannung messen", icon: "📺",
    beschreibung: "Das Oszilloskop zeigt die Spannung über der Zeit. Lies ab: wie viele Teilungen dauert eine Periode (T = n · Zeitbasis), wie hoch ist der Berg (Û = n · V / Div)? Daraus f = 1/T und U_eff = Û/√2. Dreh die Frequenz der Quelle, die Zeitbasis und den Triggerpegel.",
    aufbau: umDenUrsprung(oszi()),
  },
  {
    id: "oszi-phase", name: "Oszilloskop: Phasenverschiebung an der Spule", icon: "📺",
    beschreibung: "Zwei Kanäle: Kanal 1 am Widerstand (zeigt den Strom), der Tastkopf an der Spule (zeigt ihre Spannung). Die Spannung an der Spule eilt dem Strom um fast 90° voraus. Stell die Darstellung auf XY und sieh die Ellipse; dreh die Frequenz und beobachte, wie sich der Winkel ändert.",
    aufbau: umDenUrsprung(oszi2()),
  },
  {
    id: "dampfmaschine", name: "Dampfmaschine", icon: "♨️",
    beschreibung: "Ein Gramm Wasser wird geheizt. Bei 100 °C siedet es, die Temperatur bleibt stehen, und der Dampf hebt Kolben und Last. Stell die Heizung oder die Last um.",
    aufbau: umDenUrsprung(dampfmaschine()),
  },
  {
    id: "trafo", name: "Transformator", icon: "🔌",
    beschreibung: "Zwei Spulen auf einem Eisenjoch: 1000 Windungen links, 500 rechts. Die Spannung halbiert sich, der Strom verdoppelt sich. Stell im Versuch die Frequenz um — und tausch die Quelle gegen eine Batterie: Gleichstrom wird nicht übertragen.",
    aufbau: umDenUrsprung(transformator()),
  },
  {
    id: "dynamo", name: "Fahrraddynamo", icon: "🚲",
    beschreibung: "Ein Magnet kreist am Rand einer angetriebenen Scheibe an einer Spule vorbei — Wechselspannung für das Lämpchen. Öffne den Schalter: die Scheibe läuft leichter, denn der Strom bremst sie (Lenz).",
    aufbau: umDenUrsprung(dynamo()),
  },
  {
    id: "gaskolben", name: "Gas hebt ein Gewicht", icon: "🧯",
    beschreibung: "Geheiztes Gas dehnt sich aus und hebt den belasteten Kolben: V/T bleibt gleich. Stell im Versuch die Last um — p·V bleibt gleich.",
    aufbau: umDenUrsprung(gaskolben()),
  },
  {
    id: "resonanz", name: "Resonanz: zwei Stimmgabeln", icon: "🎼",
    beschreibung: "Ein Lautsprecher spielt 440 Hz. Die Gabel mit 440 Hz schwingt mit, die mit 480 Hz kaum. Stell im Versuch die Tonhöhe um.",
    aufbau: umDenUrsprung(resonanz()),
  },
  {
    id: "influenz", name: "Papierschnipsel springen", icon: "📄",
    beschreibung: "Eine geladene Kugel hebt neutrale Schnipsel: Coulomb-Kraft auf die influenzierten Ladungen. Dreh das Vorzeichen — die Schnipsel springen trotzdem.",
    aufbau: umDenUrsprung(schnipselSpringen()),
  },
  {
    id: "elektroskop", name: "Elektroskop und Influenz", icon: "🧪",
    beschreibung: "Das neutrale Elektroskop schlägt aus, wenn eine Ladung nah ist. Erde es im Versuch: die Blättchen fallen — und es ist danach umgekehrt geladen.",
    aufbau: umDenUrsprung(elektroskopInfluenz()),
  },
  {
    id: "zaehlrohr", name: "Zählrohr am Präparat", icon: "☢️",
    beschreibung: "Ein β-Strahler zerfällt, ein Zählrohr zählt mit. Zerfall ist Zufall: der Zählstand zittert, doch die Hälfte der Kerne ist nach einer Halbwertszeit weg.",
    aufbau: zaehlrohrAmPraeparat(),
    amBoden: true,
  },
  {
    id: "pendel", name: "Pendel", icon: "🕰️",
    beschreibung: "Gewicht am Seil — schwingt mit 2π√(L/g).",
    aufbau: umDenUrsprung(pendel()),
  },
  {
    id: "wippe", name: "Wippe", icon: "🎢",
    beschreibung: "Brett auf einer Achse. Fällt ein Gewicht auf das eine Ende, fliegt vom anderen, was dort liegt. Steht auf dem Boden.",
    aufbau: wippe(),
    amBoden: true,
  },
  {
    id: "winde", name: "Winde", icon: "🧵",
    beschreibung: "Trommel mit Motor: hebt die Last um Halbmesser mal Drehwinkel.",
    aufbau: umDenUrsprung(winde()),
  },
  {
    id: "flaschenzug", name: "Flaschenzug", icon: "⛓️",
    beschreibung: "Feste und lose Rolle: die Winde hebt 10 kg und zieht dabei nur mit der halben Kraft.",
    aufbau: umDenUrsprung(flaschenzug()),
  },
  {
    id: "stromkreis", name: "Stromkreis", icon: "🔌",
    beschreibung: "Batterie, Schalter, Lämpchen. Einschalten — und am Kraftmesser für Strom sieht man U = R · I.",
    aufbau: umDenUrsprung(stromkreis()),
  },
  {
    id: "led", name: "LED mit Vorwiderstand", icon: "🔴",
    beschreibung: "Eine Leuchtdiode lässt Strom nur in einer Richtung durch und braucht einen Vorwiderstand. Dreh sie um — dann bleibt sie dunkel.",
    aufbau: umDenUrsprung(ledMitVorwiderstand()),
  },
  {
    id: "solarlampe", name: "Solarzelle mit Lämpchen", icon: "☀️",
    beschreibung: "Eine Solarzelle (4 Zellen, 100 cm²) mit 0,6 Sonnen Licht treibt ein Lämpchen. Verstell im Versuch das Zusatzlicht — und tausch das Lämpchen gegen andere Widerstände, um den größten Wert zu finden.",
    aufbau: umDenUrsprung(solarlampe()),
  },
  {
    id: "ldr-licht", name: "Dämmerungsschalter mit LDR", icon: "🌗",
    beschreibung: "Ein Fotowiderstand in Reihe mit einer LED. Im Dunkeln sperrt er, mit Licht fließt Strom. Dreh im Versuch das Zusatzlicht des LDR auf.",
    aufbau: umDenUrsprung(ldrLicht()),
  },
  {
    id: "motorwinde", name: "Motor mit Winde", icon: "⚡",
    beschreibung: "Strom hebt eine Last. Mehr Last heißt mehr Strom und weniger Drehzahl — der Schalter ist offen.",
    aufbau: umDenUrsprung(motorwinde()),
  },
  {
    id: "prisma-spektrum", name: "Prisma: weißes Licht in Farben zerlegt", icon: "🌈",
    beschreibung: "Ein dünner Strahl aus sieben Farben fällt auf ein Flintglas-Prisma (60°). Violett wird stärker abgelenkt als Rot, weil die Brechzahl mit kürzerer Wellenlänge wächst. Klick aufs Ereignis zeigt die Rechnung; probier Kronglas und einfarbiges Licht.",
    aufbau: umDenUrsprung(prismaSpektrum()),
  },
  {
    id: "stromkreis-messen", name: "Messen: Amperemeter in Reihe, Voltmeter parallel", icon: "Ⓥ",
    beschreibung: "Lämpchen mit Batterie, Schalter, Amperemeter in der Leitung und Voltmeter am Lämpchen. Im Versuch lesen die Geräte I und U ab; U = R · I lässt sich nachrechnen.",
    aufbau: umDenUrsprung(stromkreisMessen()),
  },
  {
    id: "schatten", name: "Schatten: Licht läuft geradeaus", icon: "🔦",
    beschreibung: "Eine punktförmige Lampe, ein Klotz im Weg und ein Schirm. Der Schatten wächst mit dem Abstand zum Schirm (Strahlensatz). Verschieb den Klotz und beobachte die Breite.",
    aufbau: umDenUrsprung(schatten()),
  },
  {
    id: "rampe", name: "Rampe: Kugel stößt Klotz an", icon: "📐",
    beschreibung: "Eine Kugel rollt eine 20°-Rampe hinab und trifft einen Klotz. Lageenergie wird zu Bewegungsenergie: v = √(2·g·h).",
    aufbau: umDenUrsprung(rampe()),
  },
  {
    id: "zaehler-alltag", name: "Stromzähler: was kostet ein 60-Watt-Gerät?", icon: "🔢",
    beschreibung: "Batterie, Stromzähler und ein Lämpchen mit etwa 58 W. Der Zähler zeigt die Leistung und die gezählte Energie; das Ereignis rechnet auf Tag und Jahr hoch: E = P·t, Kosten = E·Preis.",
    aufbau: umDenUrsprung(zaehlerAlltag()),
  },
  {
    id: "thermometer-heizen", name: "Thermometer: ein Heizwiderstand wird warm", icon: "🌡️",
    beschreibung: "12 V an 8 Ω heizen mit 18 W. Das Thermometer ist am Widerstand festgeschraubt und zeigt im Versuch dessen Temperatur an. Im Messschreiber kannst du den Verlauf aufzeichnen.",
    aufbau: umDenUrsprung(thermometerHeizen()),
  },
  {
    id: "leistungsfaktor", name: "Spule am Wechselstrom: Blindleistung", icon: "🧲",
    beschreibung: "Wechselquelle (2 Hz) und eine Spule (0,62 H, 8 Ω): der Strom hinkt nach, cos φ ≈ 0,72. Klick aufs Ereignis zeigt das Leistungsdreieck mit Schein-, Wirk- und Blindleistung.",
    aufbau: umDenUrsprung(spuleWechsel(false)),
  },
  {
    id: "kompensation", name: "Blindleistung kompensieren: Kondensator parallel", icon: "🔋",
    beschreibung: "Dieselbe Spule, aber mit einem Elko (4,7 mF) parallel. Er liefert die Blindleistung vor Ort: cos φ steigt über 0,9, die Quelle muss weniger Strom liefern.",
    aufbau: umDenUrsprung(spuleWechsel(true)),
  },
  {
    id: "glasblock", name: "Glasblock: Parallelverschiebung", icon: "🧊",
    beschreibung: "Ein Strahl fällt unter 40° auf einen 12 cm dicken Glasblock und kommt parallel versetzt heraus. Klick aufs Ereignis zeigt Brechungswinkel und v = d·sin(α − β)/cos β. Dreh den Block oder wechsle das Glas.",
    aufbau: umDenUrsprung(glasblock()),
  },
  {
    id: "gitter-spektrum", name: "Beugungsgitter: Spektren und Wellenlänge", icon: "▤",
    beschreibung: "Weißer Strahl durch ein Gitter mit 300 Strichen/mm: geradeaus bleibt er weiß (0. Ordnung), daneben fächert sich das Licht auf, Rot weiter außen als Violett — beim Prisma ist es umgekehrt. Klick aufs Ereignis zeigt sin θ = k·λ/g.",
    aufbau: umDenUrsprung(gitterSpektrum(1)),
  },
  {
    id: "gitter-gruen", name: "Beugungsgitter: Wellenlänge aus dem Winkel", icon: "🟢",
    beschreibung: "Grünes Licht (530 nm) auf ein Gitter mit 300 Strichen/mm. Die 1. Ordnung liegt bei 9,1°. Aus dem Winkel rechnet man die Wellenlänge: λ = g · sin θ₁.",
    aufbau: umDenUrsprung(gitterSpektrum(3)),
  },
  {
    id: "prisma-total", name: "Umkehrprisma: Totalreflexion", icon: "🔻",
    beschreibung: "Grünes Licht kommt von unten und tritt senkrecht in ein 90°-Prisma. An den Schenkeln trifft es unter 45° — mehr als der Grenzwinkel 41,5°: zweimal Totalreflexion, das Licht kehrt um.",
    aufbau: umDenUrsprung(prismaTotal()),
  },
  {
    id: "brennglas", name: "Brennglas", icon: "🔎",
    beschreibung: "Strahler, Linse, Holzspan im Brennpunkt. Einschalten — und die Temperatur im Messschreiber steigt.",
    aufbau: umDenUrsprung(brennglas()),
  },
  {
    id: "kettenreaktion", name: "Kettenreaktion", icon: "⛓️‍💥",
    beschreibung: "Kugel → Wippe → Taster → Strahler → Linse → Bimetall → Glocke. Ein Stoß, dann Strom, Licht, Wärme und Schall. Steht auf dem Boden.",
    aufbau: kettenreaktion(),
    amBoden: true,
  },
  {
    id: "induktion", name: "Magnet über Spule", icon: "🌀",
    beschreibung: "Pendelnder Magnet über einer Spule. Schalter zu: der Induktionsstrom bremst die Schwingung (Lenz). Schalter auf: sie klingt kaum ab.",
    aufbau: induktion(),
    amBoden: true,
  },
  {
    id: "elektromagnet", name: "Elektromagnet", icon: "🧲",
    beschreibung: "Spule mit Eisenkern, Batterie, Schalter. Schalter schließen: die Stahlkugel springt an den Kern.",
    aufbau: elektromagnet(),
    amBoden: true,
  },
  {
    id: "kompass", name: "Kompass", icon: "🧭",
    beschreibung: "Eine drehbare Magnetnadel richtet sich im Feld eines Magneten aus und schwingt zur Ruhe.",
    aufbau: kompass(),
    amBoden: true,
  },
  {
    id: "trebuchet", name: "Trebuchet", icon: "🏰",
    beschreibung: "200 kg Gegengewicht schleudern den Stein knapp zehn Meter weit. Steht auf dem Boden.",
    aufbau: trebuchet(),
    amBoden: true,
  },
];

export const bauplan = (id: string): Bauplan | undefined => BAUPLAENE.find(b => b.id === id);
