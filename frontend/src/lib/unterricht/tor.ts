/** Darf diese Seite gezeigt werden? Reine Regeln, ohne React. */
import { pfadZumSlug, slugZumPfad } from "@/lib/unterricht/pfade";
import type { StundeWerkzeug } from "@/lib/unterricht/api";

export type Urteil = "ok" | "gesperrt";

export function pruefeSeite(pfad: string, verfuegbar: Record<string, { use?: boolean }>): Urteil {
  const slug = slugZumPfad(pfad);
  // Was der Katalog nicht kennt, ist kein Werkzeug und bleibt offen.
  return slug && verfuegbar[slug] && !verfuegbar[slug].use ? "gesperrt" : "ok";
}

/** Wohin ein Werkzeug der Stunde führt: mit Code in seine Sitzung, sonst auf seine Seite. */
export function zielDer(w: StundeWerkzeug): string {
  return w.join_url ?? pfadZumSlug(w.slug, w.bereich);
}

/** In der Stunde ist alles verboten, was nicht zu ihren Werkzeugen oder Codes gehört. */
export function erlaubtInStunde(pfad: string, werkzeuge: StundeWerkzeug[]): boolean {
  const slug = slugZumPfad(pfad);
  const klein = pfad.toLowerCase();
  return werkzeuge.some(w => {
    if (slug === w.slug) return true;
    const spielweg = w.join_url?.split("?")[0].toLowerCase();
    return !!spielweg && (klein === spielweg || klein.startsWith(`${spielweg}/`));
  });
}
