/**
 * Ähnlichkeit und Maßstab: zentrische Streckung, Ähnlichkeit von Dreiecken,
 * Maßstab 1 : n umrechnen und Übungsaufgaben. Reine Rechnung, ohne React.
 * Koordinaten in Einheiten (Kästchen), y nach unten wie im SVG.
 */

export type P = { x: number; y: number };
export type Figur = P[];

export const strecke = (p: P, z: P, k: number): P => ({ x: z.x + k * (p.x - z.x), y: z.y + k * (p.y - z.y) });
export const streckeFigur = (f: Figur, z: P, k: number): Figur => f.map(p => strecke(p, z, k));
export const abstand = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
export const umfang = (f: Figur) => f.reduce((s, p, i) => s + abstand(p, f[(i + 1) % f.length]), 0);
export const flaeche = (f: Figur) => Math.abs(f.reduce((s, p, i) => { const q = f[(i + 1) % f.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
export const seiten = (f: Figur) => f.map((p, i) => abstand(p, f[(i + 1) % f.length]));

/** Innenwinkel an jeder Ecke in Grad */
export function winkel(f: Figur): number[] {
  return f.map((p, i) => {
    const a = f[(i + f.length - 1) % f.length], b = f[(i + 1) % f.length];
    const u = { x: a.x - p.x, y: a.y - p.y }, v = { x: b.x - p.x, y: b.y - p.y };
    const c = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
    return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
  });
}

export const FIGUREN: { id: string; name: string; f: Figur }[] = [
  { id: "dreieck", name: "Dreieck", f: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 1, y: -3 }] },
  { id: "haus", name: "Haus", f: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: -2 }, { x: 1.5, y: -3.5 }, { x: 0, y: -2 }] },
  { id: "pfeil", name: "Pfeil", f: [{ x: 0, y: -1 }, { x: 3, y: -1 }, { x: 3, y: -2 }, { x: 5, y: 0 }, { x: 3, y: 2 }, { x: 3, y: 1 }, { x: 0, y: 1 }] },
  { id: "drachen", name: "Drachen", f: [{ x: 0, y: 0 }, { x: 1.5, y: -1.5 }, { x: 0, y: -4 }, { x: -1.5, y: -1.5 }] },
];

/** Dreiecke ähnlich? Sortierte Seitenverhältnisse vergleichen; liefert den Faktor (groß : klein) oder null. */
export function aehnlichkeitsFaktor(a: Figur, b: Figur, toleranz = 0.01): number | null {
  if (a.length !== 3 || b.length !== 3) return null;
  const sa = seiten(a).sort((x, y) => x - y), sb = seiten(b).sort((x, y) => x - y);
  const k = sb[0] / sa[0];
  return sb.every((s, i) => Math.abs(s / sa[i] - k) <= toleranz * k) ? k : null;
}

/** Bedeutung des Streckfaktors in Worten */
export function streckText(k: number): string {
  if (k === 0) return "k = 0: alles fällt auf das Zentrum — keine Figur mehr.";
  const art = Math.abs(k) > 1 ? "Vergrößerung" : Math.abs(k) < 1 ? "Verkleinerung" : "gleich groß (deckungsgleich)";
  return `${art}${k < 0 ? ", dazu auf die andere Seite des Zentrums gespiegelt (k negativ)" : ""}`;
}

// ── Maßstab ──────────────────────────────────────────────────────────

/** Länge in cm schön mit passender Einheit */
export function laengeText(cm: number): string {
  const de = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 2 });
  if (Math.abs(cm) >= 100000) return `${de(cm / 100000)} km`;
  if (Math.abs(cm) >= 100) return `${de(cm / 100)} m`;
  if (Math.abs(cm) >= 1) return `${de(cm)} cm`;
  return `${de(cm * 10)} mm`;
}

/** Maßstab a : b (Bild : Wirklichkeit). Verkleinerung 1 : 25 000, Vergrößerung 10 : 1. */
export type Massstab = { bild: number; echt: number };
export const inWirklichkeit = (bildCm: number, m: Massstab) => (bildCm * m.echt) / m.bild;
export const imBild = (echtCm: number, m: Massstab) => (echtCm * m.bild) / m.echt;
export const massstabText = (m: Massstab) => `${m.bild.toLocaleString("de-DE")} : ${m.echt.toLocaleString("de-DE")}`;

export const MASSSTAEBE: { m: Massstab; wo: string }[] = [
  { m: { bild: 1, echt: 25000 }, wo: "Wanderkarte" },
  { m: { bild: 1, echt: 200000 }, wo: "Straßenkarte" },
  { m: { bild: 1, echt: 3000000 }, wo: "Atlaskarte Deutschland" },
  { m: { bild: 1, echt: 87 }, wo: "Modelleisenbahn H0" },
  { m: { bild: 1, echt: 100 }, wo: "Bauplan eines Hauses" },
  { m: { bild: 1, echt: 1000 }, wo: "Lageplan / Schulgelände" },
  { m: { bild: 10, echt: 1 }, wo: "Lupe, Insekt im Lehrbuch" },
  { m: { bild: 100, echt: 1 }, wo: "Mikroskop (Zellen)" },
];

// ── Aufgaben ─────────────────────────────────────────────────────────

export type Zufall = () => number;
const zz = (r: Zufall, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const eins = <T,>(r: Zufall, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const de = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 3 });

/** weg: Zeilen des Rechenwegs; Abschnitte in $…$ sind LaTeX (Brüche statt »:«) */
export type Aufgabe = { art: string; frage: string; loesung: number; einheit: string; weg: string[]; figur?: StrahlFigurDaten };

// LaTeX-Bausteine für den Rechenweg: Zahl mit Dezimalkomma, Einheiten, Bruch, Umformung wie bei der Gleichungswaage
const tz = (x: number) => de(x).replace(",", "{,}");
const tcm = (x: number) => String.raw`${tz(x)}\,\text{cm}`, tm = (x: number) => String.raw`${tz(x)}\,\text{m}`;
const fr = (a: string, b: string) => String.raw`\frac{${a}}{${b}}`;
/** Bruchgleichung x/nenner = rz/rn, mal nenner, ausrechnen → zwei Zeilen */
const bruchGl = (x: string, nenner: string, rz: string, rn: string, erg: string) => [
  String.raw`$${fr(x, nenner)} = ${fr(rz, rn)} \qquad \big|\; \cdot ${nenner}$`,
  String.raw`$${x} = ${fr(rz, rn)} \cdot ${nenner} = ${erg}$`,
];
export const AUFGABEN_ARTEN = [
  { id: "faktor", label: "Streckfaktor" },
  { id: "seite", label: "fehlende Seite" },
  { id: "flaeche", label: "Fläche und Umfang" },
  { id: "karte", label: "Karte → Wirklichkeit" },
  { id: "plan", label: "Wirklichkeit → Plan" },
  { id: "massstab", label: "Maßstab bestimmen" },
  { id: "strahl1", label: "1. Strahlensatz" },
  { id: "strahl2", label: "2. Strahlensatz" },
  { id: "strahlsach", label: "Strahlensatz im Alltag" },
] as const;
export const STRAHL_ARTEN = ["strahl1", "strahl2", "strahlsach"] as const;
export type AufgabenArt = (typeof AUFGABEN_ARTEN)[number]["id"];

export function aufgabe(art: AufgabenArt, r: Zufall = Math.random): Aufgabe {
  switch (art) {
    case "faktor": {
      const a = zz(r, 2, 9), k = eins(r, [0.5, 1.5, 2, 2.5, 3, 4]);
      return { art, frage: `Eine Strecke ist ${a} cm lang, ihr Bild nach der Streckung ${de(a * k)} cm. Wie groß ist der Streckfaktor k?`,
        loesung: k, einheit: "", weg: [String.raw`$k = ${fr(String.raw`\text{Bildstrecke}`, String.raw`\text{Originalstrecke}`)} = ${fr(tcm(a * k), tcm(a))} = ${tz(k)}$`] };
    }
    case "seite": {
      const a = zz(r, 2, 8), b = zz(r, 3, 9), k = eins(r, [1.5, 2, 2.5, 3]);
      return { art, frage: `Zwei Dreiecke sind ähnlich. Im kleinen sind zwei Seiten a = ${a} cm und b = ${b} cm, im großen ist a' = ${de(a * k)} cm. Wie lang ist b'?`,
        loesung: b * k, einheit: "cm", weg: [String.raw`$k = ${fr("a'", "a")} = ${fr(tcm(a * k), tcm(a))} = ${tz(k)}$`, String.raw`$b' = k \cdot b = ${tz(k)} \cdot ${tcm(b)} = ${tcm(b * k)}$`] };
    }
    case "flaeche": {
      const A = zz(r, 4, 30), k = eins(r, [2, 3, 0.5, 1.5]);
      return { art, frage: `Eine Figur hat den Flächeninhalt ${A} cm². Sie wird mit k = ${de(k)} gestreckt. Wie groß ist die Bildfläche?`,
        loesung: A * k * k, einheit: "cm²", weg: ["Längen mal k, Flächen mal k²:", String.raw`$k^2 = ${Number.isInteger(k) ? tz(k) : `(${tz(k)})`}^2 = ${tz(k * k)}$`, String.raw`$A' = ${tz(k * k)} \cdot ${A}\,\text{cm}^2 = ${tz(A * k * k)}\,\text{cm}^2$`] };
    }
    case "karte": {
      const m = eins(r, [25000, 50000, 100000, 200000]), cm = zz(r, 2, 15) + eins(r, [0, 0.5]);
      const echtKm = (cm * m) / 100000;
      return { art, frage: `Auf einer Karte im Maßstab 1 : ${m.toLocaleString("de-DE")} sind zwei Orte ${de(cm)} cm voneinander entfernt. Wie weit ist das in Wirklichkeit (in km)?`,
        loesung: echtKm, einheit: "km", weg: [String.raw`$${tcm(cm)} \cdot ${tz(m)} = ${tcm(cm * m)}$`, String.raw`$${fr(tcm(cm * m), String.raw`100\,000`)} = ${tz(echtKm)}\,\text{km}$ (1 km = 100 000 cm)`] };
    }
    case "plan": {
      const m = eins(r, [50, 100, 200]), meter = zz(r, 3, 20);
      return { art, frage: `Ein Zimmer ist ${meter} m lang. Wie lang ist es auf einem Bauplan im Maßstab 1 : ${m} (in cm)?`,
        loesung: (meter * 100) / m, einheit: "cm", weg: [String.raw`$${tm(meter)} = ${tcm(meter * 100)}$`, String.raw`$${fr(tcm(meter * 100), String(m))} = ${tcm((meter * 100) / m)}$`] };
    }
    case "massstab": {
      const m = eins(r, [10000, 20000, 25000, 50000]), cm = zz(r, 2, 8);
      const echtM = (cm * m) / 100;
      return { art, frage: `${de(cm)} cm auf der Karte sind in Wirklichkeit ${de(echtM)} m. Welcher Maßstab 1 : n? Gib n an.`,
        loesung: m, einheit: "", weg: [String.raw`$${tm(echtM)} = ${tcm(echtM * 100)}$`, String.raw`$n = ${fr(tcm(echtM * 100), tcm(cm))} = ${tz(m)}$`] };
    }
    case "strahl1": return strahl1(r);
    case "strahl2": return strahl2(r);
    case "strahlsach": return strahlSach(r);
  }
}

// ── Strahlensätze ────────────────────────────────────────────────────

export type Strecke = "ZA" | "AA'" | "ZA'" | "ZB" | "BB'" | "ZB'" | "AB" | "A'B'";
/**
 * Strahlensatzfigur als Skizze: A und B liegen auf zwei Strahlen von Z aus
 * (|ZA| = za, |ZB| = zb), A' = Z + t·(A − Z), B' = Z + t·(B − Z).
 * t > 0: V-Figur, t < 0: X-Figur (Z liegt zwischen den Parallelen).
 */
export type StrahlFigurDaten = { za: number; zb: number; t: number; werte: Partial<Record<Strecke, string>> };

/** Richtungen der beiden Strahlen in der Skizze (y nach unten) */
const R1 = { x: Math.cos(0.17), y: Math.sin(0.17) }, R2 = { x: Math.cos(-0.55), y: Math.sin(-0.55) };
export function strahlPunkte(f: { za: number; zb: number; t: number }) {
  const Z = { x: 0, y: 0 }, A = { x: R1.x * f.za, y: R1.y * f.za }, B = { x: R2.x * f.zb, y: R2.y * f.zb };
  return { Z, A, B, A2: strecke(A, Z, f.t), B2: strecke(B, Z, f.t) };
}

/** Zwei Verhältnisse gleich (auf 1 % genau)? */
export const gleichesVerhaeltnis = (a: number, b: number, c: number, d: number) =>
  Math.abs(a / b - c / d) <= 0.01 * Math.max(Math.abs(a / b), Math.abs(c / d));

const cm = (x: number) => `${de(x)} cm`;

function strahl1(r: Zufall): Aufgabe {
  if (r() < 0.5) {
    // V-Figur, Abschnitte auf den Strahlen
    const za = zz(r, 2, 6), zb = zz(r, 2, 7), k = eins(r, [1.5, 2, 2.5, 3]);
    const aa = za * (k - 1), bb = zb * (k - 1);
    if (r() < 0.5) return {
      art: "strahl1", einheit: "cm", loesung: bb,
      frage: `V-Figur mit AB ∥ A'B': ZA = ${cm(za)}, AA' = ${cm(aa)}, ZB = ${cm(zb)}. Wie lang ist BB'?`,
      figur: { za, zb, t: k, werte: { ZA: cm(za), "AA'": cm(aa), ZB: cm(zb), "BB'": "x" } },
      weg: [String.raw`1. Strahlensatz (Abschnitte auf den Strahlen), x in den Zähler: $${fr("BB'", "ZB")} = ${fr("AA'", "ZA")}$`, ...bruchGl("x", tcm(zb), tcm(aa), tcm(za), tcm(bb))],
    };
    return {
      art: "strahl1", einheit: "cm", loesung: zb * k,
      frage: `V-Figur mit AB ∥ A'B': ZA = ${cm(za)}, ZA' = ${cm(za * k)}, ZB = ${cm(zb)}. Wie lang ist ZB'?`,
      figur: { za, zb, t: k, werte: { ZA: cm(za), "ZA'": cm(za * k), ZB: cm(zb), "ZB'": "x" } },
      weg: [String.raw`1. Strahlensatz, x in den Zähler: $${fr("ZB'", "ZB")} = ${fr("ZA'", "ZA")}$`, ...bruchGl("x", tcm(zb), tcm(za * k), tcm(za), tcm(zb * k))],
    };
  }
  // X-Figur: Z liegt zwischen den Parallelen
  const za = zz(r, 2, 6), zb = zz(r, 2, 6), k = eins(r, [0.5, 1.5, 2, 2.5]);
  return {
    art: "strahl1", einheit: "cm", loesung: zb * k,
    frage: `X-Figur mit AB ∥ A'B' (die Geraden kreuzen sich in Z): ZA = ${cm(za)}, ZA' = ${cm(za * k)}, ZB = ${cm(zb)}. Wie lang ist ZB'?`,
    figur: { za, zb, t: -k, werte: { ZA: cm(za), "ZA'": cm(za * k), ZB: cm(zb), "ZB'": "x" } },
    weg: [String.raw`1. Strahlensatz, auch in der X-Figur: $${fr("ZB'", "ZB")} = ${fr("ZA'", "ZA")}$`, ...bruchGl("x", tcm(zb), tcm(za * k), tcm(za), tcm(zb * k))],
  };
}

function strahl2(r: Zufall): Aufgabe {
  const za = zz(r, 2, 6), zb = zz(r, 2, 6), ab = zz(r, 2, 6);
  if (r() < 0.5) {
    // V-Figur mit Falle: ZA' = ZA + AA'
    const k = eins(r, [1.5, 2, 2.5, 3]), aa = za * (k - 1);
    return {
      art: "strahl2", einheit: "cm", loesung: ab * k,
      frage: `V-Figur mit AB ∥ A'B': ZA = ${cm(za)}, AA' = ${cm(aa)}, AB = ${cm(ab)}. Wie lang ist A'B'?`,
      figur: { za, zb, t: k, werte: { ZA: cm(za), "AA'": cm(aa), AB: cm(ab), "A'B'": "x" } },
      weg: [String.raw`Vorsicht: Der 2. Strahlensatz braucht die Strecken ab Z: $ZA' = ZA + AA' = ${tcm(za)} + ${tcm(aa)} = ${tcm(za * k)}$`,
        String.raw`2. Strahlensatz: $${fr("A'B'", "AB")} = ${fr("ZA'", "ZA")}$`, ...bruchGl("x", tcm(ab), tcm(za * k), tcm(za), tcm(ab * k))],
    };
  }
  const k = eins(r, [0.5, 1.5, 2, 2.5]);
  return {
    art: "strahl2", einheit: "cm", loesung: ab,
    frage: `X-Figur mit AB ∥ A'B': ZB = ${cm(zb)}, ZB' = ${cm(zb * k)}, A'B' = ${cm(ab * k)}. Wie lang ist AB?`,
    figur: { za, zb, t: -k, werte: { ZB: cm(zb), "ZB'": cm(zb * k), "A'B'": cm(ab * k), AB: "x" } },
    weg: [String.raw`2. Strahlensatz: $${fr("AB", "A'B'")} = ${fr("ZB", "ZB'")}$`, ...bruchGl("x", tcm(ab * k), tcm(zb), tcm(zb * k), tcm(ab))],
  };
}

function strahlSach(r: Zufall): Aufgabe {
  const welche = eins(r, ["schatten", "daumen", "loch"] as const);
  if (welche === "schatten") {
    const s = eins(r, [1, 1.5, 2]), a = eins(r, [1.2, 2, 2.5, 3]), k = eins(r, [4, 5, 6, 8]);
    return {
      art: "strahlsach", einheit: "m", loesung: s * k,
      frage: `Ein ${de(s)} m hoher Stab wirft einen ${de(a)} m langen Schatten. Ein Baum daneben wirft zur selben Zeit einen ${de(a * k)} m langen Schatten; beide Schatten enden am selben Punkt. Wie hoch ist der Baum?`,
      figur: { za: a, zb: Math.hypot(a, s), t: k, werte: { ZA: `${de(a)} m`, "ZA'": `${de(a * k)} m`, AB: `${de(s)} m`, "A'B'": "h" } },
      weg: ["Stab und Baum stehen senkrecht, also parallel; der Sonnenstrahl und der Boden sind die zwei Strahlen von der Schattenspitze Z aus.",
        String.raw`2. Strahlensatz: $${fr("h", String.raw`\text{Stab}`)} = ${fr(String.raw`\text{Baumschatten}`, String.raw`\text{Stabschatten}`)}$`, ...bruchGl("h", tm(s), tm(a * k), tm(a), tm(s * k))],
    };
  }
  if (welche === "daumen") {
    const arm = eins(r, [60, 66, 72]), sprung = eins(r, [20, 30, 40, 50, 80]), x = (sprung * arm) / 6;
    return {
      art: "strahlsach", einheit: "m", loesung: x,
      frage: `Daumensprung: Die Augen sind 6 cm voneinander entfernt, der Daumen ist ${arm} cm vom Auge weg. Beim Wechsel vom linken zum rechten Auge springt der Daumen am Ziel um ${sprung} m. Wie weit ist das Ziel entfernt?`,
      figur: { za: 3, zb: 3, t: -3, werte: { ZA: `${arm} cm`, AB: "6 cm", "A'B'": `${sprung} m`, "ZA'": "x" } },
      weg: ["Die beiden Sehstrahlen kreuzen sich im Daumen Z (X-Figur); Augenabstand und Sprung sind parallel.",
        String.raw`2. Strahlensatz: $${fr("x", String.raw`\text{Armlänge}`)} = ${fr(String.raw`\text{Sprung}`, String.raw`\text{Augenabstand}`)}$`, ...bruchGl("x", tcm(arm), tm(sprung), tcm(6), tm(x)), `Faustregel: ungefähr ${de(arm / 6)}-mal die Sprungweite.`],
    };
  }
  const G = eins(r, [20, 30, 40, 60]), g = eins(r, [1, 1.5, 2, 3]), b = eins(r, [10, 15, 20]), B = (G * b) / (g * 100);
  return {
    art: "strahlsach", einheit: "cm", loesung: B,
    frage: `Lochkamera: Eine ${G} cm hohe Kerze steht ${de(g)} m vor dem Loch. Der Schirm ist ${b} cm hinter dem Loch. Wie groß ist das Bild der Kerze?`,
    figur: { za: 4, zb: 4, t: -0.5, werte: { ZA: `${de(g)} m`, "ZA'": `${b} cm`, AB: `${G} cm`, "A'B'": "B" } },
    weg: ["Die Lichtstrahlen kreuzen sich im Loch Z (X-Figur); Kerze und Bild sind parallel.",
      String.raw`Gleiche Einheit: $g = ${tm(g)} = ${tcm(g * 100)}$`, String.raw`2. Strahlensatz: $${fr("B", "G")} = ${fr("b", "g")}$`, ...bruchGl("B", tcm(G), tcm(b), tcm(g * 100), tcm(B)), "Das Bild steht auf dem Kopf."],
  };
}

/** Spiel »Zoom-Treffer«: Ziel = gestreckte Figur mit zufälligem Zentrum und Faktor */
export function zoomZiel(r: Zufall = Math.random, stufe: 1 | 2 | 3 = 1) {
  const fig = eins(r, FIGUREN);
  const ks = stufe === 1 ? [2, 0.5, 1.5] : stufe === 2 ? [2, 0.5, 1.5, 2.5, 3] : [-1, -2, -0.5, 1.5, 2.5, 3];
  const k = eins(r, ks);
  const z = { x: zz(r, -2, 4), y: zz(r, -3, 1) };
  return { fig, k, z, ziel: streckeFigur(fig.f, z, k) };
}

/** Mittlerer Abstand entsprechender Ecken */
export const passung = (a: Figur, b: Figur) => a.reduce((s, p, i) => s + abstand(p, b[i]), 0) / a.length;
