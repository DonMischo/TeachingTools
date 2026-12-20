/**
 * Aufgaben mit Zielen und Sternen.
 *
 * Eine Aufgabe sagt, *was passieren soll* — nicht, wie man es baut. Geprüft
 * wird, indem der Aufbau wirklich läuft und der Beobachter (kern/ereignis.ts)
 * mitschreibt: ein Lämpchen leuchtet, wenn das Ereignis »Strom fließt durch
 * Lämpchen« da ist, nicht weil man dasselbe Teil an dieselbe Stelle gesetzt hat.
 *
 * Sterne:
 *   ★   alle Ziele erreicht, und die Regeln eingehalten
 *   ★★  dazu die Bedingungen der zweiten Stufe (sparsam, schnell …)
 *   ★★★ dazu die der dritten (der elegante Weg)
 *
 * Jede Aufgabe bringt ihre Musterlösung mit. Die Tests lassen sie laufen und
 * verlangen drei Sterne — eine Aufgabe, die niemand lösen kann, kommt nicht
 * durch.
 */
import { bauplan, fuegeBauplanEin } from "./kern/bauplan";
import { Beobachter, type EreignisArt, type LaborEreignis } from "./kern/ereignis";
import { neuerAufbau, type Aufbau, type TeilArt } from "./kern/modell";
import { TAKT, Welt } from "./kern/welt";

/** Etwas, das in einem Versuch wahr oder falsch ist. `text` steht in der Checkliste. */
export type Bedingung = { text: string } & (
  /** Ein Ereignis dieser Art ist eingetreten — wenn `teil` steht, an einem Teil dieser Art. */
  | { art: "ereignis"; ereignis: EreignisArt; teil?: TeilArt; titel?: string }
  /** Ein Teil dieser Art ist mindestens `um` Meter höher gekommen, als es lag. */
  | { art: "hoch"; teil: TeilArt; um: number }
  /** Ein Teil dieser Art hat sich mindestens um `um` Radiant gedreht. */
  | { art: "dreht"; teil: TeilArt; um: number }
  /** Mindestens so viele verschiedene Ereignisarten — die Länge der Kette. */
  | { art: "vielfalt"; mindestens: number }
  /** Höchstens so viele Teile (Verbinder zählen nicht). */
  | { art: "teile"; hoechstens: number }
  /** Alle Ziele der ersten Stufe stehen spätestens nach so vielen Sekunden. */
  | { art: "zeit"; hoechstens: number }
  /** Ein Teil dieser Art darf nicht vorkommen. */
  | { art: "ohne"; teil: TeilArt }
  /** Ein Teil dieser Art muss vorkommen. */
  | { art: "mit"; teil: TeilArt }
);

export interface Aufgabe {
  id: string;
  /** Kapitel des Lehrplans (lib/physik/lehrplan.ts), zu dem sie gehört. */
  kapitel: string;
  titel: string;
  icon: string;
  /** Der Auftrag in ein, zwei Sätzen. */
  auftrag: string;
  /** Ein Hinweis, der nichts verrät, aber den Blick lenkt. */
  hinweis: string;
  /** Womit man anfängt: meist ein leerer Tisch, sonst ein halber Aufbau. */
  start: () => Aufbau;
  /** Wie lange der Versuch läuft, in Sekunden. */
  sekunden: number;
  /** Spielregeln: gelten für jeden Stern. */
  regeln: Bedingung[];
  /** Ziele: alle zusammen ergeben den ersten Stern. */
  ziele: Bedingung[];
  stern2: Bedingung[];
  stern3: Bedingung[];
  /** Die Musterlösung — nur für die Tests und für Lehrkräfte. */
  loesung: () => Aufbau;
}

export interface Pruefpunkt {
  text: string;
  ok: boolean;
  stufe: "regel" | "ziel" | "stern2" | "stern3";
}

export interface Pruefung {
  /** 0 bis 3. */
  sterne: number;
  punkte: Pruefpunkt[];
  /** Wann alle Ziele standen, in Sekunden — oder null, wenn nie. */
  erreicht: number | null;
}

/** Was ein Versuch hergab: die Rohdaten, aus denen die Bedingungen lesen. */
interface Lauf {
  aufbau: Aufbau;
  ereignisse: LaborEreignis[];
  /** Größte Höhe über dem Start je Teil. */
  steigt: Map<string, number>;
  /** Größte Drehung gegenüber dem Start je Teil, in Radiant. */
  dreht: Map<string, number>;
}

const artVon = (a: Aufbau, id: string): TeilArt | undefined => a.teile.find(t => t.id === id)?.art;

function lies(b: Bedingung, l: Lauf, erreicht: number | null): boolean {
  switch (b.art) {
    case "ereignis":
      return l.ereignisse.some(e => e.art === b.ereignis && (!b.titel || e.titel.includes(b.titel)) && (!b.teil || artVon(l.aufbau, e.von) === b.teil || (!!e.nach && artVon(l.aufbau, e.nach) === b.teil)));
    case "hoch":
      return l.aufbau.teile.some(t => t.art === b.teil && (l.steigt.get(t.id) ?? 0) >= b.um);
    case "dreht":
      return l.aufbau.teile.some(t => t.art === b.teil && (l.dreht.get(t.id) ?? 0) >= b.um);
    case "vielfalt":
      return new Set(l.ereignisse.map(e => e.art)).size >= b.mindestens;
    case "teile":
      return l.aufbau.teile.length <= b.hoechstens;
    case "zeit":
      return erreicht !== null && erreicht <= b.hoechstens;
    case "ohne":
      return !l.aufbau.teile.some(t => t.art === b.teil);
    case "mit":
      return l.aufbau.teile.some(t => t.art === b.teil);
  }
}

/** Lässt den Aufbau laufen und prüft ihn gegen die Aufgabe. */
export function pruefe(aufgabe: Aufgabe, aufbau: Aufbau): Pruefung {
  const welt = new Welt(aufbau);
  const beo = new Beobachter(aufbau);
  const lauf: Lauf = { aufbau, ereignisse: [], steigt: new Map(), dreht: new Map() };
  const start = new Map(aufbau.teile.map(t => [t.id, t]));

  // Die Ziele werden mitten im Lauf geprüft, damit »nach höchstens 5 s« stimmt.
  let erreicht: number | null = null;
  const ziel = (): boolean => aufgabe.ziele.every(z => lies(z, lauf, null));
  for (let i = 0; i < aufgabe.sekunden / TAKT; i++) {
    welt.schritt();
    const neu = beo.beobachte(welt);
    if (neu.length) lauf.ereignisse.push(...neu);
    for (const t of aufbau.teile) {
      const z = welt.zustand(t.id);
      if (!z) continue;
      const vorher = start.get(t.id) ?? t;
      lauf.steigt.set(t.id, Math.max(lauf.steigt.get(t.id) ?? 0, z.y - vorher.pos.y));
      lauf.dreht.set(t.id, Math.max(lauf.dreht.get(t.id) ?? 0, Math.abs(z.winkel - vorher.winkel)));
    }
    if (erreicht === null && ziel()) erreicht = welt.t;
  }
  // Jede Welt belegt einen von höchstens 32 Plätzen im Löser; ohne Freigeben ginge die Prüfung nach ein paar Versuchen aus.
  welt.zerstoere();

  // Sparsamkeit zählt erst, wenn die Aufgabe gelöst ist: ein leerer Tisch hat
  // »höchstens drei Teile«, aber nichts geschafft.
  const geloest = aufgabe.ziele.every(z => lies(z, lauf, erreicht));
  const punkt = (b: Bedingung, stufe: Pruefpunkt["stufe"]): Pruefpunkt => ({
    text: b.text, stufe, ok: lies(b, lauf, erreicht) && (stufe === "regel" || stufe === "ziel" || geloest),
  });
  const punkte = [
    ...aufgabe.regeln.map(b => punkt(b, "regel")),
    ...aufgabe.ziele.map(b => punkt(b, "ziel")),
    ...aufgabe.stern2.map(b => punkt(b, "stern2")),
    ...aufgabe.stern3.map(b => punkt(b, "stern3")),
  ];
  const alle = (stufe: Pruefpunkt["stufe"]) => punkte.filter(p => p.stufe === stufe).every(p => p.ok);
  let sterne = 0;
  if (alle("regel") && alle("ziel")) {
    sterne = 1;
    if (alle("stern2")) { sterne = 2; if (alle("stern3")) sterne = 3; }
  }
  return { sterne, punkte, erreicht };
}

// ── Die Aufgaben ──────────────────────────────────────────────────────────────

const leer = (): Aufbau => neuerAufbau();
const plan = (id: string): Aufbau => bauplan(id)!.aufbau;

/** Ein Bauplan, der sich dreht und deshalb in der Luft hängen muss, nicht am Boden. */
const hochgehaengt = (id: string): Aufbau => fuegeBauplanEin(neuerAufbau(), bauplan(id)!, { x: 0, y: 2 }).aufbau;

/** Ein Bauplan mit einem anderen Wert an allen Teilen einer Art. */
const mitWert = (a: Aufbau, art: TeilArt, werte: Record<string, number>): Aufbau => ({
  ...a,
  teile: a.teile.map(t => t.art === art ? { ...t, werte: { ...t.werte, ...werte } } : t),
});

export const AUFGABEN: Aufgabe[] = [
  {
    id: "licht-an",
    kapitel: "nut-strom",
    titel: "Licht an",
    icon: "💡",
    auftrag: "Bring ein Lämpchen zum Leuchten. Der Tisch ist leer; nimm eine Batterie, einen Schalter und ein Lämpchen.",
    hinweis: "Der Strom braucht einen geschlossenen Weg: von der Batterie durch alles hindurch und wieder zurück.",
    start: leer,
    sekunden: 3,
    regeln: [],
    ziele: [{ text: "Strom fließt durch das Lämpchen", art: "ereignis", ereignis: "strom", teil: "lampe" }],
    stern2: [{ text: "Höchstens drei Teile", art: "teile", hoechstens: 3 }],
    stern3: [{ text: "Schon nach einer halben Sekunde", art: "zeit", hoechstens: 0.5 }],
    loesung: () => plan("stromkreis"),
  },
  {
    id: "glocke-laeuten",
    kapitel: "schwingung",
    titel: "Läute die Glocke",
    icon: "🔔",
    auftrag: "Bring eine Glocke zum Klingen — aber ohne sie mit der Hand anzufassen. Baue eine Kette, die es für dich tut.",
    hinweis: "Eine Kugel, die ein Brett kippt, kann einen Schalter drücken. Ein Strahler kann etwas erhitzen. Ein Bimetall biegt sich bei Wärme.",
    start: leer,
    sekunden: 10,
    regeln: [],
    ziele: [{ text: "Die Glocke klingt", art: "ereignis", ereignis: "schwingung", teil: "glocke" }],
    stern2: [{ text: "Mindestens vier verschiedene Ereignisarten in der Kette", art: "vielfalt", mindestens: 4 }],
    stern3: [{ text: "Mindestens sechs verschiedene Ereignisarten in der Kette", art: "vielfalt", mindestens: 6 }],
    loesung: () => plan("kettenreaktion"),
  },
  {
    id: "strom-ohne-batterie",
    kapitel: "induktion",
    titel: "Strom ohne Batterie",
    icon: "🌀",
    auftrag: "Lass Strom durch einen Widerstand fließen — ohne Batterie. Der Tisch ist leer; nimm einen Magneten, eine Spule und einen Widerstand.",
    hinweis: "Nicht der Magnet allein macht Spannung, sondern seine Bewegung relativ zur Spule: U = −N · ΔΦ/Δt.",
    start: leer,
    sekunden: 8,
    regeln: [
      { text: "Keine Batterie", art: "ohne", teil: "batterie" },
      { text: "Keine Wechselspannungsquelle", art: "ohne", teil: "wechselquelle" },
    ],
    ziele: [
      { text: "In der Spule entsteht eine Induktionsspannung", art: "ereignis", ereignis: "induktion", teil: "spule" },
      { text: "Strom fließt durch den Widerstand", art: "ereignis", ereignis: "strom", teil: "widerstand" },
    ],
    stern2: [{ text: "Nach höchstens drei Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Der Magnet wird dabei gebremst: auch ein Magnetereignis (Lenz)", art: "ereignis", ereignis: "magnet", teil: "magnet" }],
    loesung: () => plan("induktion"),
  },
  {
    id: "elektromagnet-hebt",
    kapitel: "magnetismus",
    titel: "Stahl in der Schwebe",
    icon: "🧲",
    auftrag: "Hebe eine Stahlkugel mit einem Elektromagneten vom Sockel ab. Strom an — Kugel hoch.",
    hinweis: "Eine Spule allein ist schwach. Mit Eisenkern wird sie viel stärker.",
    start: leer,
    sekunden: 3,
    regeln: [],
    ziele: [{ text: "Die Kugel steigt mindestens 1 cm", art: "hoch", teil: "kugel", um: 0.01 }],
    stern2: [{ text: "Nach höchstens einer Sekunde", art: "zeit", hoechstens: 1 }],
    stern3: [{ text: "Höchstens sechs Teile", art: "teile", hoechstens: 6 }],
    loesung: () => mitWert(plan("elektromagnet"), "schalter", { geschlossen: 1 }),
  },
  {
    id: "zerfaelle-zaehlen",
    kapitel: "kern",
    titel: "Zähle die Zerfälle",
    icon: "☢️",
    auftrag: "Stelle ein Präparat und ein Zählrohr so auf, dass das Zählrohr Zerfälle zählt. Warte, bis die Hälfte der Kerne zerfallen ist.",
    hinweis: "Die Strahlung fliegt in alle Richtungen — je näher das Zählrohr, desto mehr trifft es. α kommt nur wenige Zentimeter weit.",
    start: leer,
    sekunden: 12,
    regeln: [],
    ziele: [{ text: "Das Zählrohr zählt Impulse", art: "ereignis", ereignis: "zerfall", teil: "zaehlrohr" }],
    stern2: [{ text: "Die Hälfte der Kerne ist zerfallen (Halbwertszeit erreicht)", art: "ereignis", ereignis: "zerfall", teil: "praeparat" }],
    stern3: [{ text: "Mit höchstens zwei Teilen", art: "teile", hoechstens: 2 }],
    loesung: () => plan("zaehlrohr"),
  },
  {
    id: "gas-hebt",
    kapitel: "waerme",
    titel: "Wärme hebt den Kolben",
    icon: "🧯",
    auftrag: "Heize ein Gas im Zylinder, bis sein Kolben um einen Zentimeter gestiegen ist.",
    hinweis: "Das Gas hat die Temperatur des Zylinders. Mehr Heizleistung macht es schneller warm — und V wächst mit T.",
    start: leer,
    sekunden: 40,
    regeln: [],
    ziele: [{ text: "Das Gas dehnt sich aus", art: "ereignis", ereignis: "druck", teil: "gaszylinder" }],
    stern2: [{ text: "Schon nach 30 Sekunden", art: "zeit", hoechstens: 30 }],
    stern3: [{ text: "Schon nach 20 Sekunden", art: "zeit", hoechstens: 20 }],
    loesung: () => plan("gaskolben"),
  },
  {
    id: "trafo-lampe",
    kapitel: "induktion",
    titel: "Strom über den Trafo",
    icon: "🔌",
    auftrag: "Bring ein Lämpchen mit Wechselspannung zum Leuchten — aber nur über zwei Spulen, ohne dass sie mit der Quelle verbunden ist.",
    hinweis: "Zwei Spulen auf demselben Eisenjoch sind ein Transformator. Das Joch wählst du an der Spule: gleiche Nummer, gleicher Ring. Gleichstrom überträgt er nicht.",
    start: leer,
    sekunden: 8,
    regeln: [],
    ziele: [{ text: "Strom fließt durch das Lämpchen", art: "ereignis", ereignis: "strom", teil: "lampe" }],
    stern2: [{ text: "Das Labor meldet den Transformator (zwei gekoppelte Spulen)", art: "ereignis", ereignis: "induktion", teil: "spule" }],
    stern3: [{ text: "Höchstens fünf Teile", art: "teile", hoechstens: 5 }],
    loesung: () => plan("trafo"),
  },
  {
    id: "dynamo-lampe",
    kapitel: "induktion",
    titel: "Strom aus Bewegung",
    icon: "🚲",
    auftrag: "Lass ein Lämpchen leuchten, ohne Batterie und ohne Wechselspannungsquelle — nur mit einem kreisenden Magneten und einer Spule.",
    hinweis: "Die Spule sieht, wie der Magnet vorbeizieht, und erzeugt U = −N · ΔΦ/Δt. Der Magnet muss sich bewegen; eine Scheibe mit Antrieb lässt ihn kreisen. Aber nimm Holz: Stahl zieht der Magnet an.",
    start: leer,
    sekunden: 8,
    regeln: [
      { text: "Keine Batterie", art: "ohne", teil: "batterie" },
      { text: "Keine Wechselspannungsquelle", art: "ohne", teil: "wechselquelle" },
    ],
    ziele: [{ text: "Strom fließt durch das Lämpchen", art: "ereignis", ereignis: "strom", teil: "lampe" }],
    stern2: [{ text: "In der Spule entsteht eine Induktionsspannung", art: "ereignis", ereignis: "induktion", teil: "spule" }],
    stern3: [{ text: "Höchstens sieben Teile", art: "teile", hoechstens: 7 }],
    loesung: () => plan("dynamo"),
  },
  {
    id: "solar-lampe",
    kapitel: "halbleiter",
    titel: "Licht macht Strom",
    icon: "☀️",
    auftrag: "Lass ein Lämpchen mit dem Strom einer Solarzelle leuchten.",
    hinweis: "Die Solarzelle braucht Licht: dreh im Versuch das Zusatzlicht auf, oder stell einen Strahler vor sie. Der Pluspol ist der rechte Anschluss.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Strom fließt durch das Lämpchen", art: "ereignis", ereignis: "strom", teil: "lampe" }],
    stern2: [{ text: "Höchstens drei Teile", art: "teile", hoechstens: 3 }],
    stern3: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    loesung: () => plan("solarlampe"),
  },
  {
    id: "ldr-schaltet",
    kapitel: "halbleiter",
    titel: "Schalte mit Licht",
    icon: "🌗",
    auftrag: "Bau eine Schaltung, in der eine LED nur bei Licht leuchtet — mit einem Fotowiderstand.",
    hinweis: "Der LDR sperrt im Dunkeln (Megaohm) und leitet bei Licht (Hundert Ohm). Schalte ihn in Reihe mit der LED und einem Vorwiderstand. Das Licht stellst du im Versuch ein.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Strom fließt durch die LED", art: "ereignis", ereignis: "strom", teil: "led" }],
    stern2: [{ text: "Der Fotowiderstand meldet Licht", art: "ereignis", ereignis: "licht", teil: "ldr" }],
    stern3: [{ text: "Höchstens vier Teile", art: "teile", hoechstens: 4 }],
    loesung: () => mitWert(plan("ldr-licht"), "ldr", { zusatz: 3000 }),
  },
  {
    id: "stehende-welle",
    kapitel: "schwingung",
    titel: "Lass die Welle stehen",
    icon: "〰️",
    auftrag: "Bring ein Seil dazu, eine stehende Welle mit festen Knoten zu bilden.",
    hinweis: "Das Seil hat zwei feste Enden. Eine Welle passt hinein, wenn die Länge ein Vielfaches der halben Wellenlänge ist: f = n · c / 2L.",
    start: leer,
    sekunden: 15,
    regeln: [],
    ziele: [{ text: "Eine stehende Welle steht", art: "ereignis", ereignis: "schwingung", teil: "wellenseil" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Schon nach 5 Sekunden", art: "zeit", hoechstens: 5 }],
    loesung: () => plan("wellenseil"),
  },
  {
    id: "wanne-beugung",
    kapitel: "schwingung",
    titel: "Welle um die Ecke",
    icon: "🌊",
    auftrag: "Zeig mit der Wellenwanne, dass Wasserwellen sich hinter einem Spalt ausbreiten, statt nur geradeaus zu laufen.",
    hinweis: "Ebene Wellen brauchen den Linienerreger. Dahinter muss eine Wand mit einem Spalt stehen. Je enger der Spalt im Vergleich zur Wellenlänge, desto breiter der Fächer.",
    start: leer,
    sekunden: 12,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Beugung am Spalt", art: "ereignis", ereignis: "schwingung", teil: "wellenwanne", titel: "Beugung" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Nur die Wanne, sonst nichts", art: "teile", hoechstens: 1 }],
    loesung: () => plan("wanne-spalt"),
  },
  {
    id: "wanne-interferenz",
    kapitel: "schwingung",
    titel: "Wellen löschen sich aus",
    icon: "🌊",
    auftrag: "Lass zwei Wellen in der Wanne so zusammentreffen, dass es Linien gibt, auf denen sie sich verstärken, und andere, auf denen sie sich auslöschen.",
    hinweis: "Zwei Erreger im Gleichtakt oder ein Doppelspalt: Wo der Gangunterschied ein Vielfaches von λ ist, verstärken sie sich, bei einem halben mehr löschen sie sich aus.",
    start: leer,
    sekunden: 12,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Interferenz", art: "ereignis", ereignis: "schwingung", teil: "wellenwanne", titel: "Interferenz" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Nur die Wanne, sonst nichts", art: "teile", hoechstens: 1 }],
    loesung: () => plan("wanne-zwei"),
  },
  {
    id: "wanne-brechung",
    kapitel: "schwingung",
    titel: "Wellen knicken ab",
    icon: "🌊",
    auftrag: "Bring Wasserwellen dazu, an einer schrägen Grenze zum Flachwasser abzuknicken.",
    hinweis: "Im flachen Wasser ist c kleiner, also auch λ (die Frequenz bleibt). Triffst die Welle die Grenze schräg, knickt sie zum Lot hin: sin α / sin β = c₁ / c₂.",
    start: leer,
    sekunden: 12,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Brechung", art: "ereignis", ereignis: "schwingung", teil: "wellenwanne", titel: "Brechung" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Nur die Wanne, sonst nichts", art: "teile", hoechstens: 1 }],
    loesung: () => plan("wanne-brechung"),
  },
  {
    id: "oszi-messen",
    kapitel: "induktion",
    titel: "Wechselspannung ablesen",
    icon: "📺",
    auftrag: "Bring ein Oszilloskop dazu, die Frequenz und den Spitzenwert einer Wechselspannung zu messen.",
    hinweis: "Das Oszilloskop misst die Spannung zwischen seinen zwei Anschlüssen — es hängt parallel zu dem, was du messen willst. Es braucht eine Spannung, die schwingt.",
    start: leer,
    sekunden: 10,
    regeln: [],
    ziele: [{ text: "Das Labor meldet: Schwingung vermessen", art: "ereignis", ereignis: "schwingung", teil: "oszilloskop", titel: "Schwingung vermessen" }],
    stern2: [{ text: "Schon nach 6 Sekunden", art: "zeit", hoechstens: 6 }],
    stern3: [{ text: "Höchstens drei Teile", art: "teile", hoechstens: 3 }],
    loesung: () => plan("oszi"),
  },
  {
    id: "oszi-phase",
    kapitel: "induktion",
    titel: "Strom und Spannung laufen auseinander",
    icon: "📺",
    auftrag: "Miss mit zwei Kanälen die Phasenverschiebung zwischen dem Strom und der Spannung an einer Spule.",
    hinweis: "Ein Widerstand in Reihe zeigt den Strom (U = R · I), der Tastkopf liegt an der Spule. Eine Spule bremst Stromänderungen: die Spannung eilt dem Strom voraus.",
    start: leer,
    sekunden: 16,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Phasenverschiebung", art: "ereignis", ereignis: "schwingung", teil: "oszilloskop", titel: "Phasenverschiebung" }],
    stern2: [{ text: "Schon nach 10 Sekunden", art: "zeit", hoechstens: 10 }],
    stern3: [{ text: "Höchstens fünf Teile", art: "teile", hoechstens: 5 }],
    loesung: () => plan("oszi-phase"),
  },
  {
    id: "schatten-werfen",
    kapitel: "nut-licht",
    titel: "Einen Schatten werfen",
    icon: "🔦",
    auftrag: "Stell eine Lampe, einen Klotz und einen Schirm so auf, dass der Klotz einen Schatten auf den Schirm wirft.",
    hinweis: "Licht läuft geradeaus. Was im Weg steht, fängt es ab: hinter dem Klotz bleibt der Schirm dunkel. Die Lampe braucht Strom (Batterie, Schalter) und einen Öffnungswinkel, damit sie einen Fächer sendet.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [
      { text: "Das Licht trifft den Klotz", art: "ereignis", ereignis: "licht", teil: "klotz" },
      { text: "Das Licht trifft den Schirm", art: "ereignis", ereignis: "licht", teil: "brett" },
    ],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens sechs Teilen", art: "teile", hoechstens: 6 }],
    loesung: () => hochgehaengt("schatten"),
  },
  {
    id: "kugel-stoesst",
    kapitel: "nut-bewegen",
    titel: "Kugel stößt Klotz an",
    icon: "📐",
    auftrag: "Lass eine Kugel eine schiefe Ebene hinabrollen und gegen einen Klotz stoßen.",
    hinweis: "Die Kugel braucht ein geneigtes Brett (dreh es mit R) und unten Platz zum Auslaufen. Je steiler und höher, desto schneller wird sie.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Die Kugel trifft den Klotz", art: "ereignis", ereignis: "stoss", teil: "klotz", titel: "trifft Klotz" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Mit höchstens vier Teilen", art: "teile", hoechstens: 4 }],
    loesung: () => hochgehaengt("rampe"),
  },
  {
    id: "stromkosten",
    kapitel: "energie-alltag",
    titel: "Was kostet der Strom?",
    icon: "🔢",
    auftrag: "Schalte einen Stromzähler in die Zuleitung eines Lämpchens und lass das Labor die Kosten für einen Tag ausrechnen.",
    hinweis: "Der Zähler gehört in die Leitung, durch die der ganze Strom fließt (wie das Amperemeter). Er kennt die Spannung der Batterie.",
    start: leer,
    sekunden: 5,
    regeln: [],
    ziele: [{ text: "Der Zähler rechnet auf Tag und Jahr hoch", art: "ereignis", ereignis: "strom", teil: "zaehler", titel: "kWh am Tag" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Mit höchstens vier Teilen", art: "teile", hoechstens: 4 }],
    loesung: () => hochgehaengt("zaehler-alltag"),
  },
  {
    id: "temperatur-messen",
    kapitel: "waerme",
    titel: "Temperatur messen",
    icon: "🌡️",
    auftrag: "Heize einen Widerstand mit Strom und lies seine Temperatur an einem Thermometer ab, das an ihm hängt.",
    hinweis: "Ein Thermometer zeigt seine eigene Temperatur: schraub es an den Widerstand, damit die Wärme hinüberläuft. Eine Batterie mit 12 V und ein Widerstand von 8 Ω heizen mit 18 W.",
    start: leer,
    sekunden: 40,
    regeln: [],
    ziele: [
      { text: "Der Widerstand wird warm", art: "ereignis", ereignis: "waerme", teil: "widerstand" },
      { text: "Ein Thermometer ist im Aufbau", art: "mit", teil: "thermometer" },
    ],
    stern2: [{ text: "Schon nach 30 Sekunden", art: "zeit", hoechstens: 30 }],
    stern3: [{ text: "Mit höchstens vier Teilen", art: "teile", hoechstens: 4 }],
    loesung: () => hochgehaengt("thermometer-heizen"),
  },
  {
    id: "messen-uli",
    kapitel: "strom",
    titel: "Spannung und Strom messen",
    icon: "Ⓥ",
    auftrag: "Bring ein Lämpchen zum Leuchten und miss Strom und Spannung daran: das Amperemeter in Reihe, das Voltmeter parallel zum Lämpchen.",
    hinweis: "Das Amperemeter hat keinen Widerstand und gehört in die Leitung hinein; das Voltmeter hat einen riesigen und gehört neben das Teil, dessen Spannung du wissen willst.",
    start: leer,
    sekunden: 5,
    regeln: [],
    ziele: [
      { text: "Strom fließt durch das Lämpchen", art: "ereignis", ereignis: "strom", teil: "lampe" },
      { text: "Ein Amperemeter ist im Kreis", art: "mit", teil: "amperemeter" },
      { text: "Ein Voltmeter ist im Kreis", art: "mit", teil: "voltmeter" },
    ],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens sechs Teilen", art: "teile", hoechstens: 6 }],
    loesung: () => hochgehaengt("stromkreis-messen"),
  },
  {
    id: "prisma-farben",
    kapitel: "licht",
    titel: "Weißes Licht zerlegen",
    icon: "🌈",
    auftrag: "Schick einen Strahl aus dem Strahler durch ein Prisma, so dass sich das Licht in Farben auffächert. Das Labor soll es melden.",
    hinweis: "Stell am Strahler »Licht: Spektrum« ein und halte einen dünnen Strahl (1 Strahl, schmale Bündelbreite) schräg auf eine Fläche des Prismas. Violett wird stärker abgelenkt als Rot.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [{ text: "Das Prisma zerlegt das Licht in Farben", art: "ereignis", ereignis: "licht", teil: "prisma", titel: "in Farben" }],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens fünf Teilen", art: "teile", hoechstens: 5 }],
    loesung: () => hochgehaengt("prisma-spektrum"),
  },
  {
    id: "glasblock-versatz",
    kapitel: "licht",
    titel: "Den Strahl versetzen",
    icon: "🧊",
    auftrag: "Schick einen Lichtstrahl schräg durch einen Glasblock, so dass er parallel versetzt herauskommt. Das Labor soll es melden.",
    hinweis: "Der Strahl muss schräg auf die Fläche fallen: dreh den Glasblock (zum Beispiel 40°). Bei senkrechtem Einfall geht er ungebrochen und unversetzt durch.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [{ text: "Der Glasblock versetzt den Strahl", art: "ereignis", ereignis: "licht", teil: "glasblock", titel: "versetzt" }],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens fünf Teilen", art: "teile", hoechstens: 5 }],
    loesung: () => hochgehaengt("glasblock"),
  },
  {
    id: "gitter-beugen",
    kapitel: "licht",
    titel: "Licht am Gitter beugen",
    icon: "▤",
    auftrag: "Schick weißes Licht durch ein Beugungsgitter, so dass sich Spektren bilden. Das Labor soll die Rechnung dazu liefern.",
    hinweis: "Strahler auf »Licht: Spektrum« stellen und einen dünnen Strahl senkrecht auf das Gitter richten. Probier verschiedene Strichzahlen: mehr Striche, größerer Winkel.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [{ text: "Das Gitter fächert das Licht in Spektren auf", art: "ereignis", ereignis: "licht", teil: "gitter", titel: "Spektren" }],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens fünf Teilen", art: "teile", hoechstens: 5 }],
    loesung: () => hochgehaengt("gitter-spektrum"),
  },
  {
    id: "prisma-total",
    kapitel: "licht",
    titel: "Licht kommt nicht heraus",
    icon: "🔻",
    auftrag: "Lass Licht in einem Prisma total reflektieren, so dass es die Richtung umkehrt.",
    hinweis: "Ein 90°-Prisma mit der Spitze nach oben und Licht von unten durch die Grundseite: die Schenkel treffen es unter 45°, und das ist mehr als der Grenzwinkel von Glas.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [{ text: "Totalreflexion im Prisma", art: "ereignis", ereignis: "licht", teil: "prisma", titel: "Totalreflexion" }],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens fünf Teilen", art: "teile", hoechstens: 5 }],
    loesung: () => hochgehaengt("prisma-total"),
  },
  {
    id: "blindleistung-kompensieren",
    kapitel: "induktion",
    titel: "Blindleistung kompensieren",
    icon: "🔋",
    auftrag: "Eine Spule am Wechselstrom braucht Blindleistung, und die Quelle liefert viel zu viel Strom. Bring cos φ mit einem Kondensator über 0,9.",
    hinweis: "Schalte den Elko parallel zur Spule (nicht in Reihe). Er soll etwa X_C ≈ (R² + X_L²) / X_L haben: bei 2 Hz sind 4,7 mF passend.",
    start: () => hochgehaengt("leistungsfaktor"),
    sekunden: 8,
    regeln: [],
    ziele: [{ text: "Die Blindleistung ist kompensiert", art: "ereignis", ereignis: "strom", teil: "wechselquelle", titel: "kompensiert" }],
    stern2: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    stern3: [{ text: "Schon nach 5 Sekunden", art: "zeit", hoechstens: 5 }],
    loesung: () => hochgehaengt("kompensation"),
  },
  {
    id: "elko-durchschlag",
    kapitel: "elektrostatik",
    titel: "Einen Elko durchschlagen",
    icon: "💥",
    auftrag: "Lade einen Elko mit Reihenlampe über seine Nennspannung hinaus, bis er durchschlägt und die Lampe leuchtet.",
    hinweis: "Die Nennspannung stellst du am Elko ein. Liegt die Batterie darüber, schlägt das Dielektrikum durch, und der Elko leitet.",
    start: leer,
    sekunden: 5,
    regeln: [],
    ziele: [{ text: "Der Elko schlägt durch", art: "ereignis", ereignis: "ladung", teil: "kondensator", titel: "durchgeschlagen" }],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    loesung: () => plan("elko-durchschlag"),
  },
  {
    id: "beruehren-laden",
    kapitel: "elektrostatik",
    titel: "Elektroskop durch Berühren aufladen",
    icon: "🤝",
    auftrag: "Lade ein Elektroskop auf, indem du einen geladenen Stab an es hältst. Das Labor soll die Aufladung durch Berühren melden.",
    hinweis: "Ein Reibstab mit Ladung (stell sie am Stab ein) liegt am Elektroskop an. Ein Isolator gibt nur an der Berührstelle Ladung ab, also geht nur ein Teil über.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Das Elektroskop wird durch Berühren aufgeladen", art: "ereignis", ereignis: "ladung", teil: "elektroskop", titel: "durch Berühren aufgeladen" }],
    stern2: [{ text: "Schon nach 4 Sekunden", art: "zeit", hoechstens: 4 }],
    stern3: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    loesung: () => hochgehaengt("beruehren-laden"),
  },
  {
    id: "funke-springt",
    kapitel: "elektrostatik",
    titel: "Einen Funken springen lassen",
    icon: "⚡",
    auftrag: "Bringe zwei entgegengesetzt geladene Kugeln so nah zusammen, dass die Luft durchschlägt. Das Labor soll den Funken melden.",
    hinweis: "Die Feldstärke im Luftspalt ist E = U / d. Luft hält etwa 3 MV/m aus, dann wird sie leitend. Eine Kugel mit +200 nC, eine mit −200 nC, die sich frei bewegen kann.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Der Funke springt über", art: "ereignis", ereignis: "ladung", teil: "ladung", titel: "Funke springt über" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    loesung: () => hochgehaengt("funkenstrecke"),
  },
  {
    id: "reiben-laden",
    kapitel: "elektrostatik",
    titel: "Ladung durch Reiben",
    icon: "🪄",
    auftrag: "Lade einen Glasstab durch Reiben mit einem Seidentuch auf. Das Tuch soll dabei von selbst am Stab entlanggleiten.",
    hinweis: "Stab und Tuch aus verschiedenen Stoffen, Tuch auf dem schrägen Stab. Wer ruht, lädt sich nicht auf: erst das Gleiten trennt Ladung. Stell Glas (Stab) und Seide (Tuch) ein.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Ladungstrennung durch Reiben", art: "ereignis", ereignis: "ladung", teil: "reibstab", titel: "durch Reiben" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Und das Elektroskop schlägt aus", art: "ereignis", ereignis: "ladung", teil: "elektroskop", titel: "schlägt aus" }],
    loesung: () => hochgehaengt("reiben-rutsche"),
  },
  {
    id: "reiben-minus",
    kapitel: "elektrostatik",
    titel: "Ein Stab mit Minus",
    icon: "🧣",
    auftrag: "Lade einen Stab durch Reiben negativ auf. Dafür muss der Stab in der Spannungsreihe unter seinem Tuch stehen.",
    hinweis: "Glas wird an Seide positiv. Hartgummi steht in der Spannungsreihe tiefer, Fell weit oben: Hartgummi nimmt Elektronen vom Fell auf.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Der Stab wird negativ geladen", art: "ereignis", ereignis: "ladung", teil: "reibstab", titel: "Stab negativ" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Mit nur zwei Teilen", art: "teile", hoechstens: 2 }],
    loesung: () => hochgehaengt("reiben-minus"),
  },
  {
    id: "kondensator-xc",
    kapitel: "induktion",
    titel: "Der Kondensator bremst den Wechselstrom",
    icon: "🥫",
    auftrag: "Schalte einen Kondensator an eine Wechselspannung und lass das Labor seinen Blindwiderstand bestimmen. Miss mit zwei Kanälen, wie weit Strom und Spannung auseinanderliegen.",
    hinweis: "Ein Kondensator in Reihe mit einem Widerstand: Kanal 1 am Widerstand zeigt den Strom, der Tastkopf am Kondensator seine Spannung. Der Blindwiderstand ist X_C = 1 / (2π · f · C).",
    start: leer,
    sekunden: 16,
    regeln: [],
    ziele: [{ text: "Das Labor meldet den Blindwiderstand", art: "ereignis", ereignis: "strom", teil: "kondensator", titel: "Blindwiderstand" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Und die Phasenverschiebung gemessen", art: "ereignis", ereignis: "schwingung", teil: "oszilloskop", titel: "Phasenverschiebung" }],
    loesung: () => plan("kondensator-wechsel"),
  },
  {
    id: "hochpass-sperrt",
    kapitel: "induktion",
    titel: "Hochpass: tiefe Töne sperren",
    icon: "📶",
    auftrag: "Baue einen Hochpass aus Kondensator und Widerstand und lass das Labor die Grenzfrequenz bestimmen. Miss die Phase zwischen Quelle und Ausgang.",
    hinweis: "Der Kondensator kommt zuerst, abgegriffen wird am Widerstand: Der Kondensator sperrt tiefe Frequenzen (X_C ist dort groß). Die Grenzfrequenz ist f_g = 1 / (2π · R · C).",
    start: leer,
    sekunden: 16,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Grenzfrequenz", art: "ereignis", ereignis: "schwingung", teil: "kondensator", titel: "Grenzfrequenz" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Und die Phasenverschiebung gemessen", art: "ereignis", ereignis: "schwingung", teil: "oszilloskop", titel: "Phasenverschiebung" }],
    loesung: () => plan("hochpass"),
  },
  {
    id: "tiefpass-45",
    kapitel: "induktion",
    titel: "Ein Tiefpass aus R und C",
    icon: "〰️",
    auftrag: "Baue einen Tiefpass aus Widerstand und Kondensator und miss, um wie viel die Ausgangsspannung der Eingangsspannung hinterherhinkt.",
    hinweis: "Widerstand und Kondensator in Reihe an der Quelle. Kanal 1 liegt an der Quelle, der Tastkopf am Kondensator. An der Grenzfrequenz f_g = 1 / (2π · R · C) sind es 45°.",
    start: leer,
    sekunden: 16,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Phasenverschiebung", art: "ereignis", ereignis: "schwingung", teil: "oszilloskop", titel: "Phasenverschiebung" }],
    stern2: [{ text: "Schon nach 10 Sekunden", art: "zeit", hoechstens: 10 }],
    stern3: [{ text: "Höchstens fünf Teile", art: "teile", hoechstens: 5 }],
    loesung: () => plan("tiefpass"),
  },
  {
    id: "schwingkreis-schwingt",
    kapitel: "schwingung",
    titel: "Strom schwingt hin und her",
    icon: "🔁",
    auftrag: "Bringe einen Kondensator und eine Spule dazu, elektrisch zu schwingen, und lass das Labor die Eigenfrequenz bestätigen.",
    hinweis: "Ein vorgeladener Kondensator (stelle bei ihm eine Anfangsspannung ein) und eine Spule, in einem Kreis. Die Energie pendelt zwischen elektrischem und magnetischem Feld. Die Frequenz folgt aus f₀ = 1 / (2π · √(L · C)); wenig Drahtwiderstand lässt die Schwingung länger klingen.",
    start: leer,
    sekunden: 8,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Schwingung", art: "ereignis", ereignis: "schwingung", teil: "kondensator", titel: "schwingen" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    loesung: () => plan("schwingkreis"),
  },
  {
    id: "resonanz-elektrisch",
    kapitel: "schwingung",
    titel: "Den Schwingkreis zur Resonanz treiben",
    icon: "📻",
    auftrag: "Treibe einen Schwingkreis aus Spule und Kondensator mit einer Wechselspannung genau bei seiner Eigenfrequenz an.",
    hinweis: "Quelle, Widerstand, Spule und Kondensator in Reihe. Rechne f₀ = 1 / (2π · √(L · C)) aus (die Spule mit 1000 Windungen und Eisenkern hat etwa 0,62 H) und stelle die Frequenz der Quelle darauf ein. Bei Resonanz heben sich X_L und X_C auf.",
    start: leer,
    sekunden: 20,
    regeln: [],
    ziele: [{ text: "Das Labor meldet die Resonanz", art: "ereignis", ereignis: "schwingung", teil: "kondensator", titel: "Resonanz" }],
    stern2: [{ text: "Schon nach 8 Sekunden", art: "zeit", hoechstens: 8 }],
    stern3: [{ text: "Und die Phase gemessen", art: "ereignis", ereignis: "schwingung", teil: "oszilloskop", titel: "Phasenverschiebung" }],
    loesung: () => mitWert(plan("schwingkreis-resonanz"), "wechselquelle", { frequenz: 3 }),
  },
  {
    id: "dampf-hebt",
    kapitel: "waerme",
    titel: "Dampf bringt den Kolben hoch",
    icon: "♨️",
    auftrag: "Bring das Wasser im Zylinder zum Sieden und heb mit dem Dampf den Kolben um einen Zentimeter.",
    hinweis: "Beim Sieden bleibt die Temperatur stehen: die Heizleistung steckt in der Verdampfungswärme. Mehr Leistung geht schneller.",
    start: leer,
    sekunden: 40,
    regeln: [],
    ziele: [
      { text: "Das Wasser siedet", art: "ereignis", ereignis: "waerme", teil: "dampfzylinder" },
      { text: "Der Dampf hebt den Kolben", art: "ereignis", ereignis: "druck", teil: "dampfzylinder" },
    ],
    stern2: [{ text: "Schon nach 20 Sekunden", art: "zeit", hoechstens: 20 }],
    stern3: [{ text: "Schon nach 16 Sekunden", art: "zeit", hoechstens: 16 }],
    loesung: () => plan("dampfmaschine"),
  },
  {
    id: "gabel-resonanz",
    kapitel: "schwingung",
    titel: "Lass die Gabel mitschwingen",
    icon: "🎼",
    auftrag: "Bringe eine Stimmgabel zum Mitschwingen — ohne sie anzuschlagen. Ein Lautsprecher kann sie mit Schall erregen.",
    hinweis: "Eine Gabel nimmt nur Schall auf, der zu ihrer Eigenfrequenz passt. Stimm den Lautsprecher auf ihre Tonhöhe ab.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Die Gabel schwingt mit (Resonanz)", art: "ereignis", ereignis: "schwingung", teil: "stimmgabel" }],
    stern2: [{ text: "Ein Mikrofon misst den Pegel", art: "ereignis", ereignis: "schwingung", teil: "mikrofon" }],
    stern3: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    loesung: () => plan("resonanz"),
  },
  {
    id: "carnot-motor",
    kapitel: "energie-8",
    titel: "Fast so gut wie Carnot",
    icon: "♻️",
    auftrag: "Lass eine Carnot-Maschine einen Umlauf schaffen und bring ihren Wirkungsgrad auf 90 % der Carnot-Grenze.",
    hinweis: "Wärme fließt nur bei einem Temperaturgefälle: das Gas ist beim Aufnehmen kälter und beim Abgeben wärmer als die Bäder. Ein größerer Wärmeübergang oder ein langsamerer Umlauf verkleinert das Gefälle und erzeugt weniger Entropie.",
    start: leer,
    sekunden: 20,
    regeln: [],
    ziele: [{ text: "Ein Umlauf ist geschlossen", art: "ereignis", ereignis: "waerme", teil: "carnotmaschine", titel: "Umlauf" }],
    stern2: [{ text: "Schon nach 12 Sekunden", art: "zeit", hoechstens: 12 }],
    stern3: [{ text: "Nahe der Carnot-Grenze (90 %)", art: "ereignis", ereignis: "waerme", teil: "carnotmaschine", titel: "nahe der Carnot-Grenze" }],
    loesung: () => mitWert(plan("carnot"), "carnotmaschine", { leitwert: 40, zeit: 6 }),
  },
  {
    id: "carnot-pumpe-aufgabe",
    kapitel: "energie-8",
    titel: "Wärme bergauf pumpen",
    icon: "♨️",
    auftrag: "Bring die Carnot-Maschine dazu, mit Arbeit Wärme vom kalten ins heiße Bad zu pumpen, und miss die Leistungszahl.",
    hinweis: "Dreh die Richtung um: statt Arbeit zu liefern, nimmt die Maschine welche auf. Die Leistungszahl ε = Q_ab / W gibt an, wie viel Wärme je Arbeit ins heiße Bad kommt.",
    start: leer,
    sekunden: 24,
    regeln: [],
    ziele: [{ text: "Die Wärmepumpe hat einen Umlauf geschafft", art: "ereignis", ereignis: "waerme", teil: "carnotmaschine", titel: "Wärmepumpe" }],
    stern2: [{ text: "Schon nach 14 Sekunden", art: "zeit", hoechstens: 14 }],
    stern3: [{ text: "Höchstens ein Teil", art: "teile", hoechstens: 1 }],
    loesung: () => mitWert(plan("carnot-pumpe"), "carnotmaschine", { zeit: 5 }),
  },
  {
    id: "echo-lot",
    kapitel: "schwingung",
    titel: "Abstand aus dem Echo",
    icon: "🧱",
    auftrag: "Miss mit einem Ohr die Verzögerung eines Echos. Der Schall läuft hier in Zeitlupe (2 m/s).",
    hinweis: "Eine Sirene im Knall-Betrieb sendet einzelne Berge, eine Echowand wirft sie zurück, ein Ohr daneben hört beides. Aus der Verzögerung Δt folgt der Abstand: s = c · Δt / 2.",
    start: leer,
    sekunden: 8,
    regeln: [],
    ziele: [{ text: "Das Ohr hört ein Echo", art: "ereignis", ereignis: "schwingung", teil: "horcher", titel: "Echo nach" }],
    stern2: [{ text: "Schon nach 3 Sekunden", art: "zeit", hoechstens: 3 }],
    stern3: [{ text: "Höchstens drei Teile", art: "teile", hoechstens: 3 }],
    loesung: () => plan("echolot"),
  },
  {
    id: "doppler-ton",
    kapitel: "schwingung",
    titel: "Der Ton wird höher",
    icon: "🚨",
    auftrag: "Lass ein Ohr einen Ton hören, der höher klingt, als die Sirene ihn sendet: der Doppler-Effekt.",
    hinweis: "Die Sirene muss sich bewegen, am einfachsten im Kreis auf einer angetriebenen Scheibe. Wo sie sich auf das Ohr zubewegt, kommen die Wellenberge dichter an.",
    start: leer,
    sekunden: 10,
    regeln: [],
    ziele: [{ text: "Das Ohr hört einen höheren Ton", art: "ereignis", ereignis: "schwingung", teil: "horcher", titel: "Ton höher" }],
    stern2: [{ text: "Schon nach 6 Sekunden", art: "zeit", hoechstens: 6 }],
    stern3: [{ text: "Auch der tiefere Ton am anderen Ohr", art: "ereignis", ereignis: "schwingung", teil: "horcher", titel: "Ton tiefer" }],
    loesung: () => hochgehaengt("doppler"),
  },
  {
    id: "ueberschall-kegel",
    kapitel: "schwingung",
    titel: "Schneller als der Schall",
    icon: "💥",
    auftrag: "Bring eine Sirene dazu, schneller zu sein als der Schall (2 m/s in dieser Zeitlupe).",
    hinweis: "Auf einer Scheibe ist die Bahngeschwindigkeit v = ω · r. Dreh die Scheibe schneller, oder nimm eine größere.",
    start: leer,
    sekunden: 8,
    regeln: [],
    ziele: [{ text: "Das Labor meldet: schneller als der Schall", art: "ereignis", ereignis: "schwingung", teil: "schallquelle", titel: "schneller als der Schall" }],
    stern2: [{ text: "Schon nach 6 Sekunden", art: "zeit", hoechstens: 6 }],
    stern3: [{ text: "Höchstens fünf Teile", art: "teile", hoechstens: 5 }],
    loesung: () => hochgehaengt("ueberschall"),
  },
  {
    id: "schnipsel-springen",
    kapitel: "elektrostatik",
    titel: "Schnipsel zum Springen bringen",
    icon: "📄",
    auftrag: "Bringe einen neutralen Papierschnipsel dazu, sich auf eine geladene Kugel zuzubewegen.",
    hinweis: "Der Schnipsel ist neutral — das Feld der Kugel verschiebt trotzdem seine Ladungen (Influenz). Je näher die Kugel, desto stärker die Kraft.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [{ text: "Der Schnipsel spürt eine elektrische Kraft", art: "ereignis", ereignis: "ladung", teil: "schnipsel" }],
    stern2: [{ text: "Mit höchstens fünf Teilen", art: "teile", hoechstens: 5 }],
    stern3: [{ text: "Mit höchstens vier Teilen", art: "teile", hoechstens: 4 }],
    loesung: () => plan("influenz"),
  },
  {
    id: "kondensator-laden",
    kapitel: "strom",
    titel: "Einen Kondensator aufladen",
    icon: "🥫",
    auftrag: "Lade einen Kondensator an einer Batterie auf und warte, bis er voll ist.",
    hinweis: "Ohne Widerstand würde der Strom im ersten Augenblick riesig. Mit einem Widerstand davor dauert das Laden τ = R · C, und nach etwa fünf τ ist der Kondensator voll. Der Pluspol des Kondensators ist sein rechter Anschluss.",
    start: leer,
    sekunden: 10,
    regeln: [],
    ziele: [{ text: "Der Kondensator ist geladen", art: "ereignis", ereignis: "ladung", teil: "kondensator", titel: "ist geladen" }],
    stern2: [{ text: "Schon nach 6 Sekunden voll", art: "zeit", hoechstens: 6 }],
    stern3: [{ text: "Mit höchstens vier Teilen", art: "teile", hoechstens: 4 }],
    loesung: () => plan("rc-glied"),
  },
  {
    id: "kondensator-blitz",
    kapitel: "strom",
    titel: "Ein Blitz aus dem Kondensator",
    icon: "⚡",
    auftrag: "Lass einen vorgeladenen Kondensator seine Energie in einer LED abgeben, bis er entladen ist.",
    hinweis: "Stelle bei dem Kondensator eine Anfangsspannung ein (9 V). Er braucht keine Batterie: Er gibt E = ½ · C · U² ab. Die LED braucht einen Vorwiderstand, und ihr Pluspol ist der rechte Anschluss.",
    start: leer,
    sekunden: 8,
    regeln: [],
    ziele: [{ text: "Der Kondensator hat sich entladen", art: "ereignis", ereignis: "ladung", teil: "kondensator", titel: "entladen" }],
    stern2: [{ text: "Die LED hat geleuchtet", art: "ereignis", ereignis: "strom", teil: "led" }],
    stern3: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    loesung: () => plan("blitz"),
  },
  {
    id: "platten-laden",
    kapitel: "elektrostatik",
    titel: "Ladung zwischen zwei Platten",
    icon: "▥",
    auftrag: "Lade einen Plattenkondensator an einer Batterie auf.",
    hinweis: "Zwischen den Platten steht ein homogenes Feld E = U / d; auf den Platten sitzt die Ladung Q = C · U. Bei Plattenflächen von Handbreite ist C nur einige Pikofarad, das Laden also sofort fertig.",
    start: leer,
    sekunden: 4,
    regeln: [],
    ziele: [{ text: "Der Plattenkondensator ist geladen", art: "ereignis", ereignis: "ladung", teil: "plattenkondensator", titel: "ist geladen" }],
    stern2: [{ text: "Schon nach 2 Sekunden", art: "zeit", hoechstens: 2 }],
    stern3: [{ text: "Mit höchstens drei Teilen", art: "teile", hoechstens: 3 }],
    loesung: () => plan("plattenkondensator"),
  },
  {
    id: "led-leuchtet",
    kapitel: "halbleiter",
    titel: "Lass die LED leuchten",
    icon: "🔴",
    auftrag: "Bringe eine Leuchtdiode zum Leuchten — mit einer Batterie, und ohne dass sie durchbrennt.",
    hinweis: "Eine Diode lässt den Strom nur in einer Richtung durch: die Anode ist der rechte Anschluss. Und eine LED braucht einen Vorwiderstand.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Strom fließt durch die LED", art: "ereignis", ereignis: "strom", teil: "led" }],
    stern2: [{ text: "Mit höchstens vier Teilen", art: "teile", hoechstens: 4 }],
    stern3: [{ text: "Mit höchstens drei Teilen (Batterie, Widerstand, LED)", art: "teile", hoechstens: 3 }],
    loesung: () => plan("led"),
  },
  {
    id: "kompass-richtet",
    kapitel: "magnetismus",
    titel: "Nadel im Feld",
    icon: "🧭",
    auftrag: "Zeige, dass sich eine drehbar gelagerte Magnetnadel im Feld eines anderen Magneten ausrichtet.",
    hinweis: "Auf die Nadel wirkt ein Drehmoment, das sie in Feldrichtung dreht: τ = m × B.",
    start: leer,
    sekunden: 6,
    regeln: [],
    ziele: [{ text: "Die Nadel dreht sich um mindestens 1 rad (57°)", art: "dreht", teil: "magnet", um: 1 }],
    stern2: [{ text: "Höchstens zwei Teile", art: "teile", hoechstens: 2 }],
    stern3: [{ text: "In höchstens zwei Sekunden", art: "zeit", hoechstens: 2 }],
    loesung: () => plan("kompass"),
  },
];

export const aufgabe = (id: string): Aufgabe | undefined => AUFGABEN.find(a => a.id === id);

/** Sterne je Aufgabe, wie sie gemerkt werden. */
export type Sterne = Record<string, number>;
