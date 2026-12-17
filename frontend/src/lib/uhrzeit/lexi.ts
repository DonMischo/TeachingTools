/**
 * Ereignisse, die die Uhrzeit-Sim an Lexi meldet (src/module/uhrzeit/lexi.json: `bei`).
 * Sie sind dieselben, die die Sim an die Sitzung meldet: `geloest(art)` bei richtiger Antwort und
 * `erkundet(text, zähler)` mit dem Zähler.
 */
import { ARTEN } from "./aufgaben";

export const UHRZEIT_EREIGNISSE: string[] = [
  ...ARTEN.map(a => `geloest:${a.id}`),
  "erkundet:uhr", "erkundet:ampm", "erkundet:plan", "erkundet:abgehakt",
];

/** Hinweis nach einer falschen Antwort, je Aufgabenart (sagt Lexi; ohne sie steht er in der Sim). */
export const HINWEIS: Record<string, string> = {
  lesen: "Schau zuerst auf den kurzen roten Zeiger: Das ist die Stunde. Dann auf den langen blauen: Das sind die Minuten.",
  zuordnen: "Schau zuerst auf den kurzen roten Zeiger: Das ist die Stunde. Dann auf den langen blauen: Das sind die Minuten.",
  tagesteil: "Denk an den Himmel: Wann scheint die Sonne? Wann ist es dunkel?",
  aktivitaet: "Überlege: Was tust du morgens, was mittags und was abends?",
  ampm: "AM ist vor 12 Uhr mittags, PM ist danach.",
  spanne: "Zähl vom Anfang an weiter: erst die Stunden, dann die Minuten.",
};
