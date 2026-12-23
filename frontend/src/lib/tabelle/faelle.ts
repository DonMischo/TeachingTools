/** Die drei Fälle der »Lebenden Tabelle« (alles erfunden). */
import type { Adresse } from "./adresse";
import type { Fall } from "./pruefen";
import type { Format } from "./rechnen";

const euro = (...zellen: Adresse[]): Record<Adresse, Format> => Object.fromEntries(zellen.map((a) => [a, "euro"]));
const eingaben = (proben: Record<Adresse, string>) =>
  Object.entries(proben).map(([adresse, probe]) => ({ adresse, probe }));

const tag = (zeile: number, name: string) => ({
  adresse: `C${zeile}`,
  titel: `Einnahme ${name}`,
  auftrag: `Dieselbe Rechnung für ${name}. Zieh die Formel aus C3 nach unten.`,
  loesung: `=B${zeile}*$B$1`,
  tipp: "Beim Ziehen wandern alle Bezüge mit. Der Preis soll stehen bleiben: Setz ein $ davor.",
});

export const FAELLE: readonly Fall[] = [
  {
    id: "taschengeld",
    titel: "Taschengeld",
    icon: "🪙",
    geschichte: "Der Monat ist halb um. Reicht das Geld noch? Bau den Plan so, dass er auch im nächsten Monat mit anderen Zahlen stimmt.",
    spalten: 4,
    zeilen: 11,
    start: {
      A1: "Einnahmen",
      A2: "Taschengeld", B2: "30",
      A3: "Rasen gemäht", B3: "12,5",
      A4: "Flaschenpfand", B4: "4,75",
      A5: "zusammen",
      A6: "Ausgaben",
      A7: "Handykarte", B7: "9,99",
      A8: "Kino", B8: "8,5",
      A9: "Süßes", B9: "6,3",
      A10: "zusammen",
      A11: "bleibt übrig",
    },
    eingaben: eingaben({ B2: "35", B3: "20", B4: "2,25", B7: "14,99", B8: "11", B9: "3,1" }),
    proben: [{ B7: "60" }, { B2: "10", B3: "0", B4: "1,5", B7: "5", B8: "0", B9: "2,2" }],
    ziele: [
      {
        adresse: "B5", titel: "Einnahmen zusammen", loesung: "=SUMME(B2:B4)",
        auftrag: "Rechne alle Einnahmen zusammen.",
        tipp: "Nimm alle drei Beträge aus ihren Zellen. Es gibt eine Funktion, die addiert.",
      },
      {
        adresse: "B10", titel: "Ausgaben zusammen", loesung: "=SUMME(B7:B9)",
        auftrag: "Rechne alle Ausgaben zusammen.",
        tipp: "Welche Zellen gehören zu den Ausgaben? Keine darf fehlen.",
      },
      {
        adresse: "B11", titel: "Bleibt übrig", loesung: "=B5-B10",
        auftrag: "Wie viel bleibt am Ende übrig?",
        tipp: "Nimm, was hereinkommt, und zieh ab, was hinausgeht. Beides steht schon im Blatt.",
      },
    ],
    format: euro("B2", "B3", "B4", "B5", "B7", "B8", "B9", "B10", "B11"),
  },
  {
    id: "klassenkasse",
    titel: "Klassenkasse",
    icon: "🧁",
    geschichte: "Die Klasse verkauft Muffins und will in die Kletterhalle. Der Preis steht nur einmal im Blatt. Ändert er sich, muss alles von selbst stimmen.",
    spalten: 4,
    zeilen: 9,
    start: {
      A1: "Preis je Muffin", B1: "1,2",
      A2: "Tag", B2: "verkauft", C2: "Einnahme",
      A3: "Montag", B3: "14",
      A4: "Dienstag", B4: "9",
      A5: "Mittwoch", B5: "21",
      A6: "Donnerstag", B6: "12",
      A7: "zusammen",
      A8: "Eintritt Kletterhalle", C8: "90",
      A9: "fehlt noch",
    },
    eingaben: eingaben({ B1: "2,5", B3: "20", B4: "3", B5: "10", B6: "30", C8: "120" }),
    proben: [{ C8: "50" }, { B1: "2", B3: "50" }, { B1: "0,5", B3: "1", B4: "2", B5: "3", B6: "4", C8: "5" }],
    ziele: [
      {
        adresse: "C3", titel: "Einnahme Montag", loesung: "=B3*$B$1",
        auftrag: "Einnahme am Montag: verkaufte Muffins mal Preis.",
        tipp: "Die Anzahl steht in Spalte B, der Preis ganz oben. Das Zeichen für mal ist *.",
      },
      tag(4, "Dienstag"),
      tag(5, "Mittwoch"),
      tag(6, "Donnerstag"),
      {
        adresse: "C7", titel: "Einnahmen zusammen", loesung: "=SUMME(C3:C6)",
        auftrag: "Wie viel ist insgesamt in der Kasse?",
        tipp: "Zähl alle vier Tage zusammen, keiner darf fehlen.",
      },
      {
        adresse: "C9", titel: "Fehlt noch", loesung: "=WENN(C7<C8;C8-C7;0)",
        auftrag: "Wie viel Geld fehlt noch für den Eintritt? Ist genug da, soll 0 stehen.",
        tipp: "Mit WENN unterscheidest du zwei Fälle: Das Geld reicht noch nicht, oder es ist genug da.",
      },
    ],
    format: euro("B1", "C3", "C4", "C5", "C6", "C7", "C8", "C9"),
  },
  {
    id: "notenschnitt",
    titel: "Notenschnitt",
    icon: "📝",
    geschichte: "Drei Kontrollen sind geschrieben, die vierte kommt noch. Dein Schnitt soll jetzt stimmen und auch dann, wenn die vierte Note dazukommt. Die Klassenarbeit zählt mit einem Anteil: 0,4 heißt 40 %, der Rest kommt aus den Kontrollen.",
    spalten: 4,
    zeilen: 10,
    start: {
      A1: "Kurzkontrollen", B1: "Note",
      A2: "1. Kontrolle", B2: "2",
      A3: "2. Kontrolle", B3: "3",
      A4: "3. Kontrolle", B4: "1",
      A5: "4. Kontrolle", C5: "kommt noch",
      A6: "Schnitt",
      A7: "beste Note",
      A8: "Klassenarbeit", B8: "3",
      A9: "Anteil der Arbeit", B9: "0,4",
      A10: "Gesamtnote",
    },
    eingaben: eingaben({ B2: "4", B3: "5", B4: "6", B5: "3", B8: "1", B9: "0,5" }),
    proben: [{ B2: "1", B4: "4" }, { B3: "1", B4: "4" }, { B4: "4", B5: "1" }, { B5: "6", B8: "5", B9: "0,25" }],
    ziele: [
      {
        adresse: "B6", titel: "Schnitt", loesung: "=MITTELWERT(B2:B5)",
        auftrag: "Berechne den Schnitt deiner Kurzkontrollen.",
        tipp: "Die vierte Note kommt noch. Ihre Zelle gehört trotzdem schon dazu.",
      },
      {
        adresse: "B7", titel: "Beste Note", loesung: "=MIN(B2:B5)",
        auftrag: "Welche ist deine beste Note? Bei Noten ist das die kleinste Zahl.",
        tipp: "Es gibt eine Funktion, die den kleinsten Wert sucht. Denk auch an die vierte Kontrolle.",
      },
      {
        adresse: "B10", titel: "Gesamtnote", loesung: "=B8*B9+B6*(1-B9)",
        auftrag: "Verrechne Klassenarbeit und Schnitt mit ihren Anteilen.",
        tipp: "Die Arbeit zählt mit dem Anteil in B9. Für den Schnitt bleibt der Rest bis 1.",
      },
    ],
    format: {},
  },
];
