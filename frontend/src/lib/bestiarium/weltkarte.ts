/**
 * Weltkarte des Bestiariums: Was man auf dem Weg gesehen hat, bleibt auf der Karte (Nebel des Krieges), und wichtige Dinge
 * werden markiert: Händler, Truhen, entlarvte Mimiken, Wesen, Teleportsteine. Reine Rechnung, ohne React.
 *
 * Aufgedeckt wird in Blöcken von BLOCK × BLOCK Feldern rund um die Spielfigur (Stand.entdeckt). Wesen, die man gesehen hat,
 * merkt sich Stand.gesichtet mit Ort und Feld. Eine Mimik gilt erst als bekannt, wenn sie sich gezeigt hat (Stand.mimiken):
 * Vorher sieht sie aus wie jede Truhe.
 */
import { DORFLEUTE, ortName, regionVon, STADT, wegOffen, type Punkt } from "./welt";
import { KARTEN, KLASSEN, REGIONEN, WERTE, type Text } from "./daten";
import { HUETER_RANG, TRAINER, trainerAuf, trainerBesiegt } from "./gegner";
import { gebietStufe, stufeNr } from "./stufen";
import { imUmland, stellen, truhen, wesenPlan, type Welt } from "./weltbau";
import { TARNUNGEN, type Tarnung } from "./mimik";
import { versteckt, type Stand } from "./stand";
import { EREIGNISSE, freieWesen, type Wann } from "./ereignisse";
import { dingName, zugangFehlt } from "./zugang";

const T = (de: string, en: string): Text => ({ de, en });
/** »eine Truhe«, »ein Fass« … für die Beschreibung der Mimik */
const ARTIKEL: Record<Tarnung, Text> = { truhe: T("eine Truhe", "a chest"), fass: T("ein Fass", "a barrel"), stumpf: T("ein hohler Baumstumpf", "a hollow stump"), korb: T("ein Weidenkorb", "a wicker basket"), lore: T("eine Erzlore", "an ore cart"), rucksack: T("ein Rucksack", "a backpack") };

export const BLOCK = 4;
/** so weit sieht man (in Feldern) */
export const SICHT = 7;

/** Wann sich ein Wesen zeigt (Hinweis auf der Weltkarte) */
const ZEIT_HINWEIS: Record<Wann, Text> = {
  daemmerung: T("Nur in der Dämmerung, am Morgen und am Abend.", "Only at dusk and dawn."),
  nacht: T("Nur nachts.", "Only at night."),
  vollmond: T("Nur in Vollmondnächten (jede siebte Nacht).", "Only on full-moon nights (every seventh night)."),
  dezember: T("Nur im Dezember.", "Only in December."),
  rauhnaechte: T("Nur in den Rauhnächten (25. Dezember bis 6. Januar).", "Only in the Twelve Nights (25 December to 6 January)."),
};
export type MarkeArt = "haendler" | "truhe" | "mimik" | "wesen" | "stein" | "kaempfer" | "koeder" | "nachtgast" | "sarg" | "wache" | "auftauchen" | "portal" | "ausgang";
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

/**
 * Ab diesem Anteil gilt eine Karte als ganz erkundet: Manche Ecken (hinter Wasser, Felsen oder dem Kartenrand) erreicht
 * man nie. Dann zeigt die Karte 100 %, der Nebel verschwindet ganz, und alle Markierungen sind zu sehen.
 */
export const VOLL_AB = 0.94;

/** Anteil aufgedeckter Blöcke 0…1; ab VOLL_AB genau 1 (ganz erkundet) */
export function aufgedeckt(s: Stand, welt: Welt, ort: string): number {
  const k = welt.orte[ort];
  if (!k) return 0;
  const gesamt = Math.ceil(k.breite / BLOCK) * Math.ceil(k.hoehe / BLOCK);
  const anteil = Math.min(1, (s.entdeckt?.[ort]?.length ?? 0) / gesamt);
  return anteil >= VOLL_AB ? 1 : anteil;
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
 * Reihenfolge der Regionen innerhalb einer Zeile der Weltkarte: erst die Grundregionen, dann die Kulturdörfer, Nachbarn
 * möglichst nebeneinander. Regionen, die hier fehlen, kommen ans Ende ihrer Zeile.
 */
const REIHE: string[] = [
  "mountains", "sky", "ice", "castle", "underworld", "desert", "rainforest", "sea", "graveyard", "caves", STADT, "village", "waters", "dark_forest", "mythic_forest", "forest", "moor",
  "village_japan", "village_china", "village_africa", "village_oceania",
  "village_southeast_asia", "village_steppe", "village_india", "village_middle_east", "village_americas",
];
/**
 * Wo liegt welche Region auf der Weltkarte? Nach der Stufe der Leute dort sortiert (gebietStufe: so stark spielen Trainer
 * und Hüter): je Stufe eine Zeile, die leichteste oben, leere Stufen fallen weg. In der Zeile gilt die Reihenfolge von REIHE.
 */
export function weltLayout(welt: Welt): Record<string, Punkt> {
  const regionen = Object.keys(welt.orte).filter(r => !welt.orte[r].innen && !r.includes("-"));
  const platz = (r: string) => { const i = REIHE.indexOf(r); return i < 0 ? REIHE.length : i; };
  const stufen = [...new Set(regionen.map(gebietStufe))].sort((a, b) => a - b);
  const pos: Record<string, Punkt> = {};
  stufen.forEach((stufe, y) => regionen.filter(r => gebietStufe(r) === stufe)
    .sort((a, b) => platz(a) - platz(b) || a.localeCompare(b))
    .forEach((r, x) => { pos[r] = [x, y]; }));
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
  const voll = aufgedeckt(s, welt, ort) >= 1;   // ganz erkundet: auch die unerreichbaren Ecken gelten als gesehen
  const sichtbar = (p: Punkt) => voll || istEntdeckt(s, ort, p);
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
      info: [T("Mimik", "Mimic"), T(`Sie sieht aus wie ${ARTIKEL[tr.tarnung].de} und beißt. Wer sie im Duell besiegt, bekommt ihren Hort und eine Karte.`, `It looks like ${ARTIKEL[tr.tarnung].en} and bites. Beat it in a duel to take its hoard and a card.`)] });
    else { const n = TARNUNGEN[tr.tarnung].name; aus.push({ art: "truhe", p: tr.p, id: tr.schluessel, text: n, info: [n, T("Etwas liegt darin. Aber nicht jedes Versteck ist, was es scheint.", "Something lies inside. But not every hiding place is what it seems.")] }); }
  }
  // Gerüchte: Wer von einem Wesen gehört hat, bekommt seinen Fundort auf der Karte (auch auf noch nicht aufgedeckten Feldern: Das Gerücht
  // verrät die Gegend). Steht es in einem Haus, zeigt die Markierung dessen Tür. Gesehene Wesen haben unten ihre eigene Markierung.
  const gerueckte = Object.entries(s.karten).filter(([id, st]) => st === "geruecht" && !s.gesichtet?.[id]).map(([id]) => KARTEN.find(x => x.id === id)).filter((x): x is NonNullable<typeof x> => !!x && x.region === ort);
  if (gerueckte.length) {
    const plan = wesenPlan(welt, ort, freieWesen(ort));
    for (const karte of gerueckte) {
      const h = plan.heim.get(karte.id);
      const p = !h ? undefined : h.ort === ort ? h.p : k.tueren?.find(tu => tu.ziel === h.ort)?.p;
      if (!p) continue;
      const klasse = KLASSEN[karte.klasse];
      aus.push({
        art: "wesen", p, id: `geruecht:${karte.id}`, text: karte.name,
        info: [T("Gerücht gehört", "Rumour heard"), T(`Du weißt von ${karte.name.de}. Geh hin und sprich es an, um seine Karte zu gewinnen.`, `You know of ${karte.name.en}. Go there and approach it to win its card.`),
          T(`${klasse.icon} ${klasse.name.de} · ${"★".repeat(karte.sterne)}${h && h.ort !== ort ? " · in einem Haus" : ""}`, `${klasse.icon} ${klasse.name.en} · ${"★".repeat(karte.sterne)}${h && h.ort !== ort ? " · inside a house" : ""}`)],
      });
    }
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
  // Lockplätze: Hier legt man einen Köder aus (Fallensteller), und nachts kommt etwas. Der Wasserspeier wacht nachts auf.
  for (const e of EREIGNISSE) {
    if (e.ort !== ort || !e.p || e.art === "nachtbesuch") continue;
    const p = imUmland(welt, ort, e.p);
    if (!sichtbar(p)) continue;
    if (e.art === "auftauchen") {
      aus.push({ art: "auftauchen", p, id: e.id, text: e.name, info: [T("Zeigt sich zu seiner Zeit", "Shows itself in its own time"), e.beschreibung, ZEIT_HINWEIS[e.wann ?? "nacht"]] });
      continue;
    }
    if (e.art === "sarg" || e.art === "wache") {
      aus.push({ art: e.art, p, id: e.id, text: e.name, info: [e.art === "wache" ? T("Wächter", "Guardian") : T("Sarg", "Coffin"), e.beschreibung, e.nurNachts ? T("Nur nachts tut sich hier etwas.", "Only at night does anything happen here.") : T("Hier schläft etwas, das sich wecken lässt.", "Something sleeps here that can be woken.")] });
      continue;
    }
    const koeder = e.art === "koeder";
    aus.push({
      art: koeder ? "koeder" : "nachtgast", p, id: e.id, text: e.name,
      info: [koeder ? T("Lockplatz", "Lure spot") : T("Nachtgast", "Night guest"), e.beschreibung,
        koeder ? (e.nurNachts ? T("Köder auslegen: nur nachts. Köder baut der Fallensteller.", "Lay a lure here: at night only. The trapper makes lures.") : T("Köder auslegen: jederzeit, dann ist eine Weile Pause. Köder baut der Fallensteller.", "Lay a lure here: at any time, then it rests for a while. The trapper makes lures.")) : T("Nachts wacht hier etwas auf.", "Something wakes up here at night.")],
    });
  }
  // Teleportstein: eingetragen, sobald man das Feld gesehen hat; berührt man ihn, bringt er einen von überall hierher und zurück
  if (k.stein && sichtbar(k.stein)) {
    const an = !!s.steine?.includes(ort) || ort === STADT;
    aus.push({ art: "stein", p: k.stein, text: an ? T("Teleportstein", "Teleport stone") : T("Teleportstein (noch nicht berührt)", "Teleport stone (not touched yet)"),
      info: [T("Teleportstein", "Teleport stone"), an ? T("Berühr ihn, und er bringt dich jederzeit zurück in die Hauptstadt.", "Touch it and it brings you back to the capital at any time.") : T("Berühr ihn einmal, damit du später hierher reisen kannst.", "Touch it once so you can travel here later.")] });
  }
  // Übergänge in die Nachbargebiete (Ausgänge am Kartenrand): Wohin führt der Weg, und ist er schon offen?
  for (const a of k.ausgaenge ?? []) {
    if (!sichtbar(a.p)) continue;
    const ziel = ortName(a.ziel) ?? REGIONEN[a.ziel]?.name;   // Regionen tragen ihren Namen in REGIONEN, nicht in der Karte
    const offen = wegOffen(s, ort, a.ziel);
    const fehlt = offen ? zugangFehlt(s, a.ziel) : null;
    aus.push({ art: "ausgang", p: a.p, id: `ausgang:${a.ziel}`, text: ziel ? T(`Weg nach ${ziel.de}`, `Way to ${ziel.en}`) : T("Weg zum Nachbargebiet", "Way to the next area"),
      info: [T("Übergang", "Area exit"), ziel ? T(`Führt nach ${ziel.de}.`, `Leads to ${ziel.en}.`) : T("Führt in ein anderes Gebiet.", "Leads to another area."),
        offen && fehlt ? T(`Du brauchst: ${dingName(fehlt.ding, "de")}. ${fehlt.tipp.de}`, `You need: ${dingName(fehlt.ding, "en")}. ${fehlt.tipp.en}`)
          : offen ? T("Der Weg ist offen.", "The way is open.") : T("Der Hüter dieser Gegend versperrt den Weg, bis du ihn besiegt hast.", "The keeper of this area bars the way until you beat them.")] });
  }
  // Portale in die Tiefe: Ruinenbögen, Höhleneingänge und Tropfsteine führen in ein Verlies
  for (const st of stellen(welt, ort)) {
    if (st.tat !== "verlies" || !sichtbar(st.p)) continue;
    aus.push({ art: "portal", p: st.p, id: `portal:${st.nr}`, text: T("Eingang in die Tiefe", "Way down"),
      info: [T("Portal", "Portal"), T("Ein Eingang in ein Verlies: Räume voller Wesen, Schätze und ein Boss am Ende.", "An entrance to a dungeon: rooms full of creatures, treasure and a boss at the end.")] });
  }
  return aus;
}
