/**
 * Die sechs Modellversuche des Blatts »Modellversuche«: Aufbau, Fragen, Erklärungen, Grenzen und die
 * kleinen Rechnungen dahinter. Die Messwerte sind gerundete Schulwerte.
 */
export type VersuchId = "dosen" | "kerze" | "eis" | "dehnung" | "scheiben" | "schraeg";

export type Frage = { text: string; optionen: [string, string, string]; richtig: number };
export type Versuch = {
  id: VersuchId; titel: string; aufbau: string;
  vorhersage: Frage; beobachtung: Frage;
  erklaerung: string[];
  /** ✔ stimmt überein */ stimmt: string[];
  /** ✘ anders als in Wirklichkeit */ anders: string[];
  /** Hinweis nach einer falschen Beobachtung */
  tipp: string;
};

export const VERSUCHE: Versuch[] = [
  {
    id: "dosen", titel: "Zwei Dosen unter der Lampe",
    aufbau: "Eine Dose ist matt schwarz, die andere weiß lackiert. Beide stehen 30 cm unter derselben 75-W-Lampe. In jeder steckt ein Thermometer.",
    vorhersage: {
      text: "Welche Dose ist nach 10 Minuten wärmer?",
      optionen: ["Die schwarze Dose", "Die weiße Dose", "Beide gleich warm"], richtig: 0,
    },
    beobachtung: {
      text: "Was zeigen die Thermometer nach 10 Minuten?",
      optionen: ["Die weiße Dose ist deutlich wärmer als die schwarze", "Die schwarze Dose ist deutlich wärmer als die weiße", "Beide Dosen sind gleich warm geworden"], richtig: 1,
    },
    erklaerung: [
      "Die schwarze Fläche schluckt fast das ganze Licht und wird dabei warm. Die weiße wirft viel davon zurück.",
      "Der Anteil, den eine Fläche zurückwirft, heißt Albedo. Helles Eis hat eine große Albedo, dunkles Meer eine kleine. Schmilzt Eis, schluckt die Erde mehr Sonnenlicht.",
    ],
    stimmt: ["Dunkle Flächen nehmen mehr Strahlung auf als helle.", "Die Temperatur steigt, bis die Dose so viel abgibt, wie sie aufnimmt."],
    anders: ["Die Sonne ist viel stärker und weiter weg als die Lampe.", "Auf der Erde verteilen Wind und Meer die Wärme weiter.", "Eis und Meer sind nicht einfach weiß und schwarz."],
    tipp: "Vergleiche die beiden Zahlen unter den Dosen.",
  },
  {
    id: "kerze", titel: "Die Kerze hinter dem Rohr",
    aufbau: "Ein langes Rohr ist an beiden Enden mit Folie verschlossen. Hinten brennt eine Kerze. Vorn schaut eine Wärmebildkamera hindurch. Ihr Filter lässt nur Infrarot mit 4,3 µm durch.",
    vorhersage: {
      text: "Du lässt CO₂ ins Rohr strömen. Was passiert mit dem Bild der Flamme?",
      optionen: ["Auge und Kamera sehen sie nicht mehr", "Nur im Bild der Kamera verblasst sie", "Für Auge und Kamera ändert sich nichts"], richtig: 1,
    },
    beobachtung: {
      text: "Was siehst du, wenn das Rohr voll CO₂ ist?",
      optionen: ["Weder Auge noch Kamera sehen die Flamme", "Die Kamera sieht die Flamme heller als vorher", "Das Auge sieht die Flamme, im Kamerabild ist sie verschwunden"], richtig: 2,
    },
    erklaerung: [
      "CO₂ lässt sichtbares Licht durch, schluckt aber Infrarot bei 4,3 µm. Das Gas nimmt die Strahlung auf und gibt sie wieder in alle Richtungen ab. Nur wenig davon trifft noch die Kamera. Stickstoff lässt sie durch.",
      "So wirken Treibhausgase: Sie halten einen Teil der Wärmestrahlung auf, die von der Erde ins All will.",
      "Oft sieht man den Versuch mit zwei Flaschen unter einer Lampe. Dort wird das CO₂ vor allem deshalb wärmer, weil es Wärme schlechter leitet und sich weniger durchmischt. Das ist nicht der Treibhauseffekt.",
    ],
    stimmt: ["CO₂ nimmt Infrarot auf, Licht geht durch.", "Stickstoff, der größte Teil der Luft, tut das nicht."],
    anders: ["Im Rohr ist fast nur CO₂, in der Luft sind es rund 0,04 Prozent, dafür auf Kilometern Länge.", "Die Erde strahlt vor allem um 10 µm, dort wirkt die CO₂-Bande bei 15 µm.", "Das Rohr zeigt das Aufnehmen, nicht die Erwärmung der Erde."],
    tipp: "Schau auf beide Bilder: Was sieht das Auge, was die Kamera?",
  },
  {
    id: "eis", titel: "Zwei Becher mit Eis",
    aufbau: "In Becher A schwimmt Eis im Wasser. In Becher B liegt gleich viel Eis auf einem Stein über dem Wasser. Beide Wasserstände sind markiert. Eine Lampe schmilzt das Eis im Zeitraffer.",
    vorhersage: {
      text: "Alles Eis schmilzt. Wo steigt der Wasserstand?",
      optionen: ["Nur in Becher A", "Nur in Becher B", "In beiden gleich stark"], richtig: 1,
    },
    beobachtung: {
      text: "Was ist mit den Markierungen passiert?",
      optionen: ["In B steigt das Wasser, in A bleibt es gleich", "In A steigt das Wasser, in B bleibt es gleich", "In beiden steigt das Wasser gleich hoch"], richtig: 0,
    },
    erklaerung: [
      "Schwimmendes Eis verdrängt genau so viel Wasser, wie es beim Schmelzen selbst ergibt. Deshalb bleibt A gleich. Das Eis auf dem Stein war noch nicht im Wasser, sein Schmelzwasser kommt dazu.",
      "Das Meereis der Arktis schwimmt. Das Eis auf Grönland liegt an Land: Schmilzt es ganz, steigt das Meer um etwa 7 m. Das Eis der Westantarktis brächte etwa 3 bis 4 m.",
    ],
    stimmt: ["Landeis hebt den Meeresspiegel.", "Schwimmendes Eis ändert ihn fast nicht."],
    anders: ["Das Meer ist salzig. Deshalb hebt schwimmendes Eis den Spiegel doch ein kleines bisschen.", "Große Eisschilde brauchen Jahrhunderte bis Jahrtausende.", "Land hebt und senkt sich, das Meer steigt nicht überall gleich."],
    tipp: "Vergleiche in beiden Bechern das Wasser mit der gestrichelten Linie.",
  },
  {
    id: "dehnung", titel: "Das Wasser im Steigrohr",
    aufbau: "Ein Kolben ist randvoll mit gefärbtem Wasser. Im Stopfen steckt ein dünnes Glasrohr. Eine Heizplatte erwärmt das Wasser von 20 auf 40 °C.",
    vorhersage: {
      text: "Was macht das Wasser im dünnen Rohr beim Erwärmen?",
      optionen: ["Es sinkt", "Es steigt um mehrere Zentimeter", "Es bleibt, wo es ist"], richtig: 1,
    },
    beobachtung: {
      text: "Was ist im Rohr passiert?",
      optionen: ["Das Wasser ist rund 15 cm gesunken", "Das Wasser ist rund 15 cm gestiegen", "Das Wasser hat sich nicht bewegt"], richtig: 1,
    },
    erklaerung: [
      "Warmes Wasser braucht mehr Platz. Pro Grad wächst sein Volumen nur um etwa 0,02 bis 0,04 Prozent, von 20 auf 40 °C um rund 0,6 Prozent. Bei 500 ml sind das 3 ml mehr. Im engen Rohr (0,2 cm²) werden daraus etwa 15 cm.",
      "Ein gutes Drittel des bisherigen Meeresanstiegs kommt daher, dass sich das wärmere Wasser ausdehnt. Zurzeit steigt das Meer um etwa 4,6 mm im Jahr.",
    ],
    stimmt: ["Wärmeres Wasser nimmt mehr Raum ein.", "Je tiefer die Wassersäule warm wird, desto mehr steigt der Spiegel."],
    anders: ["Das Meer erwärmt sich nur um wenige Grad und von oben nach unten sehr langsam.", "Das enge Rohr macht die Änderung riesig. Das Meer ist sehr breit.", "Salzwasser dehnt sich etwas anders aus als Leitungswasser."],
    tipp: "Schau auf den Wasserstand im Rohr und auf die Skala daneben.",
  },
  {
    id: "scheiben", titel: "Was kommt durch?",
    aufbau: "Drei Quellen: UV-Lampe, Taschenlampe und eine warme Platte. Dazwischen schiebst du Stoffe. Dahinter messen UV-Perlen, ein Auge oder eine Wärmebildkamera.",
    vorhersage: {
      text: "Durch Fensterglas kommt Licht. Was ist mit der Wärmestrahlung der warmen Platte?",
      optionen: ["Sie kommt genauso gut durch", "Nur etwa die Hälfte bleibt hängen", "Das Glas hält sie auf"], richtig: 2,
    },
    beobachtung: {
      text: "Was hast du beim Fensterglas beobachtet?",
      optionen: ["Wärmestrahlung geht durch, Licht nicht", "Licht und Wärmestrahlung gehen beide durch", "Licht geht durch, Wärmestrahlung nicht"], richtig: 2,
    },
    erklaerung: [
      "Ob ein Stoff durchlässig ist, hängt von der Strahlung ab. Glas lässt Licht durch, Wärmestrahlung nicht. Die schwarze Mülltüte macht es umgekehrt.",
      "Die Luft verhält sich bei Wärmestrahlung ein Stück weit wie das Fensterglas. Schuld sind allein ihre Spurengase wie Wasserdampf und CO₂.",
    ],
    stimmt: ["Sonnenlicht kommt fast ungehindert zum Boden.", "Die Wärmestrahlung des Bodens wird teilweise aufgehalten."],
    anders: ["Ein echtes Gewächshaus bleibt vor allem warm, weil das Glas die warme Luft einsperrt.", "Die Luft ist kein festes Blatt, sie nimmt Strahlung auf vielen Höhen auf.", "Gase schlucken nur bestimmte Wellenlängen, nicht alle Wärmestrahlung."],
    tipp: "Schau in der Tabelle in die Zeile Fensterglas.",
  },
  {
    id: "schraeg", titel: "Die schräge Taschenlampe",
    aufbau: "Eine Taschenlampe leuchtet auf Karopapier. Du kannst sie von 90° (senkrecht) bis 15° kippen. Eine kleine Solarzelle misst die Leistung auf einem Kästchen.",
    vorhersage: {
      text: "Du kippst die Lampe flacher. Was passiert mit der Leistung auf einem Kästchen im Lichtfleck?",
      optionen: ["Sie wird größer", "Sie bleibt gleich", "Sie wird kleiner"], richtig: 2,
    },
    beobachtung: {
      text: "Was passiert beim flachen Kippen?",
      optionen: ["Der Fleck wird größer, jedes Kästchen bekommt weniger", "Der Fleck wird kleiner, jedes Kästchen bekommt mehr", "Der Fleck wird größer, jedes Kästchen bekommt gleich viel"], richtig: 0,
    },
    erklaerung: [
      "Dasselbe Licht verteilt sich bei flachem Einfall auf mehr Kästchen. Die Leistung je Fläche wächst mit dem Sinus des Winkels: bei 90° sind es 100 %, bei 30° nur noch 50 %.",
      "Am Äquator steht die Mittagssonne hoch, an den Polen flach. Daraus entstehen die Beleuchtungszonen: warm am Äquator, kalt an den Polen.",
    ],
    stimmt: ["Flaches Licht verteilt sich auf mehr Boden.", "Der Sonnenstand hängt von der geografischen Breite ab."],
    anders: ["Sonnenstrahlen kommen fast genau parallel an.", "Flaches Sonnenlicht hat auch einen längeren Weg durch die Luft.", "Tageslänge, Meer und Wind ändern die Temperatur zusätzlich."],
    tipp: "Vergleiche die Zahl der Kästchen und die Prozente bei 90° und bei 30°.",
  },
];

/* Dosen: Annäherung an die Endtemperatur, nach 10 Minuten erreicht */
export const START_C = 21;
export const DOSEN = [
  { id: "weiss", name: "weiß", ende: 27, farbe: "#eef1f4" },
  { id: "alu", name: "Alufolie", ende: 26, farbe: "#b9c2cb" },
  { id: "gruen", name: "grüner Stoff", ende: 31, farbe: "#3f8f4a" },
] as const;
export const SCHWARZ_ENDE = 34;
const naeherung = (min: number) => (1 - Math.exp(-min / 3)) / (1 - Math.exp(-10 / 3));
export const dosenTemperatur = (ende: number, min: number) => START_C + (ende - START_C) * naeherung(Math.max(0, Math.min(10, min)));

/* Steigrohr: Ausdehnungszahl wächst von 0,021 % je Grad (20 °C) auf 0,039 % (40 °C) */
export const volumenZuwachs = (grad: number) => { const d = grad - 20; return 0.00021 * d + 0.0000045 * d * d; };
export const mehrMl = (grad: number) => 500 * volumenZuwachs(grad);
export const steighoeheCm = (grad: number) => mehrMl(grad) / 0.2;

export type Durchlass = "ja" | "teils" | "nein";
export const DURCHLASS: Record<Durchlass, string> = { ja: "durch", teils: "teilweise", nein: "nicht" };
export const QUELLEN = [
  { id: "uv", name: "UV", quelle: "UV-Lampe", messer: "UV-Perlen", farbe: "#a77bff" },
  { id: "licht", name: "Licht", quelle: "Taschenlampe", messer: "Auge", farbe: "#ffe27a" },
  { id: "waerme", name: "Wärmestrahlung", quelle: "warme Platte", messer: "Wärmebildkamera", farbe: "#ff6a3d" },
] as const;
export type QuelleId = (typeof QUELLEN)[number]["id"];
export const STOFFE: { id: string; name: string; durch: Record<QuelleId, Durchlass> }[] = [
  { id: "glas", name: "Fensterglas", durch: { uv: "teils", licht: "ja", waerme: "nein" } },
  { id: "folie", name: "klare Folie", durch: { uv: "ja", licht: "ja", waerme: "ja" } },
  { id: "tuete", name: "schwarze Mülltüte", durch: { uv: "nein", licht: "nein", waerme: "ja" } },
  { id: "wasser", name: "Wasser in der Küvette", durch: { uv: "ja", licht: "ja", waerme: "nein" } },
  { id: "alu", name: "Alufolie", durch: { uv: "nein", licht: "nein", waerme: "nein" } },
];
export const FELDER_NOETIG = 6;
/** Das Feld, um das es bei der Vermutung geht; es gehört zu den geprüften. */
export const PFLICHTFELD = "glas:waerme";

/* Schräge Lampe */
export const leistungAnteil = (winkel: number) => Math.sin((winkel * Math.PI) / 180);
export const KARO = { px: 9, x: 18, y: 149, spalten: 36, zeilen: 8, mx: 180, my: 185, r: 27.5 } as const;
/** Kästchen, deren Mitte im Lichtfleck (Ellipse) liegt */
export function kaestchen(winkel: number) {
  const a = KARO.r / leistungAnteil(winkel);
  let n = 0;
  for (let s = 0; s < KARO.spalten; s++) {
    for (let zl = 0; zl < KARO.zeilen; zl++) {
      const x = KARO.x + (s + 0.5) * KARO.px - KARO.mx, y = KARO.y + (zl + 0.5) * KARO.px - KARO.my;
      if ((x / a) ** 2 + (y / KARO.r) ** 2 <= 1) n++;
    }
  }
  return n;
}
/** Mittagssonne zur Tagundnachtgleiche */
export const ORTE = [
  { name: "Äquator", winkel: 90, breite: 0 },
  { name: "Erfurt", winkel: 39, breite: 51 },
  { name: "Nordkap", winkel: 19, breite: 71 },
] as const;
