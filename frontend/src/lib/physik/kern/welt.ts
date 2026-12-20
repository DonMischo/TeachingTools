/**
 * Die Welt des Versuchs — ein einziger Löser für alles, was sich bewegt.
 *
 * Box2D v3 (als reiner JS-Port eingebunden, siehe `box2d/`). Die Welt wird
 * beim Start eines Versuchs *einmal* aus dem festgehaltenen Aufbau gebaut und
 * danach nur noch gerechnet. Im Bauen gibt es keine Welt; deshalb braucht es
 * hier kein Nachführen, kein Abgleichen und keine Sonderfälle dafür, dass
 * jemand während des Laufens ein Brett verschiebt — das geht nicht.
 *
 * Was die Probe mit dem Löser gezeigt hat und hier festgeschrieben ist:
 *
 * - **60 Hz, 8 Unterschritte.** Die Schwingungsdauer eines 1-m-Pendels weicht
 *   dabei um 0,003 % von 2π√(L/g) ab; 240 Hz brächten nichts außer Last.
 * - **Kein Schlaf.** Ruhende Körper schlafen in Box2D ein, und ein Seil, das
 *   man kürzt, weckt die Last daran nicht — die Winde drehte, die Last blieb
 *   liegen.
 * - **Ein Seil ist ein Abstandsgelenk mit Feder 0 Hz und Höchstlänge.** Es
 *   zieht, drückt aber nicht: geht die Last nach oben, wird es schlaff.
 * - **Winkel werden aufsummiert.** Box2D liefert sie nur zwischen −π und π;
 *   eine Trommel, die dreimal herumgedreht ist, stünde sonst wieder bei null.
 * - **Welten werden zerstört.** Der Port hält höchstens 32 gleichzeitig, und
 *   ist kein Platz mehr frei, schlägt das Anlegen *still* fehl.
 */
import * as b2 from "./box2d/PhaserBox2D.js";
import type { b2BodyId, b2JointId, b2ShapeDef, b2WorldId } from "./box2d/PhaserBox2D.js";
import type { Punkt } from "../typen";
import { endeInWelt, type Aufbau, type Ende, type Teil, type Verbinder } from "./modell";
import { Seilzug, type Seilknoten } from "./seilzug";
import { Stromkreis, type Messung } from "./strom";
import { istKondensator, type KondensatorBild } from "./kondensator";
import { feldlinien, type Feldlinie, type Grenzen } from "./feldlinien";
import { Optik, istLeuchte, type GitterDurchgang, type PrismaDurchgang, type Strahlstueck } from "./optik";
import { Waermenetz } from "./waerme";
import { Magnetik, gesamtFeld, induktivitaet, type Dipol } from "./magnetik";
import { Radioaktiv } from "./radioaktiv";
import { Schall } from "./schall";
import { Gas } from "./gas";
import { Wellen } from "./welle";
import { Wannen } from "./wanne";
import { Oszis } from "./oszi";
import { Echos } from "./echo";
import { Carnots } from "./carnot";
import { Effektivwerte, type Effektiv } from "./wechsel";
import { beleuchtungsstaerke, LDR_FLAECHE, photostrom } from "./halbleiter";
import { trenne, MIN_GLEITEN, reibStoff } from "./reibung";
import { pruefeFunken } from "./elektrostatik";
import { Elektrostatik, R_ELEKTROSKOP, NC, blattwinkel, kapazitaet, radiusLadung, type Wirkung } from "./elektrostatik";
import { formFlaeche, istElektrisch, oberflaeche, teilMasse, teilTyp } from "./teile";

/** Aufsummierte Energieflüsse, in Joule. */
export interface Bilanz {
  /** Was die Batterien abgegeben haben. */
  quelle: number;
  /** Was Strahler, Lämpchen, Widerstände und Motoren aufgenommen haben. */
  verbraucht: number;
  /** Was als Licht hinausging. */
  licht: number;
  /** Was Strahlen irgendwo abgegeben haben, wo sie auftrafen. */
  aufgenommen: number;
  /** Alles, was zu Wärme wurde. */
  waerme: number;
  /** Was in den Batterien selbst verloren ging (I²·Rᵢ) — schon in `quelle` enthalten. */
  innen: number;
  /** Was gerade im Magnetfeld der Spulen steckt (½·L·I²) — schon in `verbraucht` enthalten, kommt beim Abschalten zurück. */
  feld?: number;
}

/** Wie weit ein Bimetall ohne Umspringen höchstens biegt, und wohin es springt. */
/**
 * Der Stromkreis meldet den Strom *durch die Quelle* von Plus nach Minus; für das
 * Moment einer Spule zählt der Strom, den sie liefert — von links nach rechts durch
 * die Wicklung. Mit dem falschen Vorzeichen würde der Induktionsstrom den Magneten
 * antreiben statt bremsen; der Lenz-Test in `physik.magnetik.test.ts` fängt das.
 */
const STROM_VORZEICHEN = -1;
const BIEGE_MAX = 0.3;
const SCHNAPPWINKEL = 1.0;

export const TAKT = 1 / 60;
export const UNTERSCHRITTE = 8;
/**
 * Schneller dreht sich in dieser Welt nichts: 15π ≈ 47 rad/s, gut 450 Umdrehungen
 * je Minute.
 *
 * Die Grenze kommt aus Box2D und ist kein Schönheitsfehler: der Löser lässt
 * höchstens eine Vierteldrehung je Takt zu, sonst springen Körper durcheinander
 * hindurch — Zahnräder tun das schon weit darunter. Wer einen Motor so
 * auslegt, dass seine Leerlaufdrehzahl U/k darüber läge, sieht deshalb keinen
 * Leerlauf, sondern eine Maschine, die gegen eine unsichtbare Bremse arbeitet.
 * Die Voreinstellungen der Bauteile bleiben darunter.
 */
export const DREHZAHL_GRENZE = 0.25 * Math.PI * 60;
const G = 9.81;

/** Lage und Bewegung eines Teils. */
export interface TeilZustand {
  x: number;
  y: number;
  winkel: number;
  vx: number;
  vy: number;
  omega: number;
  /** Aufsummierte Drehung in rad — über ±π hinaus. */
  umdrehung: number;
}

/** Etwas, das im Versuch passiert und eine Erklärung verdient. */
export type Ereignis =
  | { art: "stoss"; a: string; b: string; ort: Punkt; tempo: number; t: number }
  | { art: "bruch"; verbinder: string; kraft: number; ort: Punkt; t: number }
  | { art: "geloest"; verbinder: string; ort: Punkt; t: number }
  | { art: "ladung"; a: string; b: string; ort: Punkt; vorher: [number, number]; nachher: [number, number]; t: number }
  | { art: "funke"; a: string; b: string; ort: Punkt; vorher: [number, number]; nachher: [number, number]; u: number; spalt: number; e: number; energie: number; t: number };

const vec = (p: Punkt) => new b2.b2Vec2(p.x, p.y);

/**
 * Ein Seil, das sich auf ein Teil aufwickelt.
 *
 * Die Winde: das Seilende sitzt am Rand der Trommel, also greift die Last mit
 * genau diesem Hebelarm am Motor an — und die freie Seillänge folgt dem
 * Drehwinkel, L = L₀ − r · Δθ. Beides zusammen macht erst eine Winde daraus;
 * mit dem Seilende in der Mitte gäbe es kein Drehmoment.
 */
interface Wickel {
  verbinder: string;
  trommel: string;
  radius: number;
  laenge0: number;
  winkel0: number;
  /** Ob Linksdrehung aufwickelt (+1) oder abwickelt (−1). */
  richtung: number;
  /** Wo das Seil die Trommel verlässt — fest im Raum, nicht mitdrehend. */
  ablauf: Punkt;
  /**
   * Offene Winde: ist das Seil ganz aufgewickelt, hängt die Last am Kranz und
   * wird mitgenommen. Die geschlossene hält sie an der Öffnung fest.
   */
  offen: boolean;
  /** Das Ende, an dem die Last hängt — für das Umhängen an den Kranz. */
  last: Ende;
  /** Ob schon an den Kranz umgehängt wurde. */
  amKranz?: boolean;
}

export class Welt {
  private id: b2WorldId;
  private koerper = new Map<string, b2BodyId>();
  private gelenke = new Map<string, b2JointId>();
  private verbinder = new Map<string, Verbinder>();
  private umdrehung = new Map<string, number>();
  private letzteLage = new Map<string, Punkt>();
  private tempo = new Map<string, { vx: number; vy: number }>();
  private wickel: Wickel[] = [];
  private seilzuege = new Map<string, Seilzug>();
  private kreis: Stromkreis;
  private waerme: Waermenetz;
  private optik: Optik;
  /** Was im laufenden Versuch an einem Teil verstellt wurde: Schalter, Spannung. */
  private bedienung = new Map<string, Record<string, number>>();
  /** Die Welle eines Motors: die Achse, über die er sein Moment abgibt. */
  private wellen = new Map<string, { verbinder: string; partner: string | null }>();
  private anfangsWinkel = new Map<string, number>();
  private wand: b2BodyId;
  private hand: b2JointId | null = null;
  private ereignisse: Ereignis[] = [];
  private zeit = 0;
  /** Die erste Wechselquelle: ihre Frequenz bestimmt, über wie viele Takte die Effektivwerte mitteln. */
  private wechselquelle: string | null = null;
  private effektivWerte = new Effektivwerte();
  private zerstoert = false;
  /** Bimetallstreifen: sein Gelenk und ob er gerade umgesprungen ist. */
  private bimetalle = new Map<string, { gelenk: b2JointId; schnappt: boolean }>();
  private magnetik: Magnetik;
  private radioaktiv: Radioaktiv;
  private elektro: Elektrostatik;
  private schall: Schall;
  private gasWelt: Gas;
  private seilWellen: Wellen;
  private wannen: Wannen;
  private oszis: Oszis;
  private echos: Echos;
  private carnots: Carnots;
  private elektroWirkung = new Map<string, Wirkung>();
  /** Aufladen durch Berühren: je Leiter, von welchem Stab und wie viel nC insgesamt übergegangen sind. */
  private beruehrZustand = new Map<string, { von: string; menge: number }>();
  /** Reiben: je Stab der letzte Reibpartner, der Reibweg und wie voll die Ladungstrennung ist. */
  private reibZustand = new Map<string, { tuch: string; weg: number; anteil: number; qMax: number; stufen: number }>();
  /** Funken der letzten Zehntelsekunden, zum Zeichnen. */
  private funkenJetzt: { a: string; b: string; t: number }[] = [];
  private elektroskopZustand = new Map<string, { spannung: number; ausschlag: number; qBlatt: number }>();
  private magnetEmk = new Map<string, number>();
  private magnetFluss = new Map<string, number>();
  private magnetKraefte = new Map<string, { f: Punkt; moment: number }>();
  private dipoleJetzt: Dipol[] = [];
  /** Taster, die nach dem Drücken geschlossen bleiben. */
  private eingerastet = new Set<string>();
  private kontaktPuffer = Array.from({ length: 16 }, () => new b2.b2ContactData());
  /** Was bisher an Energie geflossen ist, in Joule — das Zahlenwerk fürs Energiebuch. */
  private bilanz: Bilanz = { quelle: 0, verbraucht: 0, licht: 0, aufgenommen: 0, waerme: 0, innen: 0, feld: 0 };

  constructor(private aufbau: Aufbau) {
    b2.b2CreateWorldArray();
    const def = b2.b2DefaultWorldDef();
    def.gravity = new b2.b2Vec2(0, -G);
    def.enableSleep = false;
    def.enableContinuous = true;
    this.id = b2.b2CreateWorld(def);
    if (!b2.b2World_IsValid(this.id)) throw new Error("Box2D hat keinen Platz für eine weitere Welt.");
    // Unterhalb davon zählt ein Aufprall nicht als Ereignis: Aufliegen und
    // leises Rollen sollen keine Marker hinterlassen.
    b2.b2World_SetHitEventThreshold(this.id, 0.3);

    // Die Wand ist ein Körper ohne Gestalt — nur ein fester Punkt für Gelenke.
    const wandDef = b2.b2DefaultBodyDef();
    wandDef.type = b2.b2BodyType.b2_staticBody;
    wandDef.userData = "wand";
    this.wand = b2.b2CreateBody(this.id, wandDef);

    this.baueBoden();
    for (const t of aufbau.teile) this.baueTeil(t);
    for (const v of aufbau.verbinder) this.baueVerbinder(v);

    this.kreis = new Stromkreis(aufbau);
    this.wechselquelle = aufbau.teile.find(t => t.art === "wechselquelle")?.id ?? null;
    this.magnetik = new Magnetik(aufbau);
    this.radioaktiv = new Radioaktiv(aufbau, id => this.magnetLage(id).pos);
    this.elektro = new Elektrostatik(aufbau);
    this.schall = new Schall(aufbau);
    this.gasWelt = new Gas(aufbau);
    this.seilWellen = new Wellen(aufbau);
    this.wannen = new Wannen(aufbau);
    this.oszis = new Oszis(aufbau);
    this.echos = new Echos(aufbau);
    this.carnots = new Carnots(aufbau);
    this.waerme = new Waermenetz(aufbau);
    this.optik = new Optik(aufbau);
    // Ein Motor gibt sein Moment über die Achse ab, die an ihm sitzt — das
    // Gehäuse hält dagegen. Ohne Achse dreht er ins Leere.
    for (const t of aufbau.teile.filter(x => x.art === "motor")) {
      const achse = aufbau.verbinder.find(v => v.art === "achse" && (v.a.teil === t.id || v.b.teil === t.id));
      if (achse) {
        const partner = achse.a.teil === t.id ? achse.b.teil : achse.a.teil;
        this.wellen.set(t.id, { verbinder: achse.id, partner });
      }
    }
  }

  private baueBoden() {
    const def = b2.b2DefaultBodyDef();
    def.type = b2.b2BodyType.b2_staticBody;
    def.position = new b2.b2Vec2(0, -0.5);
    def.userData = "boden";
    const boden = b2.b2CreateBody(this.id, def);
    const form = b2.b2DefaultShapeDef();
    form.friction = 0.6;
    form.enableHitEvents = true;
    b2.b2CreatePolygonShape(boden, form, b2.b2MakeBox(100, 0.5));
  }

  private baueTeil(t: Teil) {
    const typ = teilTyp(t.art);
    if (!typ) return;
    const def = b2.b2DefaultBodyDef();
    def.type = b2.b2BodyType.b2_dynamicBody;
    def.position = vec(t.pos);
    def.rotation = b2.b2MakeRot(t.winkel);
    def.userData = t.id;
    // Kleine, schnelle Teile tunneln sonst durch dünne Wände.
    def.isBullet = t.art === "kugel";
    const body = b2.b2CreateBody(this.id, def);

    // Die Dichte in der Ebene wird so gewählt, dass die Masse stimmt: die
    // Werkbank ist zweidimensional, Massen sind es nicht.
    const formen = typ.formen(t);
    const flaeche = formen.reduce((s, f) => s + formFlaeche(f), 0);
    const { reibung, sprung } = oberflaeche(t);
    const formDef = (): b2ShapeDef => {
      const d = b2.b2DefaultShapeDef();
      d.density = teilMasse(t) / Math.max(1e-9, flaeche);
      d.friction = reibung;
      d.restitution = sprung;
      d.enableHitEvents = true;
      return d;
    };
    for (const f of formen) {
      if (f.art === "kasten") {
        b2.b2CreatePolygonShape(body, formDef(), b2.b2MakeOffsetBox(f.b / 2, f.h / 2, vec(f.mitte), f.winkel ?? 0));
      } else if (f.art === "kreis") {
        b2.b2CreateCircleShape(body, formDef(), { center: vec(f.mitte), radius: f.r });
      } else {
        b2.b2CreateCapsuleShape(body, formDef(), { center1: vec(f.a), center2: vec(f.b), radius: f.r });
      }
    }
    this.koerper.set(t.id, body);
    this.umdrehung.set(t.id, t.winkel);
    this.anfangsWinkel.set(t.id, t.winkel);
  }

  /** Der Körper hinter einem Verbinderende — die Wand, wenn es kein Teil ist. */
  private koerperVon(teil: string | null): b2BodyId | undefined {
    return teil === null ? this.wand : this.koerper.get(teil);
  }

  private baueVerbinder(v: Verbinder) {
    // Ein Kabel hält nichts: es ist elektrisch ein Gleichheitszeichen und
    // mechanisch ein Stück Litze, das durchhängt.
    if (v.art === "kabel") { this.verbinder.set(v.id, v); return; }
    // Die Wand kommt immer zuerst. Box2D dreht bei einem Motor das *zweite*
    // Ende gegen das erste: baute man die Achse in der Reihenfolge, in der
    // geklickt wurde, liefe der Motor je nach Klickreihenfolge andersherum —
    // beim Anklicken des Teils vor der Wand drehte sich rechnerisch die Wand.
    const [eA, eB] = v.b.teil === null ? [v.b, v.a] : [v.a, v.b];
    const a = this.koerperVon(eA.teil), b = this.koerperVon(eB.teil);
    if (!a || !b) return;
    // Beide Enden sitzen bei einer Achse oder Schraube am selben Punkt: dem
    // des ersten Endes. Liegt das zweite beim Bauen ein Stück daneben, gilt das erste.
    const pa = endeInWelt(this.aufbau, eA), pb = endeInWelt(this.aufbau, eB);
    const lokalA = b2.b2Body_GetLocalPoint(a, vec(pa));
    let joint: b2JointId;

    if (v.art === "achse") {
      const d = b2.b2DefaultRevoluteJointDef();
      d.bodyIdA = a; d.bodyIdB = b;
      d.localAnchorA = lokalA;
      d.localAnchorB = b2.b2Body_GetLocalPoint(b, vec(pa));
      // Reibung in der Achse ist ein Motor, der auf Stillstand zielt und
      // höchstens so viel Moment aufbringt, wie die Reibung hergibt.
      const moment = v.werte.motorMoment ?? 0;
      const reibung = v.werte.reibung ?? 0;
      if (moment > 0 || reibung > 0) {
        d.enableMotor = true;
        d.motorSpeed = moment > 0 ? (v.werte.drehzahl ?? 0) : 0;
        d.maxMotorTorque = moment > 0 ? moment : reibung;
      }
      // Ein Bimetall dreht sich nicht frei, sondern wird von seiner Erwärmung
      // gebogen: ein Motor, der auf den Winkel zielt, den `biege` ausrechnet.
      const bimetall = eB.teil !== null && this.aufbau.teile.find(x => x.id === eB.teil)?.art === "bimetall" ? eB.teil : null;
      if (bimetall) { d.enableMotor = true; d.motorSpeed = 0; d.maxMotorTorque = 5; }
      joint = b2.b2CreateRevoluteJoint(this.id, d);
      if (bimetall) this.bimetalle.set(bimetall, { gelenk: joint, schnappt: false });
    } else if (v.art === "schraube") {
      const d = b2.b2DefaultWeldJointDef();
      d.bodyIdA = a; d.bodyIdB = b;
      d.localAnchorA = lokalA;
      d.localAnchorB = b2.b2Body_GetLocalPoint(b, vec(pa));
      d.referenceAngle = this.winkelVon(eB.teil) - this.winkelVon(eA.teil);
      joint = b2.b2CreateWeldJoint(this.id, d);
    } else if (v.art === "seil" && (v.ueber?.length ?? 0) > 0) {
      this.baueSeilzug(v);
      this.verbinder.set(v.id, v);
      return;
    } else {
      // Feder und Seil verbinden zwei verschiedene Punkte.
      const d = b2.b2DefaultDistanceJointDef();
      d.bodyIdA = a; d.bodyIdB = b;
      d.localAnchorA = lokalA;
      d.localAnchorB = b2.b2Body_GetLocalPoint(b, vec(pb));
      const abstand = Math.max(0.001, Math.hypot(pb.x - pa.x, pb.y - pa.y));
      const laenge = (v.werte.laenge ?? 0) > 0 ? v.werte.laenge! : abstand;
      d.length = laenge;
      d.enableSpring = true;
      if (v.art === "seil") {
        // Ein Seil: keine Federkraft, nur eine Höchstlänge. Es zieht, drückt nie.
        d.hertz = 0;
        d.enableLimit = true;
        d.minLength = 0;
        d.maxLength = laenge;
      } else {
        // Box2D will eine Eigenfrequenz, der Unterricht eine Federkonstante.
        // Umgerechnet über die wirksame Masse der beiden Enden.
        const k = Math.max(0.01, v.werte.federkonstante ?? 20);
        const mA = v.a.teil === null ? Infinity : b2.b2Body_GetMass(a);
        const mB = v.b.teil === null ? Infinity : b2.b2Body_GetMass(b);
        const mWirk = !isFinite(mA) ? mB : !isFinite(mB) ? mA : (mA * mB) / (mA + mB);
        d.hertz = Math.sqrt(k / Math.max(1e-6, mWirk)) / (2 * Math.PI);
        d.dampingRatio = v.werte.daempfung ?? 0;
      }
      // Eine Winde: das Seil verlässt die Trommel an einer festen Stelle im
      // Raum — dem Ablaufpunkt — und nicht an einem Punkt, der mitdreht. Sonst
      // könnte der Löser das kürzer werdende Seil einfach dadurch erfüllen,
      // dass er die Trommel weiterdreht: eine Längengrenze ist starr, ein
      // Motor nur so stark wie sein Moment. Die Trommel bekommt stattdessen
      // das Moment der Seilkraft zu spüren, F · r.
      const wickelt = v.art === "seil" && (v.werte.wickelt ?? 0) >= 0.5 && eA.teil !== null
        && Math.hypot(eA.punkt.x, eA.punkt.y) > 0.005;
      if (wickelt) {
        d.bodyIdA = this.wand;
        d.localAnchorA = vec(pa);
      }
      joint = b2.b2CreateDistanceJoint(this.id, d);
      if (wickelt) {
        this.wickel.push({
          verbinder: v.id, trommel: eA.teil!, radius: Math.hypot(eA.punkt.x, eA.punkt.y),
          laenge0: laenge, winkel0: this.umdrehung.get(eA.teil!) ?? 0,
          richtung: (v.werte.wickelrichtung ?? 1) >= 0 ? 1 : -1,
          ablauf: pa, offen: (v.werte.wickelt ?? 0) < 1.5, last: eB,
        });
      }
    }
    this.gelenke.set(v.id, joint);
    this.verbinder.set(v.id, v);
  }

  /**
   * Ein Seil, das über Rollen läuft.
   *
   * Kein Gelenk des Lösers, sondern eine eigene Bedingung über die ganze Bahn
   * — warum, steht in `seilzug.ts`. Die inneren Punkte sind die Mitten der
   * Rollen; ihr Halbmesser sagt nur, wie schnell sie sich mitdrehen.
   */
  private baueSeilzug(v: Verbinder) {
    const eA = v.a;
    // Eine Winde am Anfang: das Seil verlässt die Trommel an einer festen
    // Stelle im Raum, genau wie beim geraden Seil — nur dass die Bahn danach
    // noch über Rollen läuft. Liefe der erste Punkt mit der Trommel herum,
    // würde der erste Strang beim Drehen länger und kürzer und die Last stiege
    // mehr, als die Winde eingeholt hat.
    const wickelt = (v.werte.wickelt ?? 0) >= 0.5 && eA.teil !== null
      && Math.hypot(eA.punkt.x, eA.punkt.y) > 0.005;
    const ablauf = endeInWelt(this.aufbau, eA);

    const knoten: Seilknoten[] = [];
    const enden = [v.a, ...(v.ueber ?? []), v.b];
    for (const [i, e] of enden.entries()) {
      const koerper = this.koerperVon(e.teil);
      if (!koerper) return;
      if (i === 0 && wickelt) {
        knoten.push({ schluessel: "wand", koerper: this.wand, lokal: ablauf });
        continue;
      }
      const innen = i > 0 && i < enden.length - 1;
      const teil = e.teil === null ? undefined : this.aufbau.teile.find(t => t.id === e.teil);
      const durchmesser = teil?.werte.durchmesser ?? 0;
      const verbund = e.teil === null ? null : this.verbundFuer(e.teil, endeInWelt(this.aufbau, e));
      knoten.push({
        schluessel: verbund ? verbund.teile.join("+") : "wand",
        koerper,
        lokal: e.punkt,
        rolle: innen && durchmesser > 0 && this.drehtFrei(e.teil) ? durchmesser / 2 : undefined,
        verbund: verbund?.teile.map(id => this.koerper.get(id)).filter((k): k is b2BodyId => !!k),
        fest: verbund?.fest ?? false,
      });
    }
    const zug = new Seilzug(v.id, knoten, 1);
    zug.laenge = (v.werte.laenge ?? 0) > 0 ? v.werte.laenge! : zug.gespannt();
    this.seilzuege.set(v.id, zug);

    if (wickelt) {
      this.wickel.push({
        verbinder: v.id, trommel: eA.teil!, radius: Math.hypot(eA.punkt.x, eA.punkt.y),
        laenge0: zug.laenge, winkel0: this.umdrehung.get(eA.teil!) ?? 0,
        richtung: (v.werte.wickelrichtung ?? 1) >= 0 ? 1 : -1,
        ablauf, offen: (v.werte.wickelt ?? 0) < 1.5, last: v.b,
      });
    }
  }

  /**
   * Ob eine Scheibe sich überhaupt drehen kann.
   *
   * Eine festgeschraubte Scheibe ist keine Rolle, sondern ein Poller: das Seil
   * rutscht darüber, sie steht. Ihr trotzdem Takt für Takt eine Drehung
   * aufzuzwingen, hieße gegen die Schraube zu rechnen — der Löser müsste jedes
   * Mal wieder zurückholen, was die Zeichnung hineingedreht hat.
   */
  private drehtFrei(teil: string | null): boolean {
    return teil !== null
      && !this.aufbau.verbinder.some(v => v.art === "schraube" && (v.a.teil === teil || v.b.teil === teil));
  }

  /**
   * Was an einem Punkt starr zusammenhängt — und ob es überhaupt nachgeben kann.
   *
   * Wer am Haken eines Flaschenzugblocks zieht, zieht am ganzen Block: für die
   * Seilbahn ist verschraubtes Zeug *ein* Körper mit einer Masse. Eine Achse
   * zählt dazu, wenn sie genau an diesem Punkt sitzt — dann kann sich das Teil
   * darum nur drehen, und der Punkt selbst sitzt so fest wie angeschweißt.
   * Weiter weg zählt sie nicht: sonst gälte ein Hebel an der Wand als
   * unverrückbar, und ein Seil könnte ihn nicht mehr herumziehen.
   */
  private verbundFuer(teil: string, punkt: Punkt): { teile: string[]; fest: boolean } {
    const NAH = 0.01;
    const starr = (v: Verbinder, ende: Verbinder["a"]) =>
      v.art === "schraube"
      || (v.art === "achse" && Math.hypot(
        endeInWelt(this.aufbau, ende).x - punkt.x, endeInWelt(this.aufbau, ende).y - punkt.y) < NAH);

    const teile = new Set([teil]);
    let fest = false;
    for (const naechstes of teile) {
      for (const v of this.aufbau.verbinder) {
        if (v.art !== "achse" && v.art !== "schraube") continue;
        const [hier, dort] = v.a.teil === naechstes ? [v.a, v.b] : v.b.teil === naechstes ? [v.b, v.a] : [null, null];
        if (!hier || !starr(v, hier)) continue;
        if (dort!.teil === null) fest = true;
        else teile.add(dort!.teil);
      }
    }
    return { teile: [...teile].sort(), fest };
  }

  private winkelVon(teil: string | null): number {
    if (teil === null) return 0;
    return this.aufbau.teile.find(t => t.id === teil)?.winkel ?? 0;
  }

  /** Ein Takt: Brüche prüfen, rechnen, Ereignisse einsammeln, Drehungen aufsummieren. */
  schritt() {
    if (this.zerstoert) return;
    // Zuerst, was nachgibt — mit den Kräften des letzten Takts. Danach greift
    // `wickle` an die Gelenke, und Box2D vergisst dabei ihren Impuls: gefragt
    // man sie hinterher, meldeten sie null Newton und nichts risse je.
    this.pruefeAusloeser();
    this.wickle();
    this.bediene();
    this.biege();
    this.induziereMagnetismus();
    this.treibeMotoren();
    this.wirkeMagnetismus();
    this.wirkeElektrostatik();
    if (!this.schall.leer) {
      this.schall.rechne(TAKT, id => this.magnetLage(id).pos, id => Math.abs(this.kreis.messung(id).leistung), (id, k) => this.teilWert(id, k));
    }
    if (!this.gasWelt.leer) {
      this.gasWelt.rechne(
        TAKT, id => this.waerme.temperatur(id), (id, k) => this.teilWert(id, k),
        // Der Dampfzylinder rechnet seine Wärme selbst: Heizung plus aufgenommenes Licht.
        id => (this.teilWert(id, "heizung") ?? 0) + this.optik.aufgenommen(id),
      );
    }
    if (!this.seilWellen.leer) this.seilWellen.rechne(TAKT, (id, k) => this.teilWert(id, k));
    if (!this.wannen.leer) this.wannen.rechne(TAKT, (id, k) => this.teilWert(id, k));
    if (!this.carnots.leer) this.carnots.rechne(TAKT, (id, k) => this.teilWert(id, k));
    if (!this.echos.leer) this.echos.rechne(TAKT, this.magnetLage, (id, k) => this.teilWert(id, k));
    if (!this.radioaktiv.leer) this.radioaktiv.rechne(TAKT, Math.round(1 / TAKT));
    // Licht braucht keine Zeit: die Bahnen werden bei jedem Takt neu verfolgt,
    // und wo ein Strahl endet, steht schon die nächste Wärmequelle.
    this.optik.rechne(id => {
      const z = this.zustand(id);
      const t = this.aufbau.teile.find(x => x.id === id)!;
      return z ? { pos: { x: z.x, y: z.y }, winkel: z.winkel } : { pos: t.pos, winkel: t.winkel };
    }, id => this.lichtleistung(id));
    this.sammleWaerme();
    this.buchEnergie();
    this.waerme.rechne(TAKT, id => this.waermequellen.get(id) ?? 0);
    b2.b2World_Step(this.id, TAKT, UNTERSCHRITTE);
    // Die Seile über Rollen danach: der Löser hat die Schwerkraft schon in den
    // Geschwindigkeiten, und die Bahn hält sie im selben Takt wieder auf.
    for (const zug of this.seilzuege.values()) zug.rechne(TAKT);
    this.zeit += TAKT;

    // Gemessen wird das Tempo aus dem zurückgelegten Weg, nicht aus dem, was
    // der Löser als Geschwindigkeit führt.
    //
    // Box2D verschiebt einen Körper auch über die Lagekorrektur seiner
    // Bedingungen und nimmt die dafür nötige Geschwindigkeit hinterher wieder
    // heraus. Eine Winde, die ihr Seil einholt, hebt die Last deshalb sichtbar
    // um 15 cm je Sekunde, während `b2Body_GetLinearVelocity` 2,6 cm/s meldet.
    // Ein Messschreiber, der das anzeigte, würde lügen; Weg durch Zeit ist
    // ohnehin das, was man im Versuch selbst messen würde.
    for (const [id, body] of this.koerper) {
      this.umdrehung.set(id, (this.umdrehung.get(id) ?? 0) + b2.b2Body_GetAngularVelocity(body) * TAKT);
      const p = b2.b2Body_GetPosition(body);
      const vorher = this.letzteLage.get(id);
      if (vorher) this.tempo.set(id, { vx: (p.x - vorher.x) / TAKT, vy: (p.y - vorher.y) / TAKT });
      this.letzteLage.set(id, { x: p.x, y: p.y });
    }

    const stoesse = b2.b2World_GetContactEvents(this.id);
    for (let i = 0; i < stoesse.hitCount; i++) {
      const e = stoesse.hitEvents[i];
      const a = b2.b2Body_GetUserData(b2.b2Shape_GetBody(e.shapeIdA)) as string;
      const b = b2.b2Body_GetUserData(b2.b2Shape_GetBody(e.shapeIdB)) as string;
      this.ereignisse.push({ art: "stoss", a, b, ort: { x: e.pointX, y: e.pointY }, tempo: e.approachSpeed, t: this.zeit });
      // Ein Schlag auf Glocke oder Gabel: von der Stoßenergie bleibt ein kleiner Teil als Schwingung.
      if (e.approachSpeed > 0.1 && !this.schall.leer) {
        const ma = this.masse(a), mb = this.masse(b);
        const m = ma > 0 && mb > 0 ? (ma * mb) / (ma + mb) : Math.max(ma, mb);
        const ek = 0.5 * m * e.approachSpeed ** 2;
        this.schall.anrege(a, ek);
        this.schall.anrege(b, ek);
      }
    }
  }

/**
   * Führt die Länge wickelnder Seile nach.
   *
   * Der Drehwinkel wird aufsummiert geführt — Box2D liefert ihn nur zwischen
   * −π und π, und eine Trommel dreht sich viele Male.
   */
  private wickle() {
    for (const w of this.wickel) {
      const laenge = this.seillaenge(w.verbinder);
      if (laenge === undefined) continue;
      // Ganz aufgewickelt: bei der offenen Winde hängt die Last von jetzt an
      // am Kranz und fährt mit herum, statt an der Öffnung stehenzubleiben.
      if (w.offen && !w.amKranz && laenge <= w.radius + 1e-6) {
        this.hefteAnDenKranz(w);
        continue;
      }
      if (w.amKranz) continue;

      // Erst ablesen, dann verstellen: `SetLengthRange` setzt den gespeicherten
      // Impuls des Gelenks zurück, und danach meldet es null Newton.
      const kraft = this.kraft(w.verbinder);
      const zug = this.seilzuege.get(w.verbinder);
      if (zug) zug.laenge = laenge;
      else b2.b2DistanceJoint_SetLengthRange(this.gelenke.get(w.verbinder)!, 0, laenge);

      // Was am Seil hängt, hält die Trommel auf: das Moment ist Seilkraft mal
      // Halbmesser. Ein zu schwacher Motor kommt damit nicht mehr hoch.
      const trommel = this.koerper.get(w.trommel);
      if (trommel && kraft) b2.b2Body_ApplyTorque(trommel, -w.richtung * kraft.betrag * w.radius, true);
    }
  }

  /**
   * Rechnet den Stromkreis und lässt die Motoren ihr Moment abgeben.
   *
   * Der Kreis wird in jedem Takt neu gelöst, weil sich etwas geändert haben
   * kann: ein Schalter, die Spannung — und vor allem die Drehzahl, aus der die
   * Gegenspannung folgt. Das ist die ganze Kopplung zwischen Strom und
   * Mechanik, und sie läuft in beide Richtungen: wer die Welle festhält, treibt
   * den Strom hoch; wer sie dreht, macht aus dem Motor einen Dynamo.
   */
  private treibeMotoren() {
    if (this.kreis.leer) return;
    this.kreis.rechne(id => {
      const b = this.bedienung.get(id) ?? {};
      // Fotowiderstand und Solarzelle bekommen das Licht, das der Strahl auf sie bringt.
      const licht = this.optik.aufgenommen(id);
      return licht > 0 ? { ...b, licht } : b;
    }, id => this.wellendrehzahl(id), { dt: TAKT, zeit: this.zeit, gegen: (a, b) => this.magnetik.gegeninduktivitaet(this.magnetLage, a, b) });
    if (!this.oszis.leer) this.oszis.rechne(TAKT, id => this.kreis.abtastungen(id), (id, k) => this.teilWert(id, k));
    if (this.wechselquelle) {
      this.effektivWerte.fenster(1 / ((this.teilWert(this.wechselquelle, "frequenz") ?? 1) * TAKT));
      for (const t of this.aufbau.teile) {
        if (!istElektrisch(t.art)) continue;
        const m = this.kreis.messung(t.id);
        this.effektivWerte.buche(t.id, m.spannung, m.strom, m.leistung);
      }
    }

    for (const [id, welle] of this.wellen) {
      const teil = this.aufbau.teile.find(t => t.id === id);
      const gehaeuse = this.koerper.get(id);
      if (!teil || !gehaeuse) continue;
      const moment = this.kreis.moment(teil);
      if (!moment) continue;
      const angetrieben = welle.partner === null ? this.wand : this.koerper.get(welle.partner);
      if (angetrieben) b2.b2Body_ApplyTorque(angetrieben, moment, true);
      b2.b2Body_ApplyTorque(gehaeuse, -moment, true);
    }
  }

  /**
   * Wo gerade Wärme entsteht, in Watt.
   *
   * Zwei Quellen, und beide sind Unterrichtsstoff: der elektrische Widerstand
   * und die Reibung. Am Motor zählt nur der Anteil im Anker — der Rest verlässt
   * ihn als Drehmoment und wird zu Hubarbeit, nicht zu Wärme.
   */
  private sammleWaerme() {
    this.waermequellen.clear();
    const zu = (id: string | null | undefined, w: number) => {
      if (id && w > 0) this.waermequellen.set(id, (this.waermequellen.get(id) ?? 0) + w);
    };

    for (const t of this.aufbau.teile) {
      // Was ein Strahl irgendwo abgibt, wird dort zu Wärme — Brennglas und
      // Sonnenkollektor brauchen dafür keinen eigenen Fall.
      // Eine Solarzelle verheizt nur, was sie nicht als Strom abgibt.
      if (t.art !== "solarzelle") zu(t.id, this.optik.aufgenommen(t.id));
      if (t.art === "gaszylinder") zu(t.id, this.teilWert(t.id, "heizung") ?? 0);
      if (!istElektrisch(t.art)) continue;
      const m = this.kreis.messung(t.id);
      if (t.art === "widerstand" || t.art === "lautsprecher" || t.art === "ldr") zu(t.id, Math.abs(m.leistung));
      else if (t.art === "solarzelle") zu(t.id, this.optik.aufgenommen(t.id) + m.leistung);
      // Eine Leuchte behält nur, was nicht als Licht hinausgeht.
      else if (istLeuchte(t.art)) zu(t.id, Math.abs(m.leistung) - this.lichtleistung(t.id));
      else if (t.art === "motor") zu(t.id, m.strom ** 2 * Math.max(1e-6, t.werte.widerstand ?? 1));
      else if (t.art === "batterie" || t.art === "wechselquelle") zu(t.id, m.strom ** 2 * (t.werte.innenwiderstand ?? 0));
      else if (t.art === "spule") zu(t.id, m.strom ** 2 * Math.max(1e-6, t.werte.widerstand ?? 1));
    }

    for (const [id, v] of this.verbinder) {
      if (v.art !== "achse" || (v.werte.reibung ?? 0) <= 0 || (v.werte.motorMoment ?? 0) > 0) continue;
      const gelenk = this.gelenke.get(id);
      if (!gelenk || !b2.b2Joint_IsValid(gelenk)) continue;
      const a = this.koerperVon(v.a.teil), b = this.koerperVon(v.b.teil);
      if (!a || !b) continue;
      const omega = b2.b2Body_GetAngularVelocity(b) - b2.b2Body_GetAngularVelocity(a);
      // Reibungsarbeit ist Moment mal Winkelgeschwindigkeit; sie verteilt sich
      // auf beide Seiten des Lagers.
      const leistung = Math.abs(b2.b2RevoluteJoint_GetMotorTorque(gelenk)) * Math.abs(omega);
      // Auf die Teile verteilen, die es *gibt*: sitzt das Lager an der Wand,
      // bekommt das eine Teil alles. Sonst verschwände die halbe Wärme.
      const enden = [v.a.teil, v.b.teil].filter((x): x is string => x !== null);
      for (const teil of enden) zu(teil, leistung / enden.length);
    }
  }

  /**
   * Die Taster: ein Schalter, den etwas berührt, ist geschlossen.
   *
   * Gefragt wird Box2D, ob der Körper gerade einen anderen berührt — der
   * Boden zählt nicht, sonst wäre jeder Taster am Tisch von Anfang an gedrückt.
   * Mit `rastet` bleibt er nach dem ersten Druck zu, wie ein Schnappschalter.
   */
  private bediene() {
    for (const t of this.aufbau.teile) {
      if (t.art !== "schalter" || this.teilWert(t.id, "betaetigung") !== 1) continue;
      const koerper = this.koerper.get(t.id);
      if (!koerper) continue;
      const n = b2.b2Body_GetContactData(koerper, this.kontaktPuffer, this.kontaktPuffer.length);
      let beruehrt = false;
      for (let i = 0; i < n && !beruehrt; i++) {
        const a = b2.b2Body_GetUserData(b2.b2Shape_GetBody(this.kontaktPuffer[i].shapeIdA)) as string;
        const b = b2.b2Body_GetUserData(b2.b2Shape_GetBody(this.kontaktPuffer[i].shapeIdB)) as string;
        const anderes = a === t.id ? b : a;
        beruehrt = anderes !== "boden";
      }
      if (beruehrt && this.teilWert(t.id, "rastet") === 1) this.eingerastet.add(t.id);
      this.setzeTeilWert(t.id, { geschlossen: beruehrt || this.eingerastet.has(t.id) ? 1 : 0 });
    }
  }

  /**
   * Die Bimetalle: wärmer heißt stärker gebogen, und ab der Schwelle springt
   * der Streifen um. Beides ist ein Motor, der auf einen Winkel zielt; langsam
   * unterhalb der Schwelle, schnell darüber — so schlägt er an, statt anzuschleichen.
   */
  private biege() {
    for (const [id, b] of this.bimetalle) {
      const dT = this.waerme.uebertemperatur(id);
      const schwelle = this.teilWert(id, "schwelle") ?? 30;
      // Mit Hysterese, sonst klapperte er an der Schwelle.
      if (!b.schnappt && dT >= schwelle) b.schnappt = true;
      else if (b.schnappt && dT <= schwelle - 8) b.schnappt = false;
      const gedreht = (this.umdrehung.get(id) ?? 0) - (this.anfangsWinkel.get(id) ?? 0);
      const ziel = b.schnappt ? SCHNAPPWINKEL : Math.min(BIEGE_MAX, (this.teilWert(id, "biegung") ?? 0.01) * Math.max(0, dT));
      const vmax = b.schnappt ? 12 : 1;
      b2.b2RevoluteJoint_SetMotorSpeed(b.gelenk, Math.max(-vmax, Math.min(vmax, 20 * (ziel - gedreht))));
    }
  }

  private magnetLage = (id: string) => {
    const z = this.zustand(id);
    const t = this.aufbau.teile.find(x => x.id === id)!;
    return z ? { pos: { x: z.x, y: z.y }, winkel: z.winkel } : { pos: t.pos, winkel: t.winkel };
  };
  private magnetStrom = (id: string) => this.kreis.mittelStrom(id) * STROM_VORZEICHEN;

  /**
   * Magnetismus, erste Hälfte: die Spannung, die der wechselnde Fluss in jeder
   * Spule erzeugt. Sie geht noch vor dem Stromkreis in diesen Takt ein, damit
   * dessen Strom schon zu ihr passt.
   */
  private induziereMagnetismus() {
    if (this.magnetik.leer) return;
    // Die Spannung dieses Takts folgt der Bewegung *dieses* Takts: man schaut einen Schritt voraus. Mit der
    // Bewegung von eben hinkte sie dem Strom hinterher, und bei einer Spule (Strom um fast 90° versetzt)
    // machte schon ein Takt Verzug aus der Wirkleistung etwas ganz anderes.
    const voraus = (id: string) => {
      const l = this.magnetLage(id), z = this.zustand(id);
      return z ? { pos: { x: l.pos.x + z.vx * TAKT, y: l.pos.y + z.vy * TAKT }, winkel: l.winkel + z.omega * TAKT } : l;
    };
    const r = this.magnetik.induziere(voraus, this.magnetStrom, TAKT);
    this.magnetEmk = r.emk;
    this.magnetFluss = r.fluss;
    for (const [id, u] of r.emk) this.setzeTeilWert(id, { spannung: u });
  }

  /**
   * Magnetismus, zweite Hälfte: die Kräfte auf Magnete, Spulen und Eisen, mit
   * dem Strom, den der Stromkreis eben gelöst hat. Weil Kraft und Spannung
   * aus demselben Feld stammen, ist die Lenzsche Regel hier Energieerhaltung.
   */
  private wirkeMagnetismus() {
    if (this.magnetik.leer) return;
    const r = this.magnetik.kraefte(this.magnetLage, this.magnetStrom);
    this.dipoleJetzt = r.dipole;
    this.magnetKraefte = r.kraefte;
    for (const [id, k] of r.kraefte) {
      const koerper = this.koerper.get(id);
      if (!koerper) continue;
      b2.b2Body_ApplyForceToCenter(koerper, vec(k.f), true);
      if (k.moment) b2.b2Body_ApplyTorque(koerper, k.moment, true);
    }
  }

  /**
   * Elektrostatik: erst die Ladung gleichen (Berührung, Erdung), dann die Kräfte
   * des Feldes. Die Ladung selbst steht im Bedienwert »ladung« (in nC) — so bleibt
   * sie erhalten, wenn man im Versuch daran dreht, und der Inspektor zeigt sie.
   */
  private wirkeElektrostatik() {
    if (this.elektro.leer) return;
    const lage = (id: string) => this.magnetLage(id).pos;
    const q = (id: string) => this.teilWert(id, "ladung") ?? 0;

    this.reibe(q);
    this.beruehreLeiter(q);

    // Berührende Leiter teilen sich die Ladung im Verhältnis ihrer Kapazitäten (∝ Radius).
    for (const [a, b] of this.elektro.beruehrungen(lage)) {
      const qa = q(a.id), qb = q(b.id);
      const ca = kapazitaet(radiusLadung(a)), cb = kapazitaet(radiusLadung(b));
      const summe = qa + qb;
      const na = (summe * ca) / (ca + cb), nb = summe - na;
      if (Math.abs(na - qa) < 1e-9) continue;
      this.setzeTeilWert(a.id, { ladung: na });
      this.setzeTeilWert(b.id, { ladung: nb });
      if (Math.abs(na - qa) > Math.max(0.5, 0.02 * Math.max(Math.abs(qa), Math.abs(qb)))) {
        const pa = lage(a.id), pb = lage(b.id);
        this.ereignisse.push({
          art: "ladung", a: a.id, b: b.id, ort: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
          vorher: [qa, qb], nachher: [na, nb], t: this.zeit,
        });
      }
    }

    // Funken: zwischen zwei Kugeln mit großer Spannung schlägt die Luft durch.
    const kugeln = this.elektro.traeger.filter(t => t.art === "ladung");
    for (let i = 0; i < kugeln.length; i++) {
      for (let j = i + 1; j < kugeln.length; j++) {
        const a = kugeln[i], b = kugeln[j];
        const qa = q(a.id), qb = q(b.id);
        if (qa === 0 && qb === 0) continue;
        const pa = lage(a.id), pb = lage(b.id);
        const f = pruefeFunken({ pos: pa, r: radiusLadung(a), q: qa }, { pos: pb, r: radiusLadung(b), q: qb });
        if (!f) continue;
        this.setzeTeilWert(a.id, { ladung: f.nachher[0] });
        this.setzeTeilWert(b.id, { ladung: f.nachher[1] });
        this.funkenJetzt.push({ a: a.id, b: b.id, t: this.zeit });
        this.ereignisse.push({
          art: "funke", a: a.id, b: b.id, ort: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
          vorher: [qa, qb], nachher: f.nachher, u: f.u, spalt: f.spalt, e: f.e, energie: f.energie, t: this.zeit,
        });
      }
    }
    this.funkenJetzt = this.funkenJetzt.filter(f => this.zeit - f.t < 0.4);

    // Erden: das Potential des Elektroskops wird null, also bleibt q_eigen = −C·V_außen.
    for (const e of this.elektro.alleElektroskope) {
      if ((this.teilWert(e.id, "geerdet") ?? 0) < 0.5) continue;
      const quellen = this.elektro.quellen(lage, q);
      const v = this.elektro.aeusseresPotential(quellen, e, lage);
      this.setzeTeilWert(e.id, { ladung: (-kapazitaet(R_ELEKTROSKOP) * v) / NC });
    }

    const quellen = this.elektro.quellen(lage, q);
    for (const e of this.elektro.alleElektroskope) {
      const spannung = this.elektro.spannung(quellen, e, lage, q(e.id));
      const qBlatt = kapazitaet(R_ELEKTROSKOP) * spannung;
      this.elektroskopZustand.set(e.id, { spannung, qBlatt, ausschlag: blattwinkel(qBlatt) });
    }

    this.elektroWirkung = this.elektro.kraefte(lage, q);
    for (const [id, w] of this.elektroWirkung) {
      const koerper = this.koerper.get(id);
      if (koerper) b2.b2Body_ApplyForceToCenter(koerper, vec(w.f), true);
    }
  }

  /**
   * Reiben: ein Tuch gleitet an einem Stab entlang (Berührung im Löser, dazu das Tempo gegen den
   * Stab entlang seiner Achse). Je Meter Reibweg trennt sich Ladung nach der Spannungsreihe.
   */
  private reibe(q: (id: string) => number) {
    const staebe = this.aufbau.teile.filter(t => t.art === "reibstab");
    if (!staebe.length) return;
    for (const stab of staebe) {
      const koerper = this.koerper.get(stab.id);
      if (!koerper) continue;
      const n = b2.b2Body_GetContactData(koerper, this.kontaktPuffer, this.kontaktPuffer.length);
      const achse = this.magnetLage(stab.id).winkel;
      const ax = Math.cos(achse), ay = Math.sin(achse);
      const vs = this.tempo.get(stab.id) ?? { vx: 0, vy: 0 };
      const gesehen = new Set<string>();
      for (let i = 0; i < n; i++) {
        const a = b2.b2Body_GetUserData(b2.b2Shape_GetBody(this.kontaktPuffer[i].shapeIdA)) as string;
        const b = b2.b2Body_GetUserData(b2.b2Shape_GetBody(this.kontaktPuffer[i].shapeIdB)) as string;
        const anderes = a === stab.id ? b : a;
        if (gesehen.has(anderes)) continue;
        gesehen.add(anderes);
        const tuch = this.aufbau.teile.find(t => t.id === anderes && t.art === "reibtuch");
        if (!tuch) continue;
        const vt = this.tempo.get(tuch.id) ?? { vx: 0, vy: 0 };
        const gleiten = Math.abs((vt.vx - vs.vx) * ax + (vt.vy - vs.vy) * ay);
        const alt = this.reibZustand.get(stab.id);
        const weg = alt && alt.tuch === tuch.id ? alt.weg : 0;
        if (gleiten < MIN_GLEITEN) {
          if (!alt || alt.tuch !== tuch.id) this.reibZustand.set(stab.id, { tuch: tuch.id, weg: 0, anteil: 0, qMax: 0, stufen: 0 });
          continue;
        }
        const r = trenne(stab, tuch, q(stab.id), q(tuch.id), gleiten * TAKT);
        if (r.qA !== q(stab.id)) {
          this.setzeTeilWert(stab.id, { ladung: r.qA });
          this.setzeTeilWert(tuch.id, { ladung: r.qB });
        }
        this.reibZustand.set(stab.id, { tuch: tuch.id, weg: weg + gleiten * TAKT, anteil: r.anteil, qMax: r.qMax, stufen: r.stufen });
      }
    }
  }

  /**
   * Aufladen durch Berühren: Legt man einen geladenen Isolierstab an einen Leiter (Kugel, Elektroskop), geht ein
   * Teil der Ladung hinüber — nur ein Teil, denn ein Isolator gibt Ladung nur an der berührten Stelle ab. Das Modell
   * gleicht wie bei zwei Leitern aus (Ladung im Verhältnis der Kapazitäten), aber mit der Wirksamkeit 25 % und
   * der Zeitkonstante 0,5 s. Wer den Stab wegnimmt, lässt die Ladung auf dem Leiter zurück.
   */
  private beruehreLeiter(q: (id: string) => number) {
    for (const stab of this.aufbau.teile.filter(t => t.art === "reibstab")) {
      const koerper = this.koerper.get(stab.id);
      if (!koerper) continue;
      const n = b2.b2Body_GetContactData(koerper, this.kontaktPuffer, this.kontaktPuffer.length);
      const gesehen = new Set<string>();
      for (let i = 0; i < n; i++) {
        const a = b2.b2Body_GetUserData(b2.b2Shape_GetBody(this.kontaktPuffer[i].shapeIdA)) as string;
        const b = b2.b2Body_GetUserData(b2.b2Shape_GetBody(this.kontaktPuffer[i].shapeIdB)) as string;
        const anderes = a === stab.id ? b : a;
        if (gesehen.has(anderes)) continue;
        gesehen.add(anderes);
        const leiter = this.aufbau.teile.find(t => t.id === anderes && (t.art === "ladung" || t.art === "elektroskop"));
        if (!leiter) continue;
        const qs = q(stab.id), ql = q(leiter.id);
        const cs = kapazitaet(0.12), cl = kapazitaet(radiusLadung(leiter));
        const ziel = ((qs + ql) * cl) / (cs + cl);
        const d = (ziel - ql) * 0.25 * (1 - Math.exp(-TAKT / 0.5));
        if (Math.abs(d) < 1e-9) continue;
        this.setzeTeilWert(leiter.id, { ladung: ql + d });
        this.setzeTeilWert(stab.id, { ladung: qs - d });
        const alt = this.beruehrZustand.get(leiter.id);
        this.beruehrZustand.set(leiter.id, { von: stab.id, menge: (alt?.von === stab.id ? alt.menge : 0) + d });
      }
    }
  }

  /** Was ein Leiter durch Berühren mit einem geladenen Stab bekommen hat. */
  beruehrAufladung(leiter: string) { return this.beruehrZustand.get(leiter); }

  /** Der Stand der Reibung am Stab: Partner, Reibweg in m, Füllstand der Trennung (0–1), Grenzladung in nC, Stufen der Spannungsreihe. */
  reibung(stab: string) {
    const z = this.reibZustand.get(stab);
    if (!z) return undefined;
    const partner = this.aufbau.teile.find(t => t.id === z.tuch);
    const s = this.aufbau.teile.find(t => t.id === stab);
    return partner && s ? { ...z, stabStoff: reibStoff(s).name, tuchStoff: reibStoff(partner).name } : undefined;
  }

  /** Die Funken der letzten 0,4 s: Anfang, Ende (Lage der Kugeln) und Alter in s. */
  funken(): { von: Punkt; nach: Punkt; alter: number }[] {
    return this.funkenJetzt.map(f => ({ von: this.magnetLage(f.a).pos, nach: this.magnetLage(f.b).pos, alter: this.zeit - f.t }));
  }

  /** Die Ladung eines Teils in nC (Bedienwert). */
  ladung(id: string): number { return this.teilWert(id, "ladung") ?? 0; }
  /** Die elektrische Kraft auf ein Teil: Gesamt und davon Coulomb, in Newton. */
  elektroKraft(id: string): { gesamt: number; coulomb: number } {
    const w = this.elektroWirkung.get(id);
    return w ? { gesamt: Math.hypot(w.f.x, w.f.y), coulomb: Math.hypot(w.coulomb.x, w.coulomb.y) } : { gesamt: 0, coulomb: 0 };
  }
  /** Das Elektroskop: Spannung gegen die Umgebung, Ladung auf den Blättchen, Ausschlag eines Blättchens in rad. */
  elektroskop(id: string) { return this.elektroskopZustand.get(id); }

  /** Der Carnot-Kreisprozess: Zustand, Bahn im p-V-Diagramm, Energiebuchführung. */
  carnot(id: string) { return this.carnots.carnot(id); }

  /** Echo und Doppler: was ein Ohr gehört hat, die Wellenberge einer Sirene, wie schnell sie fährt. */
  empfang(id: string) { return this.echos.empfang(id); }
  schallwellen(id: string) { return this.echos.wellen(id); }
  quelltempo(id: string) { return this.echos.quelltempo(id); }

  /** Das Bild und die Zahlen eines Oszilloskops. */
  oszi(id: string) { return this.oszis.oszi(id); }

  /** Die Wellenwanne: das Feld der Auslenkung, die Intensität, Wände und Wellengeschwindigkeit. */
  wanne(id: string) { return this.wannen.wanne(id); }

  /** Das Wellenseil: Auslenkung je Punkt, Hüllkurve, Wellengeschwindigkeit, Knoten. */
  seil(id: string) { return this.seilWellen.seil(id); }

  /** Schwingungsenergie eines Wellenseils in J. */
  seilEnergie(id: string): number {
    return this.seilWellen.energie(id, this.teilWert(id, "spannung") ?? 0.2, this.teilWert(id, "belag") ?? 0.05, TAKT);
  }

  /** Das Gas im Zylinder: Kolbenhöhe, Druck, Volumen, Temperatur, Stoffmenge, Arbeit. */
  gas(id: string) { return this.gasWelt.gas(id); }

  /** Schall: abgegebene Leistung (W), Schwingungsenergie (J), was ein Mikrofon hört, wodurch eine Gabel klingt. */
  schallLeistung(id: string): number { return this.schall.leistung(id); }
  schwingungsenergie(id: string): number { return this.schall.schwingung(id); }
  hoert(id: string) { return this.schall.hoert(id); }
  gabelAnregung(id: string) { return this.schall.anregung(id); }

  /** Das Präparat: Kerne übrig, Kerne zu Beginn, Zerfälle bisher. */
  praeparat(id: string) { return this.radioaktiv.praeparat(id); }
  /** Das Zählrohr: Zählstand und Impulse in der letzten Sekunde. */
  zaehlrohr(id: string) { return this.radioaktiv.zaehlrohr(id); }
  /** Aktivität eines Präparats in Bq (1/s). */
  aktivitaet(id: string): number { return this.radioaktiv.aktivitaet(id); }

  /** Fluss und Induktionsspannung einer Spule im letzten Takt. */
  induktion(spule: string): { fluss: number; emk: number } {
    return { fluss: this.magnetFluss.get(spule) ?? 0, emk: this.magnetEmk.get(spule) ?? 0 };
  }

  /** Die Kraft, die der Magnetismus gerade auf ein Teil ausübt, in Newton. */
  magnetKraft(teil: string): number {
    const k = this.magnetKraefte.get(teil);
    return k ? Math.hypot(k.f.x, k.f.y) : 0;
  }

  /** Ob ein Elko über seine Nennspannung hinaus geladen wurde und durchgeschlagen ist. */
  durchschlag(id: string) { return this.kreis.durchschlag(id); }

  /** Was ein Kondensator gerade speichert: Ladung, Spannung, Energie, Feldstärke. */
  kondensator(id: string): KondensatorBild | undefined { return this.kreis.kondensator(id); }

  /**
   * Ein Kondensator am Wechselstrom: Blindwiderstand X_C = 1/(2π·f·C), die Phase zwischen Strom und
   * Spannung aus cos φ = P / (U_eff · I_eff) und die Effektivwerte über die letzte Periode.
   * Ohne Wechselquelle oder ohne eingeschwungene Werte gibt es nichts.
   */
  kondensatorWechsel(id: string): { f: number; xc: number; phi: number; u: number; i: number } | undefined {
    const k = this.kondensator(id), q = this.wechselquelle, e = this.effektiv(id);
    if (!k || !q || !e || e.i < 1e-12 || e.u < 1e-9) return undefined;
    const f = this.teilWert(q, "frequenz") ?? 1;
    const phi = (Math.acos(Math.min(1, Math.abs(e.p) / (e.u * e.i))) * 180) / Math.PI;
    return { f, xc: 1 / (2 * Math.PI * f * k.c), phi, u: e.u, i: e.i };
  }

  /**
   * Der Schwingkreis aus dem Kondensator und der (einzigen) Spule im Aufbau: die Eigenfrequenz nach
   * Thomson, f₀ = 1/(2π·√(L·C)), und die Güte der Reihenschaltung, Q = √(L/C) / R (R der Spulendraht).
   * Ohne genau eine Spule gibt es keinen eindeutigen Schwingkreis.
   */
  schwingkreis(id: string): { l: number; c: number; r: number; f0: number; guete: number; xl: (f: number) => number } | undefined {
    const k = this.kondensator(id);
    const spulen = this.aufbau.teile.filter(t => t.art === "spule");
    const t = this.aufbau.teile.find(x => x.id === id);
    if (!k || t?.art !== "kondensator" || spulen.length !== 1) return undefined;
    const l = induktivitaet(spulen[0]);
    const r = Math.max(1e-6, this.teilWert(spulen[0].id, "widerstand") ?? 1);
    return { l, c: k.c, r, f0: 1 / (2 * Math.PI * Math.sqrt(l * k.c)), guete: Math.sqrt(l / k.c) / r, xl: f => 2 * Math.PI * f * l };
  }

  /**
   * Ein RC-Glied an der Wechselquelle: Kondensator plus genau ein Widerstand, keine Spule. Die Grenzfrequenz
   * f_g = 1/(2π·R·C) trennt, was durchkommt: Am Kondensator (Tiefpass) bleibt U/U₀ = 1/√(1+(f/f_g)²),
   * am Widerstand (Hochpass) f/f_g / √(1+(f/f_g)²); bei f_g sind beides 71 %, und die Phase beträgt 45°.
   */
  rcGlied(id: string): { r: number; c: number; fg: number; f: number; tief: number; hoch: number } | undefined {
    const k = this.kondensator(id), q = this.wechselquelle;
    const widerstaende = this.aufbau.teile.filter(t => t.art === "widerstand");
    if (!k || !q || widerstaende.length !== 1 || this.aufbau.teile.some(t => t.art === "spule")) return undefined;
    const r = this.teilWert(widerstaende[0].id, "widerstand") ?? 0;
    const f = this.teilWert(q, "frequenz") ?? 1;
    if (r <= 0) return undefined;
    const fg = 1 / (2 * Math.PI * r * k.c), x = f / fg;
    return { r, c: k.c, fg, f, tief: 1 / Math.sqrt(1 + x * x), hoch: x / Math.sqrt(1 + x * x) };
  }

  /** Die Feldlinien aller geladenen Kugeln und Elektroskope, soweit sie in `grenzen` laufen. */
  feldlinien(grenzen: Grenzen): Feldlinie[] {
    if (this.elektro.leer) return [];
    return feldlinien(this.elektro.quellen(id => this.magnetLage(id).pos, id => this.teilWert(id, "ladung") ?? 0), grenzen);
  }

  /** Ob es geladene Körper gibt, deren Feld ein Bild lohnt. */
  get hatLadungen(): boolean {
    return this.elektro.traeger.length > 0;
  }

  /** Das Magnetfeld an einem Punkt der Werkbank, in Tesla — fürs Feldbild. */
  feldBei(p: Punkt): Punkt {
    return gesamtFeld(this.dipoleJetzt, p);
  }

  /** Ob es Magnetisches gibt, das ein Feldbild lohnt. */
  get hatMagnetfeld(): boolean {
    return this.dipoleJetzt.length > 0;
  }

  /** Ob ein Bimetall gerade umgesprungen ist. */
  bimetallSchnappt(id: string): boolean {
    return this.bimetalle.get(id)?.schnappt ?? false;
  }

  /** Die Energie, die jeder Stromzähler bis jetzt gezählt hat, in J. */
  private zaehlerEnergie = new Map<string, number>();

  /**
   * Der Stromzähler: Strom durch ihn mal Klemmenspannung der Batterie. Dazu die Hochrechnung, die man im Alltag braucht:
   * Wie viel kWh und wie viel Geld wären es, liefe das Gerät einen Tag oder ein Jahr lang?
   */
  zaehler(id: string): { p: number; energie: number; kwhTag: number; kostenTag: number; kostenJahr: number; preis: number } | undefined {
    const t = this.aufbau.teile.find(x => x.id === id);
    if (t?.art !== "zaehler") return undefined;
    const quelle = this.aufbau.teile.find(x => x.art === "batterie");
    const u = quelle ? Math.abs(this.kreis.messung(quelle.id).spannung) : 0;
    const p = Math.abs(this.kreis.messung(id).strom) * u;
    const preis = this.teilWert(id, "preis") ?? 0.35;
    const kwhTag = (p * 24) / 1000;
    return { p, energie: this.zaehlerEnergie.get(id) ?? 0, kwhTag, kostenTag: kwhTag * preis, kostenJahr: kwhTag * 365 * preis, preis };
  }

  /** Bucht die Leistungen dieses Takts: wohin die Energie geht, ist das Energiebuch. */
  private buchEnergie() {
    const b = this.bilanz;
    for (const t of this.aufbau.teile) {
      if (t.art === "zaehler") this.zaehlerEnergie.set(t.id, (this.zaehlerEnergie.get(t.id) ?? 0) + (this.zaehler(t.id)?.p ?? 0) * TAKT);
    }
    for (const t of this.aufbau.teile) {
      b.aufgenommen += this.optik.aufgenommen(t.id) * TAKT;
      b.licht += this.lichtleistung(t.id) * TAKT;
      b.waerme += (this.waermequellen.get(t.id) ?? 0) * TAKT;
      if (!istElektrisch(t.art)) continue;
      const p = Math.abs(this.kreis.messung(t.id).leistung);
      // Der Strom der Solarzelle stammt aus dem Licht, das schon unter »aufgenommen« gebucht ist.
      if (t.art === "solarzelle") continue;
      // Eine Spule nimmt auf, was ihr Draht verheizt; was im Feld steckt, kommt beim Abschalten zurück.
      // Ein Kondensator verbraucht nichts: was er aufnimmt, steckt im elektrischen Feld (unten) und kommt zurück.
      if (istKondensator(t.art)) continue;
      if (t.art === "spule") { b.verbraucht += this.kreis.messung(t.id).strom ** 2 * Math.max(1e-6, t.werte.widerstand ?? 1) * TAKT; continue; }
      if (t.art === "batterie" || t.art === "wechselquelle") {
        // Die Klemmenleistung ist, was nach außen geht; der Innenwiderstand
        // verheizt zusätzlich I²·Rᵢ — beides kommt aus der Batterie.
        const verlust = this.kreis.messung(t.id).strom ** 2 * (t.werte.innenwiderstand ?? 0);
        // Mit Vorzeichen: eine Wechselquelle nimmt zeitweise auf, was die Spulen zurückgeben — das zählt negativ.
        const geliefert = t.art === "wechselquelle" ? -this.kreis.messung(t.id).leistung : p;
        b.quelle += (geliefert + verlust) * TAKT;
        b.innen += verlust * TAKT;
      }
      else b.verbraucht += p * TAKT;
    }
    // Was die Spulen im Feld speichern, hat die Quelle geliefert, ohne dass es schon Wärme ist.
    let feld = 0;
    for (const t of this.aufbau.teile) {
      if (t.art === "spule") feld += this.kreis.feld(t.id);
      if (istKondensator(t.art)) feld += this.kreis.kondensator(t.id)?.energie ?? 0;
    }
    b.verbraucht += feld - (b.feld ?? 0);
    b.feld = feld;
  }

  /** Die Energieflüsse seit Beginn des Versuchs. */
  energie(): Bilanz {
    return { ...this.bilanz };
  }

  /** Wie viel Licht eine Leuchte gerade abgibt, in Watt. */
  private lichtleistung(id: string): number {
    const t = this.aufbau.teile.find(x => x.id === id);
    if (!t || !istLeuchte(t.art)) return 0;
    // Bei Wechselstrom mittelt der Glühfaden den Takt: es zählt die mittlere Leistung.
    const p = this.wechselquelle ? this.effektivWerte.lies(id)?.p : undefined;
    const leistung = p !== undefined ? Math.abs(p) : Math.abs(this.kreis.messung(id).leistung);
    return leistung * Math.min(1, Math.max(0, t.werte.wirkungsgrad ?? 0));
  }

  /** Die Kennung der Wechselquelle, wenn es eine gibt. */
  wechselquelleId(): string | null {
    return this.wechselquelle;
  }

  /** Ob im Aufbau eine Wechselspannung läuft. */
  get hatWechselstrom(): boolean {
    return this.wechselquelle !== null;
  }

  /** Effektivwerte eines Bauteils über die letzte Periode der Wechselquelle; ohne Wechselquelle nichts. */
  effektiv(teil: string): Effektiv | undefined {
    return this.wechselquelle ? this.effektivWerte.lies(teil) : undefined;
  }

  /** Was Licht am Beugungsgitter erlebt: je Wellenlänge der Winkel der ersten Ordnung. */
  gitter(id: string): GitterDurchgang[] { return this.optik.gitterDaten(id); }

  /** Was Licht im Prisma erlebt: je Wellenlänge Brechzahl, Einfallswinkel und Ablenkung. */
  prisma(id: string): PrismaDurchgang[] { return this.optik.prisma(id); }

  /** Alle Strahlstücke des Augenblicks — zum Zeichnen. */
  strahlen(): Strahlstueck[] {
    return this.optik.strahlen();
  }

  /** Die Selbstinduktivität einer Spule in H. */
  induktivitaet(spule: string): number {
    const t = this.aufbau.teile.find(x => x.id === spule);
    return t ? induktivitaet(t) : 0;
  }

  /** Die Energie im Magnetfeld einer Spule in J: ½ · I · Φ. */
  feldEnergie(spule: string): number {
    return this.kreis.feld(spule);
  }

  /** Die Gegeninduktivität zweier Spulen in H, mit der der Stromkreis gerade rechnet. */
  gegeninduktivitaet(a: string, b: string): number {
    return this.kreis.gegeninduktivitaet(a, b);
  }

  /**
   * Die Beleuchtungsstärke an einem Fotowiderstand oder einer Solarzelle in lx:
   * der Strahl, der auf sie fällt, geteilt durch ihre Fläche, mal der Lichtausbeute — plus Zusatzlicht.
   */
  beleuchtung(teil: string): number {
    const t = this.aufbau.teile.find(x => x.id === teil);
    if (!t) return 0;
    const flaeche = t.art === "ldr" ? LDR_FLAECHE : (t.werte.flaeche ?? 0.01);
    return beleuchtungsstaerke(this.optik.aufgenommen(teil), flaeche, this.teilWert(teil, "zusatz") ?? 0);
  }

  /** Der Photostrom einer Solarzelle in A. */
  photostromVon(teil: string): number {
    const t = this.aufbau.teile.find(x => x.id === teil);
    if (!t || t.art !== "solarzelle") return 0;
    return photostrom(
      this.optik.aufgenommen(teil), t.werte.flaeche ?? 0.01, this.teilWert(teil, "zusatz") ?? 0,
      Math.max(1, Math.round(t.werte.zellen ?? 1)),
    );
  }

  /** Wie viel Strahlungsleistung ein Teil gerade aufnimmt, in Watt. */
  strahlung(teil: string): number {
    return this.optik.aufgenommen(teil);
  }

  /** Die Temperatur eines Teils in Kelvin. */
  temperatur(teil: string): number {
    return this.gasWelt.gas(teil)?.dampf ? this.gasWelt.gas(teil)!.temperatur : this.waerme.temperatur(teil);
  }

  /** Wie weit ein Teil über der Umgebung liegt, in Kelvin. */
  uebertemperatur(teil: string): number {
    const z = this.gasWelt.gas(teil);
    return z?.dampf ? z.temperatur - 293.15 : this.waerme.uebertemperatur(teil);
  }

  /** Die gespeicherte Wärme eines Teils über der Umgebung, in Joule. */
  waermemenge(teil: string): number {
    return this.waerme.waermemenge(teil);
  }

  /** Wie schnell sich die Welle eines Motors gegen sein Gehäuse dreht, in 1/s. */
  private wellendrehzahl(motor: string): number {
    const welle = this.wellen.get(motor);
    if (!welle) return 0;
    const gehaeuse = this.koerper.get(motor);
    const angetrieben = welle.partner === null ? this.wand : this.koerper.get(welle.partner);
    if (!gehaeuse || !angetrieben) return 0;
    return b2.b2Body_GetAngularVelocity(angetrieben) - b2.b2Body_GetAngularVelocity(gehaeuse);
  }

  /** Was gerade wo an Wärme anfällt, in Watt. */
  private waermequellen = new Map<string, number>();

  /** Was der Stromkreis an einem Bauteil misst. */
  stromMessung(teil: string): Messung {
    return this.kreis.messung(teil);
  }

  /** Der Wert eines Teils im Versuch: bedient, sonst wie aufgebaut. */
  teilWert(teil: string, schluessel: string): number | undefined {
    return this.bedienung.get(teil)?.[schluessel] ?? this.aufbau.teile.find(t => t.id === teil)?.werte[schluessel];
  }

  /** Stellt ein Bedienelement eines Teils im laufenden Versuch um. */
  setzeTeilWert(teil: string, werte: Record<string, number>) {
    this.bedienung.set(teil, { ...(this.bedienung.get(teil) ?? {}), ...werte });
  }

  /**
   * Hängt das Seil einer offenen Winde an den Kranz der Trommel um.
   *
   * Bis hierher zog ein Gelenk zwischen einem festen Punkt im Raum und der
   * Last; jetzt sitzt das Ende auf der Trommel und dreht mit. Das Gelenk lässt
   * sich in Box2D nicht umhängen, also wird es neu gebaut — einmal, und dann
   * nie wieder.
   */
  private hefteAnDenKranz(w: Wickel) {
    const trommel = this.koerper.get(w.trommel);
    const last = this.koerperVon(w.last.teil);
    const alt = this.gelenke.get(w.verbinder);
    w.amKranz = true;
    if (!trommel || !last) return;
    if (alt && b2.b2Joint_IsValid(alt)) b2.b2DestroyJoint(alt);
    this.seilzuege.delete(w.verbinder);

    const v = this.verbinder.get(w.verbinder);
    const d = b2.b2DefaultDistanceJointDef();
    d.bodyIdA = trommel;
    d.localAnchorA = vec({ x: 0, y: w.radius });
    d.localAnchorB = vec(w.last.teil === null ? w.last.punkt : w.last.punkt);
    d.bodyIdB = last;
    // Kurz und straff: die Last hängt am Kranz, nicht mehr an einem Seil.
    d.length = 0.01;
    d.enableSpring = true;
    d.hertz = 0;
    d.enableLimit = true;
    d.minLength = 0;
    d.maxLength = 0.01;
    const neu = b2.b2CreateDistanceJoint(this.id, d);
    this.gelenke.set(w.verbinder, neu);
    if (v) this.verbinder.set(w.verbinder, v);
  }

  /**
   * Was von selbst nachgibt: zu große Kraft, abgelaufene Zeit, gedrehter Arm.
   *
   * Der Winkel ist der des Teils am Anfang des Verbinders, aufsummiert. So
   * löst die Schlinge eines Trebuchets, wenn der Wurfarm weit genug herum ist
   * — und nicht, wenn eine Stoppuhr zufällig passt.
   */
  private pruefeAusloeser() {
    for (const [id, v] of this.verbinder) {
      const grenze = v.werte.bruchkraft ?? 0;
      if (grenze > 0) {
        const kraft = this.kraft(id);
        if (kraft && kraft.betrag > grenze) {
          const ort = this.verbinderOrt(id);
          this.loese(id);
          this.ereignisse.push({ art: "bruch", verbinder: id, kraft: kraft.betrag, ort, t: this.zeit });
          continue;
        }
      }
      const nach = v.werte.loestNach ?? 0;
      if (nach > 0 && this.zeit >= nach) { this.loese(id); continue; }
      const beiWinkel = v.werte.loestBeiWinkel ?? 0;
      if (beiWinkel !== 0 && v.a.teil !== null) {
        const gedreht = (this.umdrehung.get(v.a.teil) ?? 0) - (this.anfangsWinkel.get(v.a.teil) ?? 0);
        if (beiWinkel > 0 ? gedreht >= beiWinkel : gedreht <= beiWinkel) this.loese(id);
      }
    }
  }

  /** Nimmt die Ereignisse seit dem letzten Abholen. */
  holeEreignisse(): Ereignis[] {
    const aus = this.ereignisse;
    this.ereignisse = [];
    return aus;
  }

  get t() {
    return this.zeit;
  }

  zustand(id: string): TeilZustand | undefined {
    const body = this.koerper.get(id);
    if (!body) return undefined;
    const p = b2.b2Body_GetPosition(body);
    const roh = b2.b2Body_GetLinearVelocity(body);
    const v = this.tempo.get(id) ?? { vx: roh.x, vy: roh.y };
    return {
      x: p.x, y: p.y,
      winkel: b2.b2Rot_GetAngle(b2.b2Body_GetRotation(body)),
      vx: v.vx, vy: v.vy,
      omega: b2.b2Body_GetAngularVelocity(body),
      umdrehung: this.umdrehung.get(id) ?? 0,
    };
  }

  /** Alle Teile auf einmal — für die Zeichnung. */
  alle(): Record<string, TeilZustand> {
    const aus: Record<string, TeilZustand> = {};
    for (const id of this.koerper.keys()) aus[id] = this.zustand(id)!;
    return aus;
  }

  /**
   * Die Kraft, die ein Verbinder gerade überträgt, in Newton.
   *
   * Daraus wird der Kraftmesser: eine Feder, die anzeigt, was sie hält. Beim
   * Seil ist es die Seilkraft, bei der Achse die Lagerkraft.
   */
  kraft(verbinderId: string): { betrag: number; x: number; y: number; moment: number } | undefined {
    const zug = this.seilzuege.get(verbinderId);
    if (zug) {
      // Die Richtung ist die des ersten Strangs — dort, wo das Seil anfasst.
      const bahn = zug.bahn();
      const dx = bahn[1].x - bahn[0].x, dy = bahn[1].y - bahn[0].y;
      const l = Math.max(1e-9, Math.hypot(dx, dy));
      return { betrag: zug.zug, x: (zug.zug * dx) / l, y: (zug.zug * dy) / l, moment: 0 };
    }
    const j = this.gelenke.get(verbinderId);
    if (!j || !b2.b2Joint_IsValid(j)) return undefined;
    const f = b2.b2Joint_GetConstraintForce(j);
    return { betrag: Math.hypot(f.x, f.y), x: f.x, y: f.y, moment: b2.b2Joint_GetConstraintTorque(j) };
  }

  /** Das Moment, das der Antrieb einer Achse gerade aufbringt, in N·m — 0, wenn sie keinen hat. */
  antriebsmoment(verbinderId: string): number {
    const j = this.gelenke.get(verbinderId);
    const v = this.verbinder.get(verbinderId);
    if (!j || !v || v.art !== "achse" || (v.werte.motorMoment ?? 0) <= 0 || !b2.b2Joint_IsValid(j)) return 0;
    return b2.b2RevoluteJoint_GetMotorTorque(j);
  }

  /** Wo ein Verbinder gerade sitzt — am Ende a. */
  verbinderOrt(verbinderId: string): Punkt {
    const v = this.verbinder.get(verbinderId);
    if (!v) return { x: 0, y: 0 };
    const body = this.koerperVon(v.a.teil);
    if (!body || v.a.teil === null) return v.a.punkt;
    const p = b2.b2Body_GetWorldPoint(body, vec(v.a.punkt));
    return { x: p.x, y: p.y };
  }

  /** Beide Enden eines Verbinders in der Welt — für Seil und Feder. */
  verbinderEnden(verbinderId: string): [Punkt, Punkt] | undefined {
    const v = this.verbinder.get(verbinderId);
    if (!v) return undefined;
    const ende = (e: Verbinder["a"]) => {
      const body = this.koerperVon(e.teil);
      if (!body || e.teil === null) return e.punkt;
      const p = b2.b2Body_GetWorldPoint(body, vec(e.punkt));
      return { x: p.x, y: p.y };
    };
    return [ende(v.a), ende(v.b)];
  }

  /** Wo ein wickelndes Seil die Trommel verlässt — für die Zeichnung. */
  seilAblauf(verbinderId: string): Punkt | undefined {
    return this.wickel.find(x => x.verbinder === verbinderId)?.ablauf;
  }

  /** Die ganze Bahn eines Seils über Rollen — für die Zeichnung. */
  seilBahn(verbinderId: string): Punkt[] | undefined {
    return this.seilzuege.get(verbinderId)?.bahn();
  }

  /** Die Länge, die ein Seil gerade freigibt — beim Wickeln ändert sie sich. */
  seillaenge(verbinderId: string): number | undefined {
    if (!this.haelt(verbinderId)) return undefined;
    const w = this.wickel.find(x => x.verbinder === verbinderId);
    if (!w) return undefined;
    const gedreht = (this.umdrehung.get(w.trommel) ?? 0) - w.winkel0;
    // Kürzer als der Halbmesser kann es nicht werden: dann liegt die Last an
    // der Trommel an.
    return Math.min(w.laenge0 + 5, Math.max(w.radius, w.laenge0 - w.richtung * w.radius * gedreht));
  }

  /** Ob ein Verbinder noch hält. */
  haelt(verbinderId: string): boolean {
    if (this.seilzuege.has(verbinderId)) return true;
    const j = this.gelenke.get(verbinderId);
    return !!j && b2.b2Joint_IsValid(j);
  }

  /** Löst einen Verbinder — der Auslöser. */
  loese(verbinderId: string) {
    const j = this.gelenke.get(verbinderId);
    if (!this.seilzuege.has(verbinderId) && (!j || !b2.b2Joint_IsValid(j))) return;
    const ort = this.verbinderOrt(verbinderId);
    if (j && b2.b2Joint_IsValid(j)) b2.b2DestroyJoint(j);
    this.seilzuege.delete(verbinderId);
    this.gelenke.delete(verbinderId);
    this.verbinder.delete(verbinderId);
    this.ereignisse.push({ art: "geloest", verbinder: verbinderId, ort, t: this.zeit });
  }

  /** Stellt die Drehzahl eines Achsmotors ein, in rad/s. */
  setzeDrehzahl(verbinderId: string, drehzahl: number) {
    const j = this.gelenke.get(verbinderId);
    if (!j || !b2.b2Joint_IsValid(j)) return;
    b2.b2RevoluteJoint_SetMotorSpeed(j, drehzahl);
  }

  /** Gibt einem Teil ein Tempo — ein Schubs, ein Abschuss. */
  gibTempo(id: string, vx: number, vy: number) {
    const body = this.koerper.get(id);
    if (body) b2.b2Body_SetLinearVelocity(body, new b2.b2Vec2(vx, vy));
  }

  /** Gibt einem Teil Schwung — die Kurbel, mit der man einen Dynamo anwirft. */
  gibDrehung(id: string, omega: number) {
    const body = this.koerper.get(id);
    if (body) b2.b2Body_SetAngularVelocity(body, omega);
  }

  /**
   * Die Hand: ein Federgriff, der das Teil zum Zeiger zieht.
   *
   * Das Teil bleibt dabei ein Körper unter anderen — es schiebt, was im Weg
   * liegt, pendelt am Haken und fliegt beim Loslassen mit Schwung weiter.
   */
  greife(id: string, punkt: Punkt): boolean {
    this.lasse();
    const body = this.koerper.get(id);
    if (!body) return false;
    const d = b2.b2DefaultMouseJointDef();
    d.bodyIdA = this.wand;
    d.bodyIdB = body;
    d.target = vec(punkt);
    d.hertz = 6;
    d.dampingRatio = 0.8;
    d.maxForce = 300 * Math.max(0.01, b2.b2Body_GetMass(body)) * G;
    this.hand = b2.b2CreateMouseJoint(this.id, d);
    return true;
  }

  ziehe(punkt: Punkt) {
    if (this.hand && b2.b2Joint_IsValid(this.hand)) b2.b2MouseJoint_SetTarget(this.hand, vec(punkt));
  }

  lasse() {
    if (this.hand && b2.b2Joint_IsValid(this.hand)) b2.b2DestroyJoint(this.hand);
    this.hand = null;
  }

  /** Masse eines Teils, wie der Löser sie sieht — zum Gegenprüfen. */
  masse(id: string): number {
    const body = this.koerper.get(id);
    return body ? b2.b2Body_GetMass(body) : 0;
  }

  /** Massenträgheitsmoment eines Teils um seinen Schwerpunkt, in kg·m². */
  traegheit(id: string): number {
    const body = this.koerper.get(id);
    return body ? b2.b2Body_GetInertiaTensor(body) : 0;
  }

  /** Gibt den Platz im Löser frei. Danach ist die Welt nicht mehr zu gebrauchen. */
  zerstoere() {
    if (this.zerstoert) return;
    this.lasse();
    b2.b2DestroyWorld(this.id);
    this.zerstoert = true;
  }
}
