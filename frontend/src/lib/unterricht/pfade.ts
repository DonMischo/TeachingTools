/**
 * Welche Seite gehört zu welchem Werkzeug (Katalog-Slug, api/tool_catalog.py),
 * und umgekehrt. Nur die Ausnahmen stehen hier; die Regel ist
 * `/<bereich>/<slug>`. Ein Modul-Manifest ersetzt die Tabellen später durch
 * sein Feld `pfad`.
 */

/** Seitenteil, der anders heißt als das Werkzeug */
const SEGMENT_ZU_SLUG: Record<string, Record<string, string>> = {
  aktivitaeten: { taskcrawler: "exitgame", lueckentexte: "lueckentext" },
  simulationen: { bilder: "bildformate" },
  tools: { auction: "auktion" },
};
/** Werkzeuge mit eigener Wurzel */
const WURZELN = ["schreibraum", "classroom", "stundenplaner", "fragmente"];
/** Slugs, deren Seite nicht `/<bereich>/<slug>` ist */
const SEITEN: Record<string, string> = {
  bildformate: "/simulationen/bilder",
  uebung: "/simulationen/uebung",
  minenquiz: "/simulationen/minenquiz",
  exitgame: "/aktivitaeten/taskcrawler",
  lueckentext: "/aktivitaeten/lueckentexte",
  auktion: "/tools/auction",
  schreibraum: "/schreibraum",
  classroom: "/classroom",
  stundenplaner: "/stundenplaner",
  fragmente: "/fragmente",
};

/** Spieler- und Beitrittsseiten: hier kommt man mit einem Code hinein, nicht über das Werkzeug. */
export function istBeitrittsweg(pfad: string): boolean {
  return /^\/play(\/|$)/.test(pfad)
    || pfad.startsWith("/aktivitaeten/lueckentext/play/")
    || /^\/(tools\/curriculum|fragmente)\/join\/?$/.test(pfad)
    || /^\/schreibraum\/[^/]+/.test(pfad);
}

/** Werkzeug, dessen Seite (oder Unterseite) `pfad` ist; null = keine Werkzeugseite. */
export function slugZumPfad(pfad: string): string | null {
  if (istBeitrittsweg(pfad)) return null;
  const [, erstes = "", zweites = ""] = pfad.split("/");
  if (WURZELN.includes(erstes)) return erstes;
  const tabelle = SEGMENT_ZU_SLUG[erstes];
  return tabelle && zweites ? tabelle[zweites] ?? zweites : null;
}

export function pfadZumSlug(slug: string, bereich: string): string {
  return SEITEN[slug] ?? `/${bereich}/${slug}`;
}
