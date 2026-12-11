/**
 * Strahlensätze: Figur (V/X) als Daten, Verhältnisprüfung und Übungsaufgaben
 * mit Skizze und Rechenweg (LaTeX in $…$, Bruchgleichung wie die Gleichungswaage).
 * Reine Rechnung, ohne React. Koordinaten mit y nach unten wie im SVG.
 */
import { bruchGl, de, eins, fr, strecke, tcm, tm, zz, type Aufgabe, type Zufall } from "@/lib/aehnlichkeit";

export const STRAHL_ARTEN = [
  { id: "strahl1", label: "1. Strahlensatz" },
  { id: "strahl2", label: "2. Strahlensatz" },
  { id: "strahlsach", label: "Strahlensatz im Alltag" },
] as const;
export type StrahlArt = (typeof STRAHL_ARTEN)[number]["id"];
export type StrahlAufgabe = Aufgabe & { figur: StrahlFigurDaten };

export function strahlAufgabe(art: StrahlArt, r: Zufall = Math.random): StrahlAufgabe {
  switch (art) {
    case "strahl1": return strahl1(r);
    case "strahl2": return strahl2(r);
    case "strahlsach": return strahlSach(r);
  }
}

// ── Figur ────────────────────────────────────────────────────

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

function strahl1(r: Zufall): StrahlAufgabe {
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

function strahl2(r: Zufall): StrahlAufgabe {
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

function strahlSach(r: Zufall): StrahlAufgabe {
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
