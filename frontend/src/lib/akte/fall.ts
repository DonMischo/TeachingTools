/** Der Fall: sieben Hinweise, zu jedem eine Abfrage, danach die Anklage. */
import { bau, type Bau } from "./bau";
import { baueFest, PODEST, WAFFELN } from "./daten";
import type { Ziel } from "./pruefen";
import { frage } from "./sql/rechnen";
import type { Datenbank } from "./sql/typen";

export const FEST: Datenbank = baueFest(148);
/** Ein zweites Fest mit anderen Gästen: Gegenprobe für jede Abfrage */
export const PROBE: Datenbank = baueFest(125);

export type Hinweis = {
  id: string; titel: string; wer: string; aussage: string; auftrag: string;
  /** Der Fachbegriff dieses Schritts */ wort: string; erklaert: string;
  tipps: string[]; ziel: Ziel; start: Bau;
  /** Dieselben Blöcke wie im gelösten Schritt davor */ weiter?: boolean;
  /** Steht nach der Lösung in der Akte */ notiz: (n: number) => string;
};

const K1 = "kopf = 'Kappe'", K2 = `${K1} AND (shirt = 'blau' OR shirt = 'grün')`, K3 = `${K2} AND NOT klasse = 10`, K4 = `${K3} AND groesse >= 155`;
const TAT = `besuche.stand_id = ${PODEST} AND zeit BETWEEN '15:40' AND '16:00'`;
const VERBUNDEN = "FROM gaeste JOIN besuche ON gaeste.gast_id = besuche.gast_id";
const reihen: Bau["reihen"] = [
  [{ spalte: "gaeste.kopf", op: "=", wert: "Kappe" }],
  [{ spalte: "gaeste.shirt", op: "=", wert: "blau" }, { spalte: "gaeste.shirt", op: "=", wert: "grün" }],
  [{ spalte: "gaeste.klasse", op: "=", wert: "10", nicht: true }],
  [{ spalte: "gaeste.groesse", op: ">=", wert: "155" }],
];

export const HINWEISE: Hinweis[] = [
  {
    id: "kappe", titel: "Die Kappe", wer: "Frau Klinke, Hausmeisterin", aussage: "Ich habe nur den Kopf gesehen, hinter der Hecke. Da war eine Kappe drauf.",
    auftrag: "Lass nur die Gäste durch, die eine Kappe tragen.", wort: "Datensatz und Feld", erklaert: "Jede Zeile der Tabelle ist ein Datensatz: ein Gast. Jede Spalte ist ein Feld: Klasse, Größe, T-Shirt. WHERE lässt nur die Datensätze durch, die passen.",
    tipps: ["Nimm eine Bedingung dazu und schau, in welcher Spalte die Kappe steht.", "Spalte kopf, »ist«, Kappe."],
    ziel: { muster: `SELECT * FROM gaeste WHERE ${K1}`, schau: ["gaeste"] }, start: bau(), notiz: n => `${n} Gäste tragen eine Kappe.`,
  },
  {
    id: "shirt", titel: "Gegenlicht", wer: "Herr Tombola, Losbude", aussage: "Das T-Shirt war blau oder grün. Genauer weiß ich es nicht, ich hatte die Sonne im Gesicht.",
    auftrag: "Kappe UND T-Shirt in Blau ODER Grün.", wort: "UND, ODER und die Klammer", erklaert: "UND macht die Gruppe kleiner: beides muss stimmen. ODER macht sie größer: eins genügt. Die Klammer sagt, was zuerst zusammengehört.",
    tipps: ["Kein T-Shirt ist blau und grün zugleich. Mit UND bleibt niemand übrig.", "Lass die Kappe stehen. Neue Bedingung mit UND: shirt ist blau. In derselben Reihe mit ODER: shirt ist grün."],
    ziel: { muster: `SELECT * FROM gaeste WHERE ${K2}`, schau: ["gaeste"] }, start: bau({ reihen: reihen.slice(0, 1) }), weiter: true, notiz: n => `Blau oder grün: noch ${n}.`,
  },
  {
    id: "zehner", titel: "Das Alibi der Zehner", wer: "Die Schulband", aussage: "Die ganze Zehnte stand mit uns auf der Bühne und hat gesungen. Von denen war es niemand.",
    auftrag: "Nimm alle aus Klasse 10 heraus.", wort: "NICHT", erklaert: "NOT dreht eine Bedingung um: Wer passte, fliegt raus, und wer rausflog, passt.",
    tipps: ["Du suchst alle, die nicht in der 10 sind.", "Neue Bedingung mit UND: klasse ist 10. Dann den Schalter »nicht« einschalten."],
    ziel: { muster: `SELECT * FROM gaeste WHERE ${K3}`, schau: ["gaeste"] }, start: bau({ reihen: reihen.slice(0, 2) }), weiter: true, notiz: n => `Klasse 10 hat ein Alibi: noch ${n}.`,
  },
  {
    id: "groesse", titel: "Ganz oben", wer: "Frau Lot, Sportlehrerin", aussage: "Der Stiefel stand auf der obersten Stufe. Unter 155 Zentimetern kommt da niemand heran, das haben wir ausprobiert.",
    auftrag: "Nur wer mindestens 155 cm groß ist, bleibt. Stell die Übrigen der Größe nach auf, die Größten zuerst.", wort: "Vergleichen und Sortieren", erklaert: "Zahlen kann man vergleichen: >= heißt mindestens. ORDER BY sortiert das Ergebnis, DESC heißt: das Größte zuerst.",
    tipps: ["»Mindestens 155« schließt 155 mit ein.", "Bedingung groesse mindestens 155. Dann unten bei »Sortieren« groesse wählen und auf »größte zuerst« stellen."],
    ziel: { muster: `SELECT * FROM gaeste WHERE ${K4} ORDER BY groesse DESC`, schau: ["gaeste"], ordnung: true }, start: bau({ reihen: reihen.slice(0, 3) }), weiter: true, notiz: n => `Groß genug: noch ${n} Verdächtige.`,
  },
  {
    id: "armband", titel: "Es piept", wer: "Der Scanner am Podest", aussage: "Um 15:40 Uhr stand der Stiefel noch da, um 16:00 Uhr nicht mehr. An jedem Stand hat das Armband gepiept, und jedes Piepen steht in der Tabelle »besuche«.",
    auftrag: "Welche Besuche gab es am Siegerpodest von 15:40 bis 16:00 Uhr? Die Nummer des Stands steht in der Tabelle »staende«.", wort: "Eine zweite Tabelle", erklaert: "Niemand hat die Besuche aufgeschrieben, der Scanner hat sie automatisch gespeichert. Deshalb stehen hier nur Nummern: gast_id und stand_id.",
    tipps: ["Schau unten in den Kasten »staende«: Welche stand_id hat das Siegerpodest?", "Tabelle besuche. stand_id ist 4, UND zeit zwischen 15:40 und 16:00."],
    ziel: { muster: `SELECT * FROM besuche WHERE ${TAT}`, schau: ["besuche"] }, start: bau({ von: "besuche" }), notiz: n => `${n} Besuche am Podest zur Tatzeit, aber nur Nummern.`,
  },
  {
    id: "verbinden", titel: "Wer steckt hinter der Nummer?", wer: "Deine Akte", aussage: "Hier die Beschreibung mit vier Merkmalen, dort die Nummern vom Podest. Beides zusammen sagt mehr als jedes allein.",
    auftrag: "Verbinde gaeste und besuche. Auf wen passt die Beschreibung, und wer war zur Tatzeit am Podest?", wort: "Schlüssel und JOIN", erklaert: "Die gast_id steht in beiden Tabellen. Sie ist der Schlüssel, der einen Besuch mit genau einem Gast verbindet. Jeder Zettel auf einem Kopf ist ein passender Besuch, also eine Zeile im Ergebnis.",
    tipps: ["Leg den Kasten »besuche« dazu. Dann kannst du auch nach stand_id und zeit fragen.", "besuche dazulegen, dann zwei Bedingungen mit UND: stand_id ist 4, zeit zwischen 15:40 und 16:00."],
    ziel: { muster: `SELECT * ${VERBUNDEN} WHERE ${K4} AND ${TAT}`, schau: ["gaeste"] }, start: bau({ reihen }), notiz: n => `Beschreibung und Podest passen auf ${n} Personen.`,
  },
  {
    id: "waffeln", titel: "Fünf Waffelteller", wer: "Spurensicherung, Klasse 7b", aussage: "Hinter dem Podest lagen fünf Waffelteller, alle mit demselben Kleckser Kirschmarmelade. Da hatte jemand großen Hunger.",
    auftrag: "Zähle für alle Gäste die Besuche am Waffelstand (Stand 1). Die meisten zuerst.", wort: "Gruppieren und Zählen", erklaert: "GROUP BY macht aus vielen Zeilen eine je Gast. COUNT(*) zählt, wie viele Zeilen in der Gruppe stecken: Das ist die Höhe des Stapels.",
    tipps: ["Du brauchst beide Kästen, nur Besuche an Stand 1, und bei »Zählen« den Namen.", "besuche dazulegen, stand_id ist 1, Zählen je gaeste.name, Sortieren nach Anzahl, größte zuerst."],
    ziel: { muster: `SELECT gaeste.name, COUNT(*) ${VERBUNDEN} WHERE besuche.stand_id = ${WAFFELN} GROUP BY gaeste.name ORDER BY COUNT(*) DESC`, schau: ["besuche"], gruppen: true, ordnung: true }, start: bau(), notiz: n => `${n} Gäste haben Waffeln geholt, drei davon fünfmal.`,
  },
];

const nummern = (db: Datenbank, sql: string) => new Set(frage(db, sql).zeilen.flatMap(z => z.herkunft.gaeste).map(i => Number(db.tabellen[0].zeilen[i].gast_id)));
/** Wer nach Hinweis 6 noch verdächtig ist (gast_id) */
export const verdaechtige = (db: Datenbank) => [...nummern(db, HINWEISE[5].ziel.muster)];
/** Alle, auf die sämtliche Hinweise passen: Beschreibung, Podest und die meisten Waffeln */
export function taeter(db: Datenbank): number[] {
  const w = frage(db, HINWEISE[6].ziel.muster), top = w.zeilen[0].anzahl, satt = new Set(w.zeilen.filter(z => z.anzahl === top).map(z => Number(db.tabellen[0].zeilen[z.herkunft.gaeste[0]].gast_id)));
  return verdaechtige(db).filter(id => satt.has(id));
}
