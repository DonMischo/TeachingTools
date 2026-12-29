/** Inhalte des Blatts »Drei Kästen«: die Riesenliste, die Schlüsselprobe und das Modell der Bücherei. */
import { frage } from "./sql/rechnen";
import type { Datenbank } from "./sql/typen";

type Z = { name: string; klasse: number; shirt: string; stand: string; ort: string; zeit: string };
const z = (name: string, klasse: number, shirt: string, stand: string, ort: string, zeit: string): Z => ({ name, klasse, shirt, stand, ort, zeit });
export const KLASSE_RICHTIG = 7;
export const RIESENLISTE: Z[] = [
  z("Juna Kiesel", 6, "grün", "Losbude", "Foyer", "14:03"), z("Bo Hummel", 9, "rot", "Torwand", "Sportplatz", "14:05"), z("Lale Otter", 6, "gelb", "Waffelstand", "Pausenhof", "14:11"), z("Juna Kiesel", 6, "grün", "Waffelstand", "Pausenhof", "14:29"),
  z("Falk Nebel", 7, "weiß", "Losbude", "Foyer", "14:31"), z("Bo Hummel", 9, "rot", "Waffelstand", "Pausenhof", "14:40"), z("Lale Otter", 6, "gelb", "Torwand", "Sportplatz", "14:52"), z("Falk Nebel", 7, "weiß", "Torwand", "Sportplatz", "15:06"),
  z("Juna Kiesel", 6, "grün", "Torwand", "Sportplatz", "15:12"), z("Lale Otter", 6, "gelb", "Losbude", "Foyer", "15:20"), z("Bo Hummel", 9, "rot", "Losbude", "Foyer", "15:33"), z("Juna Kiesel", 6, "grün", "Waffelstand", "Pausenhof", "15:47"),
];
/** `neu`: Zeilen, in denen die Klasse geändert wurde */
export function falscheZellen(neu: ReadonlySet<number>) {
  const juna = RIESENLISTE.flatMap((r, i) => (r.name.startsWith("Juna") ? [i] : [])); return { offen: juna.filter(i => !neu.has(i)), fremd: [...neu].filter(i => !juna.includes(i)) };
}

export type Paar = [string, string];
/** Zwei Spalten verbinden und nachsehen, was herauskommt */
export function schluesselUrteil(db: Datenbank, [a, b]: Paar): { ok: boolean; text: string } {
  const [ta, sa] = a.split("."), [tb, sb] = b.split("."); if (ta === tb) return { ok: false, text: "Beide Spalten liegen im selben Kasten. Ein Faden führt von einem Kasten zum anderen." };
  const paar = [a, b].sort().join("+");
  if (paar === "besuche.gast_id+gaeste.gast_id") return { ok: true, text: "Jetzt hat jeder Besuch einen Namen: Die gast_id im Besuch zeigt auf genau einen Gast." };
  if (paar === "besuche.stand_id+staende.stand_id") return { ok: true, text: "Jetzt weiß man, welcher Stand gemeint ist: Die stand_id im Besuch zeigt auf genau einen Stand." };
  const art = (t: string, s: string) => db.tabellen.find(x => x.name === t)!.spalten.find(x => x.name === s)!.art; let n = 0;
  if (art(ta, sa) === art(tb, sb)) n = frage(db, `SELECT * FROM ${ta} JOIN ${tb} ON ${a} = ${b}`).zeilen.length;
  if (!n) return { ok: false, text: `${sa} und ${sb} haben keinen einzigen gemeinsamen Wert. So findet kein Datensatz einen Partner.` };
  return { ok: false, text: `Manche Zahlen sind zufällig gleich, zusammen ${n} Treffer. Aber ${sa} und ${sb} meinen nicht dasselbe.` };
}

export const MODELL = [{ id: "buecher", schluessel: "buch_id", text: "ein Buch im Regal" }, { id: "ausleihen", schluessel: "ausleih_id", text: "wer hat was wann?" }, { id: "leser", schluessel: "leser_id", text: "eine Person mit Ausweis" }];
export const ATTRIBUTE: { id: string; name: string; ort: string; warum: string }[] = [
  { id: "leser", name: "🔗 leser_id", ort: "ausleihen", warum: "🔗 leser_id zeigt auf eine Person. Gebraucht wird das dort, wo Buch und Person zusammenkommen." }, { id: "titel", name: "titel", ort: "buecher", warum: "Der Titel gehört zum Buch, ganz gleich, wer es ausleiht." },
  { id: "klasse", name: "klasse", ort: "leser", warum: "Die Klasse beschreibt eine Person. In der Ausleihe stünde sie bei jedem Buch noch einmal." }, { id: "zurueck", name: "zurueck_am", ort: "ausleihen", warum: "Dasselbe Buch kommt oft zurück, jedes Mal an einem anderen Tag. Der Tag gehört zur einzelnen Ausleihe." },
  { id: "autor", name: "autor", ort: "buecher", warum: "Wer das Buch geschrieben hat, ändert sich beim Ausleihen nicht." }, { id: "buch", name: "🔗 buch_id", ort: "ausleihen", warum: "🔗 buch_id zeigt auf ein Buch. Gebraucht wird das dort, wo Buch und Person zusammenkommen." },
  { id: "name", name: "name", ort: "leser", warum: "Der Name beschreibt eine Person und soll nur einmal dastehen." }, { id: "geliehen", name: "ausgeliehen_am", ort: "ausleihen", warum: "Der Tag gehört weder zum Buch noch zur Person, sondern zu diesem einen Ausleihen." }, { id: "seiten", name: "seiten", ort: "buecher", warum: "Die Seitenzahl ist eine Eigenschaft des Buchs." },
];
