/**
 * Klimawerte echter Orte: Monatsmittel der Temperatur (°C) und Monatssummen des Niederschlags (mm), meist 1991–2020.
 * Quelle: Klimatabellen der englischen Wikipedia (CC BY-SA 4.0), die auf die Wetterdienste der Länder zurückgehen.
 * `jahrT` und `jahrP` sind die dort angegebenen Jahreswerte: Der Test rechnet nach.
 */
export type Station = {
  id: string; name: string; land: string; breite: number; laenge: number; /** gerundet, in m */ hoehe: number;
  t: number[]; p: number[]; jahrT: number; jahrP: number;
  /** Vegetation, wie sie im Unterricht heißt */ vegetation: string;
  /** Warum das Klima hier so ist: ein bis zwei Sätze */ warum: string;
  /** 1 = leicht zu erkennen … 3 = schwer */ stufe: 1 | 2 | 3;
};
const s = (id: string, name: string, land: string, breite: number, laenge: number, hoehe: number, stufe: 1 | 2 | 3, t: number[], jahrT: number, p: number[], jahrP: number, vegetation: string, warum: string): Station =>
  ({ id, name, land, breite, laenge, hoehe, t, p, jahrT, jahrP, vegetation, warum, stufe });

export const STATIONEN: Station[] = [
  s("erfurt", "Erfurt", "Deutschland", 50.98, 11.03, 320, 2, [0.2, 0.9, 4.3, 8.8, 12.9, 16.1, 18.3, 18.1, 13.8, 9.1, 4.4, 1.2], 9.0,
    [25.0, 22.9, 36.3, 34.2, 63.9, 55.7, 80.8, 58.7, 45.8, 37.6, 41.1, 32.6], 534.7, "Laub- und Mischwald",
    "Westwinde bringen das ganze Jahr Regen vom Atlantik. Erfurt liegt aber im Regenschatten von Harz und Thüringer Wald, darum ist es trockener als ringsum."),
  s("dublin", "Dublin", "Irland", 53.42, -6.27, 70, 2, [5.2, 5.3, 6.6, 8.2, 10.7, 13.3, 15.4, 15.1, 13.2, 10.4, 7.3, 5.5], 9.7,
    [61.8, 52.4, 51.4, 55.0, 57.0, 64.0, 61.0, 73.4, 63.3, 78.4, 82.7, 72.1], 772.5, "Laubwald, heute meist Weide",
    "Das Meer erwärmt sich langsam und kühlt langsam ab. Darum sind die Winter mild und die Sommer kühl: Seeklima."),
  s("bergen", "Bergen", "Norwegen", 60.39, 5.33, 10, 2, [2.6, 2.3, 3.8, 7.2, 10.7, 13.6, 15.6, 15.4, 12.6, 8.6, 5.3, 3.1], 8.4,
    [256.3, 209.5, 201.7, 140.6, 108.5, 132.3, 157.5, 207.9, 248.1, 268.1, 275.1, 289.9], 2495.5, "Laub- und Nadelwald",
    "Westwinde treiben feuchte Meeresluft gegen die Berge. Dort steigt sie auf, kühlt ab und regnet sich aus: Steigungsregen."),
  s("moskau", "Moskau", "Russland", 55.83, 37.62, 150, 2, [-6.2, -5.9, -0.7, 6.9, 13.6, 17.3, 19.7, 17.6, 11.9, 5.8, -0.5, -4.4], 6.3,
    [53, 44, 39, 37, 61, 78, 84, 78, 66, 70, 52, 51], 713, "Mischwald",
    "Weit weg vom Meer fehlt der Ausgleich: warme Sommer, kalte Winter. Das Klima ist kontinental."),
  s("jakutsk", "Jakutsk", "Russland", 62.03, 129.73, 100, 1, [-36.9, -32.9, -19.1, -3.7, 8.0, 17.0, 19.9, 15.6, 6.4, -6.9, -25.9, -37.0], -8.0,
    [10, 9, 6, 8, 20, 30, 40, 37, 30, 19, 17, 9], 235, "borealer Nadelwald (Taiga)",
    "Mitten in Asien, fern von jedem Meer: Zwischen Januar und Juli liegen fast 57 °C. So stark schwankt es kaum irgendwo."),
  s("utqiagvik", "Utqiagvik", "Alaska, USA", 71.29, -156.79, 10, 2, [-24.2, -24.4, -23.6, -15.6, -5.2, 2.2, 5.4, 4.3, 0.9, -6.0, -14.6, -21.3], -10.2,
    [3.6, 5.3, 4.6, 4.6, 7.1, 11, 25, 28, 20, 14, 9.4, 5.6], 137, "Tundra",
    "Im Sommer geht die Sonne wochenlang nicht unter, steht aber tief. Kalte Luft enthält kaum Wasserdampf, darum fällt wenig Schnee."),
  s("nuuk", "Nuuk", "Grönland", 64.18, -51.74, 10, 3, [-7.5, -8.6, -7.7, -3.0, 1.2, 5.0, 7.4, 7.0, 4.0, 0.2, -3.3, -5.5], -0.9,
    [67.1, 51.1, 58.9, 53.3, 57.4, 61.7, 69.3, 90.8, 104.6, 80.5, 79.0, 74.5], 852.6, "Tundra",
    "Das Meer hält den Winter milder als in Jakutsk, obwohl Nuuk weiter nördlich liegt. Für Bäume ist der Sommer zu kühl."),
  s("wostok", "Station Wostok", "Antarktis", -78.46, 106.84, 3490, 1, [-32.0, -44.3, -57.9, -64.8, -65.8, -65.3, -66.7, -67.9, -66.0, -57.1, -42.6, -31.8], -55.2,
    [1.0, 0.7, 2.0, 2.4, 2.8, 2.5, 2.2, 2.3, 2.4, 1.9, 1.1, 0.7], 22, "Eiswüste",
    "Südpolnah, fast 3500 m hoch und auf hellem Eis, das das Licht zurückwirft: einer der kältesten Orte der Erde und trocken wie eine Wüste."),
  s("athen", "Athen", "Griechenland", 37.98, 23.73, 100, 1, [10.2, 10.8, 13.1, 16.7, 21.8, 26.6, 29.3, 29.4, 25.0, 20.3, 15.6, 11.6], 19.2,
    [55.6, 44.4, 45.6, 27.6, 20.7, 11.6, 10.7, 5.4, 25.8, 38.6, 70.8, 76.3], 433.1, "Hartlaubgehölze",
    "Im Sommer liegt trockene, absinkende Luft über dem Mittelmeer, im Winter kommen die Westwinde mit Regen: Winterregenklima."),
  s("kapstadt", "Kapstadt", "Südafrika", -33.93, 18.42, 40, 2, [23.1, 22.2, 20.5, 17.9, 15.4, 13.2, 12.7, 13.0, 14.5, 16.9, 18.6, 20.7], 17.4,
    [9.4, 9.6, 12.5, 40.1, 61.1, 92.3, 84.8, 72.4, 44.3, 28.4, 25.3, 12.8], 492.8, "Hartlaubgehölze",
    "Wie am Mittelmeer regnet es im Winter. Nur ist hier Winter, wenn wir Sommer haben: Kapstadt liegt auf der Südhalbkugel."),
  s("perth", "Perth", "Australien", -32.0, 115.9, 20, 3, [24.8, 25.0, 23.3, 19.9, 16.5, 14.1, 13.3, 13.9, 15.2, 17.6, 20.6, 23.1], 18.9,
    [16.7, 13.1, 20.0, 35.9, 86.2, 127.1, 147.0, 122.7, 79.3, 39.5, 24.2, 9.4], 723.9, "Hartlaubgehölze",
    "Westküste, etwa 32° Süd: Im Südwinter reichen die Westwinde bis hierher und bringen Regen, im Sommer bleibt es trocken."),
  s("shanghai", "Shanghai", "China", 31.23, 121.47, 10, 2, [5.4, 7.0, 10.7, 16.1, 21.3, 24.7, 29.1, 28.8, 25.1, 19.9, 14.3, 7.9], 17.5,
    [72.2, 65.0, 97.3, 84.2, 91.0, 224.9, 163.2, 225.9, 131.5, 69.6, 61.4, 50.4], 1336.6, "immergrüner Lorbeerwald",
    "Im Sommer erwärmt sich Asien stärker als das Meer. Der Monsun weht dann feuchte Luft ins Land, im Winter weht er trocken hinaus."),
  s("assuan", "Assuan", "Ägypten", 24.09, 32.9, 190, 1, [16.3, 18.6, 22.9, 28.0, 32.2, 34.4, 35.1, 35.0, 32.7, 29.2, 22.7, 17.6], 27.0,
    [0.1, 0.0, 0.6, 0.3, 0.1, 0.0, 0.0, 0.0, 0.1, 0.7, 0.0, 0.1], 2.0, "Wüste",
    "Am Wendekreis sinkt trockene Luft ab, Wolken lösen sich auf. In manchen Jahren regnet es gar nicht."),
  s("alice", "Alice Springs", "Australien", -23.7, 133.87, 550, 3, [29.7, 28.5, 25.7, 21.1, 15.8, 12.4, 12.3, 14.7, 20.0, 23.4, 26.4, 28.2], 21.5,
    [48.9, 40.7, 19.9, 19.9, 17.5, 10.3, 13.0, 3.8, 7.8, 18.7, 33.0, 41.3], 274.8, "Halbwüste",
    "Mitten in Australien, nahe am südlichen Wendekreis. Der warme Januar verrät die Südhalbkugel."),
  s("lima", "Lima", "Peru", -12.06, -77.04, 10, 3, [23.7, 24.6, 24.2, 22.2, 20.2, 18.6, 17.8, 17.3, 17.5, 18.5, 19.8, 21.6], 20.5,
    [0.8, 0.4, 0.4, 0.1, 0.3, 0.7, 1.0, 1.5, 0.7, 0.2, 0.1, 0.2], 6.4, "Küstenwüste",
    "Vor der Küste fließt der kalte Humboldtstrom. Kalte Luft steigt nicht auf, es regnet fast nie, obwohl das Meer vor der Tür liegt."),
  s("ulanbator", "Ulan-Bator", "Mongolei", 47.92, 106.92, 1300, 2, [-21.3, -16.2, -6.7, 3.0, 10.2, 16.6, 19.0, 16.6, 10.0, 0.9, -10.6, -19.0], 0.2,
    [2.1, 2.8, 4.6, 8.4, 21.7, 47.2, 74.5, 65.4, 27.9, 8.6, 6.3, 3.5], 273, "Steppe",
    "Fern vom Meer und 1300 m hoch: sehr kalte, trockene Winter. Nur im Sommer kommt etwas Regen an."),
  s("bamako", "Bamako", "Mali", 12.64, -8.0, 380, 1, [24.9, 27.9, 30.6, 32.3, 31.6, 29.1, 26.8, 26.1, 26.7, 27.8, 26.7, 25.1], 28.0,
    [2.1, 0.8, 3.7, 17.7, 70.9, 129.9, 227.4, 263.8, 175.7, 52.6, 2.2, 0.0], 946.8, "Savanne",
    "Die Regenzeit wandert mit dem höchsten Sonnenstand nach Norden und wieder zurück. Am heißesten ist es kurz vor dem Regen."),
  s("mumbai", "Mumbai", "Indien", 18.9, 72.82, 10, 1, [24.9, 25.5, 27.3, 29.2, 30.7, 29.3, 27.7, 27.5, 27.9, 29.1, 28.7, 26.7], 27.9,
    [0.6, 0.4, 0.7, 0.2, 15.9, 506.0, 768.5, 471.9, 355.6, 81.7, 8.5, 3.4], 2213.4, "Monsunwald, Feuchtsavanne",
    "Im Juni setzt der Sommermonsun ein: Feuchte Meeresluft strömt ins heiße Land und steigt an den Bergen auf."),
  s("manaus", "Manaus", "Brasilien", -3.12, -60.02, 70, 1, [26.6, 26.6, 26.6, 26.7, 27.0, 27.3, 27.5, 28.2, 28.6, 28.5, 28.0, 27.2], 27.4,
    [305.6, 296.8, 320.9, 331.0, 233.3, 117.2, 67.1, 56.1, 79.0, 113.9, 188.0, 253.5], 2362.4, "tropischer Regenwald",
    "Am Äquator steht die Sonne immer hoch. Warme, feuchte Luft steigt auf, fast täglich gewittert es: Es gibt keine Jahreszeiten, nur Tageszeiten."),
  s("quito", "Quito", "Ecuador", -0.22, -78.51, 2820, 3, [13.9, 13.9, 14.1, 14.1, 14.2, 14.2, 14.3, 14.5, 14.5, 14.2, 13.8, 13.9], 14.1,
    [81.3, 109.1, 142.4, 168.2, 120.5, 41.3, 22.0, 31.5, 69.4, 112.1, 108.5, 93.6], 1099.9, "Bergwald, Grasland",
    "Fast genau am Äquator, aber 2820 m hoch: das ganze Jahr Frühling. Je 100 m Höhe wird es etwa 0,6 °C kühler."),
  s("buenosaires", "Buenos Aires", "Argentinien", -34.6, -58.38, 30, 3, [24.9, 23.8, 22.0, 18.2, 14.8, 12.0, 11.0, 13.0, 14.9, 17.9, 20.9, 23.6], 18.1,
    [134.4, 129.3, 120.0, 130.3, 93.5, 61.5, 74.4, 70.3, 80.6, 122.9, 117.6, 122.8], 1257.6, "Grasland (Pampa)",
    "Vom warmen Atlantik kommt das ganze Jahr feuchte Luft. Der Winter liegt im Juli: Südhalbkugel."),
  s("tokio", "Tokio", "Japan", 35.69, 139.69, 30, 3, [5.4, 6.1, 9.4, 14.3, 18.8, 21.9, 25.7, 26.9, 23.3, 18.0, 12.5, 7.7], 15.8,
    [59.7, 56.5, 116.0, 133.7, 139.7, 167.8, 156.2, 154.7, 224.9, 234.8, 96.3, 57.9], 1598.2, "Lorbeer- und Laubwald",
    "Sommermonsun und im Herbst Taifune bringen den Regen. Im Winter weht der Wind vom Land, dann bleibt es trocken."),
  s("ushuaia", "Ushuaia", "Argentinien", -54.81, -68.31, 20, 3, [9.5, 9.4, 8.4, 6.2, 4.3, 2.5, 2.3, 2.9, 4.3, 6.2, 7.4, 8.6], 6.0,
    [45.1, 34.6, 38.3, 47.0, 35.3, 42.5, 35.8, 38.4, 30.5, 28.4, 38.9, 43.0], 457.8, "Südbuchenwald, Tundra",
    "Fast überall Meer ringsum: Zwischen wärmstem und kältestem Monat liegen nur 7 °C. Der Sommer bleibt kühl."),
];
export const station = (id: string) => STATIONEN.find(x => x.id === id)!;
export const STATIONEN_QUELLE = { name: "Wikipedia, Klimatabellen der Orte (Wetterdienste, meist 1991–2020)", lizenz: "CC BY-SA 4.0" };
const ARTIKEL: Record<string, string> = { moskau: "Moscow", jakutsk: "Yakutsk", utqiagvik: "Utqiagvik,_Alaska", wostok: "Vostok_Station", athen: "Athens", kapstadt: "Cape_Town", assuan: "Aswan",
  alice: "Alice_Springs", ulanbator: "Ulaanbaatar", mumbai: "Climate_of_Mumbai", buenosaires: "Climate_of_Buenos_Aires", tokio: "Tokyo" };
export const artikel = (st: Station) => `https://en.wikipedia.org/wiki/${ARTIKEL[st.id] ?? st.name}`;
