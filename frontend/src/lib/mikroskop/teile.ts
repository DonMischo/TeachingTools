/** Alle anklickbaren Teile mit Namen und Erklärung, für das Mikroskop und das Blatt »Fotosynthese«. */

export interface Teil {
  id: string; name: string; text: string; ebene: "schnitt" | "gewebe" | "zelle" | "chloroplast";
  /** Fassung für Klasse 9, falls `text` Oberstufe ist; das Mikroskop zeigt dann diese. */
  einfach?: string;
}

export const TEILE: Teil[] = [
  { id: "mr", name: "Mittelrippe", ebene: "schnitt",
    text: "Die dickste Blattader in der Mitte des Blattes. Sie stützt das Blatt und hat besonders viele Leitungsbahnen." },
  { id: "sf", name: "Schnittfläche", ebene: "schnitt",
    text: "Die Kante, an der die Rasierklinge das Blatt durchtrennt hat. Hier kann man ins Innere des Blattes schauen." },
  { id: "kut", name: "Kutikula", ebene: "gewebe",
    text: "Wachsschicht auf der Oberseite. Schützt vor Wasserverlust, ist für Gase fast undurchlässig." },
  { id: "oep", name: "Obere Epidermis", ebene: "gewebe",
    text: "Einschichtiges, durchsichtiges Abschlussgewebe ohne Chloroplasten. Licht fällt hindurch." },
  { id: "pal", name: "Palisadengewebe", ebene: "gewebe",
    text: "Lang gestreckte, dicht gepackte Zellen mit den meisten Chloroplasten. Hauptort der Fotosynthese. Sonnenblätter haben oft zwei Lagen davon." },
  { id: "sch", name: "Schwammgewebe", ebene: "gewebe",
    text: "Locker gebaute Zellen mit großen Interzellularen. Hier verteilen sich CO₂ und Wasserdampf im Blatt." },
  { id: "lb", name: "Leitbündel", ebene: "gewebe",
    text: "Blattader mit Xylem (oben, Wasser hinein) und Phloem (unten, Zucker hinaus)." },
  { id: "uep", name: "Untere Epidermis", ebene: "gewebe",
    text: "Enthält die meisten Spaltöffnungen." },
  { id: "sz", name: "Schließzellen", ebene: "gewebe",
    text: "Die einzigen Epidermiszellen mit Chloroplasten. Regulieren die Öffnung des Spalts." },
  { id: "ic", name: "Interzellulare und Atemhöhle", ebene: "gewebe",
    text: "Luftgefüllte Hohlräume zwischen den Zellen, vor allem im Schwammgewebe. Durch die Spaltöffnung gelangt CO₂ in die Atemhöhle direkt darüber und diffundiert durch die Interzellularen bis zu den Palisadenzellen. Dort löst es sich im Wasserfilm der Zellwand und wandert in die Zelle. O₂ aus der Fotosynthese und Wasserdampf nehmen den umgekehrten Weg nach draußen." },
  { id: "xy", name: "Xylem", ebene: "gewebe",
    text: "Dicke Röhren aus abgestorbenen Zellen im oberen Teil der Blattader. Sie leiten Wasser und Mineralstoffe von der Wurzel ins Blatt." },
  { id: "ph", name: "Phloem", ebene: "gewebe",
    text: "Lebende Leitungsbahnen im unteren Teil der Blattader. Sie bringen den Zucker aus dem Blatt in die anderen Teile des Baumes." },
  { id: "sp", name: "Spaltöffnung", ebene: "gewebe",
    text: "Eine kleine Pore zwischen zwei Schließzellen. Durch sie kommt Kohlenstoffdioxid hinein, Sauerstoff und Wasserdampf gehen hinaus." },
  { id: "zw", name: "Zellwand", ebene: "zelle",
    text: "Eine feste Hülle aus Zellulose um die Pflanzenzelle. Sie gibt der Zelle ihre Form und lässt Wasser durch." },
  { id: "zm", name: "Zellmembran", ebene: "zelle",
    text: "Eine sehr dünne Haut direkt innen an der Zellwand. Sie bestimmt, welche Stoffe in die Zelle und aus ihr heraus gelangen." },
  { id: "cp", name: "Zellplasma", ebene: "zelle",
    text: "Die zähflüssige Masse in der Zelle, in der die Zellbestandteile liegen. Viele Stoffwechselvorgänge laufen hier ab." },
  { id: "vak", name: "Vakuole", ebene: "zelle",
    text: "Ein großer Raum voller Zellsaft, umgeben von einer Membran. Ihr Druck hält die Zelle prall und das Blatt straff." },
  { id: "zk", name: "Zellkern", ebene: "zelle",
    text: "Er enthält das Erbgut der Zelle. Von hier aus werden die Vorgänge in der Zelle gesteuert." },
  { id: "chl", name: "Chloroplast", ebene: "zelle",
    text: "Ein linsenförmiger grüner Körper mit Chlorophyll. Hier läuft die Fotosynthese ab: Aus Wasser und Kohlenstoffdioxid entstehen mit Licht Zucker und Sauerstoff." },
  { id: "mit", name: "Mitochondrium", ebene: "zelle",
    text: "Hier findet die Zellatmung statt. Zucker wird mit Sauerstoff abgebaut, dabei gewinnt die Zelle Energie, Tag und Nacht." },
  { id: "am", name: "Äußere und innere Hüllmembran", ebene: "chloroplast",
    text: "Doppelmembran um den Chloroplasten. Nach der Endosymbiontentheorie stammen Chloroplasten von Cyanobakterien ab, die eine Urzelle aufgenommen hat.",
    einfach: "Zwei dünne Häute umhüllen den Chloroplasten. Sie regeln, welche Stoffe hinein und hinaus dürfen." },
  { id: "st", name: "Stroma", ebene: "chloroplast",
    text: "Flüssiger Innenraum. Hier läuft der Calvin-Zyklus ab, hier liegen Enzyme wie RuBisCO, ringförmige DNA und 70S-Ribosomen.",
    einfach: "Die Flüssigkeit im Inneren des Chloroplasten. Hier wird aus Kohlenstoffdioxid Zucker gebaut." },
  { id: "gr", name: "Granum", ebene: "chloroplast",
    text: "Stapel aus Thylakoiden, wie Geldmünzen. In der Thylakoidmembran sitzen die Fotosysteme: Hier laufen die lichtabhängigen Reaktionen.",
    einfach: "Ein Stapel aus flachen grünen Säckchen, wie Geldmünzen. Hier fängt das Chlorophyll das Licht ein und Wasser wird gespalten." },
  { id: "lu", name: "Thylakoidlumen", ebene: "chloroplast",
    text: "Innenraum der Thylakoide. Hier sammeln sich Protonen, der pH sinkt auf etwa 5 (Stroma etwa 8).",
    einfach: "Der Raum im Inneren eines grünen Säckchens. Hier sammeln sich kleine geladene Teilchen, deren Energie das Blatt nutzt." },
  { id: "sk", name: "Stärkekorn", ebene: "chloroplast",
    text: "Zwischenspeicher für Zucker, der tagsüber gebildet wird." },
  { id: "dna", name: "Plastiden-DNA und Ribosomen", ebene: "chloroplast",
    text: "Chloroplasten haben eigenes Erbgut und eigene Ribosomen, ein weiterer Hinweis auf die Endosymbiose.",
    einfach: "Der Chloroplast hat ein eigenes kleines Erbgut. Damit kann er einige seiner Eiweiße selbst herstellen." },
];

/** Nummer im Teile-Puffer der Pixelebenen; 0 = kein Teil. */
export const TEIL_NR: Record<string, number> = Object.fromEntries(TEILE.map((t, i) => [t.id, i + 1]));

export function teilNachNr(n: number): Teil | null {
  return TEILE[n - 1] ?? null;
}
