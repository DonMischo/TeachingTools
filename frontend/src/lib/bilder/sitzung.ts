/**
 * »Digitale Bilder« in Dashboard und Auswertung (lib/simStand.ts). Werkzeug-Slug bleibt »bildformate«.
 * Die Aufgaben folgen dem MBI-Lernbereich »Bilder bearbeiten« (Kl. 5/6) und »Technik der
 * Medienproduktion« (Kl. 7/8); die Farbmischer-Kennungen stammen aus der früheren Sim »Farbmodelle«.
 */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const zaehler = (id: string) => (d: Daten) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export const BILDER_AUFGABEN = [
  { id: "netpbm-P1", titel: "PBM (Schwarz-Weiß) selbst geschrieben", icon: "⬛" },
  { id: "netpbm-P2", titel: "PGM (Graustufen) selbst geschrieben", icon: "🔘" },
  { id: "netpbm-P3", titel: "PPM (Farbe) selbst geschrieben", icon: "🌈" },
  { id: "speicher", titel: "Speicherbedarf berechnet", icon: "🧮" },
  { id: "decodieren", titel: "Bitfolge → Bild", icon: "🔍" },
  { id: "codieren", titel: "Bild → Bitfolge", icon: "🔐" },
  { id: "endungen", titel: "Dateiendungen zugeordnet", icon: "🏷️" },
  { id: "irfan", titel: "IrfanView-Aufträge", icon: "🛠️" },
  { id: "echt", titel: "Echt oder bearbeitet?", icon: "🕵️" },
  { id: "mischen-1", titel: "Farbe gemischt (⭐)", icon: "🎨" },
];

export const bilderAnsicht = () => simAnsicht({
  aufgaben: BILDER_AUFGABEN,
  spiele: [{ id: "bildfunk", titel: "Bildfunk (Sterne)", icon: "🛰️" }, { id: "farbmischer", titel: "Farbmischer (Sterne je Runde)", icon: "🎨" }],
  rang: "bildfunk",
  extra: [
    { id: "blaetter", titel: "Blätter angesehen", icon: "📑", art: "zahl", wert: zaehler("blatt") },
    { id: "modelle", titel: "Farbmodelle angesehen", icon: "🌈", art: "zahl", wert: zaehler("modelle") },
  ],
});
