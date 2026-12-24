/** Teile der Verdauungs-Blätter, die es noch in keiner anderen Liste gibt. */
import type { Klasse, Teil } from "../typen";

const t = (klasse: Klasse, id: string, de: string, la: string, text: string): Teil =>
  ({ id, de, la, system: "verdauung", ebene: "organe", region: "rumpf", anzahl: 1, klasse, text });

export const VERDAUUNG_TEILE: Teil[] = [
  t(8, "villus-intestinalis", "Darmzotte", "Villus intestinalis", "Eine winzige Ausstülpung der Dünndarmwand, etwa 1 mm hoch. Durch ihre dünne Oberfläche gehen die Bausteine der Nahrung ins Blut oder in die Lymphe."),
  t(8, "pylorus", "Magenpförtner", "Pylorus", "Ein kräftiger Ringmuskel am Ausgang des Magens. Er öffnet sich immer nur kurz und lässt wenig Speisebrei in den Zwölffingerdarm."),
  t(8, "tunica-muscularis", "Muskelschicht", "Tunica muscularis", "Ringförmige und längs laufende Muskeln in der Wand. Sie kneten den Inhalt und schieben ihn weiter, ohne dass du daran denken musst."),
  t(8, "tunica-mucosa", "Schleimhaut", "Tunica mucosa", "Die innerste Schicht der Wand. Sie bildet Schleim und je nach Ort auch Verdauungssäfte."),
  t(10, "papilla-duodeni", "Mündung der Gallen- und Bauchspeicheldrüsengänge", "Papilla duodeni major", "Ein kleiner Höcker im Zwölffingerdarm. Hier fließen Galle und Bauchspeichel in den Darm."),
];
