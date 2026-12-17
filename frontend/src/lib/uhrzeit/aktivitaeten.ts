/**
 * Bausteine für den Tag: Symbol, Farbe und – wo es eine übliche Zeit gibt – das Fenster, in dem man es
 * meistens tut (Minuten seit Mitternacht). Das Fenster nutzen die Übungen (»Was machst du um 7:30?«).
 * Die Auswahl und die Farben folgen dem Dayroutinator.
 */
export type Aktivitaet = {
  id: string; name: string; icon: string; farbe: string;
  /** übliche Zeit; ohne Fenster kommt der Baustein nur im Tagesplan vor, nicht in Übungen */
  fenster?: [von: number, bis: number];
};

export const AKTIVITAETEN: Aktivitaet[] = [
  { id: "aufwachen", name: "Aufwachen", icon: "⏰", farbe: "#f4c95d", fenster: [330, 540] },
  { id: "toilette", name: "Toilette", icon: "🚽", farbe: "#78909c" },
  { id: "waschen", name: "Waschen", icon: "🧼", farbe: "#2bb3c0" },
  { id: "zaehne", name: "Zähne putzen", icon: "🪥", farbe: "#4f8ef7" },
  { id: "anziehen", name: "Anziehen", icon: "👕", farbe: "#a66cff" },
  { id: "fruehstueck", name: "Frühstück", icon: "🥣", farbe: "#f28c38", fenster: [360, 540] },
  { id: "haare", name: "Haare", icon: "💇", farbe: "#e36bd1" },
  { id: "ranzen", name: "Tasche packen", icon: "🎒", farbe: "#8d6e63" },
  { id: "schuhe", name: "Schuhe", icon: "👟", farbe: "#6c63ff" },
  { id: "losgehen", name: "Losgehen", icon: "🚌", farbe: "#e85d75" },
  { id: "schule", name: "Schule", icon: "🏫", farbe: "#3db4a0", fenster: [480, 780] },
  { id: "pause", name: "Pause", icon: "🥪", farbe: "#9bcb4f" },
  { id: "mittag", name: "Mittagessen", icon: "🍝", farbe: "#f28c38", fenster: [690, 810] },
  { id: "hausaufgaben", name: "Hausaufgaben", icon: "📚", farbe: "#3dbe8b", fenster: [840, 1020] },
  { id: "spielen", name: "Spielen", icon: "🧸", farbe: "#9bcb4f", fenster: [900, 1110] },
  { id: "sport", name: "Sport", icon: "⚽", farbe: "#4f8ef7", fenster: [900, 1080] },
  { id: "spazieren", name: "Spazieren", icon: "🚶", farbe: "#3dbe8b", fenster: [840, 1080] },
  { id: "snack", name: "Snack", icon: "🍎", farbe: "#e85d75" },
  { id: "aufraeumen", name: "Aufräumen", icon: "🧹", farbe: "#78909c" },
  { id: "abendessen", name: "Abendessen", icon: "🍽️", farbe: "#f28c38", fenster: [1050, 1170] },
  { id: "fernsehen", name: "Fernsehen", icon: "📺", farbe: "#6c63ff", fenster: [1080, 1200] },
  { id: "baden", name: "Baden", icon: "🛁", farbe: "#2bb3c0", fenster: [1110, 1230] },
  { id: "vorlesen", name: "Geschichte", icon: "📖", farbe: "#a66cff", fenster: [1140, 1260] },
  { id: "schlafen", name: "Schlafen", icon: "🛌", farbe: "#6c63ff", fenster: [1230, 1380] },
];

export const aktivitaet = (id: string) => AKTIVITAETEN.find(a => a.id === id);
export const MIT_FENSTER = AKTIVITAETEN.filter(a => a.fenster);
export const imFenster = (a: Aktivitaet, m: number, rand = 0) =>
  !!a.fenster && m >= a.fenster[0] - rand && m <= a.fenster[1] + rand;
