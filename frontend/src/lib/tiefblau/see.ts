/**
 * Die Offene See: Überleben, solange es geht.
 *
 * Gewürfelt wird nur scheinbar. Aus der Nummer der Seekarte folgt das ganze
 * Wetter und jeder Funkspruch: Gleiche Nummer, gleiche See. So kann eine Klasse
 * dieselbe Partie spielen und vergleichen, und Zurückspulen ändert nichts am Schicksal.
 */
import { STUNDE, TAG } from "./basis";
import { GERAETE } from "./geraete";
import { einziehen, insLager, LEUTE } from "./schritt";
import { molmasse } from "./stoffe";
import type { LagerStoff, Rohstoff, See, Seegang, Stoerung, Ware, Zustand } from "./typen";
import { betten } from "./werkstatt";

export interface SeegangTyp { name: string; text: string; watt: number; kisten: number; /** Tage Ruhe zwischen zwei Wetterlagen */ ruhe: number; staerke: number; /** So viel weniger Strom kommt alle zehn Tage aus dem Kabel */ schwund: number; /** Alle so viele Tage eine Kiste weniger, bis nur noch `mindestens` übrig sind */ weniger: number; mindestens: number; /** Tage, die ein Gerät im Mittel ohne Wartung hält */ haltbar: number }
export const SEEGANG: Record<Seegang, SeegangTyp> = {
  ruhig: { name: "Ruhige See", text: "Seltene Stürme, große Boote. Zum Ausprobieren.", watt: 4000, kisten: 8, ruhe: 7, staerke: 0.75, schwund: 0.08, weniger: 20, mindestens: 4, haltbar: 45 },
  rau: { name: "Raue See", text: "So ist das Meer: Wer vorausplant, kommt weit.", watt: 3500, kisten: 6, ruhe: 5, staerke: 1, schwund: 0.13, weniger: 12, mindestens: 2, haltbar: 32 },
  wild: { name: "Wilde See", text: "Kleine Boote, lange Stürme, kaum Strom vom Festland.", watt: 3000, kisten: 5, ruhe: 3.5, staerke: 1.25, schwund: 0.17, weniger: 10, mindestens: 1, haltbar: 25 },
};
export const SEE_TAGE = 200;
export const SPAREN_ALLE = 10;
export const BOOT_ALLE = 5;
/** Sterne: so viele Tage überlebt. */
export const MARKEN = [20, 50, 90] as const;

/** Eine Zahl zwischen 0 und 1, die nur von Seekarte und Nummer abhängt. */
export function zufall(saat: number, nr: number): number {
  let x = Math.imul((saat ^ Math.imul(nr + 1, 0x9e3779b1)) | 0, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 2 ** 32;
}

const tage = (n: number, fall = "Tage") => `${n.toLocaleString("de-DE", { maximumFractionDigits: 1 })} ${n === 1 ? "Tag" : fall}`;
/** Die Wetterlagen. Jede trifft eine andere Art, die Station zu bauen. */
const WETTER: { name: string; icon: string; dauer: number; text: string; rat: string; wirkt: Partial<Stoerung> }[] = [
  { name: "Sturm", icon: "🌪️", dauer: 2, text: "Oben tobt ein Sturm: Kein Boot kann anlegen, dafür drückt die Strömung kräftig in die Turbinen.", rat: "Kein Boot, aber mehr Strom aus den Turbinen.", wirkt: { keinBoot: true, stroemung: 1.5 } },
  { name: "Flaute", icon: "🫧", dauer: 2.5, text: "Die Strömung steht fast still. Die Turbinen drehen sich kaum.", rat: "Turbinen liefern kaum Strom.", wirkt: { stroemung: 0.15 } },
  { name: "Kabelschaden", icon: "🔌", dauer: 1.5, text: "Das Kabel vom Festland ist beschädigt. Es kommt kaum noch Strom an.", rat: "Kaum Strom vom Festland.", wirkt: { faktor: 0.1 } },
  { name: "Kalte Strömung", icon: "🥶", dauer: 2.5, text: "Eine kalte Strömung spült die Wärme von den Wänden.", rat: "Die Station verliert viel schneller Wärme.", wirkt: { kuehlung: 1.8 } },
  { name: "Stilles warmes Wasser", icon: "🥵", dauer: 3, text: "Warmes Wasser steht um die Station. Die Wände geben kaum noch Wärme ab.", rat: "Die Station wird schlechter gekühlt.", wirkt: { kuehlung: 0.72 } },
];

interface Wetterlage { warnung: number; stoerung: Stoerung }
const gemerkt = new Map<string, Wetterlage[]>();
/** Das Wetter der ganzen Partie. Später werden die Lagen länger. */
export function seekarte(saat: number, stufe: Seegang): Wetterlage[] {
  const k = `${saat}-${stufe}`, da = gemerkt.get(k);
  if (da) return da;
  const s = SEEGANG[stufe], liste: Wetterlage[] = [];
  let tag = 6 + 2 * zufall(saat, 1), letzte = -1;
  for (let n = 10; tag < SEE_TAGE; n += 4) {
    let art = Math.floor(zufall(saat, n) * WETTER.length);
    if (art === letzte) art = (art + 1) % WETTER.length;
    // Warmes Wasser ist am Anfang kaum zu überstehen: Die ersten beiden Lagen sind andere.
    if (n < 18 && WETTER[art].wirkt.kuehlung! < 1) art = letzte === 0 ? 1 : 0;
    letzte = art;
    const w = WETTER[art], von = Math.round(tag * 24) * STUNDE;
    const dauer = Math.round(w.dauer * s.staerke * (1 + tag / 100) * (0.8 + 0.4 * zufall(saat, n + 1)) * 24) * STUNDE;
    liste.push({ warnung: Math.floor(von / TAG - 2) * TAG + 7 * STUNDE, stoerung: { von, bis: von + dauer, faktor: 1, text: w.text, name: w.name, icon: w.icon, ...w.wirkt } });
    tag += dauer / TAG + s.ruhe * (0.7 + 0.6 * zufall(saat, n + 2));
  }
  if (gemerkt.size > 20) gemerkt.clear();
  gemerkt.set(k, liste);
  return liste;
}
export const wetterRat = (s: Stoerung) => WETTER.find(w => w.name === s.name)?.rat ?? "";
/** Angekündigtes und laufendes Wetter, das nächste zuerst. */
export const wetterbericht = (z: Zustand) => z.stoerungen.filter(s => s.bis > z.t).sort((a, b) => a.von - b.von);

export const WAREN: Record<Ware, { name: string; icon: string; kg: number; stoff?: LagerStoff; roh?: Rohstoff }> = {
  essen: { name: "Essen", icon: "🍲", kg: 10, stoff: "Nahrung" },
  kalk: { name: "Löschkalk", icon: "⚪", kg: 12, stoff: "CaOH2" },
  wasser: { name: "Wasser", icon: "💧", kg: 25, stoff: "H2O" },
  metall: { name: "Metall", icon: "⛓️", kg: 12, roh: "metall" },
  kupfer: { name: "Kupfer", icon: "🟠", kg: 6, roh: "kupfer" },
  sand: { name: "Sand", icon: "⏳", kg: 12, roh: "sand" },
};
const WARE = Object.keys(WAREN) as Ware[];
export const kistenZahl = (k: See["kisten"]) => WARE.reduce((n, w) => n + (k[w] ?? 0), 0);
/** So viele Kisten passen auf das nächste Boot: Mit der Zeit werden es weniger. */
export function laderaum(z: Zustand, t = naechstesBoot(z)) {
  const s = SEEGANG[z.see!.stufe];
  return Math.max(s.mindestens, s.kisten - Math.floor(t / (s.weniger * TAG)));
}
export const naechstesBoot = (z: Zustand) => (Math.floor(z.t / (BOOT_ALLE * TAG)) + 1) * BOOT_ALLE * TAG;
/** Die Lage, die dem Boot den Weg versperrt, soweit sie schon bekannt ist. */
const sperre = (z: Zustand, t: number) => z.stoerungen.find(s => s.keinBoot && t >= s.von && t < s.bis);
export const bootFaelltAus = (z: Zustand) => !!sperre(z, naechstesBoot(z));

export const neueSee = (saat: number, stufe: Seegang): See => ({ saat, stufe, kisten: { essen: 2, kalk: 1, metall: 2, kupfer: 1, sand: 0 }, einladen: false, frage: null, antworten: [] });

export function bestellen(z: Zustand, kisten: See["kisten"], einladen: boolean): string | null {
  if (!z.see) return "Das geht hier nicht.";
  if (!kisten || Object.entries(kisten).some(([w, n]) => !Object.hasOwn(WAREN, w) || !Number.isInteger(n) || n! < 0)) return "Diese Bestellung geht nicht.";
  if (kistenZahl(kisten) > laderaum(z)) return `Mehr als ${laderaum(z)} Kisten passen nicht auf das Boot.`;
  z.see.kisten = { ...kisten };
  z.see.einladen = !!einladen;
  return null;
}

/** kg in ein Lager oder zu den Rohstoffen; negativ heißt weggeben. */
const gib = (z: Zustand, w: Ware, kg: number) => {
  const { stoff, roh } = WAREN[w];
  if (stoff) insLager(z, stoff, Math.max(kg, -z.lager[stoff] * molmasse(stoff)));
  else { const n = Math.max(kg, -z.bau!.roh[roh!]); z.bau!.roh[roh!] += n; z.bau!.geborgen[roh!] += n; }
};
const hat = (z: Zustand, w: Ware, kg: number) => { const { stoff, roh } = WAREN[w]; return (stoff ? z.lager[stoff] * molmasse(stoff) : z.bau!.roh[roh!]) >= kg; };

function boot(z: Zustand) {
  const s = z.see!;
  if (z.t % (BOOT_ALLE * TAG) !== 0) return;
  if (sperre(z, z.t)) {
    z.ereignisse.push({ t: z.t, art: "boot", schluessel: `boot-${z.t}`, schwere: 1, text: "Das Boot kann im Sturm nicht anlegen und dreht um." });
    return;
  }
  // Was zu viel ist, bleibt am Kai: Der Laderaum schrumpft mit der Zeit.
  let platz = laderaum(z, z.t);
  for (const w of WARE) { const n = Math.min(platz, s.kisten[w] ?? 0); platz -= n; if (n) gib(z, w, n * WAREN[w].kg); }
  const neu = s.einladen && z.crew.length < Math.min(LEUTE.length, betten(z)) ? einziehen(z) : null;
  s.einladen = false;
  z.ereignisse.push({ t: z.t, art: "boot", schluessel: `boot-${z.t}`, schwere: 1, text: `Das Boot hat angelegt.${neu ? ` ${neu.name} zieht ein.` : ""} Was soll es beim nächsten Mal bringen?` });
}

export interface Antwort { id: string; text: string; /** Was man vorher wissen kann */ folge: string; geht?: (z: Zustand) => boolean; wirkung: (z: Zustand) => void; danach: string }
export interface Funkspruch { id: string; titel: string; icon: string; text: (z: Zustand) => string; wann: (z: Zustand) => boolean; antworten: Antwort[]; /** Gilt, wenn niemand antwortet */ sonst: string }

const ruhe = (z: Zustand, t: number) => { z.bau!.pauseBis = Math.max(z.bau!.pauseBis, z.t + t); };
const bremse = (z: Zustand, d: number, faktor: number, text: string) => { z.bau!.bremse = { bis: z.t + d * TAG, faktor, text }; };
const lernen = (z: Zustand, h: number) => { z.lernstunden += h; const f = z.bau!.forschung; if (f.thema) f.stunden[f.thema] = (f.stunden[f.thema] ?? 0) + h; };
const becken = (z: Zustand) => z.geraete.filter(g => g.art === "becken");

/** Entscheidungen ohne richtige Lösung: Jede Antwort hat ihren Preis, und der steht dabei. */
export const FUNK: Funkspruch[] = [
  {
    id: "schiffbruch", titel: "Rettungsinsel in Not", icon: "🛟", wann: z => z.crew.length < LEUTE.length && z.t > 8 * TAG,
    text: () => "Jemand treibt in einer Rettungsinsel über euch. Das nächste Schiff ist zwei Tage entfernt. Ihr könntet helfen.",
    antworten: [
      { id: "auf", text: "In die Station holen", folge: "Eine Person mehr: mehr Hände, aber auch mehr Atem, Essen und Wärme, auf Dauer. Sie bringt 6 kg Essen mit.", wirkung: z => { einziehen(z); gib(z, "essen", 6); }, danach: "Alle rücken zusammen. Die Station hat eine Person mehr." },
      { id: "vorrat", text: "Vorräte hinaufschicken", folge: "Kostet 8 kg Essen und 10 kg Wasser. Das Schiff holt die Person später ab.", geht: z => hat(z, "essen", 8) && hat(z, "wasser", 10), wirkung: z => { gib(z, "essen", -8); gib(z, "wasser", -10); }, danach: "Zwei Tage später meldet das Schiff: gerettet!" },
      { id: "signal", text: "Ein Leuchtfeuer setzen und das Schiff lotsen", folge: "Alle sind einen Tag lang am Funkgerät. Solange ruht die Arbeit.", wirkung: z => ruhe(z, TAG), danach: "Mit eurem Licht findet das Schiff die Insel noch in der Nacht." },
    ], sonst: "signal",
  },
  {
    id: "wrack", titel: "Ein Frachter am Hang", icon: "🚢", wann: () => true,
    text: () => "Die Strömung hat ein Wrack freigelegt. Morgen rutscht es in die Tiefe. Der Greifarm schafft nur eine Ladung.",
    antworten: [
      { id: "metall", text: "Stahlplatten bergen", folge: "36 kg Metall. Alle helfen mit, die übrige Arbeit ruht 12 Stunden.", wirkung: z => { gib(z, "metall", 36); ruhe(z, TAG / 2); }, danach: "36 kg Metall liegen im Lager." },
      { id: "kupfer", text: "Kabeltrommel bergen", folge: "18 kg Kupfer. Alle helfen mit, die übrige Arbeit ruht 12 Stunden.", wirkung: z => { gib(z, "kupfer", 18); ruhe(z, TAG / 2); }, danach: "18 kg Kupfer liegen im Lager." },
      { id: "nein", text: "Weiterarbeiten", folge: "Kein Material, aber auch keine Pause.", wirkung: () => {}, danach: "Das Wrack verschwindet im Dunkeln." },
    ], sonst: "nein",
  },
  {
    id: "fieber", titel: "Jemand hat Fieber", icon: "🤒", wann: z => z.crew.length > 2,
    text: z => `${z.crew[z.crew.length - 1].name} hat Fieber und hustet. In der Station atmen alle dieselbe Luft.`,
    antworten: [
      { id: "trennen", text: "Zwei Tage im Bett, getrennt von den anderen", folge: "Zwei Tage lang geht die Arbeit ein Viertel langsamer.", wirkung: z => bremse(z, 2, 0.75, "Jemand liegt mit Fieber im Bett"), danach: "Niemand sonst steckt sich an. So unterbricht man eine Ansteckungskette." },
      { id: "weiter", text: "Weitermachen, es wird schon gehen", folge: "Heute ändert sich nichts. Ansteckung ist wahrscheinlich: Dann geht fünf Tage lang alles nur halb so schnell.", wirkung: z => bremse(z, 5, 0.5, "Die halbe Crew hat sich angesteckt"), danach: "Am nächsten Morgen husten alle." },
    ], sonst: "weiter",
  },
  {
    id: "riss", titel: "Ein Riss im Fenster", icon: "🪟", wann: z => z.t > 7 * TAG,
    text: () => "In 200 Metern Tiefe drückt das Wasser mit 20 bar: Auf jedem Quadratzentimeter lasten 20 Kilogramm. Ein Bullauge hat einen Riss.",
    antworten: [
      { id: "platte", text: "Mit zwei Metallplatten verstärken", folge: "Kostet zwei fertige Metallplatten aus dem Lager.", geht: z => (z.bau!.teile.platte ?? 0) >= 2, wirkung: z => { z.bau!.teile.platte! -= 2; z.bau!.geborgen.metall -= 8; }, danach: "Die Platten verteilen den Druck auf eine größere Fläche. Der Riss wächst nicht weiter." },
      { id: "stahl", text: "Eilig Stahl aufschweißen", folge: "Kostet 20 kg Metall und 12 Stunden Arbeit.", geht: z => hat(z, "metall", 20), wirkung: z => { gib(z, "metall", -20); ruhe(z, TAG / 2); }, danach: "Nicht schön, aber dicht." },
      { id: "kalt", text: "Außen mit Meerwasser fluten und leben damit", folge: "Kostet nichts. Aber die Außenwand leitet die Wärme von nun an 10 % besser ins Meer.", wirkung: z => { z.wand *= 1.1; }, danach: "Der Zwischenraum ist geflutet, und hinter dem Fenster ist es spürbar kälter." },
    ], sonst: "kalt",
  },
  {
    id: "algenpest", titel: "Die Algen werden braun", icon: "🦠", wann: z => becken(z).length > 0,
    text: () => "Ein Pilz breitet sich im Algenbecken aus. Algen derselben Sorte sind alle gleich anfällig.",
    antworten: [
      { id: "reinigen", text: "Alles ausleeren und neu ansetzen", folge: "Ein Drittel der Essensvorräte geht verloren, danach ist Ruhe.", wirkung: z => gib(z, "essen", -z.lager.Nahrung * molmasse("Nahrung") / 3), danach: "Die neuen Algen sind gesund." },
      { id: "sorten", text: "Drei verschiedene Sorten mischen", folge: "Die Arbeit ruht einen Tag, und die Lernstunden des Tages gehen dafür drauf.", wirkung: z => ruhe(z, TAG), danach: "Der Pilz findet kaum noch passende Algen. Vielfalt schützt." },
    ], sonst: "reinigen",
  },
  {
    id: "messreihe", titel: "Das Festland braucht Messwerte", icon: "📡", wann: () => true,
    text: () => "Eine Universität bittet euch, zwei Tage lang Strömung und Temperatur zu messen. Dafür teilt sie ihr Wissen.",
    antworten: [
      { id: "messen", text: "Messen", folge: "30 Lernstunden für euer Thema. Dafür ruht die Arbeit anderthalb Tage.", wirkung: z => { lernen(z, 30); ruhe(z, 1.5 * TAG); }, danach: "Eure Messreihe ist Gold wert, und ihr wisst jetzt mehr." },
      { id: "nein", text: "Keine Zeit", folge: "Alles geht weiter wie bisher.", wirkung: () => {}, danach: "Die Universität fragt eine andere Station." },
    ], sonst: "nein",
  },
  {
    id: "tausch", titel: "Die Nachbarstation tauscht", icon: "🤝", wann: z => hat(z, "metall", 15),
    text: () => "Die Station am Nordhang hat zu viel Löschkalk und Essen, aber kein Metall.",
    antworten: [
      { id: "kalk", text: "15 kg Metall gegen 24 kg Löschkalk", folge: "Der Kalk reicht einer Person für etwa zwei Wochen.", geht: z => hat(z, "metall", 15), wirkung: z => { gib(z, "metall", -15); gib(z, "kalk", 24); }, danach: "Der Tausch ist gemacht." },
      { id: "essen", text: "15 kg Metall gegen 12 kg Essen", folge: "Das reicht einer Person für etwa drei Wochen.", geht: z => hat(z, "metall", 15), wirkung: z => { gib(z, "metall", -15); gib(z, "essen", 12); }, danach: "Der Tausch ist gemacht." },
      { id: "nein", text: "Ablehnen", folge: "Ihr behaltet euer Metall.", wirkung: () => {}, danach: "Vielleicht ein andermal." },
    ], sonst: "nein",
  },
  {
    id: "mail", titel: "»Dringend: Update sofort installieren!«", icon: "📧", wann: z => z.t > 10 * TAG,
    text: () => "Eine Nachricht, angeblich vom Festland: Die Steuerung sei unsicher, ihr sollt sofort ein Programm öffnen. Der Absender: »sicherheit@festlamd.example«.",
    antworten: [
      { id: "oeffnen", text: "Installieren, es klingt dringend", folge: "Wenn es echt ist, ist die Steuerung danach sicherer.", wirkung: z => { for (const g of z.geraete) if (g.art === "elektrolyseur") { g.an = false; g.laeuft = false; } z.bau!.regeln = []; ruhe(z, TAG / 2); }, danach: "Es war eine Falle! Alle Elektrolyseure sind aus, die Regeln im Steuerrechner gelöscht. Schalte sie wieder ein." },
      { id: "fragen", text: "Beim Festland über den bekannten Kanal nachfragen", folge: "Kostet ein paar Stunden, in denen die Arbeit ruht.", wirkung: z => ruhe(z, 4 * STUNDE), danach: "Das Festland weiß von nichts. Gut, dass ihr gefragt habt: Eile und ein falscher Absender sind typische Zeichen." },
      { id: "loeschen", text: "Löschen", folge: "Falls die Warnung echt war, bleibt die Steuerung, wie sie ist.", wirkung: () => {}, danach: "Gelöscht. Es war tatsächlich eine Fälschung." },
    ], sonst: "loeschen",
  },
  {
    id: "vertrag", titel: "Ein Angebot vom Kraftwerk", icon: "⚡", wann: z => z.t > 9 * TAG,
    text: () => "Das Kraftwerk könnte euch dauerhaft mehr Strom schicken. Dafür will es Kupfer für die neue Leitung.",
    antworten: [
      { id: "ja", text: "14 kg Kupfer geben", folge: "600 W mehr aus dem Kabel. Bei einem Kabelschaden hilft das nicht.", geht: z => hat(z, "kupfer", 14), wirkung: z => { gib(z, "kupfer", -14); z.strom.versorgung += 600; }, danach: "Die neue Leitung steht: 600 W mehr." },
      { id: "nein", text: "Ablehnen und selbst vorsorgen", folge: "Das Kupfer bleibt für Motoren und Rohre.", wirkung: () => {}, danach: "Ihr bleibt unabhängiger." },
    ], sonst: "nein",
  },
];
export const funkspruch = (id: string) => FUNK.find(f => f.id === id)!;

/** Alle drei bis sechs Tage funkt jemand, immer zu einer vollen Stunde am Tag. */
const funkzeit = (saat: number, tag: number) => zufall(saat, 5000 + tag) < 0.24 || (tag % 5 === 3 && zufall(saat, 7000 + tag) < 0.5) ? tag * TAG + (9 + Math.floor(8 * zufall(saat, 6000 + tag))) * STUNDE : -1;

export function antworten(z: Zustand, wahl: string, ohne = false): string | null {
  const s = z.see, f = s?.frage && funkspruch(s.frage.id), a = f?.antworten.find(x => x.id === wahl);
  if (!s || !f || !a) return "Gerade wartet niemand auf eine Antwort.";
  if (a.geht && !a.geht(z)) return "Dafür fehlt euch gerade etwas.";
  s.frage = null;
  s.antworten.push({ id: f.id, wahl, t: z.t });
  a.wirkung(z);
  z.ereignisse.push({ t: z.t, art: "boot", schluessel: `antwort-${z.t}`, schwere: ohne ? 1 : 0, text: `${f.titel}: ${ohne ? "Keine Antwort. " : ""}${a.danach}` });
  return null;
}

/** Salzwasser, Dauerbetrieb, Zeit: Jedes Gerät braucht irgendwann eine Wartung, und mit den Tagen immer öfter. */
export const KLAPPERN = 2 * TAG;
function verschleiss(z: Zustand, vorausschau: boolean) {
  const s = z.see!;
  for (const g of z.geraete) {
    // Die Werkbank hält: Ohne sie ließe sich nichts mehr reparieren, auch sie selbst nicht.
    if (GERAETE[g.art].passiv || g.art === "werkbank" || g.defekt) continue;
    if (g.haelt === undefined) {
      if (vorausschau) continue;
      const tage = SEEGANG[s.stufe].haltbar * (0.6 + 0.8 * zufall(s.saat, 9000 + Number(g.id.slice(1)) * 97 + Math.floor(z.t / TAG))) / (1 + z.t / TAG / 100);
      g.haelt = z.t + Math.round(tage * 24) * STUNDE;
      g.klappert = false;
    }
    const wo = z.raeume.find(r => r.id === g.raum)!.name;
    if (!g.klappert && z.t >= g.haelt - KLAPPERN && !vorausschau) {
      g.klappert = true;
      z.ereignisse.push({ t: z.t, art: "bau", schluessel: `klappert-${g.id}-${g.haelt}`, schwere: 1, text: `${GERAETE[g.art].name} klappert (${wo}). Ohne Wartung fällt das Gerät in zwei Tagen aus.` });
    }
    if (g.klappert && z.t >= g.haelt) {
      g.defekt = true;
      g.laeuft = false; g.leistung = 0; g.umsatz = 0;
      z.ereignisse.push({ t: z.t, art: "strom", schluessel: `defekt-${g.id}-${g.haelt}`, schwere: 2, text: `${GERAETE[g.art].name} ist ausgefallen (${wo}).` });
    }
  }
}

/** Läuft nach jedem Takt. Die Vorausschau kennt nur, was schon angekündigt ist. */
export function seeTakt(z: Zustand, vorausschau = false) {
  // Alles hier geschieht zur vollen Stunde.
  if (z.t % STUNDE) return;
  const s = z.see!;
  boot(z);
  verschleiss(z, vorausschau);
  if (z.t % (SPAREN_ALLE * TAG) === 0) {
    z.strom.versorgung *= 1 - SEEGANG[s.stufe].schwund;
    z.ereignisse.push({ t: z.t, art: "strom", schluessel: `sparen-${z.t}`, schwere: 1, text: `Das Festland muss sparen: Aus dem Kabel kommen nur noch ${Math.round(z.strom.versorgung).toLocaleString("de-DE")} W.` });
  }
  if (vorausschau) return;
  for (const w of seekarte(s.saat, s.stufe)) if (w.warnung === z.t) {
    z.stoerungen.push({ ...w.stoerung });
    const d = (w.stoerung.von - z.t) / TAG, n = Math.round((w.stoerung.bis - w.stoerung.von) / TAG * 2) / 2;
    z.ereignisse.push({ t: z.t, art: "luft", schluessel: `wetter-${w.stoerung.von}`, schwere: 1, text: `${w.stoerung.icon} ${w.stoerung.name} angekündigt: in ${tage(Math.round(d * 2) / 2, "Tagen")}, für etwa ${tage(Math.max(0.5, n))}. ${wetterRat(w.stoerung)}` });
  }
  if (s.frage && z.t >= s.frage.bis) antworten(z, funkspruch(s.frage.id).sonst, true);
  const tag = Math.floor(z.t / TAG);
  if (!s.frage && tag >= 3 && funkzeit(s.saat, tag) === z.t) {
    const neulich = s.antworten.slice(-5).map(a => a.id), moeglich = FUNK.filter(f => !neulich.includes(f.id) && f.wann(z));
    if (!moeglich.length) return;
    const f = moeglich[Math.floor(zufall(s.saat, 8000 + tag) * moeglich.length)];
    s.frage = { id: f.id, t: z.t, bis: z.t + TAG };
    z.ereignisse.push({ t: z.t, art: "boot", schluessel: `funk-${z.t}`, schwere: 1, text: `Funkspruch: ${f.titel}.` });
  }
}
