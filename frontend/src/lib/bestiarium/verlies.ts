/**
 * Verliese: Höhleneingänge, Ruinenbögen und Tropfsteingrotten führen unter die Erde. Im Innersten wartet ein starkes Wesen (drei
 * Sterne oder legendär); davor liegen Begegnungen, in denen Wesen angreifen.
 *
 * Man geht mit seinem Deck hinein, nicht mit der ganzen Sammlung: Das Kartenlimit gilt auch hier unten.
 *
 * Ein Verlies steht unter zwei Werten, die am Eingang angeschrieben sind: dem Hauptwert und dem Nebenwert (die beiden besten Werte
 * des Wesens im Innersten, zum Beispiel Stärke und Magie). So lässt sich das Deck vorher darauf abstimmen.
 *
 *  - Kampfwert einer Karte: Hauptwert plus die Hälfte des Nebenwerts (abgerundet), eigene studierte Karten +1.
 *  - Größe: In allen Begegnungen zusammen greifen so viele Karten an, wie eine Spielerin der Stufe dabeihat: Maß ist das Deck in der
 *    Mitte ihres Kartenbands (verliesDeck: Lehrling 15, Geselle 21 …). Ein leichtes Verlies hat knapp die Hälfte davon an Angreifern
 *    (Lehrling: 7), die schwersten so viele, wie das Deck Karten hat (Lehrling: 15).
 *  - Tiefe: Die Begegnungen werden schwerer, je tiefer man kommt: erst eine Karte, dann mehr (höchstens sechs), und die Karten
 *    selbst werden stärker.
 *  - Begegnung: Du hältst mit höchstens einer Karte mehr dagegen. Wer mindestens so viel aufbringt wie die Angreifer, kommt durch.
 *    Jede eingesetzte Karte ist für die übrigen Begegnungen verbraucht, auch wenn die Begegnung verloren geht.
 *  - Im Innersten: ein gewöhnliches Kartenduell »Drei Orte« mit dem ganzen Deck, mit dem man hineingegangen ist.
 *
 * Wertung: Der Anspruch eines Verlieses ist die Summe der Kampfwerte aller Angreifer. Er wird am Höchstwert gemessen: an dem, was
 * das beste Deck, das eine Spielerin der Stufe haben darf (so viele Karten wie verliesDeck, Sterne und Dreisterne-Karten im Rahmen der
 * Stufe), in genau diesen beiden Werten aufbrächte. Aus dem Anteil ergibt sich die Einstufung: normal, schwer, episch, legendär.
 * So passen Größe und Stärke der Angreifer zu dem, was man auf dieser Stufe mitbringen kann.
 *
 * Alles ist fest je Welt, Stelle, Besuch und Stufe, damit Tests nicht würfeln.
 */
import { KARTEN, SPIELBARE_REGIONEN, type Karte, type Text, type Wert } from "./daten";
import { besterWert } from "./duell";
import { kannDuell } from "./gegner";
import type { Stand } from "./stand";
import { stufeNr, type StufeNr } from "./stufen";
import type { BiotopArt } from "./umland";
import { NACHBARN, zufallAus } from "./welt";

export interface Raum { /** Karten, die in dieser Begegnung angreifen (1 bis 6) */ angreifer: string[] }
export type Schwere = "normal" | "schwer" | "episch" | "legendaer";
export const SCHWEREN: Schwere[] = ["normal", "schwer", "episch", "legendaer"];
export const SCHWERE: Record<Schwere, { name: Text; farbe: string; icon: string; /** ab diesem Anteil am Höchstwert */ ab: number }> = {
  normal: { name: { de: "Normal", en: "Normal" }, farbe: "#16a34a", icon: "🟢", ab: 0 },
  schwer: { name: { de: "Schwer", en: "Hard" }, farbe: "#2563eb", icon: "🔵", ab: 0.34 },
  episch: { name: { de: "Episch", en: "Epic" }, farbe: "#9333ea", icon: "🟣", ab: 0.48 },
  legendaer: { name: { de: "Legendär", en: "Legendary" }, farbe: "#d97706", icon: "🟠", ab: 0.62 },
};
/** Einstufung nach dem Anteil des Anspruchs am Höchstwert */
export const schwereVon = (wertung: number): Schwere => [...SCHWEREN].reverse().find(x => wertung >= SCHWERE[x].ab) ?? "normal";

export interface Verlies {
  key: string;
  region: string;
  art: BiotopArt;
  name: Text;
  /** unter diesen Werten steht das Verlies: Hauptwert zählt ganz, Nebenwert halb */
  haupt: Wert; neben: Wert;
  /** Begegnungen von vorn nach hinten: Sie werden schwerer */
  raeume: Raum[];
  /** das Wesen im Innersten */
  boss: Karte;
  legendaer: boolean;
  /** Stufe, auf der das Wesen im Innersten sein Duell spielt: bei normalen und schweren Verliesen die eigene, bei epischen eine, bei legendären zwei darüber */
  rang: StufeNr;
  /** für diese Stufe der Spielerin ist das Verlies gebaut (Größe und Höchstwert hängen daran) */
  stufe: StufeNr;
  /** so viele Karten greifen in allen Begegnungen zusammen an */
  karten: number;
  /** Anspruch: Summe der Kampfwerte aller Angreifer; davon der Hauptwert und der Nebenwert (ungeteilt) */
  anspruch: number; summeHaupt: number; summeNeben: number;
  /** Höchstwert: was das beste Deck einer Spielerin der Stufe (verliesDeck Karten, Sterne im Rahmen der Stufe) in diesen beiden Werten aufbringt */
  hoechst: number;
  /** Anteil des Anspruchs am Höchstwert (0 bis etwa 0,8) und die Einstufung daraus */
  wertung: number; schwere: Schwere;
  /** Spaß-Verlies: kürzer und leichter, mit einem schwächeren Wesen im Innersten; es gibt nur wenig und einfaches Material */
  spass?: boolean;
}

/** So viele Verliese sind Spaß-Verliese (fest je Welt und Stelle) */
export const SPASS_ANTEIL = 0.3;
const SPASS_NAMEN: Text[] = [
  { de: "Kobold-Kegelbahn", en: "Kobold bowling alley" }, { de: "Pilzkeller-Party", en: "Mushroom cellar party" }, { de: "Gruselkabinett", en: "Haunted funhouse" },
  { de: "Rutschengang", en: "Slide tunnel" }, { de: "Spiegelkeller", en: "Cellar of mirrors" }, { de: "Schatzsucher-Spielhöhle", en: "Treasure hunters' playcave" },
];

/** Höchstens so viele Karten greifen in einer Begegnung an */
export const ANGREIFER_MAX = 6;
/** Ein leichtes Verlies hat diesen Anteil des Decks der Stufe an Angreifern (Lehrling: 7 von 15), das schwerste so viele, wie das Deck Karten hat */
export const KLEIN_ANTEIL = 4 / 9;

const NAME: Partial<Record<BiotopArt, Text>> = {
  hoehleneingang: { de: "Höhle", en: "Cave" },
  ruinenbogen: { de: "Gewölbe unter dem Ruinenbogen", en: "Vault under the ruined arch" },
  tropfstein: { de: "Tropfsteingrotte", en: "Dripstone grotto" },
  wurzelhoehle: { de: "Gänge unter den Wurzeln", en: "Tunnels under the roots" },
  dickicht: { de: "Dornentunnel", en: "Thorn tunnel" },
  hohlstamm: { de: "Gang unter dem hohlen Stamm", en: "Passage under the hollow log" },
  baumhoehle: { de: "Höhle unter dem Baum", en: "Cave under the tree" },
};

const WERTE_REIHE: Wert[] = ["phy", "mag", "int", "elu", "soc"];
/** Der zweitbeste Wert einer Karte (bei Gleichstand der erste in der Reihenfolge der Werte, der nicht der beste ist) */
export function zweiterWert(k: Karte): Wert {
  const best = besterWert(k);
  let zweit: Wert | null = null;
  for (const w of WERTE_REIHE) if (w !== best && (zweit === null || k.werte[w] > k.werte[zweit])) zweit = w;
  return zweit!;
}

/** Was eine Karte in einem Raum zählt: Hauptwert plus halber Nebenwert; eine eigene studierte Karte +1 */
export const raumWert = (k: Karte | undefined, haupt: Wert, neben: Wert, studiert = false): number =>
  (k ? k.werte[haupt] + Math.floor(k.werte[neben] / 2) + (studiert ? 1 : 0) : 0);

/** So viele Karten hat eine Spielerin dieser Stufe typischerweise dabei: die Mitte ihres Kartenbands (Lehrling 12 bis 18: 15) */
export const verliesDeck = (stufe: number): number => { const st = stufeNr(stufe); return Math.round((st.karten + st.kartenMax) / 2); };

/** Größe der Verliese einer Stufe: so viele Karten greifen in allen Begegnungen zusammen an (leichtestes bis schwerstes) */
export function verliesGroesse(stufe: number): { von: number; bis: number } {
  const bis = verliesDeck(stufe);
  return { von: Math.round(bis * KLEIN_ANTEIL), bis };
}

/** Verteilt die Angreifer auf Begegnungen: erst eine Karte, dann immer mehr (höchstens sechs), nie weniger als in der Begegnung davor */
export function begegnungen(karten: number): number[] {
  const aus: number[] = [];
  for (let rest = Math.max(1, karten), n = 1; rest > 0; n++) { const x = Math.min(n, rest, ANGREIFER_MAX); aus.push(x); rest -= x; }
  return aus.sort((a, b) => a - b);
}

const SPIELBAR = (k: Karte) => (SPIELBARE_REGIONEN as readonly string[]).includes(k.region) && k.id !== "mimic";
const HOECHST = new Map<string, number>();
/**
 * Höchstwert für ein Paar von Werten: die Summe der `karten` höchsten Kampfwerte, die es unter allen Wesen der spielbaren Welt
 * gibt. Das ist, was das beste denkbare Deck dieser Größe in einem solchen Verlies aufbrächte.
 */
export function hoechstwert(haupt: Wert, neben: Wert, karten: number): number {
  const key = `${haupt}:${neben}:${karten}`;
  let h = HOECHST.get(key);
  if (h === undefined) {
    h = KARTEN.filter(SPIELBAR).map(k => raumWert(k, haupt, neben)).sort((a, b) => b - a).slice(0, karten).reduce((n, x) => n + x, 0);
    HOECHST.set(key, h);
  }
  return h;
}

const STUFEN_HOECHST = new Map<string, number>();
/**
 * Höchstwert einer Stufe für ein Paar von Werten: das beste Deck, das eine Spielerin dieser Stufe haben darf (verliesDeck Karten, höchstens
 * so viele Sterne wie der Schnitt der Stufe erlaubt und ihre Dreisterne-Karten), aus allen Wesen der spielbaren Welt.
 */
export function stufenHoechst(haupt: Wert, neben: Wert, stufe: number): number {
  const key = `${haupt}:${neben}:${stufe}`;
  let h = STUFEN_HOECHST.get(key);
  if (h === undefined) {
    const st = stufeNr(stufe), n = verliesDeck(stufe);
    const deck = abgestimmtesDeck({ haupt, neben }, KARTEN.filter(SPIELBAR).map(k => k.id), n, Math.floor(n * st.sterneSchnitt + 1e-9), [], st.dreiMax);
    h = deck.reduce((x, id) => x + raumWert(KARTEN_NACH_ID.get(id), haupt, neben), 0);
    STUFEN_HOECHST.set(key, h);
  }
  return h;
}

/**
 * Das Verlies an einer Stelle. `wesen`: die Wesen der Region; `mal`: wie oft es schon geschafft wurde (danach zieht ein anderes
 * Wesen ein); `stufe`: die Stufe der Spielerin (Größe und Stärke richten sich nach ihrem Kartenlimit). Gibt es in der Region kein
 * starkes Wesen, das kämpft, bleibt die Stelle ein gewöhnliches Versteck (null).
 */
export function verliesFuer(saat: string, region: string, nr: number, art: BiotopArt, wesen: Karte[], mal = 0, stufe = 1): Verlies | null {
  const rnd = zufallAus(`${saat}:${region}:${nr}:verlies:${mal}`);
  const meine = stufeNr(stufe);
  const stark = (k: Karte) => k.sterne >= 3 || k.begegnung === "legendary_duel";
  const sortiert = [...wesen].sort((a, b) => a.id.localeCompare(b.id));
  let kandidaten = sortiert.filter(k => stark(k) && kannDuell(k));
  if (!kandidaten.length) kandidaten = sortiert.filter(stark);
  if (!kandidaten.length) kandidaten = sortiert.filter(k => k.sterne === 2 && kannDuell(k));
  if (!kandidaten.length) return null;
  // Spaß-Verlies: eigener Zufall, damit die übrigen Verliese gleich bleiben; im Innersten wartet ein Wesen mit zwei Sternen
  let spass = zufallAus(`${saat}:${region}:${nr}:spass`)() < SPASS_ANTEIL;
  if (spass) {
    const leicht = sortiert.filter(k => k.sterne === 2 && kannDuell(k) && k.begegnung !== "legendary_duel");
    if (leicht.length) kandidaten = leicht; else spass = false;
  }
  // Wie schwer es werden soll (0 leicht … 1 am schwersten): fest je Stelle und Besuch, leichte Verliese etwas häufiger
  const zielRoh = spass ? 0 : Math.pow(zufallAus(`${saat}:${region}:${nr}:schwere:${mal}`)(), 1.5);
  // Das Wesen im Innersten wechselt mit jedem Besuch: Die Kandidaten stehen je Stelle in fester Reihenfolge, und jedes geschaffte Verlies
  // rückt eins weiter (so zieht nie dasselbe Wesen wieder ein, solange es mehr als eines gibt). In den schwersten Verliesen wartet eher
  // eine Legende, in leichten kaum: Wer dafür zu leicht ist, kommt in der Reihe nach hinten.
  const reihe = kandidaten.map(k => ({ k, r: zufallAus(`${saat}:${region}:${nr}:boss:${k.id}`)() }))
    .sort((a, b) => a.r - b.r || a.k.id.localeCompare(b.k.id)).map(x => x.k);
  const passt = (k: Karte) => (k.begegnung !== "legendary_duel" || zielRoh >= 0.5);
  const reihePasst = reihe.some(passt) ? reihe.filter(passt) : reihe;
  const boss = reihePasst[((mal % reihePasst.length) + reihePasst.length) % reihePasst.length];
  const dreiSterne = !spass && (boss.sterne >= 3 || boss.begegnung === "legendary_duel");
  // Verliese mit einem Dreisterne-Wesen im Innersten sind schwerer: mindestens mittlere Größe und Stärke, Legenden noch mehr
  const ziel = spass ? 0 : dreiSterne ? Math.max(zielRoh, boss.begegnung === "legendary_duel" ? 0.7 : 0.5 + 0.3 * zielRoh) : zielRoh;
  const haupt = besterWert(boss), neben = zweiterWert(boss);
  const legendaer = boss.begegnung === "legendary_duel";

  // Größe: von knapp der Hälfte bis zur vollen Größe des Decks, das man auf dieser Stufe dabeihat; ein Spaß-Verlies ist noch zwei Karten kleiner
  const { von, bis } = verliesGroesse(meine.nr);
  const karten = spass ? Math.max(4, von - 2) : Math.round(von + ziel * (bis - von));
  const groessen = begegnungen(karten);
  const hoechst = stufenHoechst(haupt, neben, meine.nr);
  const jeKarte = hoechst / bis;   // Kampfwert einer Karte im besten Deck der Stufe in diesen beiden Werten
  // Angreifer: Wesen dieser Gegend zuerst, dann der Nachbarn, dann der übrigen Welt, damit es für jede Stärke passende gibt
  const nachbarn = NACHBARN[region] ?? [];
  const fern = (k: Karte) => (k.region === region ? 0 : nachbarn.includes(k.region) ? 0.6 : 1.4);
  const eigeneIds = new Set(sortiert.map(k => k.id));
  const frei = [...sortiert, ...KARTEN.filter(k => SPIELBAR(k) && !eigeneIds.has(k.id)).sort((x, y) => x.id.localeCompare(y.id))]
    .filter(k => k.id !== boss.id).map(k => ({ k, w: raumWert(k, haupt, neben), r: rnd() }));
  const raeume: Raum[] = [];
  groessen.forEach((zahl, i) => {
    // Tiefe 0 (erste Begegnung) bis 1 (letzte): Die Karten werden stärker, von schwach bis nahe an die Spitze
    const tiefe = groessen.length > 1 ? i / (groessen.length - 1) : 1;
    const anteil = (spass ? 0.3 : 0.35 + 0.25 * ziel) + tiefe * (spass ? 0.15 : 0.2 + 0.25 * ziel);
    const soll = jeKarte * anteil;
    const wahl = [...frei].sort((x, y) => (Math.abs(x.w - soll) + fern(x.k) + x.r * 0.8) - (Math.abs(y.w - soll) + fern(y.k) + y.r * 0.8)).slice(0, zahl);
    for (const x of wahl) frei.splice(frei.indexOf(x), 1);
    // innerhalb einer Begegnung die schwächere Karte zuerst
    if (wahl.length) raeume.push({ angreifer: wahl.sort((x, y) => x.w - y.w || x.k.id.localeCompare(y.k.id)).map(x => x.k.id) });
  });
  // Sicher ansteigend: Keine Begegnung ist leichter als die davor
  raeume.sort((x, y) => x.angreifer.length - y.angreifer.length || staerke(x, haupt, neben) - staerke(y, haupt, neben));
  const alle = raeume.flatMap(r => r.angreifer).map(id => KARTEN_NACH_ID.get(id)!);
  const summeHaupt = alle.reduce((n, k) => n + k.werte[haupt], 0), summeNeben = alle.reduce((n, k) => n + k.werte[neben], 0);
  const anspruch = alle.reduce((n, k) => n + raumWert(k, haupt, neben), 0);
  const wertung = anspruch / Math.max(1, hoechst);
  let schwere: Schwere = spass ? "normal" : schwereVon(wertung);
  if (dreiSterne && SCHWEREN.indexOf(schwere) < SCHWEREN.indexOf("schwer")) schwere = "schwer";   // nie »normal« mit einem Dreisterne-Wesen im Innersten
  // Das Duell im Innersten: normal und schwer auf deiner Stufe (gleich viele Karten), episch eine, legendär zwei Stufen darüber
  // (ein Dreisterne-Wesen spielt eine Stufe höher als der Schwerere ihm sonst gäbe: die Spielerin braucht ihre besten Karten)
  const rang = Math.min(5, meine.nr + (schwere === "legendaer" ? 2 : schwere === "episch" ? 1 : 0) + (dreiSterne && schwere !== "legendaer" ? 1 : 0)) as StufeNr;
  return {
    key: `${region}:${nr}`, region, art, haupt, neben, raeume, boss, legendaer, spass: spass || undefined, rang, stufe: meine.nr,
    karten: alle.length, anspruch, summeHaupt, summeNeben, hoechst, wertung, schwere,
    name: spass ? SPASS_NAMEN[Math.floor(rnd() * SPASS_NAMEN.length)] : NAME[art] ?? NAME.hoehleneingang!,
  };
}
const KARTEN_NACH_ID = new Map(KARTEN.map(k => [k.id, k]));
const staerke = (r: Raum, haupt: Wert, neben: Wert) => r.angreifer.reduce((n, id) => n + raumWert(KARTEN_NACH_ID.get(id), haupt, neben), 0);

export interface RaumErgebnis { mein: number; sein: number; /** so viele Karten darfst du höchstens einsetzen */ erlaubt: number; sieg: boolean }
/** Wie eine Begegnung ausgeht, wenn du diese Karten einsetzt (ohne etwas zu verändern) */
export function raumErgebnis(v: Verlies, raum: number, eigene: string[], karteMit: (id: string) => Karte | undefined, studiert: readonly string[] = []): RaumErgebnis {
  const r = v.raeume[raum];
  const sein = (r?.angreifer ?? []).reduce((n, id) => n + raumWert(karteMit(id), v.haupt, v.neben), 0);
  const erlaubt = (r?.angreifer.length ?? 0) + 1;
  const mein = eigene.reduce((n, id) => n + raumWert(karteMit(id), v.haupt, v.neben, studiert.includes(id)), 0);
  return { mein, sein, erlaubt, sieg: !!r && eigene.length >= 1 && eigene.length <= erlaubt && new Set(eigene).size === eigene.length && mein >= sein };
}

/** Der laufende Gang durch ein Verlies: wo man steht, mit welchem Deck man hineingegangen ist und was davon verbraucht ist */
export interface Gang { key: string; raum: number; verbraucht: string[]; /** das Deck, mit dem man hineingegangen ist (alte Spielstände: fehlt) */ deck?: string[]; /** für diese Stufe ist das Verlies gebaut */ stufe?: number;
  /** abgebaute Adern (verliesFunde.ts) und die Adern, deren Hinterhalt besiegt ist */ funde?: number[]; besiegt?: number[];
  /** Adern, deren Wächter beim Abbau aufgewacht ist: wie oft das Minispiel gegen ihn verloren ging (verliesFunde.ts) */ wach?: Record<number, number> }
/** Der laufende Gang durch dieses Verlies (sonst ein frischer, noch nicht betreten) */
export const gangIn = (s: Stand, key: string): Gang | undefined => (s.verlies?.key === key ? s.verlies : undefined);

/** Ein Verlies mit einem Deck betreten: Ein anderer laufender Gang endet damit */
export const betreten = (s: Stand, key: string, deck: string[], stufe = 1): Stand => (s.verlies?.key === key ? s : { ...s, verlies: { key, raum: 0, verbraucht: [], deck: [...deck], stufe } });

/** Die Karten des Decks, die in diesem Gang noch nicht verbraucht sind */
export const freieKarten = (gang: Gang | undefined, deck: string[]): string[] => (gang?.deck ?? deck).filter(id => !gang?.verbraucht.includes(id));

/** Eine Begegnung ausfechten: Die eingesetzten Karten sind verbraucht; bei einem Sieg geht es weiter. Es zählen nur Karten aus dem Deck des Gangs. */
export function raumKampf(s: Stand, v: Verlies, eigene: string[], karteMit: (id: string) => Karte | undefined, studiert: readonly string[] = []): { stand: Stand; ergebnis: RaumErgebnis } {
  const gang = gangIn(s, v.key);
  if (!gang) return { stand: s, ergebnis: { ...raumErgebnis(v, 0, [], karteMit, studiert), sieg: false } };
  const erlaubte = freieKarten(gang, gang.deck ?? eigene);
  const frei = eigene.filter(id => erlaubte.includes(id));
  const ergebnis = raumErgebnis(v, gang.raum, frei, karteMit, studiert);
  if (!frei.length || frei.length !== eigene.length || frei.length > ergebnis.erlaubt) return { stand: s, ergebnis: { ...ergebnis, sieg: false } };
  return { stand: { ...s, verlies: { ...gang, raum: gang.raum + (ergebnis.sieg ? 1 : 0), verbraucht: [...gang.verbraucht, ...frei] } }, ergebnis };
}

/** Das Verlies verlassen (Rückzug, Niederlage oder Sieg): Der Gang endet, alle Karten sind wieder frei */
export const verlassen = (s: Stand): Stand => { const n = { ...s }; delete n.verlies; return n; };

/** Was ein Deck in diesem Verlies aufbringt: die Summe der Kampfwerte seiner Karten */
export const deckWert = (v: Pick<Verlies, "haupt" | "neben">, deck: string[], studiert: readonly string[] = []): number =>
  deck.reduce((n, id) => n + raumWert(KARTEN_NACH_ID.get(id), v.haupt, v.neben, studiert.includes(id)), 0);

/**
 * Die sparsamste Auswahl für eine Begegnung: so wenig Kampfwert wie möglich über dem Nötigen, bei Gleichstand weniger Karten.
 * null, wenn die freien Karten die Begegnung nicht schaffen.
 */
export function vorschlag(v: Verlies, raum: number, frei: string[], studiert: readonly string[] = []): string[] | null {
  const r = v.raeume[raum];
  if (!r) return null;
  const sein = staerke(r, v.haupt, v.neben), erlaubt = r.angreifer.length + 1;
  const ks = frei.map(id => ({ id, w: raumWert(KARTEN_NACH_ID.get(id), v.haupt, v.neben, studiert.includes(id)) })).sort((x, y) => y.w - x.w || x.id.localeCompare(y.id));
  let best: { ids: string[]; summe: number } | null = null;
  const suche = (ab: number, ids: string[], summe: number) => {
    if (summe >= sein) { if (!best || summe < best.summe || (summe === best.summe && ids.length < best.ids.length)) best = { ids: [...ids], summe }; return; }
    if (ids.length >= erlaubt || (best && best.summe === sein)) return;
    for (let i = ab; i < ks.length; i++) {
      // die Karten sind absteigend sortiert: Reicht es mit den stärksten übrigen nicht, reicht es gar nicht
      if (summe + ks[i].w * (erlaubt - ids.length) < sein) break;
      ids.push(ks[i].id); suche(i + 1, ids, summe + ks[i].w); ids.pop();
    }
  };
  suche(0, [], 0);
  return (best as { ids: string[]; summe: number } | null)?.ids ?? null;
}

export type Aussicht = "gut" | "knapp" | "zuSchwach";
/**
 * Reicht ein Deck für die Begegnungen? Geprüft wird Begegnung für Begegnung mit der jeweils sparsamsten Auswahl (ab `abRaum`, ohne
 * die schon verbrauchten Karten). »gut«: Es bleibt deutlich Kampfwert übrig; »knapp«: Es geht gerade auf.
 */
export function aussicht(v: Verlies, deck: string[], studiert: readonly string[] = [], abRaum = 0, verbraucht: readonly string[] = []): { art: Aussicht; /** bis zu dieser Begegnung reicht es (Anzahl geschaffter Begegnungen) */ bis: number; uebrig: number } {
  let frei = deck.filter(id => !verbraucht.includes(id));
  let raum = abRaum;
  for (; raum < v.raeume.length; raum++) {
    const wahl = vorschlag(v, raum, frei, studiert);
    if (!wahl) break;
    frei = frei.filter(id => !wahl.includes(id));
  }
  const uebrig = deckWert(v, frei, studiert);
  const rest = v.raeume.slice(abRaum).reduce((n, r) => n + staerke(r, v.haupt, v.neben), 0);
  return { art: raum < v.raeume.length ? "zuSchwach" : uebrig >= rest * 0.25 ? "gut" : "knapp", bis: raum, uebrig };
}

/**
 * Das Deck, das am besten zu diesem Verlies passt: die Karten mit dem höchsten Kampfwert, so viele wie das Kartenlimit erlaubt,
 * mit den Sternen im Rahmen. `eigene`: Karten im Besitz; `sterneMax`: erlaubte Sterne bei `karten` Karten.
 */
export function abgestimmtesDeck(v: Pick<Verlies, "haupt" | "neben">, eigene: string[], karten: number, sterneMax: number, studiert: readonly string[] = [], drei = Infinity): string[] {
  const ks = eigene.map(id => KARTEN_NACH_ID.get(id)).filter((k): k is Karte => !!k)
    .sort((x, y) => raumWert(y, v.haupt, v.neben, studiert.includes(y.id)) - raumWert(x, v.haupt, v.neben, studiert.includes(x.id)) || x.sterne - y.sterne || x.id.localeCompare(y.id));
  const n = Math.min(karten, ks.length);
  const aus: Karte[] = [];
  let sterne = 0;
  for (const k of ks) {
    if (aus.length >= n) break;
    if (sterne + k.sterne + (n - aus.length - 1) > sterneMax) continue;   // jede weitere Karte braucht mindestens einen Stern
    if (k.sterne === 3 && aus.filter(x => x.sterne === 3).length >= drei) continue;
    aus.push(k); sterne += k.sterne;
  }
  return aus.map(k => k.id);
}
