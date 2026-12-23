/** Die sieben Stationen der Hörreise mit ihren Texten: einfach (Klasse 6 und 8) und genau (Klasse 10). */
export type Station = {
  kurz: string; titel: string; einfach: string; genau: string;
  /** Die wichtigen Teile im Bild, als Knöpfe unter dem Text */
  teile: string[];
};

export const STATIONEN: Station[] = [
  {
    kurz: "Luft", titel: "Schall in der Luft",
    einfach: "Etwas schwingt und schubst die Luftteilchen an. Sie drängen sich und lockern sich wieder. Diese Welle läuft zu deinem Ohr, die Teilchen selbst wackeln nur hin und her.",
    genau: "Schall ist eine Längswelle aus Verdichtungen und Verdünnungen, in Luft etwa 343 m/s schnell. Die Frequenz bestimmt die Tonhöhe, die Amplitude des Schalldrucks die Lautstärke.",
    teile: [],
  },
  {
    kurz: "Ohrmuschel und Gehörgang", titel: "Ohrmuschel und Gehörgang",
    einfach: "Die Ohrmuschel fängt den Schall auf. Der Gehörgang leitet ihn bis zum Trommelfell.",
    genau: "Die Ohrmuschel formt den Schall je nach Richtung etwas um. Der Gehörgang ist etwa 2,5 cm lang und verstärkt durch Resonanz vor allem Töne um 3 kHz.",
    teile: ["auricula", "meatus-acusticus-externus", "membrana-tympanica", "tragus", "lobulus-auriculae"],
  },
  {
    kurz: "Trommelfell", titel: "Das Trommelfell schwingt",
    einfach: "Das Trommelfell ist ein dünnes Häutchen. Der Schall drückt es hinein und zieht es wieder heraus, so oft wie der Ton schwingt.",
    genau: "Das Trommelfell (etwa 55 mm² wirksame Fläche) folgt den Druckschwankungen mit der Frequenz des Tons. Schon winzige Bewegungen genügen, weit unter einem Tausendstel Millimeter.",
    teile: ["membrana-tympanica", "meatus-acusticus-externus", "malleus", "cavitas-tympani"],
  },
  {
    kurz: "Hammer, Amboss, Steigbügel", titel: "Drei kleine Knochen",
    einfach: "Hammer, Amboss und Steigbügel geben die Schwingung weiter. Sie drücken damit etwa 20-mal so stark auf die Flüssigkeit im Innenohr.",
    genau: "Große Fläche auf kleine Fläche (55 mm² auf 3,2 mm²) und ein Hebel von 1,3 ergeben etwa den 22-fachen Druck. So geht der Schall aus der Luft in die Flüssigkeit über.",
    teile: ["malleus", "incus", "stapes", "fenestra-vestibuli", "fenestra-cochleae", "tuba-auditiva"],
  },
  {
    kurz: "Schnecke", titel: "In der Schnecke",
    einfach: "In der Schnecke läuft eine Welle über eine Membran. Hohe Töne bewegen sie nah am Eingang am stärksten, tiefe Töne nahe der Spitze.",
    genau: "Auf der Basilarmembran läuft eine Wanderwelle. Am Eingang ist die Membran schmal und steif, zur Spitze hin breit und weich. Jede Frequenz hat so ihren eigenen Ort.",
    teile: ["lamina-basilaris", "scala-vestibuli", "scala-tympani", "helicotrema", "fenestra-cochleae"],
  },
  {
    kurz: "Haarzellen", titel: "Haarzellen wandeln um",
    einfach: "Wo die Membran wackelt, biegen sich die Härchen der Haarzellen. Die Zellen machen daraus Signale für den Nerv.",
    genau: "Die Härchen (Stereozilien) werden ausgelenkt und öffnen Ionenkanäle. Die innere Haarzelle wird elektrisch erregt und gibt Botenstoff an den Hörnerv ab. Äußere Haarzellen verstärken leise Töne.",
    teile: ["cellula-pilosa-interna", "cellulae-pilosae-externae", "stereocilia", "membrana-tectoria", "lamina-basilaris", "nervus-cochlearis"],
  },
  {
    kurz: "Nerv und Gehirn", titel: "Hörnerv und Gehirn",
    einfach: "Der Hörnerv schickt elektrische Impulse ins Gehirn. Erst dort wird daraus das, was du hörst.",
    genau: "Die Tonhöhe erkennt das Gehirn vor allem daran, welche Fasern feuern, die Lautstärke an der Zahl der Impulse und Fasern. Die Hörbahn führt über mehrere Schaltstellen zur Hörrinde, großenteils auf die Gegenseite.",
    teile: ["nervus-cochlearis", "nuclei-cochleares", "colliculus-inferior", "corpus-geniculatum-mediale", "cortex-auditivus"],
  },
];
