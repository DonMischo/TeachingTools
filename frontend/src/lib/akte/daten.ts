/**
 * Das Schulfest als Datenbank: 60 erfundene Gäste, 8 Stände, rund 260 Besuche. Alles entsteht aus einer Startzahl;
 * dieselbe Zahl ergibt immer dasselbe Fest. Ein zweites Fest mit anderer Zahl prüft, ob eine Abfrage nur zufällig stimmt.
 */
import { zufallsquelle } from "@/lib/bausteine/zufall";
import type { Datenbank, Spalte, Zeile } from "./sql/typen";

const VORNAMEN = ["Ada", "Bela", "Cleo", "Davud", "Edda", "Fiete", "Gwen", "Hanno", "Ilka", "Jaron", "Kaya", "Levin", "Maja", "Nuri", "Oda", "Pepe", "Quirin", "Romy", "Samir", "Thea",
  "Umut", "Vera", "Wim", "Xenia", "Yara", "Zeno", "Alva", "Bo", "Carlo", "Dilan", "Elin", "Falk", "Greta", "Hatice", "Ivo", "Juna", "Kolja", "Lale", "Mio", "Nele",
  "Ole", "Paula", "Rasmus", "Selin", "Tamo", "Ulla", "Vito", "Wanda", "Yunus", "Zoe", "Aylin", "Bent", "Celia", "Devin", "Ebba", "Finja", "Goran", "Hedda", "Iven", "Jella"];
/** Nachnamen aus Tieren und Dingen, damit niemand echt gemeint sein kann */
const NACHNAMEN = ["Amsel", "Birnbaum", "Dachs", "Eichhorn", "Fährmann", "Grille", "Hummel", "Igel", "Juckreiz", "Kiesel", "Luchs", "Marder", "Nebel", "Otter", "Pfütze", "Quast", "Rabe", "Socke", "Tümpel", "Unke",
  "Vogelsang", "Wolke", "Zaunkönig", "Ahorn", "Brombeer", "Distel", "Eule", "Falter", "Ginster", "Hagebutte"];

export const SHIRTS = ["rot", "blau", "grün", "gelb", "weiß"] as const;
export const KOEPFE = ["keine", "Kappe", "Hut", "Krone", "Hasenohren"] as const;
export const STAENDE = [["Waffelstand", "Pausenhof"], ["Dosenwerfen", "Pausenhof"], ["Losbude", "Foyer"], ["Siegerpodest", "Sportplatz"], ["Torwand", "Sportplatz"], ["Schminktisch", "Foyer"], ["Buchflohmarkt", "Bibliothek"], ["Zuckerwatte", "Pausenhof"]] as const;
export const WAFFELN = 1, PODEST = 4;

export const SPALTEN: Record<"gaeste" | "besuche" | "staende", Spalte[]> = {
  gaeste: [{ name: "gast_id", art: "zahl", schluessel: true }, { name: "name", art: "text" }, { name: "klasse", art: "zahl" }, { name: "groesse", art: "zahl" }, { name: "shirt", art: "text" }, { name: "kopf", art: "text" }],
  besuche: [{ name: "besuch_id", art: "zahl", schluessel: true }, { name: "gast_id", art: "zahl", zeigtAuf: "gaeste" }, { name: "stand_id", art: "zahl", zeigtAuf: "staende" }, { name: "zeit", art: "zeit" }],
  staende: [{ name: "stand_id", art: "zahl", schluessel: true }, { name: "name", art: "text" }, { name: "ort", art: "text" }],
};

export const uhr = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const FEST = { von: 14 * 60, bis: 17 * 60 };

/** Wählt aus `werte` nach Gewicht */
function ziehe<T>(r: () => number, werte: readonly T[], gewichte?: readonly number[]): T {
  if (!gewichte) return werte[Math.floor(r() * werte.length)];
  let x = r() * gewichte.reduce((a, b) => a + b, 0); for (let i = 0; i < werte.length; i++) if ((x -= gewichte[i]) < 0) return werte[i]; return werte[werte.length - 1];
}

/** Merkmale aus den ersten vier Aussagen (lib/akte/fall.ts) */
export const passtZurBeschreibung = (g: Zeile) => g.kopf === "Kappe" && (g.shirt === "blau" || g.shirt === "grün") && g.klasse !== 10 && Number(g.groesse) >= 155;

/**
 * Die Spur des Falls: Drei, auf die die Beschreibung passt, waren zur Tatzeit am Podest, dazu fünf andere. Eine der drei
 * Personen hat fünf Waffeln geholt; zwei Unbeteiligte auch, damit die Waffeln allein nichts beweisen.
 */
function legeSpur(gaeste: Zeile[], besuche: Zeile[]) {
  const passt = gaeste.filter(passtZurBeschreibung), drei = [passt[1], passt[2], passt[4]].filter(Boolean), andere = gaeste.filter(g => !passtZurBeschreibung(g));
  if (drei.length < 3) return; const taeter = drei[1];
  const weg = (wer: (b: Zeile) => boolean) => { for (let i = besuche.length - 1; i >= 0; i--) if (wer(besuche[i])) besuche.splice(i, 1); };
  const plan = (g: Zeile, p: [string, number][]) => { weg(b => b.gast_id === g.gast_id); for (const [zeit, stand_id] of p) besuche.push({ besuch_id: 0, gast_id: g.gast_id, stand_id, zeit }); };
  weg(b => b.stand_id === PODEST && String(b.zeit) >= "15:30" && String(b.zeit) <= "16:10");
  plan(taeter, [["14:08", 1], ["14:33", 1], ["14:58", 2], ["15:14", 1], ["15:31", 1], ["15:52", 4], ["16:09", 7], ["16:34", 1]]);
  plan(drei[0], [["14:12", 5], ["14:47", 1], ["15:20", 8], ["15:43", 4], ["16:16", 1], ["16:41", 3]]);
  plan(drei[2], [["14:21", 6], ["15:03", 2], ["15:36", 1], ["15:58", 4], ["16:30", 8]]);
  plan(andere[11], [["14:02", 1], ["14:29", 1], ["15:05", 1], ["15:41", 1], ["16:20", 1], ["16:50", 5]]);
  plan(andere[30], [["14:15", 3], ["14:36", 1], ["15:01", 1], ["15:33", 1], ["15:57", 1], ["16:44", 1]]);
  ["15:40", "15:46", "15:49", "15:55", "16:00"].forEach((zeit, i) => besuche.push({ besuch_id: 0, gast_id: andere[4 + i * 9 % andere.length].gast_id, stand_id: PODEST, zeit }));
  // Kurz vor und nach der Tatzeit war auch jemand da: Die Grenzen zählen
  [["15:34", 2], ["15:38", 21], ["16:03", 25], ["16:08", 33]].forEach(([zeit, i]) => besuche.push({ besuch_id: 0, gast_id: andere[i as number].gast_id, stand_id: PODEST, zeit }));
}

export function baueFest(startzahl: number): Datenbank {
  const r = zufallsquelle(startzahl), mische = <T,>(l: readonly T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const vor = mische(VORNAMEN), gaeste: Zeile[] = [], besuche: Zeile[] = [];
  for (let i = 0; i < 60; i++) {
    const klasse = 5 + Math.floor(r() * 6);
    gaeste.push({ gast_id: i + 1, name: `${vor[i]} ${ziehe(r, NACHNAMEN)}`, klasse, groesse: Math.round(130 + klasse * 3.2 + (r() + r() - .4) * 13), shirt: ziehe(r, SHIRTS), kopf: ziehe(r, KOEPFE, [20, 20, 7, 7, 6]) });
  }
  // Die Armbänder: jeder geht von Stand zu Stand. Am Podest steht nur ab und zu jemand.
  for (const g of gaeste) {
    let t = FEST.von + Math.floor(r() * 25), waffeln = 0;
    while (t < FEST.bis) {
      const s = ziehe(r, [1, 2, 3, 4, 5, 6, 7, 8], [waffeln > 3 ? 0 : 6, 5, 4, 2.4, 5, 3, 3, 5]); if (s === WAFFELN) waffeln++;
      besuche.push({ besuch_id: 0, gast_id: g.gast_id, stand_id: s, zeit: uhr(t) }); t += 22 + Math.floor(r() * 38);
    }
  }
  legeSpur(gaeste, besuche);
  besuche.sort((a, b) => String(a.zeit).localeCompare(String(b.zeit)) || Number(a.gast_id) - Number(b.gast_id)); besuche.forEach((b, i) => { b.besuch_id = i + 1; });
  const staende: Zeile[] = STAENDE.map(([name, ort], i) => ({ stand_id: i + 1, name, ort }));
  return { tabellen: [{ name: "gaeste", spalten: SPALTEN.gaeste, zeilen: gaeste }, { name: "besuche", spalten: SPALTEN.besuche, zeilen: besuche }, { name: "staende", spalten: SPALTEN.staende, zeilen: staende }] };
}
