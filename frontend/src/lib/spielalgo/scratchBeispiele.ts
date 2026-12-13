/**
 * Minimalbeispiele für Scratch: Parallax-Scrolling und Springen (einfach und
 * modern mit Coyote-Zeit, Sprungpuffer und besserer Kurve). Die Skripte stehen
 * hier einmal; die Seite zeichnet sie, der Download baut daraus das .sb3.
 *
 * Bühne 480 × 360 Scratch-Schritte; die Grafik ist in Spielpixeln 240 × 180
 * gemalt, je Spielpixel 2 Schritte, gespeichert doppelt fein (bitmapResolution 2).
 */
import { ausschnitt, hex, kopiere, mitDunst, neuesBild, rechteck, setze, vergroessert, zufall, ganz, type Bild } from "./pixelbild";
import { baueSzene, dunstAnteil, SICHT_H } from "./parallax";
import { heldBilder, kachelBilder, KACHEL } from "./figuren";
import type { Block, FigurBau, Kostuem, ProjektBau, Skript, Zahl } from "./scratch";

/** Spielpixel → Bildpixel im Kostüm (2 Schritte je Spielpixel, doppelt fein gespeichert) */
const FEIN = 4;
const B = 240;

// ───────────────────────── Parallax ─────────────────────────

/** Ebenen der Scratch-Szene mit ihrem Faktor (= 1 ÷ Abstand) */
export const SCRATCH_EBENEN = [
  { id: "wolken", name: "Wolken", faktor: 0.1 },
  { id: "berge", name: "Berge", faktor: 0.2 },
  { id: "fern", name: "Ferne Stadt", faktor: 0.4 },
  { id: "dorf", name: "Dorf", faktor: 1 },
  { id: "vorn", name: "Vordergrund", faktor: 1.5 },
] as const;

/** x der Ebene: ((0 − scrollX) · faktor) mod 480 − kopie · 480 */
export const EBENEN_X: Zahl = {
  op: "-",
  a: { op: "mod", a: { op: "*", a: { op: "-", a: 0, b: { var: "scrollX" } }, b: { var: "faktor" } }, b: 480 },
  b: { op: "*", a: { var: "kopie" }, b: 480 },
};

export const PARALLAX_BUEHNE: Skript[] = [{
  hut: "flagge",
  bloecke: [
    { setze: "scrollX", auf: 0, notiz: "scrollX = wie weit die Kamera schon gelaufen ist" },
    { fortlaufend: [
      { falls: { taste: "right arrow" }, dann: [{ aendere: "scrollX", um: 4 }] },
      { falls: { taste: "left arrow" }, dann: [{ aendere: "scrollX", um: -4 }] },
    ] },
  ],
}];

export function parallaxEbene(faktor: number): Skript[] {
  return [
    {
      hut: "flagge",
      bloecke: [
        { setze: "faktor", auf: faktor, notiz: "Faktor = 1 ÷ Abstand: fern klein (langsam), Vordergrund über 1 (schnell)" },
        { setze: "kopie", auf: 0 },
        { klon: true, notiz: "Eine zweite Kopie hängt 480 Schritte links daneben, so entsteht nie eine Lücke" },
        { fortlaufend: [{ setzeX: EBENEN_X, notiz: "mod 480 lässt die Ebene immer wieder von vorn beginnen" }] },
      ],
    },
    { hut: "klon", bloecke: [{ setze: "kopie", auf: 1 }, { fortlaufend: [{ setzeX: EBENEN_X }] }] },
  ];
}

export const PARALLAX_HELD: Skript[] = [{
  hut: "flagge",
  bloecke: [
    { gehe: [0, -148], notiz: "Der Held bleibt in der Mitte stehen. Die Welt bewegt sich." },
    { fortlaufend: [
      { falls: { taste: "right arrow" }, dann: [{ richtung: 90 }, { naechstesKostuem: true }] },
      { falls: { taste: "left arrow" }, dann: [{ richtung: -90 }, { naechstesKostuem: true }] },
      { warte: 0.1 },
    ] },
  ],
}];

const voll = (name: string, bild: Bild): Kostuem => ({ name, bild: vergroessert(bild, FEIN), mitte: [(bild.b * FEIN) / 2, (bild.h * FEIN) / 2] });
const heldKostueme = (namen: string[], bilder: Bild[]): Kostuem[] =>
  bilder.map((b, i) => ({ name: namen[i], bild: vergroessert(b, FEIN), mitte: [(b.b * FEIN) / 2, b.h * FEIN] }));

export function parallaxProjekt(seed = 1): ProjektBau {
  const s = baueSzene("dorf", B, seed);
  const staerke = 0.6;
  const ebene = (id: string) => s.ebenen.find(e => e.id === id)!;
  const held = heldBilder();
  return {
    buehne: { kostuem: voll("Himmel", ausschnitt(ebene("himmel").bild, 0, 0, B, SICHT_H)), skripte: PARALLAX_BUEHNE },
    global: ["scrollX"],
    figuren: [
      ...SCRATCH_EBENEN.slice(0, 4).map(e => ebenenFigur(e.name, ebene(e.id).bild, e.faktor, dunstAnteil(ebene(e.id), staerke), s.dunst)),
      { name: "Held", kostueme: heldKostueme(["laufen1", "laufen2", "laufen3", "laufen4"], held.laufen), skripte: PARALLAX_HELD, x: 0, y: -148, drehstil: "left-right" },
      ebenenFigur("Vordergrund", ebene("vorn").bild, 1.5, 0, s.dunst),
    ],
  };
}

/** 255 Spielpixel breit: 240 Wiederholung + 15 Pixel Überlapp (Scratch hält Figuren 15 Schritte auf der Bühne fest) */
function ebenenFigur(name: string, bild: Bild, faktor: number, dunst: number, dunstFarbe: readonly [number, number, number, number]): FigurBau {
  const streifen = mitDunst(ausschnitt(bild, 0, 0, B + 15, SICHT_H), dunstFarbe, dunst);
  return { name, kostueme: [voll(name, streifen)], skripte: parallaxEbene(faktor), lokal: ["faktor", "kopie"] };
}

// ───────────────────────── Springen ─────────────────────────

const START: [number, number] = [-200, -110];

const laufen: Block[] = [
  { falls: { taste: "right arrow" }, dann: [{ richtung: 90 }, { aendereX: 4 }] },
  { falls: { taste: "left arrow" }, dann: [{ richtung: -90 }, { aendereX: -4 }] },
];

const RAUS = "aus dem Boden heraus";

/**
 * Eigener Block, der den Held Pixel für Pixel aus dem Boden hebt. Ohne Bildschirmaktualisierung kostet
 * jeder Schleifendurchlauf in Scratch ein ganzes Bild: Der Held liefe auf dem Boden langsamer als in der Luft.
 * Modern: erst auf ganze Zahlen runden, sonst schwebt er wegen der Kommazahlen knapp über dem Boden.
 */
const rausDefinition = (runden: boolean): Skript => ({
  hut: { definiere: RAUS, ohneBildschirm: true },
  notiz: "Beim Anlegen unter »Meine Blöcke« das Häkchen »Ohne Bildschirmaktualisierung laufen lassen« setzen. Sonst kostet jeder Pixel ein ganzes Bild und der Held läuft auf dem Boden langsamer als in der Luft",
  bloecke: [
    ...(runden ? [{ setzeY: { gerundet: { pos: "y" } }, notiz: "auf ganze Zahlen, sonst bleibt wegen 0,8 und 1,6 ein Rest und der Held schwebt" } as Block] : []),
    { bis: { nicht: { beruehrt: "Boden" } }, tue: [{ aendereY: 1 }] },
  ],
});

const landen = (dazu: Block[]): Block => ({
  falls: { und: [{ beruehrt: "Boden" }, { vgl: "<", a: { var: "vy" }, b: 0 }] },
  dann: [
    { rufe: RAUS, notiz: "Stück für Stück aus dem Boden heraus (eigener Block, rechts)" },
    { setze: "vy", auf: 0 },
    ...dazu,
  ],
  notiz: "Gelandet? Nur beim Fallen prüfen, so springt man von unten durch Plattformen",
});

const grube: Block = {
  falls: { vgl: "<", a: { pos: "y" }, b: -170 },
  dann: [{ gehe: START }, { setze: "vy", auf: 0 }],
  notiz: "In die Grube gefallen: zurück zum Start",
};

export const SPRUNG_EINFACH: Skript[] = [{
  hut: "flagge",
  bloecke: [
    { gehe: START },
    { setze: "vy", auf: 0, notiz: "vy = Geschwindigkeit nach oben (minus = nach unten)" },
    { fortlaufend: [
      ...laufen,
      { aendere: "vy", um: -1, notiz: "Schwerkraft: jedes Bild etwas schneller nach unten" },
      { aendereY: { var: "vy" } },
      landen([{ falls: { taste: "up arrow" }, dann: [{ setze: "vy", auf: 14 }], notiz: "Springen geht nur, wenn man gerade steht" }]),
      grube,
    ] },
  ],
}, rausDefinition(false)];

export const SPRUNG_MODERN: Skript[] = [
  {
    hut: "flagge",
    bloecke: [
      { gehe: START },
      { setze: "vy", auf: 0 },
      { setze: "luft", auf: 99, notiz: "luft = Bilder seit dem letzten Bodenkontakt" },
      { setze: "puffer", auf: 0, notiz: "puffer = wie viele Bilder ein Sprungwunsch noch gilt" },
      { fortlaufend: [
        ...laufen,
        {
          falls: { und: [{ vgl: ">", a: { var: "vy" }, b: 0 }, { taste: "up arrow" }] },
          dann: [{ aendere: "vy", um: -0.8 }],
          sonst: [{ aendere: "vy", um: -1.6 }],
          notiz: "Steigen mit gehaltener Taste: leichte Schwerkraft. Fallen oder losgelassen: doppelt so schwer. Kurzes Antippen = kleiner Hüpfer, harte Landung",
        },
        { falls: { vgl: "<", a: { var: "vy" }, b: -12 }, dann: [{ setze: "vy", auf: -12 }], notiz: "höchstens so schnell fallen" },
        { aendereY: { var: "vy" } },
        { aendere: "luft", um: 1 },
        { aendere: "puffer", um: -1 },
        landen([{ setze: "luft", auf: 0 }]),
        {
          falls: { und: [{ vgl: ">", a: { var: "puffer" }, b: 0 }, { vgl: "<", a: { var: "luft" }, b: 6 }] },
          dann: [{ setze: "vy", auf: 13 }, { setze: "puffer", auf: 0 }, { setze: "luft", auf: 99 }],
          notiz: "Sprung gewünscht (auch bis 4 Bilder zu früh: Puffer) und Boden vor höchstens 5 Bildern: Wer bis 0,1 s nach der Kante drückt, springt noch (Coyote-Zeit)",
        },
        grube,
      ] },
    ],
  },
  { hut: { taste: "up arrow" }, bloecke: [{ setze: "puffer", auf: 5, notiz: "Sprungwunsch merken, statt ihn zu verschlucken" }] },
  rausDefinition(true),
];

/** Plattformen in Spielpixeln: [x, y oben, Breite, Höhe]; Boden reicht bis unten */
export const SPRUNG_BODEN: [number, number, number, number][] = [[0, 145, 70, 35], [100, 145, 40, 35], [172, 145, 68, 35]];
export const SPRUNG_PLATTFORMEN: [number, number, number][] = [[18, 110, 40], [128, 110, 40], [180, 80, 44]];

function sprungBuehne(): Bild {
  const wald = baueSzene("wald", B, 2);
  const bild = neuesBild(B, SICHT_H);
  for (const id of ["himmel", "berge", "fern"]) {
    const e = wald.ebenen.find(x => x.id === id)!;
    kopiere(bild, mitDunst(ausschnitt(e.bild, 0, 0, B, SICHT_H), wald.dunst, dunstAnteil(e, 0.6)), 0, 0);
  }
  return bild;
}

function sprungBoden(): Bild {
  const bild = neuesBild(B, SICHT_H);
  const k = kachelBilder();
  for (const [x, y, w, h] of SPRUNG_BODEN) {
    for (let j = 0; j < h; j += KACHEL) for (let i = 0; i < w; i += KACHEL) {
      kopiere(bild, ausschnitt(j === 0 ? k.gras : k.erde, 0, 0, Math.min(KACHEL, w - i), Math.min(KACHEL, h - j)), x + i, y + j);
    }
  }
  const r = zufall(9);
  for (const [x, y, w] of SPRUNG_PLATTFORMEN) {
    rechteck(bild, x, y, w, 6, hex("#9A6A3E"));
    rechteck(bild, x, y, w, 1, hex("#C99A5E"));
    rechteck(bild, x, y + 5, w, 1, hex("#5E3E22"));
    for (let i = x + ganz(r, 3, 6); i < x + w - 2; i += ganz(r, 7, 11)) rechteck(bild, i, y + 1, 1, 4, hex("#6E4A2A"));
    setze(bild, x + 2, y + 2, hex("#3B2A1A")); setze(bild, x + w - 3, y + 2, hex("#3B2A1A"));
  }
  return bild;
}

export function sprungProjekt(modern: boolean): ProjektBau {
  const held = heldBilder();
  return {
    buehne: { kostuem: voll("Wald", sprungBuehne()) },
    global: [],
    figuren: [
      { name: "Boden", kostueme: [voll("Boden", sprungBoden())], skripte: [] },
      {
        name: "Held",
        kostueme: heldKostueme(["stehen"], [held.stehen]),
        skripte: modern ? SPRUNG_MODERN : SPRUNG_EINFACH,
        lokal: modern ? ["vy", "luft", "puffer"] : ["vy"],
        x: START[0], y: START[1], drehstil: "left-right",
      },
    ],
    anzeigen: (modern ? ["vy", "luft", "puffer"] : ["vy"]).map(name => ({ name, figur: "Held" })),
  };
}
