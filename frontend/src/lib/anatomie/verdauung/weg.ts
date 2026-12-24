/** Der Weg der Nahrung: Stationen, ihre Verweildauern und die Linie durch das Übersichtsbild (Bildpunkte, 220 × 560). */

export type StationId = "mund" | "speiseroehre" | "magen" | "zwoelffingerdarm" | "duenndarm" | "dickdarm" | "enddarm";

export type Station = {
  id: StationId;
  name: string;
  /** Welche Schicht von »verdauung-vorn« das Organ zeigt. */
  schicht: 0 | 1 | 2;
  /** Ein Satz: Was passiert hier? */
  text: string;
  /** Übliche Zeit an dieser Station. */
  zeit: string;
  /** Mittlere Verweildauer in Stunden, für die Uhr. */
  stunden: number;
  /** Teile zum Antippen unter der Nahaufnahme */
  teile: string[];
  /** Punkte im Übersichtsbild; der erste ist der letzte der Station davor. */
  linie: [number, number][];
};

export const STATIONEN: Station[] = [
  {
    id: "mund", name: "Mund", schicht: 1, stunden: 0, zeit: "wenige Sekunden bis etwa 1 Minute",
    text: "Die Zähne zerkleinern den Bissen, Speichel aus den Drüsen macht ihn glitschig, und die Zunge schiebt ihn nach hinten.",
    teile: ["dens-molaris-primus-inferior", "lingua", "glandula-parotidea", "glandula-sublingualis"],
    linie: [[112, 28], [112, 60], [113, 76]],
  },
  {
    id: "speiseroehre", name: "Speiseröhre", schicht: 1, stunden: 0, zeit: "etwa 10 Sekunden",
    text: "Ein Ring aus Muskeln zieht sich hinter dem Bissen zusammen und wandert mit. So wird er zum Magen geschoben. Das klappt sogar gegen die Schwerkraft.",
    teile: ["oesophagus", "tunica-muscularis", "tunica-mucosa"],
    linie: [[113, 76], [113, 220], [118, 250], [126, 266]],
  },
  {
    id: "magen", name: "Magen", schicht: 1, stunden: 3, zeit: "2 bis 4 Stunden, fettes Essen länger",
    text: "Der Magen knetet den Brei in Wellen und mischt ihn mit saurem Magensaft (pH leer etwa 1,5 bis 2). Eine Schleimschicht schützt seine Wand.",
    teile: ["gaster", "tunica-mucosa", "tunica-muscularis", "pylorus"],
    linie: [[126, 266], [145, 262], [170, 290], [158, 312], [125, 316], [100, 312], [92, 310]],
  },
  {
    id: "zwoelffingerdarm", name: "Zwölffingerdarm", schicht: 2, stunden: 0.25, zeit: "einige Minuten",
    text: "Galle und Bauchspeichel fließen hinein. Galle zerlegt Fett nicht, sie verteilt es in winzige Tröpfchen.",
    teile: ["duodenum", "papilla-duodeni", "ductus-choledochus", "ductus-pancreaticus", "pancreas"],
    linie: [[92, 310], [86, 319], [79, 327], [72, 335], [72, 350], [78, 363], [91, 368], [105, 366], [118, 353], [125, 343], [133, 341]],
  },
  {
    id: "duenndarm", name: "Dünndarm", schicht: 0, stunden: 4.25, zeit: "3 bis 6 Stunden",
    text: "Hier gehen die meisten Bausteine ins Blut. Unzählige Zotten vergrößern die Oberfläche: etwa 30 m² nach neueren Messungen, ältere Bücher nennen 200 m² und mehr.",
    teile: ["villus-intestinalis", "vas-capillare", "vasa-lymphatica", "tunica-muscularis"],
    linie: [[133, 341], [150, 362], [172, 362], [165, 385], [130, 372], [104, 386], [80, 372], [64, 390], [88, 408], [125, 412], [165, 405],
      [180, 430], [140, 440], [108, 448], [85, 448], [105, 475], [135, 482], [100, 490], [78, 462], [58, 445]],
  },
  {
    id: "dickdarm", name: "Dickdarm", schicht: 1, stunden: 24, zeit: "12 bis 48 Stunden",
    text: "Wasser geht zurück in den Körper, der Inhalt wird fest. Hier leben nützliche Bakterien.",
    teile: ["intestinum-crassum", "tunica-mucosa", "tunica-muscularis"],
    linie: [[58, 445], [45, 440], [40, 420], [45, 380], [52, 345], [80, 342], [110, 348], [140, 346], [165, 338], [182, 345], [183, 380],
      [184, 430], [168, 456], [140, 470], [113, 478]],
  },
  {
    id: "enddarm", name: "Enddarm", schicht: 1, stunden: 0, zeit: "bis zum Toilettengang, ganz verschieden",
    text: "Der Enddarm sammelt den Rest, bis du zur Toilette gehst.",
    teile: ["rectum", "musculus-sphincter-ani-externus"],
    linie: [[113, 478], [112, 500], [113, 535]],
  },
];

/** Der Regler läuft über alle Stationen: je Station 100 Schritte. */
export const ENDE = STATIONEN.length * 100;

export const stelle = (weg: number) => {
  const nr = Math.min(STATIONEN.length - 1, Math.floor(weg / 100));
  return { nr, anteil: Math.min(1, weg / 100 - nr) };
};

/** Punkt auf der Linie einer Station, `anteil` 0 … 1 nach Länge. */
export function ort(nr: number, anteil: number): [number, number] {
  const p = STATIONEN[nr].linie;
  const lang = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let rest = anteil * lang.reduce((a, b) => a + b, 0), i = 0;
  while (i < lang.length - 1 && rest > lang[i]) rest -= lang[i++];
  const t = Math.min(1, rest / lang[i]);
  return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t];
}

/** Stunden seit dem Essen mit mittleren Werten: Verweildauern bis hierher zusammengezählt. */
export function uhr(weg: number): number {
  const { nr, anteil } = stelle(weg);
  return STATIONEN.slice(0, nr).reduce((h, s) => h + s.stunden, 0) + STATIONEN[nr].stunden * anteil;
}

/** Wasser im Darm an einem Tag, in Litern (gerundet). */
export const WASSER = { hinein: 9, duenndarm: "7 bis 8", dickdarm: "1 bis 2" } as const;
