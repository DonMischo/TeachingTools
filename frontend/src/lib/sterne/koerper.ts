/** Gemessene Himmelskörper für den Größenvergleich. Radius in Sonnenradien; Werte nach den Übersichten der englischen Wikipedia (Stand 12/2026), dort mit den Originalarbeiten. */
export interface Himmelskoerper { id: string; name: string; R: number; /** in der Literatur genannte Spanne */ spanne?: string; M: number; T: number; art: "stern" | "weiss" | "neutron" | "planet"; text: string }
const K = (id: string, name: string, R: number, M: number, T: number, text: string, o: Partial<Himmelskoerper> = {}): Himmelskoerper => ({ id, name, R, M, T, text, art: "stern", ...o });
export const KOERPER: Himmelskoerper[] = [
  K("pulsar", "Neutronenstern PSR J0740+6620", 13 / 695700, 2.08, 600000, "So breit wie eine Großstadt und doppelt so schwer wie die Sonne. Ein Teelöffel davon wöge Milliarden Tonnen.", { art: "neutron", spanne: "12 bis 15 km" }),
  K("siriusb", "Weißer Zwerg Sirius B", .0081, 1.02, 25000, "Kleiner als die Erde, aber so schwer wie die Sonne. So endet auch unsere Sonne.", { art: "weiss" }),
  K("erde", "Erde", .00917, 3e-6, 288, "Unser Zuhause, zum Vergleich.", { art: "planet" }),
  K("trappist", "TRAPPIST-1", .119, .09, 2325, "Kaum größer als Jupiter, aber schon ein Stern. Sieben Planeten kreisen um ihn."),
  K("proxima", "Proxima Centauri", .162, .122, 2833, "Der nächste Nachbar der Sonne, 4,2 Lichtjahre entfernt. Trotzdem zu schwach für das bloße Auge."),
  K("sonne", "Sonne", 1, 1, 5772, "Unser Maßstab: 1,4 Millionen Kilometer breit. 109 Erden passen nebeneinander."),
  K("sirius", "Sirius A", 1.714, 2.06, 9850, "Der hellste Stern am Nachthimmel, vor allem, weil er mit 8,6 Lichtjahren so nah ist."),
  K("wega", "Wega", 2.57, 2.15, 9600, "Dreht sich so schnell, dass sie am Äquator dicker ist als von Pol zu Pol.", { spanne: "2,4 bis 2,7" }),
  K("pollux", "Pollux", 8.97, 1.9, 4810, "Ein Riese in den Zwillingen mit mindestens einem Planeten."),
  K("arktur", "Arktur", 25.4, 1.1, 4286, "Kaum schwerer als die Sonne, aber viel älter: So ähnlich wird die Sonne einmal aussehen."),
  K("aldebaran", "Aldebaran", 45.1, 1.2, 3900, "Das rote Auge des Stiers, ein Roter Riese."),
  K("rigel", "Rigel", 74.1, 21, 12100, "Blauer Überriese, der rechte Fuß des Orion. Sehr jung und trotzdem bald am Ende."),
  K("deneb", "Deneb", 144, 8.8, 8900, "Über tausend Lichtjahre entfernt und trotzdem einer der hellsten Sterne im Sommer.", { spanne: "aus Helligkeit und Temperatur gerechnet" }),
  K("rdor", "R Doradus", 298, .9, 2710, "Fast genau so schwer wie die Sonne, nur viel später im Leben. Sie reichte bis hinter die Erdbahn."),
  K("antares", "Antares", 680, 13, 3660, "Das Herz des Skorpions. Er pulsiert, seine Größe schwankt um etwa ein Fünftel."),
  K("beteigeuze", "Beteigeuze", 764, 16.5, 3600, "Die linke Schulter des Orion. Stünde er bei uns, läge die Marsbahn tief in seinem Inneren.", { spanne: "640 bis 880" }),
  K("vycma", "VY Canis Majoris", 1420, 17, 3490, "Ein Überriese, der große Mengen Gas und Staub verliert. Die Jupiterbahn läge in ihm.", { spanne: "1300 bis 1540" }),
  K("woh", "WOH G64", 1540, 20, 3400, "Einer der größten bekannten Sterne. Er hat sich in den letzten Jahren stark verändert, die Fachleute streiten, warum.", { spanne: "1460 bis über 2000" }),
];
export const RINGE = [{ R: 215, name: "Erdbahn" }, { R: 328, name: "Marsbahn" }, { R: 1118, name: "Jupiterbahn" }];
/** Mittlere Dichte in kg/m³ */
export const dichte = (k: Himmelskoerper) => 1410 * k.M / k.R ** 3;
