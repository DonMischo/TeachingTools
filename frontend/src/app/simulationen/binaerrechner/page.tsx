import { redirect } from "next/navigation";

/**
 * Den Binär-Rechner gibt es nicht mehr als eigene Sim: er ist ein Hilfsmittel
 * (Knopf »◈ Binär-Rechner«) in Stellenwerttafeln, Schichtenmodell und
 * Bildformate. Alte Links und Lesezeichen landen bei den Stellenwerttafeln.
 */
export default function BinaerrechnerPage() {
  redirect("/simulationen/stellenwert");
}
