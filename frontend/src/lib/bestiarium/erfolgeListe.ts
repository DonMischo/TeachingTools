/**
 * Die Erfolge des Bestiariums (Definitionen). Das Gerüst steht in erfolge.ts. Die meisten Erfolge zählen etwas im Spielstand und werden beim
 * Ereignis »stand« geprüft (Bestiarium.tsx meldet es, sobald sich etwas Zählbares ändert); wenige hängen an einem einzelnen Ereignis.
 * Reine Daten und Rechnung, ohne React.
 */
import { KARTEN, REGIONEN, SPIELBARE_REGIONEN, karteMit, type Text } from "./daten";
import { startkarten } from "./deck";
import { EREIGNISSE } from "./ereignisse";
import { STUFEN, hueterBesiegt, stufeVon } from "./stufen";
import { zaehlen, type Stand } from "./stand";
import { registriere, type ErfolgDef } from "./erfolge";

const T = (de: string, en: string): Text => ({ de, en });
const hat = (s: Stand, id: string) => s.karten[id] === "getroffen" || s.karten[id] === "studiert";
/** Die zwölf Startkarten sind geschenkt, nicht gesammelt: Sie zählen für »Erster Fang« und die Sammel-Leiter nicht mit */
let startSet: Set<string> | undefined;
const geschenkt = () => (startSet ??= new Set(startkarten("village")));
const gesammelt = (s: Stand) => Object.entries(s.karten).filter(([id, x]) => (x === "getroffen" || x === "studiert") && !geschenkt().has(id)).length;
const studiert = (s: Stand) => Object.values(s.karten).filter(x => x === "studiert").length;
const dreisterne = (s: Stand) => KARTEN.filter(k => k.sterne === 3 && hat(s, k.id)).length;
const anz = (x: unknown[] | undefined) => x?.length ?? 0;

/**
 * Eine Leiter von Erfolgen für dieselbe Zahl (zum Beispiel 1, 10, 50, 100 Siege): `zahl` liest sie aus dem Spielstand.
 * Name und Text kommen aus den Schwellen. Die Stufen bilden eine Reihe: Die Liste zeigt sie als einen Stapel.
 */
function leiter(id: string, icon: string, zahl: (s: Stand) => number, stufen: { ab: number; name: Text; text: Text; geheim?: boolean }[], bei: ErfolgDef["bei"] = ["stand"]): ErfolgDef[] {
  return stufen.map(st => ({
    id: `${id}_${st.ab}`, name: st.name, text: st.text, icon, geheim: st.geheim, bei, reihe: id,
    pruefe: (s: Stand) => zahl(s) >= st.ab,
    fortschritt: (s: Stand) => ({ hat: Math.min(zahl(s), st.ab), ziel: st.ab }),
  }));
}

const REGION_ERFOLGE: ErfolgDef[] = SPIELBARE_REGIONEN.map(r => {
  const karten = KARTEN.filter(k => k.region === r);
  const name = REGIONEN[r]?.name ?? T(r, r);
  return {
    id: `komplett_${r}`, icon: r.startsWith("village_") ? "🏘️" : "📚", bei: ["stand"], reihe: "komplett",
    name: T(`${name.de}: vollständig`, `${name.en}: complete`),
    text: T(`Sammle alle ${karten.length} Karten aus »${name.de}«.`, `Collect all ${karten.length} cards from “${name.en}”.`),
    pruefe: (s: Stand) => karten.length > 0 && karten.every(k => hat(s, k.id)),
    fortschritt: (s: Stand) => ({ hat: zaehlen(s, r).getroffen, ziel: karten.length }),   // getroffen zählt die studierten schon mit
  } satisfies ErfolgDef;
});
const BASIS = SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_"));
const DOERFER = SPIELBARE_REGIONEN.filter(r => r.startsWith("village_"));
const besucht = (s: Stand, liste: readonly string[]) => liste.filter(r => !!s.entdeckt?.[r]).length;

export const ERFOLGE_LISTE: ErfolgDef[] = [
  // ── Sammeln ────────────────────────────────────────────────────────────────
  ...leiter("karten", "🃏", gesammelt, [
    { ab: 1, name: T("Erster Fang", "First catch"), text: T("Gewinne deine erste Karte.", "Win your first card.") },
    { ab: 25, name: T("Wesenfreund", "Friend of creatures"), text: T("Sammle 25 Karten.", "Collect 25 cards.") },
    { ab: 100, name: T("Sammlerin", "Collector"), text: T("Sammle 100 Karten.", "Collect 100 cards.") },
    { ab: 250, name: T("Bestiarium-Hüterin", "Keeper of the bestiary"), text: T("Sammle 250 Karten.", "Collect 250 cards.") },
    { ab: 500, name: T("Archivarin der Fabelwelt", "Archivist of fables"), text: T("Sammle 500 Karten.", "Collect 500 cards.") },
  ]),
  ...leiter("studiert", "⭐", studiert, [
    { ab: 1, name: T("Wissbegierig", "Curious"), text: T("Studiere deine erste Karte.", "Study your first card.") },
    { ab: 10, name: T("Fleißige Schülerin", "Diligent student"), text: T("Studiere 10 Karten.", "Study 10 cards.") },
    { ab: 50, name: T("Gelehrte", "Scholar"), text: T("Studiere 50 Karten.", "Study 50 cards.") },
    { ab: 150, name: T("Weise des Bestiariums", "Sage of the bestiary"), text: T("Studiere 150 Karten.", "Study 150 cards.") },
  ]),
  ...leiter("drei", "🌟", dreisterne, [
    { ab: 1, name: T("Hoher Besuch", "High-ranking guest"), text: T("Besitze eine Karte mit drei Sternen.", "Own a three-star card.") },
    { ab: 10, name: T("Spitzenkarten", "Top cards"), text: T("Besitze 10 Karten mit drei Sternen.", "Own 10 three-star cards.") },
    { ab: 30, name: T("Hort der Großen", "Hoard of the great"), text: T("Besitze 30 Karten mit drei Sternen.", "Own 30 three-star cards.") },
  ]),
  {
    id: "legende", icon: "👑", bei: ["stand"], name: T("Legendenjäger", "Legend hunter"), text: T("Gewinne die Karte eines legendären Wesens.", "Win the card of a legendary creature."),
    pruefe: s => KARTEN.some(k => k.begegnung === "legendary_duel" && hat(s, k.id)),
  },
  ...REGION_ERFOLGE,
  {
    id: "alle_gebiete_komplett", icon: "🏆", bei: ["stand"], name: T("Vollständiges Bestiarium", "The complete bestiary"), text: T("Schließe alle Gebiete ab: Jede Karte ist dein.", "Complete every area: every card is yours."),
    pruefe: s => SPIELBARE_REGIONEN.every(r => KARTEN.filter(k => k.region === r).every(k => hat(s, k.id))),
    fortschritt: s => ({ hat: SPIELBARE_REGIONEN.filter(r => KARTEN.filter(k => k.region === r).every(k => hat(s, k.id))).length, ziel: SPIELBARE_REGIONEN.length }),
  },
  // ── Duelle ─────────────────────────────────────────────────────────────────
  ...leiter("siege", "⚔️", s => s.siege ?? 0, [
    { ab: 1, name: T("Erster Sieg", "First victory"), text: T("Gewinne dein erstes Duell.", "Win your first duel.") },
    { ab: 10, name: T("Duellant", "Duellist"), text: T("Gewinne 10 Duelle.", "Win 10 duels.") },
    { ab: 50, name: T("Kartenmeisterin", "Card master"), text: T("Gewinne 50 Duelle.", "Win 50 duels.") },
    { ab: 150, name: T("Legende der Orte", "Legend of places"), text: T("Gewinne 150 Duelle.", "Win 150 duels.") },
  ]),
  ...leiter("trainer", "🎓", s => new Set(s.trainer ?? []).size, [
    { ab: 1, name: T("Herausforderin", "Challenger"), text: T("Besiege deinen ersten Trainer.", "Beat your first trainer.") },
    { ab: 10, name: T("Lernender Gegner", "Learning rival"), text: T("Besiege 10 verschiedene Trainer.", "Beat 10 different trainers.") },
    { ab: 30, name: T("Trainerschreck", "Terror of trainers"), text: T("Besiege 30 verschiedene Trainer.", "Beat 30 different trainers.") },
    { ab: 60, name: T("Alle Hände geschüttelt", "Every hand shaken"), text: T("Besiege 60 verschiedene Trainer.", "Beat 60 different trainers.") },
  ]),
  ...leiter("hueter", "🛡️", s => hueterBesiegt(s), [
    { ab: 1, name: T("Wegbereiterin", "Pathfinder"), text: T("Besiege deinen ersten Hüter.", "Beat your first keeper.") },
    { ab: 3, name: T("Geselle der Hüter", "Journeyman of keepers"), text: T("Besiege 3 Hüter.", "Beat 3 keepers.") },
    { ab: 6, name: T("Hüterbezwingerin", "Keeper conqueror"), text: T("Besiege 6 Hüter.", "Beat 6 keepers.") },
    { ab: 10, name: T("Herrin aller Gebiete", "Lady of all areas"), text: T("Besiege 10 Hüter.", "Beat 10 keepers.") },
  ]),
  ...[2, 3, 4, 5].map(nr => ({
    id: `stufe_${nr}`, icon: "🎖️", bei: ["stand"] as ErfolgDef["bei"], reihe: "stufe", name: STUFEN[nr - 1].name, text: T(`Erreiche die Stufe »${STUFEN[nr - 1].name.de}«.`, `Reach the level “${STUFEN[nr - 1].name.en}”.`),
    pruefe: (s: Stand) => stufeVon(s).nr >= nr,
  } satisfies ErfolgDef)),
  {
    id: "unbesiegt", icon: "🔥", bei: ["stand", "duell"], name: T("Auf der Siegesstraße", "On a winning streak"), text: T("Gewinne fünf Duelle hintereinander.", "Win five duels in a row."),
    pruefe: s => (s.lauf?.length ?? 0) >= 5 && s.lauf!.every(x => x === 1),
  },
  {
    id: "aussenseiter", icon: "🐺", bei: ["duell"], name: T("Außenseiter", "Underdog"), text: T("Gewinne gegen einen Gegner, der deutlich stärker war als du.", "Beat an opponent who was clearly stronger than you."),
    pruefe: (_s, e) => e.typ === "duell" && e.ergebnis === "sieg0" && (e.verhaeltnis ?? 0) >= 1.15,
  },
  {
    id: "schwerer_weg", icon: "🔥", bei: ["duell"], name: T("Der schwere Weg", "The hard road"), text: T("Gewinne ein Duell im schweren Modus.", "Win a duel in hard mode."),
    pruefe: (s, e) => e.typ === "duell" && e.ergebnis === "sieg0" && !!s.schwer,
  },
  {
    id: "schwerer_hueter", icon: "💀", bei: ["duell"], name: T("Keine halben Sachen", "No half measures"), text: T("Besiege einen Hüter im schweren Modus.", "Beat a keeper in hard mode."), geheim: true,
    pruefe: (s, e) => e.typ === "duell" && e.ergebnis === "sieg0" && e.gegner === "hueter" && !!s.schwer,
  },
  {
    id: "kleine_helden", icon: "🐭", bei: ["stand"], name: T("Heer der Kleinen", "Army of the small"), text: T("Spiele auf Stufe Geselle oder höher ein Deck, das zur Hälfte aus Einsterne-Karten besteht.", "Play a deck of journeyman level or higher that is half one-star cards."),
    pruefe: s => stufeVon(s).nr >= 2 && !!s.deck && s.deck.length >= 18 && s.deck.filter(id => karteMit(id)?.sterne === 1).length * 2 >= s.deck.length,
  },
  ...leiter("arena", "🏟️", s => s.arenaSiege ?? 0, [
    { ab: 1, name: T("Arenaneuling", "Arena rookie"), text: T("Gewinne ein Arena-Duell.", "Win an arena duel.") },
    { ab: 10, name: T("Arenameister", "Arena master"), text: T("Gewinne 10 Arena-Duelle.", "Win 10 arena duels.") },
  ]),
  // ── Welt und Reisen ────────────────────────────────────────────────────────
  ...leiter("reise", "🧭", s => besucht(s, BASIS), [
    { ab: 3, name: T("Wanderin", "Wanderer"), text: T("Besuche 3 Gebiete.", "Visit 3 areas.") },
    { ab: 6, name: T("Weitgereist", "Far-travelled"), text: T("Besuche 6 Gebiete.", "Visit 6 areas.") },
    { ab: BASIS.length, name: T("Alle Wege gegangen", "Every road walked"), text: T("Besuche alle Gebiete des Alten Landes.", "Visit every area of the old lands.") },
  ]),
  ...leiter("doerfer", "🏘️", s => besucht(s, DOERFER), [
    { ab: 1, name: T("Fremde im Dorf", "Stranger in the village"), text: T("Besuche ein Kulturdorf.", "Visit a culture village.") },
    { ab: 5, name: T("Kulturreisende", "Culture traveller"), text: T("Besuche 5 Kulturdörfer.", "Visit 5 culture villages.") },
    { ab: DOERFER.length, name: T("Um die Welt", "Around the world"), text: T("Besuche alle Kulturdörfer.", "Visit every culture village.") },
  ]),
  ...leiter("steine", "🔷", s => anz(s.steine), [
    { ab: 3, name: T("Steinkundig", "Stone-wise"), text: T("Berühre 3 Teleportsteine.", "Touch 3 teleport stones.") },
    { ab: 10, name: T("Netz der Steine", "Network of stones"), text: T("Berühre 10 Teleportsteine.", "Touch 10 teleport stones.") },
  ]),
  ...leiter("truhen", "📦", s => anz(s.truhen), [
    { ab: 1, name: T("Schatzsucherin", "Treasure hunter"), text: T("Öffne deine erste Truhe.", "Open your first chest.") },
    { ab: 25, name: T("Plünderer", "Plunderer"), text: T("Öffne 25 Truhen.", "Open 25 chests.") },
  ]),
  ...leiter("mimiken", "😈", s => anz(s.mimiken), [
    { ab: 1, name: T("Gebissen!", "Bitten!"), text: T("Entlarve deine erste Mimik.", "Unmask your first mimic.") },
    { ab: 10, name: T("Mimikjägerin", "Mimic hunter"), text: T("Entlarve 10 Mimiken.", "Unmask 10 mimics.") },
  ]),
  ...leiter("verliese", "🕳️", s => Object.values(s.verliese ?? {}).filter(v => v.mal >= 1).length, [
    { ab: 1, name: T("Hinab!", "Down we go!"), text: T("Schließe ein Verlies ab.", "Clear a dungeon.") },
    { ab: 5, name: T("Höhlenforscherin", "Cave explorer"), text: T("Schließe 5 Verliese ab.", "Clear 5 dungeons.") },
    { ab: 15, name: T("Tief unter der Welt", "Deep below the world"), text: T("Schließe 15 Verliese ab.", "Clear 15 dungeons.") },
  ]),
  ...leiter("rituale", "🔥", s => Object.keys(s.ritual ?? {}).length, [
    { ab: 1, name: T("Rufende", "Caller"), text: T("Führe dein erstes Ritual an einem Versteck durch.", "Perform your first ritual at a hideout.") },
    { ab: 8, name: T("Beschwörerin", "Summoner"), text: T("Führe an 8 Verstecken Rituale durch.", "Perform rituals at 8 hideouts.") },
  ]),
  ...leiter("geruechte", "🗣️", s => anz(Object.keys(s.hinweisZeit ?? {})), [
    { ab: 1, name: T("Ein offenes Ohr", "An open ear"), text: T("Höre dein erstes Gerücht.", "Hear your first rumour.") },
    { ab: 10, name: T("Gerüchteküche", "Rumour mill"), text: T("Höre Gerüchte von 10 verschiedenen Leuten.", "Hear rumours from 10 different people.") },
  ]),
  // ── Handwerk und Besitz ───────────────────────────────────────────────────
  ...leiter("schmieden", "⚒️", s => s.geschmiedet ?? 0, [
    { ab: 1, name: T("Lehrling am Amboss", "Apprentice at the anvil"), text: T("Fertige dein erstes Stück.", "Make your first piece.") },
    { ab: 10, name: T("Schmiedemeisterin", "Master smith"), text: T("Fertige 10 Stücke.", "Make 10 pieces.") },
  ]),
  { id: "fackel", icon: "🔥", bei: ["stand"], name: T("Es werde Licht", "Let there be light"), text: T("Baue deine Fackel.", "Build your torch."), pruefe: s => s.tasche.includes("fackel") || !!s.gefertigt?.includes("fackel") },
  ...leiter("taler", "🪙", s => s.taler ?? 0, [
    { ab: 500, name: T("Beutel voll", "Full purse"), text: T("Besitze 500 Taler.", "Own 500 thalers.") },
    { ab: 5000, name: T("Reich geworden", "Gotten rich"), text: T("Besitze 5000 Taler.", "Own 5000 thalers.") },
  ]),
  { id: "begleiter", icon: "🐾", bei: ["stand"], name: T("Treuer Freund", "Faithful friend"), text: T("Nimm ein Wesen als Begleiter mit.", "Take a creature along as a companion."), pruefe: s => !!s.begleiter },
  ...leiter("favoriten", "♥", s => anz(s.favoriten), [
    { ab: 10, name: T("Lieblingsstücke", "Favourites"), text: T("Markiere 10 Karten als Favoriten.", "Mark 10 cards as favourites.") },
  ]),
  { id: "vorlagen", icon: "📑", bei: ["stand"], name: T("Taktikerin", "Tactician"), text: T("Speichere 3 Deck-Vorlagen.", "Save 3 deck templates."), pruefe: s => anz(s.vorlagen) >= 3 },
  // ── Tag und Nacht ──────────────────────────────────────────────────────────
  { id: "bett", icon: "🛏️", bei: ["geschlafen"], name: T("Gut geschlafen", "Slept well"), text: T("Schlafe in einem Bett.", "Sleep in a bed."), pruefe: (_s, e) => e.typ === "geschlafen" && e.wo === "bett" },
  { id: "lager", icon: "🏕️", bei: ["geschlafen"], name: T("Unter freiem Himmel", "Under the open sky"), text: T("Schlafe in deinem Lager in der Wildnis.", "Sleep in your camp in the wild."), pruefe: (_s, e) => e.typ === "geschlafen" && e.wo === "lager" },
  ...leiter("naechte", "🌙", s => s.nachtNr ?? 0, [
    { ab: 10, name: T("Nachtschwärmerin", "Night owl"), text: T("Erlebe 10 Nächte.", "Live through 10 nights.") },
    { ab: 50, name: T("Kind der Nacht", "Child of the night"), text: T("Erlebe 50 Nächte.", "Live through 50 nights.") },
  ]),
  ...EREIGNISSE.filter(e => e.art !== "nachtbesuch").map(e => ({
    id: `ereignis_${e.id}`, icon: "🌑", bei: ["stand"] as ErfolgDef["bei"], geheim: true, reihe: "ereignis", name: e.name, text: e.art === "sarg" ? T("Wecke, was in der Gruft schläft.", "Wake what sleeps in the crypt.") : e.art === "wache" ? T("Besänftige den Wächter der Unterwelt.", "Soothe the guardian of the underworld.") : e.art === "auftauchen" ? T("Sei zur rechten Zeit am rechten Ort, wenn sich etwas zeigt.", "Be in the right place at the right time when something shows itself.") : e.art === "koeder" && e.ort !== "city" ? T("Locke ein scheues Wesen mit dem richtigen Köder an.", "Lure a shy creature with the right bait.") : e.art === "jagd" ? T("Lass dich von einem Wesen durch die Nacht jagen.", "Let a creature stalk you through the night.") : T("Erlebe, was in der Stadt nachts geschieht.", "Experience what happens in the city at night."),
    pruefe: (s: Stand) => s.ereignisse?.[e.id] !== undefined,
  } satisfies ErfolgDef)),
  { id: "vampir", icon: "🧛", bei: ["stand"], geheim: true, name: T("Besuch in der Nacht", "A visit in the night"), text: T("Lass den Vampir herein.", "Let the vampire in."), pruefe: s => s.ereignisse?.vampir !== undefined },
];

registriere(ERFOLGE_LISTE);
