/** Vorlagen für das freie Tabellenblatt. */
import type { Adresse } from "./adresse";
import { istFormel } from "./formel";
import { leseInhalt, type Blatt, type Format } from "./rechnen";

export type Vorlage = { id: string; titel: string; icon: string; hinweis: string; spalten: number; zeilen: number; wahl: Adresse; start: Blatt; format: Readonly<Record<Adresse, Format>> };

export const VORLAGEN: readonly Vorlage[] = [
  {
    id: "handyzeit",
    titel: "Handyzeit",
    icon: "📱",
    hinweis: "Ändere eine Zahl in Spalte B und schau, wie die Änderung durch das Blatt läuft.",
    spalten: 6,
    zeilen: 12,
    wahl: "B9",
    start: {
      A1: "Tag", B1: "Minuten",
      A2: "Montag", B2: "95",
      A3: "Dienstag", B3: "120",
      A4: "Mittwoch", B4: "60",
      A5: "Donnerstag", B5: "140",
      A6: "Freitag", B6: "180",
      A7: "Samstag", B7: "210",
      A8: "Sonntag", B8: "155",
      A9: "zusammen", B9: "=SUMME(B2:B8)",
      A10: "am Tag", B10: "=MITTELWERT(B2:B8)",
      A11: "Stunden je Woche", B11: "=B9/60",
      A12: "im Schuljahr", B12: "=B11*40",
    },
    format: {},
  },
  {
    id: "einkauf",
    titel: "Einkauf",
    icon: "🛒",
    hinweis: "Zieh D3 am Kästchen nach unten. Was passiert, wenn du vorher das $ wegnimmst?",
    spalten: 6,
    zeilen: 9,
    wahl: "D3",
    start: {
      A1: "Rabatt", B1: "0,1",
      A2: "Ware", B2: "Preis", C2: "Menge", D2: "zu zahlen",
      A3: "Hefte", B3: "1,5", C3: "4", D3: "=B3*C3*(1-$B$1)",
      A4: "Stifte", B4: "0,8", C4: "10",
      A5: "Mappe", B5: "2,9", C5: "2",
      A6: "Kleber", B6: "1,95", C6: "3",
      A7: "zusammen", D7: "=SUMME(D3:D6)",
    },
    format: { B3: "euro", B4: "euro", B5: "euro", B6: "euro", D3: "euro", D4: "euro", D5: "euro", D6: "euro", D7: "euro" },
  },
  {
    id: "leer",
    titel: "Leeres Blatt",
    icon: "📄",
    hinweis: "Trag Zahlen ein und bau deine eigenen Formeln.",
    spalten: 6,
    zeilen: 10,
    wahl: "A1",
    start: {},
    format: {},
  },
];

/** Zellen, deren Inhalt Text ist (gesperrt). */
export function beschriftungen(start: Blatt): ReadonlySet<Adresse> {
  return new Set(
    Object.entries(start)
      .filter(([, inhalt]) => inhalt !== "" && !istFormel(inhalt) && typeof leseInhalt(inhalt) === "string")
      .map(([a]) => a),
  );
}
