/**
 * Forschung: Lernstunden werden zu neuen Geräten. Jedes Thema kostet Zeit, die
 * auch zum Bauen gut wäre, und am Ende steht eine Frage: Erst verstehen, dann bauen.
 */
import type { Frage } from "./auftraege";
import type { GeraetArt, Zustand } from "./typen";

export interface Thema {
  name: string;
  icon: string;
  stunden: number;
  /** Was es bringt, und was es kostet: Jede Richtung hat beides. */
  gut: string;
  haken: string;
  geraete: GeraetArt[];
  braucht?: string;
  frage: Frage;
  merke: string;
}

export const THEMEN: Record<string, Thema> = {
  automatik: {
    name: "Automatik", icon: "🖥️", stunden: 60, geraete: ["steuerrechner"],
    gut: "Ein Steuerrechner schaltet Geräte nach deinen Regeln, auch nachts.",
    haken: "Er tut genau, was du schreibst, auch wenn du es anders gemeint hast.",
    frage: {
      frage: "Regel: WENN Akku unter 30 % UND Uhrzeit über 21 DANN Lampen aus. Es ist 22 Uhr, der Akku steht bei 60 %. Was geschieht?",
      richtig: "an",
      wahl: [
        { id: "aus", text: "Die Lampen gehen aus, denn es ist nach 21 Uhr.", antwort: "Das wäre richtig, wenn dort ODER stünde. Bei UND muss jede Bedingung erfüllt sein." },
        { id: "an", text: "Die Lampen bleiben an, denn nur eine Bedingung ist erfüllt.", antwort: "Genau. UND verlangt beides, und der Akku ist noch nicht unter 30 %." },
        { id: "halb", text: "Die Lampen leuchten halb so hell.", antwort: "Eine Bedingung ist wahr oder falsch, halb wahr gibt es hier nicht. Prüfe beide einzeln." },
      ],
    },
    merke: "UND verlangt, dass alle Bedingungen wahr sind. Bei ODER reicht eine.",
  },
  stromspeicher: {
    name: "Stromspeicher", icon: "🔋", stunden: 50, geraete: ["akkubank"],
    gut: "Akkubänke geben fast allen Strom wieder her.",
    haken: "Jede Bank braucht viel Kupfer und hält nur ein paar Stunden durch.",
    frage: {
      frage: "Eine Akkubank speichert 10 kWh. Wie lange hält sie eine Station am Laufen, die 2.000 W braucht?",
      richtig: "5",
      wahl: [
        { id: "5", text: "5 Stunden", antwort: "Genau: 10.000 Wh : 2.000 W = 5 h." },
        { id: "20", text: "20 Stunden", antwort: "Du hast malgenommen. Energie ist Leistung mal Zeit. Wie kommst du dann zur Zeit?" },
        { id: "50", text: "50 Stunden", antwort: "Achte auf die Einheit: 10 kWh sind 10.000 Wh. Und dann geteilt durch die Leistung." },
      ],
    },
    merke: "Energie = Leistung · Zeit. Watt sagt, wie schnell Energie fließt, Kilowattstunden sagen, wie viel.",
  },
  wasserstoff: {
    name: "Wasserstoff", icon: "🎈", stunden: 80, geraete: ["h2tank", "brennstoffzelle"],
    gut: "Ein Tank hält Energie wochenlang, und Wasserstoff fällt beim Elektrolyseur ohnehin an.",
    haken: "Mehr als die Hälfte der Energie wird unterwegs zu Wärme, und die Brennstoffzelle braucht Sauerstoff aus der Raumluft.",
    frage: {
      frage: "Der Elektrolyseur spaltet Wasser, die Brennstoffzelle setzt es wieder zusammen. Kann sich die Station so ewig selbst mit Strom versorgen?",
      richtig: "nein",
      wahl: [
        { id: "ja", text: "Ja, denn das Wasser kommt vollständig zurück.", antwort: "Das Wasser schon. Aber verfolge die Energie: Wohin geht die Wärme, die beide Geräte abgeben?" },
        { id: "nein", text: "Nein, bei jedem Umwandeln wird ein Teil zu Wärme.", antwort: "Genau. Der Stoff läuft im Kreis, die Energie nicht: Von 100 Joule Strom kommen etwa 37 zurück." },
        { id: "leck", text: "Nein, weil immer etwas Wasser verschwindet.", antwort: "Zähl die Atome: Davon geht keines verloren. Es muss an etwas anderem liegen." },
      ],
    },
    merke: "Stoffe lassen sich im Kreis führen. Energie wird dabei jedes Mal ein Stück mehr zu Wärme.",
  },
  sabatier: {
    name: "Sabatier-Reaktor", icon: "⚗️", stunden: 90, geraete: ["sabatier"], braucht: "wasserstoff",
    gut: "Er bindet Kohlenstoffdioxid ohne Kalk und gibt Wasser zurück.",
    haken: "Der Wasserstoff aus dem eigenen Sauerstoffbedarf reicht nur für gut die Hälfte des ausgeatmeten Kohlenstoffdioxids.",
    frage: {
      frage: "CO₂ + 4 H₂ → CH₄ + 2 H₂O. Woher stammt der Sauerstoff im neuen Wasser?",
      richtig: "co2",
      wahl: [
        { id: "luft", text: "Aus dem Sauerstoff der Raumluft", antwort: "Links vom Pfeil steht kein O₂. In welchem Stoff dort steckt Sauerstoff?" },
        { id: "h2", text: "Aus dem Wasserstoff", antwort: "Wasserstoff besteht nur aus H-Atomen. Such links nach einem O." },
        { id: "co2", text: "Aus dem Kohlenstoffdioxid", antwort: "Genau. Die beiden O-Atome des Kohlenstoffdioxids stecken jetzt in zwei Wasserteilchen." },
      ],
    },
    merke: "Bei einer Reaktion ordnen sich die Atome nur neu. Deshalb wird aus verbrauchter Luft wieder Wasser.",
  },
  meerwasser: {
    name: "Süßwasser aus dem Meer", icon: "🚰", stunden: 50, geraete: ["entsalzer"],
    gut: "Nie wieder Wasserkisten bestellen.",
    haken: "Noch ein Gerät, das Strom braucht, sobald der Tank sich leert.",
    frage: {
      frage: "Warum drückt der Entsalzer das Meerwasser mit hohem Druck durch die Membran?",
      richtig: "druck",
      wahl: [
        { id: "druck", text: "Von selbst würde das Süßwasser zum Salzwasser hin wandern.", antwort: "Genau. Diese Osmose muss die Pumpe überwinden, darum heißt das Verfahren Umkehrosmose." },
        { id: "warm", text: "Damit das Wasser warm wird und verdampft.", antwort: "Hier verdampft nichts. Überlege, wohin Wasser durch eine Membran von selbst wandert." },
        { id: "salz", text: "Damit das Salz zerdrückt wird.", antwort: "Das Salz bleibt, wie es ist, und fließt mit dem Restwasser zurück ins Meer. Was muss der Druck überwinden?" },
      ],
    },
    merke: "Wasser wandert durch eine Membran von selbst zur salzigeren Seite (Osmose). Mit genug Druck geht es andersherum.",
  },
  rotblau: {
    name: "Rot-blaue Lampen", icon: "🟣", stunden: 70, geraete: [],
    gut: "Algen wachsen mit demselben Strom 40 % schneller.",
    haken: "Das hilft nur, wer Algenbecken hat, und nur, wenn genug Kohlenstoffdioxid da ist.",
    frage: {
      frage: "Warum wachsen Algen unter rotem und blauem Licht besser als unter grünem mit gleicher Leistung?",
      richtig: "schluckt",
      wahl: [
        { id: "warm", text: "Grünes Licht ist zu kalt.", antwort: "Es geht nicht um Wärme. Überlege, warum Algen für uns grün aussehen." },
        { id: "schluckt", text: "Blattgrün nimmt vor allem rotes und blaues Licht auf.", antwort: "Genau. Grünes Licht werfen sie zum großen Teil zurück, und eben deshalb sehen sie grün aus." },
        { id: "schaden", text: "Grünes Licht ist giftig für Algen.", antwort: "Es schadet nicht, es nützt nur wenig. Was geschieht mit dem Licht, das wir von der Alge sehen?" },
      ],
    },
    merke: "Pflanzen sehen grün aus, weil sie grünes Licht am wenigsten nutzen.",
  },
  tiefenwaerme: {
    name: "Tiefenwärme", icon: "🌋", stunden: 120, geraete: ["thermo"],
    gut: "Strom bei jedem Wetter, ganz ohne Kabel und Strömung.",
    haken: "Sehr teuer zu bauen, und er heizt den Raum mit.",
    frage: {
      frage: "Der Thermogenerator nimmt der heißen Quelle 12.000 W Wärme ab und liefert 1.200 W Strom. Was ist mit dem Rest?",
      richtig: "meer",
      wahl: [
        { id: "weg", text: "Der Rest wird verbraucht und ist weg.", antwort: "Energie verschwindet nicht. Wohin könnte Wärme am Meeresboden fließen?" },
        { id: "meer", text: "Er fließt als Wärme ins kalte Meer und ein wenig in den Raum.", antwort: "Genau. Ohne eine kalte Seite, an die Wärme abfließt, liefe der Generator gar nicht." },
        { id: "akku", text: "Er wird im Akku gespeichert.", antwort: "In den Akku kommt nur Strom, und das sind hier 1.200 W. Es fehlen noch 10.800 W." },
      ],
    },
    merke: "Aus Wärme wird nur Strom, wenn sie von heiß nach kalt fließt. Der größte Teil bleibt Wärme.",
  },
  werkzeug: {
    name: "Besseres Werkzeug", icon: "🧰", stunden: 60, geraete: [],
    gut: "Alle Arbeit geht ein Viertel schneller.",
    haken: "Löst kein einziges Problem von selbst.",
    frage: {
      frage: "Ein Schraubenschlüssel mit doppelt so langem Griff löst eine feste Mutter leichter. Warum?",
      richtig: "hebel",
      wahl: [
        { id: "schwer", text: "Weil er schwerer ist.", antwort: "Auch ein leichter langer Schlüssel hilft. Achte auf den Abstand zwischen Hand und Mutter." },
        { id: "energie", text: "Weil man weniger Energie braucht.", antwort: "Die Arbeit bleibt gleich: Die Hand legt dafür den doppelten Weg zurück. Was wird dann kleiner?" },
        { id: "hebel", text: "Weil am längeren Hebel die halbe Kraft genügt.", antwort: "Genau. Halbe Kraft, doppelter Weg: Die Arbeit ist dieselbe." },
      ],
    },
    merke: "Ein längerer Hebel spart Kraft, aber keine Arbeit.",
  },
};
export const WERKZEUG = 1.25;

export const erforscht = (z: Zustand, id: string) => !!z.bau?.forschung.fertig.includes(id);
/** Geforscht wird in der Offenen See und in der Station, wenn alle Etappen geschafft sind. */
export const darfForschen = (z: Zustand, etappen: number) => !!z.bau && z.bau.etappe >= etappen;
/** Die Stunden reichen, aber die Frage ist noch offen. */
export const bereit = (z: Zustand, id: string) => !!z.bau && !erforscht(z, id) && (z.bau.forschung.stunden[id] ?? 0) >= THEMEN[id].stunden;
export const waehlbar = (z: Zustand, id: string) => !erforscht(z, id) && !bereit(z, id) && (!THEMEN[id].braucht || erforscht(z, THEMEN[id].braucht));
export const erforschteGeraete = (z: Zustand): GeraetArt[] => z.bau?.forschung.fertig.flatMap(id => THEMEN[id].geraete) ?? [];

/** Der Unterricht eines Takts kommt dem gewählten Thema zugute. */
export function forsche(z: Zustand, stunden: number) {
  const f = z.bau?.forschung;
  if (!f?.thema || !stunden) return;
  const id = f.thema;
  f.stunden[id] = Math.min(THEMEN[id].stunden, (f.stunden[id] ?? 0) + stunden);
  if (!bereit(z, id)) return;
  f.thema = null;
  z.ereignisse.push({ t: z.t, art: "etappe", schluessel: `forschung-${id}`, schwere: 1, text: `Forschung abgeschlossen: ${THEMEN[id].name}. Eine Frage noch, dann könnt ihr es nutzen.` });
}

export function forschen(z: Zustand, id: string): string | null {
  if (!z.bau || !Object.hasOwn(THEMEN, id) || !waehlbar(z, id)) return "Dieses Thema geht gerade nicht.";
  z.bau.forschung.thema = id;
  return null;
}
export function verstanden(z: Zustand, id: string): string | null {
  if (!Object.hasOwn(THEMEN, id) || !bereit(z, id)) return "Dafür fehlen noch Lernstunden.";
  z.bau!.forschung.fertig.push(id);
  z.ereignisse.push({ t: z.t, art: "etappe", schluessel: `verstanden-${id}`, schwere: 0, text: `Erforscht: ${THEMEN[id].name}.` });
  return null;
}
