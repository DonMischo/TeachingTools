/**
 * Pixel-Studio: kurze, animierte »Wie geht das?«-Demos für die kniffligen Werkzeuge. Jede Demo ist eine Folge von Bildern
 * mit Schritt-Nummer, Haltezeit und Markierungen (Gelenkpunkte, Auswahlrahmen, Bilderleiste). Die Bilder entstehen mit
 * denselben Funktionen wie im Studio (Gelenke, Bewegung auf Bildern, Umformen), die Demo zeigt also, was wirklich passiert.
 */
import { bewegungAufBereich, STANDARD_BEWEGUNG } from "./animation";
import { neuesProjekt } from "./dokument";
import {
  aktiveGelenke, bauplan, bewegungsPose, neuesGerippe, puppe, schwanzSetzen, stellen, umfang, type Gerippe,
} from "./gerippe";
import { bereichUmformen, drehenUm, DREHEN_RECHTS, inhaltsRahmen, skalierenAuf, SPIEGELN_H } from "./umformen";
import { linie } from "./werkzeuge";

export interface DemoBild {
  zelle: Uint8Array;
  /** Nummer des Schritts in `Demo.schritte`, der gerade erklärt wird */
  schritt: number;
  /** Haltezeit in Millisekunden */
  ms: number;
  /** Gelenkpunkte und Linien in Pixelkoordinaten der Leinwand */
  punkte?: { x: number; y: number; farbe: string }[];
  linien?: [number, number, number, number][];
  /** gestrichelter Auswahlrahmen (wandert mit dem Bildindex) */
  rahmen?: { x: number; y: number; w: number; h: number };
  /** Bilderleiste: n Bilder, die Bilder von…bis sind gewählt */
  leiste?: { n: number; von: number; bis: number };
}

export interface Demo {
  id: string;
  titel: string;
  /** ein Satz: was lernt man hier */
  kurz: string;
  /** wo man das Werkzeug findet */
  wo: string;
  schritte: string[];
  tipp?: string;
  w: number;
  h: number;
  palette: string[];
  bilder: DemoBild[];
}

export const DEMO_LISTE: { id: string; icon: string; titel: string }[] = [
  { id: "gelenke", icon: "🦴", titel: "Gelenke: eine Figur laufen lassen" },
  { id: "glieder", icon: "👻", titel: "Glieder abwählen: nur die Arme winken" },
  { id: "schwanz", icon: "🐎", titel: "Schwanz mit mehreren Haken" },
  { id: "auswahl", icon: "🌳", titel: "Nur ein Teil bewegt sich" },
  { id: "transformieren", icon: "🔄", titel: "Spiegeln, Drehen, Skalieren" },
];

// Farben der Demo-Bilder (Index + 1 in den Zellen)
const FARBEN = ["#ffffff", "#bcd0ea", "#2b2b3a", "#9a6330", "#5b3a1a", "#3f9d4d", "#86d996", "#e04b4b", "#e2b27a"];
const [WEISS, BLAU, DUNKEL, BRAUN, DBRAUN, GRUEN, HGRUEN, ROT, HAUT] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

class Mal {
  z: Uint8Array;
  constructor(public w: number, public h: number) { this.z = new Uint8Array(w * h); }
  pix(x: number, y: number, c: number) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.z[y * this.w + x] = c; }
  rect(x0: number, y0: number, x1: number, y1: number, c: number) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.pix(x, y, c); }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.pix(x, y, c);
  }
  /** Strich aus Scheiben (r = Radius) */
  strich(x0: number, y0: number, x1: number, y1: number, c: number, r = 0.6) {
    for (const [x, y] of linie(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1))) this.ellipse(x, y, r, r, c);
  }
}

// ---------- Figuren ----------

/** Pferd von der Seite, schaut nach rechts */
function pferd() {
  const m = new Mal(48, 34);
  m.strich(10, 11, 5, 23, DBRAUN, 1.2); // Schwanz
  m.rect(10, 18, 12, 31, BRAUN); m.rect(16, 18, 18, 31, BRAUN); // Hinterbeine
  m.rect(29, 18, 31, 31, BRAUN); m.rect(34, 18, 36, 31, BRAUN); // Vorderbeine
  for (const x of [10, 11, 12, 16, 17, 18, 29, 30, 31, 34, 35, 36]) { m.pix(x, 30, DBRAUN); m.pix(x, 31, DBRAUN); }
  m.ellipse(22, 14, 13, 6, BRAUN);
  for (let i = 0; i < m.z.length; i++) if (m.z[i] === BRAUN && Math.floor(i / m.w) >= 17 && Math.floor(i / m.w) <= 19) m.z[i] = HAUT;
  m.strich(31, 11, 37, 5, BRAUN, 2.3); // Hals
  m.strich(30, 9, 36, 2, DBRAUN, 0.8); // Mähne
  m.ellipse(40, 4.5, 4.5, 2.6, BRAUN); m.ellipse(43.5, 6, 2, 1.8, HAUT);
  m.pix(38, 1, BRAUN); m.pix(39, 1, BRAUN); m.pix(40, 4, DUNKEL);
  return m;
}

/** Gelenke des Demo-Pferds: von Hand gesetzt, damit die Beine sauber geteilt werden (Nase rechts) */
function pferdGelenke(r: Gerippe): Gerippe {
  const g = { ...r.gelenke };
  Object.assign(g, {
    nase: [44, 6], genick: [37, 5], widerrist: [31, 10], kruppe: [11, 13], schwanz: [5, 23],
    schwanz2: [5, 23], schwanz3: [5, 23], schwanz4: [5, 23],
    bugL: [30, 17], vknieL: [30, 24], vfussL: [30, 31], bugR: [35, 17], vknieR: [35, 24], vfussR: [35, 31],
    huefteL: [11, 17], sprungL: [11, 24], hfussL: [11, 31], huefteR: [17, 17], sprungR: [17, 24], hfussR: [17, 31],
  });
  return { ...r, gelenke: g };
}

/** Geist von vorn: Kopf, langes Kleid ohne Beine, zwei Arme (rechts hoch zum Winken) */
function geist() {
  const m = new Mal(32, 40);
  m.strich(13, 3, 11, 18, DBRAUN, 1.3); m.strich(19, 3, 21, 18, DBRAUN, 1.3); // Haar
  for (let y = 14; y <= 36; y++) {
    const halb = 5 + (y - 14) * 0.36;
    for (let x = Math.ceil(16 - halb); x <= Math.floor(15 + halb); x++) m.pix(x, y, x >= 16 + halb * 0.35 ? BLAU : WEISS);
  }
  for (let x = 6; x <= 25; x += 2) { m.pix(x, 37, WEISS); m.pix(x + 1, 36, BLAU); m.pix(x, 38, BLAU); } // Saum
  m.ellipse(16, 8.5, 6, 6.5, WEISS);
  m.pix(14, 8, DUNKEL); m.pix(18, 8, DUNKEL); m.pix(14, 9, DUNKEL); m.pix(18, 9, DUNKEL); m.rect(15, 12, 17, 12, DUNKEL);
  m.strich(10, 17, 4, 24, WEISS, 1); m.strich(22, 17, 28, 24, WEISS, 1); // Arme zur Seite und nach unten
  m.pix(4, 25, BLAU); m.pix(28, 25, BLAU);
  return m;
}

function baum() {
  const m = new Mal(32, 40);
  m.rect(14, 22, 17, 38, BRAUN); m.rect(15, 22, 15, 38, DBRAUN);
  m.rect(6, 38, 25, 38, DBRAUN);
  m.ellipse(16, 11, 8.5, 8, GRUEN); m.ellipse(9.5, 16, 6, 5, GRUEN); m.ellipse(22.5, 16, 6, 5, GRUEN);
  m.ellipse(13, 9, 3.5, 3, HGRUEN); m.ellipse(20, 14, 2.5, 2, HGRUEN);
  m.pix(11, 15, ROT); m.pix(21, 18, ROT); m.pix(17, 7, ROT);
  return m;
}

/** Fähnchen: nicht symmetrisch, damit Spiegeln und Drehen sichtbar sind */
function fahne() {
  const m = new Mal(48, 48);
  m.rect(20, 14, 21, 34, DBRAUN);
  for (let y = 0; y < 11; y++) for (let x = 0; x < Math.round(13 - Math.abs(y - 5) * 2.4); x++) m.pix(22 + x, 14 + y, ROT);
  m.rect(22, 14, 22, 24, DBRAUN);
  m.ellipse(20.5, 35, 4, 1.6, DBRAUN);
  m.pix(24, 17, WEISS); m.pix(25, 17, WEISS);
  return m;
}

// ---------- Hilfen für die Bilderfolgen ----------

const farbeVon = (g: string) => (g.endsWith("L") ? "#ef4444" : g.endsWith("R") ? "#3b82f6" : "#f8fafc");

/** Gelenkpunkte und Linien eines Gerippes; nur die sichtbaren Gelenke */
function gelenkMarken(r: Gerippe, sichtbar: Set<string>) {
  const plan = bauplan(r.art), aktiv = aktiveGelenke(r);
  const punkte = plan.gelenke.filter(g => sichtbar.has(g) && aktiv.has(g)).map(g => ({ x: r.gelenke[g][0] + 0.5, y: r.gelenke[g][1] + 0.5, farbe: farbeVon(g) }));
  const linien: [number, number, number, number][] = [];
  for (const t of plan.teile) {
    if (r.aus.includes(t)) continue;
    const { a, b } = plan.bau[t];
    if (b && sichtbar.has(a) && sichtbar.has(b)) linien.push([r.gelenke[a][0] + 0.5, r.gelenke[a][1] + 0.5, r.gelenke[b][0] + 0.5, r.gelenke[b][1] + 0.5]);
  }
  return { punkte, linien };
}

/** Bewegung als Bilderfolge: `runden` Durchläufe, jedes Bild `ms` lang */
function bewegungsBilder(z: Uint8Array, w: number, h: number, r: Gerippe, id: Parameters<typeof bewegungsPose>[0], bilder: number, runden: number, ms: number, schritt: number, winkArm?: "L" | "R"): DemoBild[] {
  const k = umfang(z, w)!, hoehe = k.y1 - k.y0 + 1, glieder = puppe(z, w, h, r, undefined);
  const aus: DemoBild[] = [];
  for (let n = 0; n < runden; n++) for (let i = 0; i < bilder; i++)
    aus.push({ zelle: stellen(glieder, w, h, r, bewegungsPose(id, i, r, hoehe, winkArm)), schritt, ms });
  return aus;
}

const halten = (zelle: Uint8Array, schritt: number, ms: number, mehr: Partial<DemoBild> = {}): DemoBild => ({ zelle, schritt, ms, ...mehr });

// ---------- die Demos ----------

function demoGelenke(): Demo {
  const m = pferd(), r = pferdGelenke(neuesGerippe(m.z, m.w, m.h, "vierbein", "pferd"));
  const koerper = new Set(["nase", "genick", "widerrist", "kruppe", "schwanz"]);
  const vorn = new Set([...koerper, "bugL", "vknieL", "vfussL", "bugR", "vknieR", "vfussR"]);
  const alle = new Set(bauplan("vierbein").gelenke.filter(g => !/^schwanz\d$/.test(g)));
  const bilder: DemoBild[] = [
    halten(m.z, 0, 1400),
    halten(m.z, 1, 600, gelenkMarken(r, koerper)),
    halten(m.z, 1, 600, gelenkMarken(r, vorn)),
    halten(m.z, 1, 700, gelenkMarken(r, alle)),
    halten(m.z, 2, 1100, gelenkMarken(r, alle)),
    ...bewegungsBilder(m.z, m.w, m.h, r, "schritt", 8, 2, 120, 3),
  ];
  return {
    id: "gelenke", titel: "Gelenke: eine Figur laufen lassen",
    kurz: "Du zeichnest die Figur nur einmal. Mit Gelenken bewegt sie das Studio für dich und macht daraus eine Animation.",
    wo: "Knopf »Gelenke …« in der Bilderleiste unter der Leinwand.",
    schritte: [
      "Zeichne die Figur einmal, von der Seite.",
      "Ziehe die Gelenkpunkte auf Nase, Hals, Schultern, Knie und Hufe. Rot ist links, Blau rechts.",
      "Wähle eine Bewegung, zum Beispiel Schritt, Trab oder Galopp.",
      "»Bilder erzeugen«: Die Figur läuft, jedes Bild ist ein neues Bild deiner Animation.",
    ],
    tipp: "Sitzen die Beine nicht richtig, wechsle auf »Pixel zuordnen« und male, zu welchem Glied ein Pixel gehört.",
    w: m.w, h: m.h, palette: FARBEN, bilder,
  };
}

function demoGlieder(): Demo {
  const m = geist(), r = { ...neuesGerippe(m.z, m.w, m.h), ansicht: "vorn" as const };
  r.gelenke = {
    kopf: [16, 2], hals: [16, 15], becken: [16, 24],
    schulterL: [11, 17], ellbogenL: [7, 21], handL: [4, 25], schulterR: [21, 17], ellbogenR: [25, 21], handR: [28, 25],
    huefteL: [14, 25], knieL: [14, 31], fussL: [14, 37], huefteR: [18, 25], knieR: [18, 31], fussR: [18, 37],
  };
  const alle = new Set(Object.keys(r.gelenke)), ohneBeine = { ...r, aus: ["oberschenkelL", "unterschenkelL", "oberschenkelR", "unterschenkelR"] };
  const bilder: DemoBild[] = [
    halten(m.z, 0, 1500, gelenkMarken(r, alle)),
    halten(m.z, 1, 900, gelenkMarken(r, alle)),
    halten(m.z, 1, 1300, gelenkMarken(ohneBeine, alle)),
    ...bewegungsBilder(m.z, m.w, m.h, ohneBeine, "winken", 6, 3, 130, 2, "R"),
  ];
  return {
    id: "glieder", titel: "Glieder abwählen: nur die Arme winken",
    kurz: "Ein Geist hat keine Beine, nur ein langes Kleid. Wähle die Beine ab: Dann gibt es dort keine Gelenke mehr, und das Kleid bleibt ganz.",
    wo: "Gelenke-Fenster, Feld »Glieder mit Gelenken«.",
    schritte: [
      "So sieht die Figur aus: Die Gelenke sitzen auch an den Beinen, die gar nicht da sind.",
      "Nimm bei »Glieder mit Gelenken« den Haken bei Bein links und Bein rechts weg. Die Gelenkpunkte der Beine verschwinden.",
      "Wähle »Winken«: Der Arm winkt, der Rest des Geists bleibt unverändert, auch das Kleid unten.",
    ],
    tipp: "Abgewählte Glieder verschwinden nicht aus dem Bild. Ihre Pixel gehören zum nächsten Glied und bleiben, wo sie sind.",
    w: m.w, h: m.h, palette: FARBEN, bilder,
  };
}

function demoSchwanz(): Demo {
  const m = pferd(), r1 = pferdGelenke(neuesGerippe(m.z, m.w, m.h, "vierbein", "pferd")), r4 = schwanzSetzen(r1, 4);
  const schwanz = new Set(["kruppe", "schwanz", "schwanz2", "schwanz3", "schwanz4"]);
  const bilder: DemoBild[] = [
    halten(m.z, 0, 900, gelenkMarken(r1, schwanz)),
    ...bewegungsBilder(m.z, m.w, m.h, r1, "wedeln", 8, 2, 110, 0),
    halten(m.z, 1, 1000, gelenkMarken(r4, schwanz)),
    ...bewegungsBilder(m.z, m.w, m.h, r4, "wedeln", 8, 3, 110, 2),
  ];
  return {
    id: "schwanz", titel: "Schwanz mit mehreren Haken",
    kurz: "Ein Haken macht den Schwanz steif wie einen Stab. Mit mehr Haken schwingt er weich, die Spitze folgt etwas später.",
    wo: "Gelenke-Fenster, Bauplan »Vierbeiner«, Feld »Schwanz«.",
    schritte: [
      "Mit einem Haken schwingt der ganze Schwanz auf einmal.",
      "Stelle bei »Schwanz« vier Haken ein. Die Spitze bleibt, wo sie war, die Haken verteilen sich.",
      "Wähle »Schwanz wedeln«: Der Schwanz biegt sich wie eine Peitsche.",
    ],
    tipp: "Ziehe die Haken danach auf die Krümmung deines Schwanzes, dann folgt die Bewegung seiner Form.",
    w: m.w, h: m.h, palette: FARBEN, bilder,
  };
}

function demoAuswahl(): Demo {
  const m = baum(), N = 8, rahmen = { x: 2, y: 1, w: 28, h: 22 };
  const p = neuesProjekt(m.w, m.h, FARBEN), id = p.ebenen[0].id;
  p.bilder = Array.from({ length: N }, () => ({ dauer: 110 }));
  p.zellen[id] = Array.from({ length: N }, () => m.z.slice());
  bewegungAufBereich(p, 0, N - 1, [id], { ...STANDARD_BEWEGUNG, art: "wiegen", weite: 4 }, { ...rahmen, maske: null });
  const bilder: DemoBild[] = [
    ...[0, 1, 2, 3].map(() => halten(m.z, 0, 380, { rahmen, leiste: { n: N, von: 0, bis: 0 } })),
    ...[1, 3, 5, 7].map(bis => halten(m.z, 1, 450, { rahmen, leiste: { n: N, von: 0, bis } })),
    halten(m.z, 2, 1200, { rahmen, leiste: { n: N, von: 0, bis: N - 1 } }),
    ...Array.from({ length: 3 * N }, (_, i) => halten(p.zellen[id][i % N], 3, 110)),
  ];
  return {
    id: "auswahl", titel: "Nur ein Teil bewegt sich",
    kurz: "Der Stamm bleibt stehen, nur die Krone wiegt sich im Wind: Eine Auswahl sagt der Bewegung, wo sie wirken soll.",
    wo: "Werkzeug »Auswahl« (M), Zeitleiste mit Shift+Klick, Knopf »Bewegung …«.",
    schritte: [
      "Wähle mit dem Auswahl-Werkzeug nur den Teil, der sich bewegen soll, hier die Krone.",
      "Dupliziere das Bild und wähle mehrere Bilder mit Shift+Klick in der Zeitleiste.",
      "Öffne »Bewegung …«, wähle »Wiegen« und lass »In den gewählten Bildern anwenden« an.",
      "Nur der gewählte Teil bewegt sich, in jedem Bild mit seinem eigenen Inhalt. Es entstehen keine neuen Bilder.",
    ],
    tipp: "Das Fenster zeigt, wie groß die Auswahl mindestens sein muss. Ragt die Bewegung darüber hinaus, wird sie abgeschnitten.",
    w: m.w, h: m.h, palette: FARBEN, bilder,
  };
}

function demoTransformieren(): Demo {
  const m = fahne(), W = m.w, H = m.h, r = inhaltsRahmen([m.z], W, H)!;
  const mit = (f: (t: { teil: Uint8Array; w: number; h: number }) => { teil: Uint8Array; w: number; h: number }) => { const z = m.z.slice(); bereichUmformen(z, W, H, { ...r, maske: null }, f); return z; };
  const rahmen = { ...r };
  const bilder: DemoBild[] = [
    halten(m.z, 0, 1200, { rahmen }),
    halten(mit(SPIEGELN_H), 1, 1300),
    halten(m.z, 1, 300),
    halten(mit(DREHEN_RECHTS), 2, 1300),
    halten(m.z, 2, 300),
    ...[0, 10, 20, 30, 40, 50, 60].map(g => halten(mit(drehenUm(g)), 3, g === 60 ? 1300 : 140)),
    halten(m.z, 3, 300),
    halten(mit(skalierenAuf(r.w * 2, r.h * 2)), 4, 1500),
  ];
  return {
    id: "transformieren", titel: "Spiegeln, Drehen, Skalieren",
    kurz: "Mit drei Werkzeugen kippst und drehst du eine Zeichnung, statt sie neu zu malen. Alles ohne Glätten: Es entstehen keine neuen Farben.",
    wo: "Werkzeuge »Spiegeln« (S) und »Transformieren« (X), Gruppe »Verschieben und Umformen«.",
    schritte: [
      "Ohne Auswahl wirken sie auf den Inhalt der Ebene, mit Auswahl nur auf deren Teil.",
      "⇆ vertauscht links und rechts, ⇅ oben und unten. Beim Spiegeln-Werkzeug reicht ein Klick auf die Leinwand.",
      "↻ 90° dreht im Uhrzeigersinn, ↺ 90° dagegen.",
      "»Drehen um« nimmt jeden Winkel von −360° bis 360°. Plus dreht im Uhrzeigersinn, der Ausschnitt wächst mit.",
      "Größe in Pixeln eintippen oder ×2 und ×½: Die Mitte bleibt, was über die Leinwand hinausragt, wird abgeschnitten.",
    ],
    tipp: "Haken bei »alle Bilder« und »alle Ebenen«: Dieselbe Umformung gilt dann überall, zum Beispiel für eine ganze Lauf-Animation.",
    w: W, h: H, palette: FARBEN, bilder,
  };
}

const BAUER: Record<string, () => Demo> = {
  gelenke: demoGelenke, glieder: demoGlieder, schwanz: demoSchwanz, auswahl: demoAuswahl, transformieren: demoTransformieren,
};

/** Demo `id` bauen (die Bilder werden erst jetzt gerechnet); unbekannte Namen geben null */
export function demoBauen(id: string): Demo | null {
  return BAUER[id]?.() ?? null;
}
