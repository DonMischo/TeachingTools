/** Rückkopplungen als Kreisläufe und Kippelemente mit ihren Schwellen. */
export type Vorzeichen = 1 | -1;
export type Kreislauf = {
  id: string; titel: string; icon: string;
  /** Größen im Kreis; der Pfeil i zeigt von Größe i zu Größe i+1 (der letzte zurück zur ersten) */
  groessen: { name: string; icon: string }[];
  /** 1: je mehr, desto mehr · −1: je mehr, desto weniger */
  pfeile: Vorzeichen[];
  merke: string; tempo: string;
};
export const KREISLAEUFE: Kreislauf[] = [
  { id: "eis", titel: "Eis und Licht", icon: "🧊", groessen: [{ name: "Temperatur", icon: "🌡️" }, { name: "Eis und Schnee", icon: "🧊" }, { name: "zurückgeworfenes Licht", icon: "🔆" }], pfeile: [-1, 1, -1],
    merke: "Schmilzt Eis, kommt dunkles Meer oder dunkler Boden zum Vorschein, und es wird noch wärmer.", tempo: "Jahre bis Jahrtausende" },
  { id: "dampf", titel: "Wasserdampf", icon: "💧", groessen: [{ name: "Temperatur", icon: "🌡️" }, { name: "Wasserdampf in der Luft", icon: "💧" }, { name: "zurückgehaltene Wärme", icon: "🧥" }], pfeile: [1, 1, 1],
    merke: "Je Grad kann Luft etwa 7 % mehr Wasserdampf halten. Diese Rückkopplung verdoppelt ungefähr die Wirkung des CO₂.", tempo: "Tage" },
  { id: "strahlung", titel: "Die große Bremse", icon: "🌌", groessen: [{ name: "Temperatur", icon: "🌡️" }, { name: "Wärmestrahlung ins All", icon: "🌌" }], pfeile: [1, -1],
    merke: "Alles Warme strahlt, und Wärmeres strahlt viel mehr. Darum pendelt sich die Temperatur wieder ein.", tempo: "sofort" },
  { id: "frost", titel: "Dauerfrostboden", icon: "🦣", groessen: [{ name: "Temperatur", icon: "🌡️" }, { name: "gefrorener Boden", icon: "🦣" }, { name: "CO₂ und Methan", icon: "🏭" }], pfeile: [-1, -1, 1],
    merke: "Taut der Boden, zersetzen Bakterien uralte Pflanzenreste. Dabei entstehen CO₂ und Methan.", tempo: "Jahrzehnte bis Jahrhunderte" },
  { id: "meer", titel: "Warmes Meer", icon: "🌊", groessen: [{ name: "Temperatur", icon: "🌡️" }, { name: "CO₂, das im Meer gelöst bleibt", icon: "🌊" }, { name: "CO₂ in der Luft", icon: "🏭" }], pfeile: [-1, -1, 1],
    merke: "Warmes Wasser hält weniger Gas, wie warmer Sprudel. Das Meer nimmt dann weniger CO₂ auf.", tempo: "Jahrzehnte bis Jahrtausende" },
  { id: "stein", titel: "Der Thermostat der Erde", icon: "🪨", groessen: [{ name: "Temperatur", icon: "🌡️" }, { name: "Regen und Verwitterung", icon: "🌧️" }, { name: "CO₂ in der Luft", icon: "🏭" }], pfeile: [1, -1, 1],
    merke: "Regen löst Gestein und bindet dabei CO₂. Das hält die Erde seit Milliarden Jahren im Rahmen, ist aber für uns viel zu langsam.", tempo: "Hunderttausende Jahre" },
];
/** Verstärkend, wenn die Zahl der Minuszeichen gerade ist */
export const verstaerkt = (p: readonly Vorzeichen[]) => p.reduce<number>((a, b) => a * b, 1) > 0;
/** Wie sich jede Größe ändert, wenn die erste um +1 oder −1 angestoßen wird; der letzte Wert ist die Rückwirkung auf die erste. */
export function runde(k: Kreislauf, stoss: Vorzeichen): number[] {
  const aus: number[] = [stoss];
  for (const v of k.pfeile) aus.push(aus[aus.length - 1] * v);
  return aus;
}

export type Kippelement = {
  id: string; name: string; icon: string; breite: number; laenge: number;
  /** Schwelle in °C über vorindustriell: beste Schätzung, von, bis */ ab: number; von: number; bis: number;
  /** so lange dauert es dann ungefähr */ dauer: string;
  was: string; folge: string;
};
/** Schwellen und Zeiten: Armstrong McKay u. a. 2022 (Science 377, eabn7950) */
export const KIPPELEMENTE: Kippelement[] = [
  { id: "korallen", name: "Warmwasser-Korallen", icon: "🪸", breite: -18, laenge: 147, ab: 1.5, von: 1, bis: 2, dauer: "etwa 10 Jahre", was: "Zu warmes Wasser lässt Korallen ausbleichen und sterben.", folge: "Ein Viertel aller Fischarten im Meer verliert Schutz und Nahrung." },
  { id: "groenland", name: "Eisschild Grönland", icon: "🧊", breite: 73, laenge: -40, ab: 1.5, von: 0.8, bis: 3, dauer: "etwa 10 000 Jahre", was: "Das Eis wird dünner, seine Oberfläche sinkt in wärmere Luft und schmilzt noch schneller.", folge: "Das Meer steigt auf lange Sicht um rund 7 m." },
  { id: "westantarktis", name: "Eisschild Westantarktis", icon: "🐧", breite: -78, laenge: -110, ab: 1.5, von: 1, bis: 3, dauer: "etwa 2 000 Jahre", was: "Das Eis liegt auf Boden unter dem Meeresspiegel. Warmes Wasser kriecht darunter.", folge: "Das Meer steigt auf lange Sicht um gut 3 m." },
  { id: "tauen", name: "Dauerfrostboden taut plötzlich", icon: "🦣", breite: 66, laenge: 120, ab: 1.5, von: 1, bis: 2.3, dauer: "etwa 200 Jahre", was: "Der Boden sackt ein, es bilden sich Seen, die ihn noch schneller auftauen.", folge: "Methan und CO₂ entweichen, Straßen und Häuser versinken." },
  { id: "labrador", name: "Strömung in der Labradorsee", icon: "🌀", breite: 57, laenge: -50, ab: 1.8, von: 1.1, bis: 3.8, dauer: "etwa 10 Jahre", was: "Schmelzwasser macht das Meer oben süßer und leichter, es sinkt nicht mehr ab.", folge: "Rund um den Nordatlantik wird es kühler, das Wetter in Europa ändert sich." },
  { id: "gletscher", name: "Gebirgsgletscher", icon: "🏔️", breite: 30, laenge: 85, ab: 2, von: 1.5, bis: 3, dauer: "etwa 200 Jahre", was: "Im Sommer schmilzt mehr, als im Winter dazukommt.", folge: "Flüssen, von denen Hunderte Millionen Menschen leben, fehlt im Sommer Wasser." },
  { id: "sahel", name: "Westafrikanischer Monsun", icon: "🌧️", breite: 14, laenge: 5, ab: 2.8, von: 2, bis: 3.5, dauer: "etwa 50 Jahre", was: "Der Regengürtel verschiebt sich, Pflanzen wachsen weiter nördlich und halten Feuchte fest.", folge: "Der Sahel könnte grüner werden. Auch das ist ein Umkippen mit Folgen für alle, die dort leben." },
  { id: "amazonas", name: "Amazonas-Regenwald", icon: "🦜", breite: -5, laenge: -62, ab: 3.5, von: 2, bis: 6, dauer: "etwa 100 Jahre", was: "Der Wald macht einen großen Teil seines Regens selbst. Fehlen Bäume, fehlt Regen, und weitere Bäume sterben. Abholzung senkt die Schwelle.", folge: "Aus Wald wird Savanne, viel CO₂ gelangt in die Luft." },
  { id: "amoc", name: "Atlantikströmung (AMOC)", icon: "🌊", breite: 40, laenge: -40, ab: 4, von: 1.4, bis: 8, dauer: "etwa 50 Jahre", was: "Süßes Schmelzwasser bremst das große Förderband, das Wärme nach Norden bringt.", folge: "Nordeuropa kühlt ab, der Regen in den Tropen verschiebt sich." },
  { id: "wintereis", name: "Winter-Meereis der Arktis", icon: "🐻‍❄️", breite: 85, laenge: 0, ab: 6.3, von: 4.5, bis: 8.7, dauer: "etwa 20 Jahre", was: "Das Meer speichert im Sommer so viel Wärme, dass es im Winter nicht mehr zufriert.", folge: "Es wird weltweit noch einmal rund 0,6 °C wärmer." },
];
export type Lage = "ruhig" | "moeglich" | "wahrscheinlich";
/** ab der unteren Grenze möglich, ab der besten Schätzung wahrscheinlich */
export const lageBei = (k: Kippelement, grad: number): Lage => (grad >= k.ab ? "wahrscheinlich" : grad >= k.von ? "moeglich" : "ruhig");
export const KIPP_QUELLE = { name: "Armstrong McKay u. a. (2022), Science 377, eabn7950", url: "https://doi.org/10.1126/science.abn7950" };
