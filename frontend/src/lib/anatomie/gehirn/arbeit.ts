/** Gehirn-Blatt ohne Bilder: Tätigkeiten mit ihren Stationen, Spiel, Rindenanteile und das Stoß-Modell. */

export type Blick = "links" | "mitte";
/** `innen`: liegt verdeckt, an dieser Stelle (Bildpunkte der Ansicht) steht nur ein gestrichelter Ring. */
export type Station = { teil: string; blick: Blick; text: string; innen?: { x: number; y: number; rx: number; ry: number } };

const l = (teil: string, text: string): Station => ({ teil, blick: "links", text });
const m = (teil: string, text: string): Station => ({ teil, blick: "mitte", text });
const hippocampus = (text: string): Station => ({ ...l("hippocampus", text), innen: { x: 148, y: 138, rx: 22, ry: 8 } });
const mandelkern = (text: string): Station => ({ ...l("corpus-amygdaloideum", text), innen: { x: 112, y: 142, rx: 12, ry: 10 } });

export const TAETIGKEITEN = [
  { id: "ball", name: "Ball fangen", stationen: [
    l("cortex-visualis", "Die Sehrinde sieht den Ball kommen."),
    l("lobus-parietalis", "Der Scheitellappen rechnet mit, wohin der Ball fliegt."),
    l("lobus-frontalis", "Der Stirnlappen entscheidet: Den fange ich."),
    l("gyrus-praecentralis", "Die Bewegungsrinde schickt den Befehl an Arm und Hand."),
    l("cerebellum", "Das Kleinhirn bessert die Bewegung laufend nach."),
    l("gyrus-postcentralis", "Die Fühlrinde spürt den Ball in der Hand."),
  ] },
  { id: "lesen", name: "Laut vorlesen", stationen: [
    l("cortex-visualis", "Die Sehrinde nimmt die Buchstaben auf."),
    l("area-wernicke", "Die Sprachregion für das Verstehen erkennt die Wörter."),
    l("area-broca", "Die Sprachregion für das Sprechen plant, wie die Wörter klingen sollen."),
    l("gyrus-praecentralis", "Die Bewegungsrinde bewegt Mund und Zunge."),
    l("cortex-auditivus", "Die Hörrinde hört die eigene Stimme."),
  ] },
  { id: "musik", name: "Musik hören", stationen: [
    l("cortex-auditivus", "Die Hörrinde erkennt Töne und Melodie."),
    hippocampus("Der Hippocampus hilft: Das Lied kenne ich doch!"),
    mandelkern("Der Mandelkern gibt dem Lied ein Gefühl."),
    l("gyrus-praecentralis", "Die Bewegungsrinde lässt den Fuß mitwippen."),
    l("cerebellum", "Das Kleinhirn hält den Takt genau."),
  ] },
  { id: "merken", name: "Sich etwas merken", stationen: [
    l("cortex-auditivus", "Du hörst eine neue Telefonnummer."),
    l("lobus-frontalis", "Der Stirnlappen hält sie kurz im Kopf."),
    hippocampus("Der Hippocampus speichert sie ab, wenn du sie wiederholst."),
    l("lobus-temporalis", "Im Schlaf wandert Gelerntes in die Rinde und bleibt dort lange."),
  ] },
  { id: "schreck", name: "Sich erschrecken", stationen: [
    m("thalamus", "Ein Knall! Der Thalamus leitet das Signal weiter."),
    mandelkern("Der Mandelkern schlägt Alarm, bevor du weißt, was es war."),
    m("hypothalamus", "Der Hypothalamus sorgt dafür, dass das Herz schneller schlägt."),
    l("cortex-auditivus", "Die Hörrinde prüft das Geräusch genauer."),
    l("lobus-frontalis", "Der Stirnlappen merkt: Nur ein Buch ist umgefallen. Fehlalarm."),
  ] },
];

export const SITUATIONEN = [
  { teil: "cortex-auditivus", text: "Es klingelt. Wo kommt das Signal vom Ohr in der Rinde an?", hinweis: "Sie sitzt am oberen Rand des Schläfenlappens." },
  { teil: "cerebellum", text: "Du balancierst auf einer Mauer. Was stimmt deine Bewegungen fein ab?", hinweis: "Suche unten hinten, unter dem Großhirn." },
  { teil: "cortex-visualis", text: "Die Ampel wird grün. Wo kommt das Signal der Augen in der Rinde an?", hinweis: "Die Stelle liegt ganz hinten." },
  { teil: "area-broca", text: "Du willst etwas sagen. Welche Stelle baut dafür die Wörter?", hinweis: "Sie liegt unten hinten im Stirnlappen." },
  { teil: "gyrus-postcentralis", text: "Jemand tippt dir auf die Schulter. Wo kommt die Berührung an?", hinweis: "Sie ist der Streifen gleich hinter der Zentralfurche." },
  { teil: "area-wernicke", text: "Eine Freundin erzählt etwas. Welche Stelle hilft dir, die Wörter zu verstehen?", hinweis: "Sie liegt oben hinten im Schläfenlappen." },
];

export type Aufgabe = "fuehlen" | "bewegen";
/** Stücke der Rinde von der Mittelspalte über den Scheitel zur Seite; Anteile in Prozent, nur ungefähr. */
export const STUECKE: { name: string; fuehlen: number; bewegen: number }[] = [
  ["Zehen und Fuß", 8, 5], ["Bein", 6, 6], ["Rumpf", 8, 4], ["Arm", 9, 8], ["Hand", 14, 14], ["Finger", 12, 16],
  ["Daumen", 7, 11], ["Gesicht", 11, 8], ["Lippen", 13, 15], ["Kiefer und Zunge", 8, 10], ["Rachen", 4, 3],
].map(([name, fuehlen, bewegen]) => ({ name, fuehlen, bewegen }) as { name: string; fuehlen: number; bewegen: number });

/** Wie viel Mal so viel Rinde haben Hand, Finger und Daumen zusammen wie der Rumpf? */
export function handZuRumpf(a: Aufgabe): number {
  const anteil = (...n: string[]) => STUECKE.filter(s => n.includes(s.name)).reduce((x, s) => x + s[a], 0);
  return anteil("Hand", "Finger", "Daumen") / anteil("Rumpf");
}

export const HIRN_GRAMM = 1400;
/** Was das Gehirn im Hirnwasser noch auf den Schädelboden drückt (Dichten 1,04 und 1,007 g/ml). */
export const GEWICHT_IM_WASSER = HIRN_GRAMM * (1 - 1.007 / 1.04);

/**
 * Stoß gegen den Kopf als gedämpfte Feder zwischen Schädel und Gehirn: Auslenkung je Takt,
 * 1 = das Gehirn stößt an den Knochen. Mit Hirnwasser ist der Ruck kleiner und stark gebremst.
 */
export function stoss(mitWasser: boolean): number[] {
  const [ruck, feder, bremse] = mitWasser ? [2.6, 40, 8] : [14, 30, 2.5];
  const dt = 1 / 150;
  let x = 0, v = ruck, spitze = 0;
  const weg: number[] = [0];
  for (let i = 1; i <= 450; i++) {
    v += (-feder * x - bremse * v) * dt;
    x += v * dt;
    if (Math.abs(x) > 1) { x = Math.sign(x); v *= -0.5; }
    // je Takt die weiteste Stelle behalten, sonst fällt der Anschlag zwischen zwei Takte
    if (Math.abs(x) > Math.abs(spitze)) spitze = x;
    if (i % 10 === 0) { weg.push(spitze); spitze = 0; }
  }
  return weg;
}
