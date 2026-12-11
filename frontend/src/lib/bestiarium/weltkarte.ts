/**
 * Weltkarte des Bestiariums: Was man auf dem Weg gesehen hat, bleibt auf der Karte (Nebel des Krieges), und wichtige Dinge
 * werden markiert: Händler, Truhen, entlarvte Mimiken, Wesen, Teleportsteine. Reine Rechnung, ohne React.
 *
 * Aufgedeckt wird in Blöcken von BLOCK × BLOCK Feldern rund um die Spielfigur (Stand.entdeckt). Wesen, die man gesehen hat,
 * merkt sich Stand.gesichtet mit Ort und Feld. Eine Mimik gilt erst als bekannt, wenn sie sich gezeigt hat (Stand.mimiken):
 * Vorher sieht sie aus wie jede Truhe.
 */
import { DORFLEUTE, regionVon, STADT, type Punkt } from "./welt";
import { KARTEN, KLASSEN, WERTE, type Text } from "./daten";
import { HUETER_RANG, TRAINER, trainerAuf, trainerBesiegt } from "./gegner";
import { stufeNr } from "./stufen";
import { truhen, type Welt } from "./weltbau";
import { versteckt, type Stand } from "./stand";

const T = (de: string, en: string): Text => ({ de, en });

export const BLOCK = 4;
/** so weit sieht man (in Feldern) */
export const SICHT = 7;

export type MarkeArt = "haendler" | "truhe" | "mimik" | "wesen" | "stein" | "kaempfer";
export interface Marke {
  art: MarkeArt; p: Punkt; text: Text; /** zum Beispiel Kartenklasse oder Laden */ id?: string;
  /** Bild statt des Standardbildes der Art (zum Beispiel Hammer für die Schmiede) */ icon?: string;
  /** Beim Daraufzeigen: was die Markierung bedeutet, Zeile für Zeile (die erste ist die Art, zum Beispiel »Händler«) */ info?: Text[];
}

const LADEN_TEXT: Record<string, { icon: string; art: Text; was: Text }> = {
  waren: { icon: "🛒", art: T("Händler", "Trader"), was: T("Verkauft Gaben für Wesen: Brei, Honig, Kerzen und mehr.", "Sells gifts for creatures: porridge, honey, candles and more.") },
  ausruestung: { icon: "🛡️", art: T("Rüstmeister", "Armourer"), was: T("Verkauft Ausrüstung für das Duell.", "Sells gear for the duel.") },
  schaetze: { icon: "💎", art: T("Schatzhändler", "Treasure trader"), was: T("Verkauft seltene Schätze und starke Ausrüstung.", "Sells rare treasures and strong gear.") },
  grund: { icon: "🎒", art: T("Hausierer", "Peddler"), was: T("Einfache Ausrüstung und Material zum Schmieden.", "Basic gear and smithing material.") },
  schmiede: { icon: "⚒️", art: T("Schmiede", "Smithy"), was: T("Schmiedet aus Material neue Ausrüstung.", "Forges new gear from material.") },
  arena: { icon: "🏟️", art: T("Arena", "Arena"), was: T("Duelle gegen Eintritt, mit Preisen und seltenem Material.", "Duels for an entry fee, with prizes and rare material.") },
};

const schluessel = (bx: number, by: number) => `${bx},${by}`;

/** Gibt es auf dieser Karte einen Nebel? Innenräume zählen nicht: Sie sind Teil ihrer Region. */
export const hatKarte = (welt: Welt, ort: string) => !!welt.orte[ort] && !welt.orte[ort].innen;

/** Deckt die Blöcke rund um `p` auf. Ändert sich nichts, kommt derselbe Stand zurück. */
export function aufdecken(s: Stand, welt: Welt, ort: string, p: Punkt, radius = SICHT): Stand {
  const k = welt.orte[ort];
  if (!k || k.innen) return s;
  const alt = new Set(s.entdeckt?.[ort] ?? []);
  const neu: string[] = [];
  for (let y = Math.max(0, p[1] - radius); y <= Math.min(k.hoehe - 1, p[1] + radius); y++) {
    for (let x = Math.max(0, p[0] - radius); x <= Math.min(k.breite - 1, p[0] + radius); x++) {
      if (Math.hypot(x - p[0], y - p[1]) > radius + 0.5) continue;
      const key = schluessel(Math.floor(x / BLOCK), Math.floor(y / BLOCK));
      if (!alt.has(key)) { alt.add(key); neu.push(key); }
    }
  }
  if (!neu.length) return s;
  return { ...s, entdeckt: { ...s.entdeckt, [ort]: [...(s.entdeckt?.[ort] ?? []), ...neu] } };
}

export const istEntdeckt = (s: Stand, ort: string, [x, y]: Punkt): boolean =>
  !!s.entdeckt?.[ort]?.includes(schluessel(Math.floor(x / BLOCK), Math.floor(y / BLOCK)));

/** Anteil aufgedeckter Blöcke 0…1 */
export function aufgedeckt(s: Stand, welt: Welt, ort: string): number {
  const k = welt.orte[ort];
  if (!k) return 0;
  const gesamt = Math.ceil(k.breite / BLOCK) * Math.ceil(k.hoehe / BLOCK);
  return Math.min(1, (s.entdeckt?.[ort]?.length ?? 0) / gesamt);
}

/** Merkt ein gesehenes Wesen (nur, wenn sich sein Platz geändert hat) */
export function sichten(s: Stand, id: string, ort: string, p: Punkt): Stand {
  const alt = s.gesichtet?.[id];
  if (alt && alt.ort === ort && alt.p[0] === p[0] && alt.p[1] === p[1]) return s;
  return { ...s, gesichtet: { ...s.gesichtet, [id]: { ort, p } } };
}

/** Eine Truhe hat sich als Mimik entpuppt */
export function mimikEntlarvt(s: Stand, schl: string): Stand {
  return s.mimiken?.includes(schl) ? s : { ...s, mimiken: [...(s.mimiken ?? []), schl] };
}

/**
 * Wo liegt welche Region auf der Weltkarte? Die Ausgänge der Regionen ergeben keinen ebenen Plan (das Dorf hat vier Nachbarn
 * im Norden), deshalb ist die Anordnung von Hand gelegt: Nachbarn liegen, wo es geht, auch auf der Karte nebeneinander.
 * Regionen, die hier fehlen, werden rechts angehängt.
 */
const ANORDNUNG: string[][] = [
  ["mountains", "castle", "graveyard", "caves"],
  [STADT, "village", "waters", "dark_forest"],
  ["mythic_forest", "forest", "moor"],
];
export function weltLayout(welt: Welt): Record<string, Punkt> {
  const pos: Record<string, Punkt> = {};
  ANORDNUNG.forEach((zeile, y) => zeile.forEach((r, x) => { if (welt.orte[r]) pos[r] = [x, y]; }));
  let n = 0;
  for (const r of Object.keys(welt.orte)) if (!pos[r] && !welt.orte[r].innen && !r.includes("-")) pos[r] = [n++, ANORDNUNG.length];
  return pos;
}


/**
 * Markierungen einer Karte; es erscheinen nur Dinge auf aufgedeckten Feldern. Wesen, die man schon getroffen hat, brauchen
 * keine Markierung mehr.
 */
export function markierungen(welt: Welt, s: Stand, ort: string): Marke[] {
  const k = welt.orte[ort];
  if (!k) return [];
  const aus: Marke[] = [];
  const sichtbar = (p: Punkt) => istEntdeckt(s, ort, p);
  // Händler: draußen auf ihrem Platz, in Häusern an der Tür des Hauses
  for (const [leuteOrt, liste] of Object.entries(welt.leute ?? DORFLEUTE)) {
    for (const n of liste) {
      if (!n.laden || regionVon(leuteOrt) !== ort) continue;
      const p = leuteOrt === ort ? n.p : k.tueren?.find(t => t.ziel === leuteOrt)?.p;
      if (!p || !sichtbar(p)) continue;
      const l = LADEN_TEXT[n.laden] ?? LADEN_TEXT.waren;
      aus.push({ art: "haendler", p, id: n.id, icon: l.icon, text: T(`${n.name.de} (${l.art.de})`, `${n.name.en} (${l.art.en})`), info: [l.art, l.was] });
    }
  }
  // Leute, die zum Duell fordern: Trainer, die man noch nicht besiegt hat, und der Hüter der Region
  for (const [leuteOrt, liste] of Object.entries(welt.leute ?? DORFLEUTE)) {
    if (regionVon(leuteOrt) !== ort) continue;
    for (const n of liste) {
      const key = trainerAuf(leuteOrt, n.id);
      const hueter = n.id === "hueter" && leuteOrt === ort && ort !== STADT;
      if (!(key ? !trainerBesiegt(s.trainer, key) : hueter && !s.hueter?.includes(ort))) continue;
      if (n.laden) continue;   // Händler sind schon markiert
      const p = leuteOrt === ort ? n.p : k.tueren?.find(t => t.ziel === leuteOrt)?.p;
      if (!p || !sichtbar(p)) continue;
      const rang = key ? TRAINER[key].rang : HUETER_RANG[ort] ?? 3;
      const fokus = key ? WERTE.find(w => w.key === TRAINER[key].fokus) : undefined;
      aus.push({
        art: "kaempfer", p, id: key ?? `hueter:${ort}`, text: T(`${n.name.de} (fordert dich heraus)`, `${n.name.en} (wants a duel)`),
        info: [hueter ? T("Hüter der Gegend", "Keeper of the region") : T("Trainer", "Trainer"), T(`Will ein Duell. Stufe: ${stufeNr(rang).name.de}.`, `Wants a duel. Level: ${stufeNr(rang).name.en}.`),
          ...(fokus ? [T(`Spielt auf ${fokus.name.de}.`, `Plays for ${fokus.name.en}.`)] : []),
          T(hueter ? "Wer gewinnt, öffnet den Weg in die Nachbarregionen." : "Der erste Sieg hebt dein Kartenlimit und bringt eine Karte.", hueter ? "Whoever wins opens the way to the neighbouring regions." : "The first win raises your card limit and brings a card.")],
      });
    }
  }
  // Truhen und entlarvte Mimiken
  for (const tr of truhen(welt, ort)) {
    if (s.truhen?.includes(tr.schluessel) || !sichtbar(tr.p)) continue;
    if (tr.mimik && s.mimiken?.includes(tr.schluessel)) aus.push({ art: "mimik", p: tr.p, id: tr.schluessel, text: T("Mimik: Wer sie besiegt, bekommt ihren Hort", "Mimic: whoever beats it gets its hoard"),
      info: [T("Mimik", "Mimic"), T("Sie sieht aus wie eine Truhe und beißt. Wer sie im Duell besiegt, bekommt ihren Hort und eine Karte.", "It looks like a chest and bites. Beat it in a duel to take its hoard and a card.")] });
    else aus.push({ art: "truhe", p: tr.p, id: tr.schluessel, text: T("Truhe", "Chest"), info: [T("Truhe", "Chest"), T("Etwas liegt darin. Aber nicht jede Truhe ist, was sie scheint.", "Something lies inside. But not every chest is what it seems.")] });
  }
  // Wesen, die man gesehen hat und noch nicht getroffen
  for (const [id, g] of Object.entries(s.gesichtet ?? {})) {
    if (g.ort !== ort || !sichtbar(g.p)) continue;
    const st = s.karten[id];
    if (st === "getroffen" || st === "studiert") continue;
    const karte = KARTEN.find(x => x.id === id);
    if (!karte || versteckt(karte)) continue;
    const klasse = KLASSEN[karte.klasse];
    aus.push({
      art: "wesen", p: g.p, id, text: st === "geruecht" ? karte.name : T("Ein Wesen", "A creature"),
      info: st === "geruecht"
        ? [T("Gerücht gehört", "Rumour heard"), T(`Du weißt von ${karte.name.de}. Sprich es an, um seine Karte zu gewinnen.`, `You know of ${karte.name.en}. Approach it to win its card.`),
          T(`${klasse.icon} ${klasse.name.de} · ${"★".repeat(karte.sterne)}`, `${klasse.icon} ${klasse.name.en} · ${"★".repeat(karte.sterne)}`)]
        : [T("Unbekanntes Wesen", "Unknown creature"), T("Du hast es gesehen, aber noch nicht angesprochen. Frag Leute nach Gerüchten, um mehr zu erfahren.", "You have seen it but not spoken to it. Ask people for rumours to learn more.")],
    });
  }
  if (k.stein && s.steine?.includes(ort) && sichtbar(k.stein)) aus.push({ art: "stein", p: k.stein, text: T("Teleportstein", "Teleport stone"), info: [T("Teleportstein", "Teleport stone"), T("Berühr ihn, und er bringt dich jederzeit zurück in die Hauptstadt.", "Touch it and it brings you back to the capital at any time.")] });
  return aus;
}
