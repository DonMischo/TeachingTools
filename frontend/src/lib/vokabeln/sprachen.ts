/**
 * Sprachen des Vokabeltrainers. Eine weitere Sprache ist ein Eintrag hier
 * (kein Code anderswo); im Editor gibt es zusätzlich »Andere Sprache«.
 */
import type { Sprache } from "./typen";

export const SPRACHEN: Sprache[] = [
  {
    code: "en", name: "Englisch", icon: "🇬🇧", stimme: "en-GB",
    sonderzeichen: [], artikel: ["the", "a", "an"],
    immerBekannt: [],
    kategorien: [
      { id: "present-simple", name: "Present Simple" }, { id: "present-continuous", name: "Present Continuous" },
      { id: "simple-past-regelmaessig", name: "Simple Past (regelmäßig)" }, { id: "simple-past-unregelmaessig", name: "Simple Past (unregelmäßig)" },
      { id: "present-perfect", name: "Present Perfect" }, { id: "plural", name: "Plural" },
      { id: "steigerung", name: "Steigerung" }, { id: "preposition", name: "Präpositionen" },
      { id: "artikel", name: "Artikel" }, { id: "modalverben", name: "Modalverben" },
    ],
  },
  {
    code: "fr", name: "Französisch", icon: "🇫🇷", stimme: "fr-FR",
    sonderzeichen: ["é", "è", "ê", "à", "â", "ç", "î", "ô", "ù", "û", "œ", "ë", "ï"],
    artikel: ["le", "la", "les", "l'", "un", "une", "des"],
    immerBekannt: [],
    kategorien: [
      { id: "praesens", name: "Présent" }, { id: "passe-compose", name: "Passé composé" },
      { id: "imparfait", name: "Imparfait" }, { id: "futur", name: "Futur" },
      { id: "artikel", name: "Artikel" }, { id: "genus-angleichung", name: "Angleichung (Genus/Numerus)" },
      { id: "praeposition", name: "Präpositionen" }, { id: "pronomen", name: "Pronomen" },
      { id: "verneinung", name: "Verneinung" },
    ],
  },
  {
    code: "es", name: "Spanisch", icon: "🇪🇸", stimme: "es-ES",
    sonderzeichen: ["á", "é", "í", "ó", "ú", "ü", "ñ", "¿", "¡"],
    artikel: ["el", "la", "los", "las", "un", "una", "unos", "unas"],
    immerBekannt: [],
    kategorien: [
      { id: "presente", name: "Presente" }, { id: "preterito-indefinido", name: "Pretérito indefinido" },
      { id: "preterito-imperfecto", name: "Pretérito imperfecto" }, { id: "futuro", name: "Futuro" },
      { id: "ser-estar", name: "ser / estar" }, { id: "artikel", name: "Artikel" },
      { id: "genus-angleichung", name: "Angleichung (Genus/Numerus)" }, { id: "praeposition", name: "Präpositionen" },
      { id: "pronomen", name: "Pronomen" },
    ],
  },
];

/** Unbekannte Sprache aus einem Import oder dem Editor: bekommt Standardwerte. */
export function sprache(code: string, liste: Sprache[] = SPRACHEN): Sprache {
  const c = code.trim().toLowerCase();
  return liste.find(s => s.code === c) ?? {
    code: c || "xx", name: c ? c.toUpperCase() : "Andere Sprache", icon: "🌐", stimme: c || "en",
    sonderzeichen: [], artikel: [], immerBekannt: [], kategorien: [],
  };
}
