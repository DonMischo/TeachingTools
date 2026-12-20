/** Die Admin-Bereiche nach Themen — für die Liste in app/admin/layout.tsx. */
export type AdminBereich = {
  href: string;
  icon: string;
  label: string;
  /** Rechte, von denen eines genügt. Ohne Angabe: nur Admins. */
  rechte?: string[];
};

const GRUPPEN: { titel: string; bereiche: AdminBereich[] }[] = [
  {
    titel: "Personen",
    bereiche: [
      { href: "/admin/users", icon: "👤", label: "Benutzerverwaltung", rechte: ["students", "teachers"] },
      { href: "/admin/permissions", icon: "🔑", label: "Berechtigungen" },
      { href: "/haeuser", icon: "🛡️", label: "Häuser & Klassen" },
    ],
  },
  {
    titel: "Darstellung",
    bereiche: [
      { href: "/admin/darstellung", icon: "🎨", label: "Farben & Icons" },
      { href: "/admin/style", icon: "📦", label: "Style Pack", rechte: ["style_pack"] },
      { href: "/admin/slideshow", icon: "🖼️", label: "Startseiten-Slideshow", rechte: ["slideshow"] },
    ],
  },
  {
    titel: "Angebot",
    bereiche: [
      { href: "/admin/module", icon: "🔌", label: "Module" },
      { href: "/admin/availability", icon: "🧩", label: "Verfügbarkeit" },
      { href: "/admin/generators", icon: "🧮", label: "Aufgaben-Generatoren", rechte: ["generators"] },
      { href: "/admin/ki", icon: "✨", label: "KI direkt (OpenRouter)" },
    ],
  },
  {
    titel: "Schule",
    bereiche: [
      { href: "/admin/kalender", icon: "📅", label: "Kalender & Ferien", rechte: ["calendar_settings"] },
      { href: "/admin/gastzugang", icon: "⏱️", label: "Gastzugang" },
      { href: "/admin/quellen", icon: "📚", label: "Quellen und Lizenzen" },
    ],
  },
];

/** Nur die Gruppen und Bereiche, die diese Person öffnen darf. */
export function adminBereiche(isAdmin: boolean, has: (recht: string) => boolean) {
  return GRUPPEN
    .map(g => ({ titel: g.titel, bereiche: g.bereiche.filter(b => isAdmin || (b.rechte ?? []).some(has)) }))
    .filter(g => g.bereiche.length > 0);
}
