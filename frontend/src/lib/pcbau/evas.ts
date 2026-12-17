/**
 * EVAS am echten PC: Ein Tastendruck läuft als Signal durch die Teile. Fehlt eins, bleibt er dort stecken.
 * Reine Rechnung ohne React; gezeichnet wird in components/pcbau/Evas.tsx.
 */

export type Gruppe = "E" | "V" | "A" | "S";
export const GRUPPEN: Record<Gruppe, { name: string; icon: string; farbe: string; frage: string }> = {
  E: { name: "Eingabe", icon: "⌨️", farbe: "#38bdf8", frage: "Was geht hinein?" },
  V: { name: "Verarbeitung", icon: "🧠", farbe: "#f472b6", frage: "Was wird gerechnet und entschieden?" },
  A: { name: "Ausgabe", icon: "🖥️", farbe: "#fbbf24", frage: "Was kommt heraus?" },
  S: { name: "Speicherung", icon: "💾", farbe: "#a78bfa", frage: "Was soll sich der Computer merken?" },
};
export const ALLE_GRUPPEN = Object.keys(GRUPPEN) as Gruppe[];

export type StationId = "tastatur" | "maus" | "cpu" | "gpu" | "ram" | "m2" | "monitor" | "lautsprecher";
export const STATIONEN: Record<StationId, { name: string; gruppe: Gruppe; aussen?: boolean; text: string }> = {
  tastatur: { name: "Tastatur", gruppe: "E", aussen: true, text: "macht aus deinem Tastendruck ein Signal" },
  maus: { name: "Maus", gruppe: "E", aussen: true, text: "meldet, worauf du klickst" },
  cpu: { name: "Prozessor (CPU)", gruppe: "V", text: "rechnet und entscheidet, was passieren soll" },
  gpu: { name: "Grafikkarte (GPU)", gruppe: "V", text: "rechnet das Bild für den Monitor aus" },
  ram: { name: "Arbeitsspeicher (RAM)", gruppe: "S", text: "merkt sich alles ganz schnell, aber nur mit Strom" },
  m2: { name: "SSD", gruppe: "S", text: "merkt sich alles dauerhaft, auch ohne Strom" },
  monitor: { name: "Monitor", gruppe: "A", aussen: true, text: "zeigt dir das Bild" },
  lautsprecher: { name: "Lautsprecher", gruppe: "A", aussen: true, text: "macht aus dem Signal einen Ton" },
};
export const ALLE_STATIONEN = Object.keys(STATIONEN) as StationId[];

/** aus · an · kein-system: an, aber ohne SSD fehlt das Betriebssystem · piept und dunkel: startet nicht */
export type Lage = "aus" | "an" | "kein-system" | "piept" | "dunkel";
export type Stand = { lage: Lage; text: string; datei: string | null; fehlt: StationId[] };
export const START: Stand = { lage: "aus", text: "", datei: null, fehlt: [] };

export type Aktion = { art: "taste"; zeichen: string } | { art: "ton" } | { art: "speichern" } | { art: "oeffnen" };

export const MAX_TEXT = 12;

const WEGE: Record<Aktion["art"], StationId[]> = {
  taste: ["tastatur", "cpu", "ram", "gpu", "monitor"],
  ton: ["maus", "cpu", "lautsprecher"],
  speichern: ["maus", "cpu", "ram", "m2"],
  oeffnen: ["maus", "cpu", "m2", "ram", "gpu", "monitor"],
};

/** `weg`: die Stationen, die das Signal erreicht; `halt`: das fehlende Teil, an dem es stecken bleibt. */
export type Ergebnis = { stand: Stand; weg: StationId[]; halt: StationId | null };

const fehlt = (s: Stand, id: StationId) => s.fehlt.includes(id);

export function tue(s: Stand, a: Aktion): Ergebnis {
  if (s.lage !== "an") return { stand: s, weg: [], halt: null };
  const voll = WEGE[a.art];
  const i = voll.findIndex(id => fehlt(s, id));
  const weg = i < 0 ? voll : voll.slice(0, i);
  const halt = i < 0 ? null : voll[i];
  let stand = s;
  // Gemerkt wird, sobald das Signal im Speicher ankommt, auch wenn danach kein Bild mehr folgt.
  if (a.art === "taste" && weg.includes("ram")) stand = { ...s, text: (s.text + a.zeichen).slice(-MAX_TEXT) };
  if (a.art === "speichern" && weg.includes("m2")) stand = { ...s, datei: s.text };
  if (a.art === "oeffnen" && weg.includes("ram")) stand = { ...s, text: s.datei ?? "" };
  return { stand, weg, halt };
}

/** Der Knopf am Gehäuse. Ausschalten leert den Arbeitsspeicher, die Datei auf der SSD bleibt. */
export function schalter(s: Stand): Stand {
  if (s.lage !== "aus") return { ...s, lage: "aus", text: "" };
  const lage: Lage = fehlt(s, "cpu") ? "dunkel" : fehlt(s, "ram") ? "piept" : fehlt(s, "m2") ? "kein-system" : "an";
  return { ...s, lage, text: "" };
}

/** Teil heraus oder wieder hinein. Innen schraubt man nur ohne Strom: Der PC geht dabei aus. */
export function umstecken(s: Stand, id: StationId): Stand {
  const raus = !fehlt(s, id);
  const neu = { ...s, fehlt: raus ? [...s.fehlt, id] : s.fehlt.filter(x => x !== id) };
  return STATIONEN[id].aussen ? neu : { ...neu, lage: "aus", text: "" };
}

/** Sieht man etwas auf dem Bildschirm? */
export const bildDa = (s: Stand) => (s.lage === "an" || s.lage === "kein-system") && !fehlt(s, "monitor") && !fehlt(s, "gpu");

// ── Was ist kaputt? ──────────────────────────────────────────────────────────

export type Fall = { id: string; klage: string; defekt: StationId; aufloesung: string };
export const FAELLE: Fall[] = [
  { id: "stumm", klage: "Das Spiel läuft, aber ich höre keine Schritte.", defekt: "lautsprecher", aufloesung: "Das Bild kommt an, nur der Ton nicht. Also ist ein Teil der Ausgabe kaputt." },
  { id: "stillstand", klage: "Ich drücke wie wild auf die Tasten, aber es kommt kein Buchstabe.", defekt: "tastatur", aufloesung: "Klicken geht noch. Nur was von den Tasten kommt, erreicht den Computer nicht: ein Teil der Eingabe." },
  { id: "klick", klage: "Tippen geht, aber kein Klick kommt an.", defekt: "maus", aufloesung: "Was du tippst, erscheint. Nur die Klicks fehlen: ein anderer Teil der Eingabe." },
  { id: "schwarz", klage: "Der Computer läuft und macht Töne, aber ich sehe nichts. Eine neue Grafikkarte ist schon drin.", defekt: "monitor", aufloesung: "Der Ton beweist: Gerechnet wird. Nur das Bild kommt nicht heraus, und die Grafikkarte ist neu." },
  { id: "vergesslich", klage: "Nach dem Einschalten steht da nur: Kein Betriebssystem gefunden.", defekt: "m2", aufloesung: "Das Betriebssystem und alle Dateien liegen auf der SSD. Ohne sie weiß der Computer nicht, was er tun soll." },
  { id: "piepen", klage: "Ich drücke den Knopf, und es piept nur.", defekt: "ram", aufloesung: "So meldet der Computer, dass ihm der Arbeitsspeicher fehlt. Ohne ihn kann er nicht starten." },
  { id: "tot", klage: "Die Lüfter drehen sich, aber sonst passiert gar nichts. Es piept nicht einmal.", defekt: "cpu", aufloesung: "Strom ist da, aber niemand rechnet. Die Verarbeitung fehlt." },
];

// ── Geräte untersuchen ───────────────────────────────────────────────────────

export type Bauteil = { name: string; gruppen: Gruppe[]; warum: string };
export type Alltagsgeraet = { id: string; name: string; icon: string; netz: string; teile: Bauteil[] };
export const ALLTAGSGERAETE: Alltagsgeraet[] = [
  {
    id: "konsole", name: "Spielkonsole", icon: "🎮",
    netz: "Für Spiele mit Freunden im Internet braucht sie das Netzwerk. Allein spielen geht meistens auch ohne.",
    teile: [
      { name: "Knöpfe am Controller", gruppen: ["E"], warum: "Du drückst, die Konsole bekommt ein Signal." },
      { name: "Vibration im Controller", gruppen: ["A"], warum: "Die Konsole lässt ihn zittern. Das Signal kommt zu dir heraus." },
      { name: "Prozessor", gruppen: ["V"], warum: "Er rechnet aus, ob du getroffen wurdest." },
      { name: "Fernseher", gruppen: ["A"], warum: "Er zeigt das Bild." },
      { name: "Eingebaute SSD", gruppen: ["S"], warum: "Hier liegen Spiele und Spielstände." },
    ],
  },
  {
    id: "automat", name: "Fahrkartenautomat", icon: "🎫",
    netz: "Er fragt über das Netzwerk bei der Bank nach, wenn du mit Karte zahlst.",
    teile: [
      { name: "Touchscreen", gruppen: ["E", "A"], warum: "Er zeigt die Fahrkarten und merkt, wo du tippst. Beides!" },
      { name: "Münzprüfer", gruppen: ["E"], warum: "Er meldet, welche Münze du eingeworfen hast." },
      { name: "Rechner im Inneren", gruppen: ["V"], warum: "Er rechnet aus, wie viel Geld noch fehlt." },
      { name: "Fahrkartendrucker", gruppen: ["A"], warum: "Die Fahrkarte kommt heraus." },
      { name: "Speicher mit den Preisen", gruppen: ["S"], warum: "Die Preise müssen auch nach einem Stromausfall noch da sein." },
    ],
  },
  {
    id: "uhr", name: "Smartwatch", icon: "⌚",
    netz: "Nachrichten bekommt sie über eine Funkverbindung, oft über dein Handy.",
    teile: [
      { name: "Pulssensor", gruppen: ["E"], warum: "Er misst deinen Puls. Auch Messen ist Eingabe, ganz ohne Taste." },
      { name: "Touchscreen", gruppen: ["E", "A"], warum: "Er zeigt etwas an und merkt, wo du tippst." },
      { name: "Vibrationsmotor", gruppen: ["A"], warum: "Er stupst dich an, wenn eine Nachricht kommt." },
      { name: "Winziger Prozessor", gruppen: ["V"], warum: "Er zählt aus den Bewegungen deine Schritte." },
      { name: "Speicherchip", gruppen: ["S"], warum: "Er merkt sich deine Schritte der ganzen Woche." },
    ],
  },
  {
    id: "handy", name: "Smartphone", icon: "📱",
    netz: "Chat und Videos brauchen das Netzwerk. Fotos machen und ansehen geht ohne.",
    teile: [
      { name: "Kamera", gruppen: ["E"], warum: "Licht geht hinein und wird zu Daten." },
      { name: "Mikrofon", gruppen: ["E"], warum: "Deine Stimme geht hinein." },
      { name: "Lautsprecher", gruppen: ["A"], warum: "Der Ton kommt heraus." },
      { name: "Prozessor", gruppen: ["V"], warum: "Er macht das Foto heller und findet Gesichter." },
      { name: "Speicherchip", gruppen: ["S"], warum: "Hier bleiben Fotos und Apps." },
    ],
  },
];

export const gleicheGruppen = (a: Gruppe[], b: Gruppe[]) => a.length === b.length && a.every(x => b.includes(x));

// ── Mein Spiel ───────────────────────────────────────────────────────────────

export type SpielKarte = { titel: string } & Record<Gruppe, string>;
export const LEERE_KARTE: SpielKarte = { titel: "", E: "", V: "", A: "", S: "" };

/** Die EVAS-Karte als Textdatei (Markdown): lesbar in jedem Editor und wieder zu öffnen. */
export function karteAlsText(k: SpielKarte): string {
  return [`# EVAS-Karte: ${k.titel.trim() || "Mein Spiel"}`, ...ALLE_GRUPPEN.flatMap(g => ["", `## ${GRUPPEN[g].name}`, "", k[g].trim()])].join("\n") + "\n";
}

/** Liest eine gespeicherte Karte; null, wenn es keine ist. */
export function karteAusText(text: string): SpielKarte | null {
  const ohneBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const zeilen = ohneBom.split(/\r?\n/);
  const kopf = zeilen.find(z => z.startsWith("# EVAS-Karte:"));
  if (!kopf) return null;
  const k: SpielKarte = { ...LEERE_KARTE, titel: kopf.slice("# EVAS-Karte:".length).trim() };
  let g: Gruppe | undefined;
  const teile: Record<Gruppe, string[]> = { E: [], V: [], A: [], S: [] };
  for (const z of zeilen) {
    if (z.startsWith("## ")) g = ALLE_GRUPPEN.find(x => GRUPPEN[x].name === z.slice(3).trim());
    else if (g) teile[g].push(z);
  }
  for (const x of ALLE_GRUPPEN) k[x] = teile[x].join("\n").trim();
  return k;
}
