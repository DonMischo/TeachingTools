import type { GeraetRaum, V3 } from "./typen";

/** Linke obere Ecke des Mainboards; die Oberfläche liegt bei z = 0. */
export const BOARD = { x: -21.2, y: 44, b: 24.4, h: 30.5 };
/** Punkt auf dem Mainboard: u von links, v von oben (cm wie auf einem echten ATX-Board) */
export const auf = (u: number, v: number, z = 0): V3 => [BOARD.x + u, BOARD.y - v, z];

/** Gehäuse innen; die Glasseite liegt bei z = tief, das Trägerblech bei z = −1. */
export const KASTEN = { links: -22, rechts: 22, unten: 0, oben: 48, hinten: -4, tief: 19.4, decke: 11.5 };

/** Mitte der vier Speicher-Steckplätze A1, A2, B1, B2 (Versatz zur Mitte) */
export const BAENKE = [-1.5, -.5, .5, 1.5];

const RUNTER: V3 = [0, 0, -1];

export const PC_RAUM: GeraetRaum = {
  teile: {
    gehaeuse: { ort: [0, 0, 0], fest: true },
    luefter: { ort: [20.4, 29.7, 8.6], fest: true },
    mainboard: { ort: [-9, 28.75, 0], schwebt: [0, 0, 17], richtung: RUNTER, dauer: .95, klang: "platine", sitz: { ort: [-9, 28.75, -.9], b: 24.4, h: 30.5 }, naehe: .95 },
    io: { ort: auf(2.1, 9.6), fest: true },
    vrm: { ort: auf(11.5, 2.9), fest: true },
    chipsatz: { ort: auf(18.4, 26.8), fest: true },
    cmos: { ort: auf(13.2, 27), fest: true },
    cpu: { ort: auf(11.8, 9.2, .45), schwebt: [0, 0, 9], richtung: RUNTER, dauer: .7, klang: "chip", sitz: { ort: auf(11.8, 9.2, .5), b: 4.4, h: 4.4 }, naehe: .62 },
    kuehler: { ort: auf(11.8, 9.2, .85), schwebt: [0, 0, 11], richtung: RUNTER, dauer: .85, klang: "kuehler", sitz: { ort: auf(11.8, 9.2, .95), b: 7.4, h: 9.4 }, naehe: .75 },
    ram: {
      ort: auf(19.1, 9.1, .5), schwebt: [0, 0, 9], richtung: RUNTER, dauer: .7, klang: "riegel", sitz: { ort: auf(19.1, 9.1, 1), b: 4.3, h: 14.2 }, naehe: .66,
      // Schwebend mittig über je zwei Plätzen: Welcher es wird, entscheidet erst die Antwort.
      stuecke: { schwebend: [-1, 1], antworten: [[BAENKE[0], BAENKE[1]], [BAENKE[1], BAENKE[3]]] },
    },
    m2: { ort: auf(7, 17.2, .45), schwebt: [2.4, 0, 7], richtung: [-.324, 0, -.946], kipp: -.42, dauer: .85, klang: "ssd", sitz: { ort: auf(11, 17.2, .3), b: 8.8, h: 2.7 }, naehe: .62 },
    gpu: { ort: auf(9.5, 20, 1.1), schwebt: [0, 0, 13], richtung: RUNTER, dauer: .95, klang: "karte", sitz: { ort: auf(9.5, 20, 1.1), b: 9.6, h: 1.3 }, naehe: .9 },
    psu: { ort: [-13.3, 5.3, 7.5], schwebt: [0, 0, 21], richtung: RUNTER, dauer: 1.05, klang: "kasten", sitz: { ort: [-13.3, 5.3, 0], b: 16.4, h: 9 } },
    hdd: { ort: [14.1, 5.7, 6.3], schwebt: [0, 0, 15], richtung: RUNTER, dauer: .9, klang: "kasten", sitz: { ort: [14.1, 5.7, 5], b: 15, h: 10.4 } },
  },
  ports: {
    case_front: { ort: [17.2, 13, 2.4], raus: [-1, 0, 0], quer: [0, 0, 1] },
    mb_24: { ort: auf(23.3, 8.7, 1.2), raus: [0, 0, 1], quer: [0, 1, 0] },
    mb_eps: { ort: auf(4.6, .95, 1.2), raus: [0, 0, 1], quer: [1, 0, 0] },
    mb_fan: { ort: auf(14.8, .75, .9), raus: [0, 0, 1], quer: [1, 0, 0] },
    mb_sata: { ort: auf(24.5, 25.4, .75), raus: [1, 0, 0], quer: [0, 1, 0] },
    mb_sata2: { ort: auf(24.5, 27.2, .75), raus: [1, 0, 0], quer: [0, 1, 0] },
    mb_fpanel: { ort: auf(20.6, 29.8, .9), raus: [0, 0, 1], quer: [1, 0, 0] },
    mb_usb: { ort: auf(16.6, 29.8, .9), raus: [0, 0, 1], quer: [1, 0, 0] },
    gpu_pcie: { ort: [5.2, 23.3, 14.1], raus: [0, 0, 1], quer: [1, 0, 0] },
    psu_24: { ort: [-5.1, 8.7, 11], raus: [1, 0, 0], quer: [0, 0, 1] },
    psu_cpu: { ort: [-5.1, 7, 11], raus: [1, 0, 0], quer: [0, 0, 1] },
    psu_pcie: { ort: [-5.1, 5.3, 11], raus: [1, 0, 0], quer: [0, 0, 1] },
    psu_sata: { ort: [-5.1, 3.6, 11], raus: [1, 0, 0], quer: [0, 0, 1] },
    psu_molex: { ort: [-5.1, 1.9, 11], raus: [1, 0, 0], quer: [0, 0, 1] },
    hdd_daten: { ort: [6.7, 7.8, 6.4], raus: [-1, 0, 0], quer: [0, 1, 0] },
    hdd_strom: { ort: [6.7, 4.2, 6.4], raus: [-1, 0, 0], quer: [0, 1, 0] },
  },
  kabel: {
    // Hinter dem Trägerblech hoch, durch die Gummitülle neben dem Board wieder nach vorn
    atx24: {
      ueber: [[-1.2, 8.7, 9.6], [2.6, 8.4, 3], [5, 10, -2.4], [7.4, 21, -2.8], [11.4, 30.5, -2.8], [10.6, 35, -2.6], [7.4, 35.3, .2], [5, 35.3, 3.4]],
      adern: { spalten: 12, reihen: 2, abstand: .4, r: .17 }, farben: ["#e8ebf0", "#e8ebf0", "#6f7887"], klang: "strom",
    },
    eps: {
      ueber: [[-1.6, 7, 9], [1.6, 7.4, 2], [1.4, 12.5, -2.5], [-6, 30, -2.9], [-15.6, 43.5, -2.6], [-16.6, 46.1, -.6], [-16.6, 45.7, 2.4]],
      adern: { spalten: 4, reihen: 2, abstand: .42, r: .17 }, farben: ["#e8ebf0", "#6f7887"], klang: "strom",
    },
    pcie: {
      ueber: [[-1, 5.6, 11.2], [6, 7, 10.8], [12, 10.5, 9.6], [14.6, 16, 11.4], [12.4, 21.6, 15.6], [8.2, 23.2, 17.2]],
      adern: { spalten: 4, reihen: 2, abstand: .42, r: .17 }, farben: ["#e8ebf0", "#6f7887"], klang: "strom",
    },
    sata_strom: {
      ueber: [[-1.6, 3.2, 10.4], [2.4, 3.6, 7.8]],
      adern: { spalten: 5, reihen: 1, abstand: .36, r: .15 }, farben: ["#2b303a", "#454c59"], klang: "strom",
    },
    sata_daten: {
      ueber: [[5.8, 17.4, 2], [5.6, 12.6, 4.6], [4.2, 9.2, 6.2]],
      adern: { spalten: 2, reihen: 1, abstand: .34, r: .2 }, farben: ["#d4302c"], klang: "daten",
    },
    front: {
      ueber: [[11, 12.4, 1.9], [4, 12.5, 1.5], [.4, 12.7, 2.5]],
      adern: { spalten: 5, reihen: 1, abstand: .2, r: .085 }, farben: ["#ef5a5a", "#4fc27a", "#5b8def", "#e8ebf0", "#e6b450"], klang: "daten",
    },
  },
};
