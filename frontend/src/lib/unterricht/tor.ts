/** Darf diese Seite gezeigt werden? Reine Regeln, ohne React. */
import { slugZumPfad } from "@/lib/unterricht/pfade";

export type Urteil = "ok" | "gesperrt";

export function pruefeSeite(pfad: string, verfuegbar: Record<string, { use?: boolean }>): Urteil {
  const slug = slugZumPfad(pfad);
  // Was der Katalog nicht kennt, ist kein Werkzeug und bleibt offen.
  return slug && verfuegbar[slug] && !verfuegbar[slug].use ? "gesperrt" : "ok";
}
