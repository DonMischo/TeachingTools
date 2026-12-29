/** Die zehn Lektionen der analytischen Geometrie mit ihren Aufgaben (Lehrplan Gymnasium Thüringen 2026, 4.2). */
import { pm, vt, zk, zt, type Aufgabe, type Lektion, type Stufe, type Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { abstandPG, add, auf, betrag, ebeneAus, kollinear, kreuz, lage, lotfussE, mal, null3, schnittEE, skalar, spat, spitz, sub, winkel, winkelGE, type Ebene, type Gerade, type V3 } from "@/lib/bausteine/oberstufe/raum";

/** Punkt in LaTeX */
export const ptx = (p: readonly (number | string)[]) => `(${p.map(x => (typeof x === "number" ? zt(x) : x)).join("\\,|\\,")})`;
export const gtx = (g: Gerade, name = "g", t = "t") => `${name}: \\vec x = ${vt(g.p)} + ${t} \\cdot ${vt(g.r)}`;
/** 2x₁ − x₂ + 3x₃ */
export const links = (n: V3) => n.reduce((s, c, i) => (!c ? s : `${s}${s ? (c < 0 ? " - " : " + ") : c < 0 ? "-" : ""}${Math.abs(c) === 1 ? "" : zt(Math.abs(c))}x_${i + 1}`), "");
export const etx = (e: Ebene, name = "E") => `${name}: ${links(e.n)} = ${zt(e.d)}`;
const skTex = (a: V3, b: V3) => a.map((x, i) => `${i ? zk(x) : zt(x)} \\cdot ${zk(b[i])}`).join(" + ");
const lTex = (a: V3) => `\\sqrt{${a.map(x => `${zk(x)}^2`).join(" + ")}}`;

const v3 = (w: Wuerfel, a = -4, b = 4): V3 => [w.ganz(a, b), w.ganz(a, b), w.ganz(a, b)];
/** Vektor mit höchstens einer Null */
const richt = (w: Wuerfel, m = 3): V3 => { const v = v3(w, -m, m); return v.filter(x => x === 0).length > 1 ? richt(w, m) : v; };
/** Vektoren mit ganzzahliger Länge, damit die Rechnung im Kopf aufgeht */
const GLATT: V3[] = [[1, 2, 2], [2, 3, 6], [1, 4, 8], [4, 4, 7], [2, 6, 9], [2, 4, 4]];
const glatt = (w: Wuerfel, l: V3[] = GLATT): V3 => { const v = w.mische(w.aus(l)); return v.map(x => (w.zufall() < 0.4 ? -x : x)) as V3; };
const nichtKollinear = (w: Wuerfel, a: V3, m = 3): V3 => { const b = richt(w, m); return kollinear(a, b) ? nichtKollinear(w, a, m) : b; };
const KOORD = ["x_2x_3", "x_1x_3", "x_1x_2"];

function raum(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const p: V3 = [w.ohne0(-5, 5), w.ohne0(-5, 5), w.ohne0(-5, 5)], i = w.ganz(0, 2), f = p.map((x, k) => (k === i ? 0 : x)) as V3;
    return {
      frage: `Von $P${ptx(p)}$ fällt man das Lot auf die $${KOORD[i]}$-Ebene. In welchem Punkt $F$ kommt es an, und wie weit ist $P$ von dieser Ebene entfernt?`,
      felder: [{ key: "F", label: "$F$", art: "vektor", loesung: f }, { key: "a", label: "Abstand", art: "zahl", loesung: Math.abs(p[i]) }],
      tipps: [`In der $${KOORD[i]}$-Ebene ist $x_${i + 1}$ überall gleich. Welcher Wert ist das?`, "Beim Lot ändert sich nur eine einzige Koordinate."],
      weg: [`Auf der $${KOORD[i]}$-Ebene gilt $x_${i + 1} = 0$, die anderen beiden Koordinaten bleiben: $F${ptx(f)}$.`, `Der Abstand ist $|${zt(p[i])}| = ${zt(Math.abs(p[i]))}$.`],
      daten: { typ: "lot", P: p, i },
    };
  }
  if (st === 2) {
    const [a, b, c] = [w.ganz(2, 8), w.ganz(2, 8), w.ganz(2, 8)];
    return {
      frage: `Ein Quader hat die Ecken $O(0\\,|\\,0\\,|\\,0)$, $A${ptx([a, 0, 0])}$, $C${ptx([0, b, 0])}$ und $D${ptx([0, 0, c])}$. Gib die Ecke $F$ an, die $O$ gegenüberliegt, und den Mittelpunkt $M$ des Quaders.`,
      felder: [{ key: "F", label: "$F$", art: "vektor", loesung: [a, b, c] }, { key: "M", label: "$M$", art: "vektor", loesung: [a / 2, b / 2, c / 2] }],
      tipps: ["Geh von O aus nacheinander an drei Kanten entlang: nach vorn, nach rechts, nach oben.", "Der Mittelpunkt liegt auf halbem Weg von O nach F."],
      weg: [`Nach vorn $${a}$, nach rechts $${b}$, nach oben $${c}$: $F${ptx([a, b, c])}$`, `$M${ptx([a / 2, b / 2, c / 2])}$`],
      daten: { typ: "quader", k: [a, b, c] },
    };
  }
  const x = w.ganz(-3, 3), y = w.ganz(-3, 3), s = 2 * w.ganz(1, 4), h = w.ganz(3, 9), A: V3 = [x, y, 0], B: V3 = [x + s, y, 0], D: V3 = [x, y + s, 0], C: V3 = [x + s, y + s, 0], S: V3 = [x + s / 2, y + s / 2, h];
  return {
    frage: `Ein Zelt ist eine gerade Pyramide mit quadratischer Grundfläche $ABCD$ und der Höhe $${h}$. Bekannt sind $A${ptx(A)}$, $B${ptx(B)}$ und $D${ptx(D)}$. Bestimme $C$, die Spitze $S$ (sie liegt oben) und das Volumen.`,
    felder: [{ key: "C", label: "$C$", art: "vektor", loesung: C }, { key: "S", label: "$S$", art: "vektor", loesung: S }, { key: "V", label: "Volumen", art: "zahl", loesung: (s * s * h) / 3 }],
    tipps: ["C liegt A gegenüber. Von A aus geht man an beiden Kanten entlang.", "Gerade Pyramide: Die Spitze steht über der Mitte der Grundfläche.", "$V = \\frac13 \\cdot G \\cdot h$"],
    weg: [`$C${ptx(C)}$`, `Mitte von $AC$: $${ptx([S[0], S[1], 0])}$, also $S${ptx(S)}$`, `$V = \\frac13 \\cdot ${s}^2 \\cdot ${h} = ${zt((s * s * h) / 3)}$`],
    daten: { typ: "pyramide", A, B, D, h },
  };
}

function vektor(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const a = v3(w), u = glatt(w), b = add(a, u);
    return {
      frage: `Gegeben sind $A${ptx(a)}$ und $B${ptx(b)}$. Bestimme den Vektor $\\overrightarrow{AB}$ und die Länge der Strecke $\\overline{AB}$.`,
      felder: [{ key: "u", label: "$\\overrightarrow{AB}$", art: "vektor", loesung: u }, { key: "l", label: "Länge", art: "zahl", loesung: betrag(u) }],
      tipps: ["Spitze minus Anfang: erst die Koordinaten von B, dann die von A abziehen.", "Die Länge ist der Satz des Pythagoras in drei Richtungen."],
      weg: [`$\\overrightarrow{AB} = \\vec b - \\vec a = ${vt(u)}$`, `$|\\overrightarrow{AB}| = ${lTex(u)} = ${zt(betrag(u))}$`],
      daten: { typ: "ab", A: a, B: b },
    };
  }
  if (st === 2) {
    const a = v3(w), b = v3(w), r = w.aus([2, 3, -1, -2]), s = w.aus([2, -1, -2, -3, 4]), c = add(mal(r, a), mal(s, b));
    return {
      frage: `Berechne $${r === -1 ? "-" : zt(r)}${r === -1 ? "" : " \\cdot "}${vt(a)} ${s < 0 ? "-" : "+"} ${s === -1 ? "" : `${Math.abs(s)} \\cdot `}${vt(b)}$.`,
      felder: [{ key: "c", label: "Ergebnis", art: "vektor", loesung: c }],
      tipps: ["Rechne jede Zeile für sich.", "Erst jeden Vektor mit seiner Zahl multiplizieren, danach zusammenzählen. Achte auf Minus mal Minus."],
      weg: [`$${vt(mal(r, a))} + ${vt(mal(s, b))} = ${vt(c)}$`],
      daten: { typ: "kombi", a, b, r, s },
    };
  }
  const A = v3(w), u = richt(w, 5), v = nichtKollinear(w, u, 5), B = add(A, u), C = add(B, v), D = add(A, v), M = mal(0.5, add(A, C));
  return {
    frage: `$ABCD$ ist ein Parallelogramm mit $A${ptx(A)}$, $B${ptx(B)}$ und $C${ptx(C)}$. Bestimme $D$ und den Schnittpunkt $M$ der Diagonalen.`,
    felder: [{ key: "D", label: "$D$", art: "vektor", loesung: D }, { key: "M", label: "$M$", art: "vektor", loesung: M }],
    tipps: ["Gegenüberliegende Seiten sind derselbe Vektor. Welcher führt von A nach D?", "$\\vec d = \\vec a + \\overrightarrow{BC}$", "Im Parallelogramm halbieren sich die Diagonalen."],
    weg: [`$\\overrightarrow{BC} = ${vt(v)}$, also $\\vec d = ${vt(A)} + ${vt(v)} = ${vt(D)}$`, `$\\vec m = \\frac12(\\vec a + \\vec c) = ${vt(M)}$`],
    daten: { typ: "parallelogramm", A, B, C },
  };
}

function abhaengig(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const a: V3 = [w.ohne0(-4, 4), w.ohne0(-4, 4), w.ohne0(-4, 4)], k = w.aus([2, 3, -1, -2, -3]), b = mal(k, a);
    return {
      frage: `Für welche Zahlen $s$ und $t$ sind $${vt(a)}$ und $${vt([b[0], "s", "t"])}$ linear abhängig?`,
      felder: [{ key: "s", label: "$s$", art: "zahl", loesung: b[1] }, { key: "t", label: "$t$", art: "zahl", loesung: b[2] }],
      tipps: ["Zwei Vektoren sind abhängig, wenn einer ein Vielfaches des anderen ist.", "Aus der ersten Zeile bekommst du den Faktor."],
      weg: [`Faktor aus der ersten Zeile: $${zt(b[0])} : ${zk(a[0])} = ${zt(k)}$`, `$s = ${zt(k)} \\cdot ${zk(a[1])} = ${zt(b[1])}$ und $t = ${zt(k)} \\cdot ${zk(a[2])} = ${zt(b[2])}$`],
      daten: { typ: "kollinear", a, b1: b[0] },
    };
  }
  const a = richt(w), b = nichtKollinear(w, a), r = w.ohne0(-3, 3), s = w.ohne0(-3, 3), c = add(mal(r, a), mal(s, b)), n = kreuz(a, b);
  if (st === 2) return {
    frage: `Schreib $${vt(c)}$ als Linearkombination $r \\cdot ${vt(a)} + s \\cdot ${vt(b)}$.`,
    felder: [{ key: "r", label: "$r$", art: "zahl", loesung: r }, { key: "s", label: "$s$", art: "zahl", loesung: s }],
    tipps: ["Jede Zeile ist eine Gleichung mit r und s. Zwei davon reichen zum Ausrechnen.", "Mit der dritten Zeile machst du die Probe."],
    weg: [`$${a.map((x, i) => `${x === 1 ? "" : x === -1 ? "-" : zt(x)}r ${pm(b[i], "s")} = ${zt(c[i])}`).join(",\\; ")}$`, `$r = ${zt(r)}$, $s = ${zt(s)}$ erfüllen alle drei Zeilen. Die drei Vektoren sind also linear abhängig, sie liegen in einer Ebene.`],
    daten: { typ: "lk", a, b, c },
  };
  // Dritte Komponente gesucht: geht nur eindeutig, wenn n₃ ≠ 0
  if (n[2] === 0) return abhaengig(w, st);
  return {
    frage: `Für welche Zahl $t$ liegen $\\vec a = ${vt(a)}$, $\\vec b = ${vt(b)}$ und $\\vec c = ${vt([c[0], c[1], "t"])}$ in einer Ebene, sind also linear abhängig?`,
    felder: [{ key: "t", label: "$t$", art: "zahl", loesung: c[2] }],
    tipps: ["Gesucht sind r und s, mit denen r mal a plus s mal b den dritten Vektor ergibt.", "Die ersten beiden Zeilen liefern r und s. Die dritte liefert dann t."],
    weg: [`Aus den ersten beiden Zeilen: $r = ${zt(r)}$, $s = ${zt(s)}$`, `Dritte Zeile: $t = ${zt(r)} \\cdot ${zk(a[2])} + ${zk(s)} \\cdot ${zk(b[2])} = ${zt(c[2])}$`, `Kürzer mit dem Spatprodukt: $(\\vec a \\times \\vec b) \\cdot \\vec c = 0$`],
    daten: { typ: "komplanar", a, b, c: [c[0], c[1]] },
  };
}

function skalarp(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const a = v3(w), b0 = v3(w), senk = w.zufall() < 0.4;
    // Für »senkrecht« aus a einen passenden Partner bauen
    const b: V3 = senk && (a[0] || a[1]) ? [-a[1], a[0], 0] : b0;
    if (null3(a) || null3(b)) return skalarp(w, st);
    const s = skalar(a, b);
    return {
      frage: `Berechne das Skalarprodukt von $${vt(a)}$ und $${vt(b)}$. Was sagt es über den Winkel zwischen den Vektoren?`,
      felder: [{ key: "s", label: "Skalarprodukt", art: "zahl", loesung: s }, { key: "w", label: "Der Winkel ist", art: "wahl", loesung: s > 0 ? 0 : s < 0 ? 2 : 1, optionen: ["kleiner als 90°", "genau 90°", "größer als 90°"] }],
      tipps: ["Zeile mal Zeile, dann alles zusammenzählen. Es kommt eine Zahl heraus, kein Vektor.", "Das Vorzeichen entscheidet, ob die Vektoren eher in dieselbe Richtung zeigen."],
      weg: [`$${skTex(a, b)} = ${zt(s)}$`, s ? `${s > 0 ? "Positiv: spitzer Winkel." : "Negativ: stumpfer Winkel."}` : "Null: Die Vektoren stehen senkrecht aufeinander."],
      daten: { typ: "skalar", a, b },
    };
  }
  if (st === 2) {
    const A = v3(w), u = richt(w), v = nichtKollinear(w, u), g = winkel(u, v), B = add(A, u), C = add(A, v);
    return {
      frage: `Dreieck $ABC$ mit $A${ptx(A)}$, $B${ptx(B)}$, $C${ptx(C)}$. Wie groß ist der Winkel bei $A$? Runde auf eine Nachkommastelle.`,
      felder: [{ key: "w", label: "Winkel in Grad", art: "zahl", loesung: g, tol: 0.06 }],
      tipps: ["Beide Schenkel müssen bei A losgehen.", "$\\cos\\alpha = \\frac{\\vec u \\cdot \\vec v}{|\\vec u| \\cdot |\\vec v|}$. Der Taschenrechner muss auf Grad stehen."],
      weg: [`$\\overrightarrow{AB} = ${vt(u)}$, $\\overrightarrow{AC} = ${vt(v)}$`, `$\\cos\\alpha = \\frac{${zt(skalar(u, v))}}{\\sqrt{${skalar(u, u)}} \\cdot \\sqrt{${skalar(v, v)}}} \\approx ${zt(Math.cos((g * Math.PI) / 180), 4)}$`, `$\\alpha \\approx ${zt(g, 1)}^\\circ$`],
      daten: { typ: "dreieckswinkel", A, B, C },
    };
  }
  const a: V3 = [w.ganz(-4, 4), w.ganz(-4, 4), w.ohne0(-3, 3)], t = w.ganz(-5, 5), b1 = w.ohne0(-4, 4);
  // b₂ so wählen, dass die Lösung ganzzahlig ist: a₁b₁ + a₂b₂ + a₃t = 0
  const b2 = a[1] ? -(a[0] * b1 + a[2] * t) / a[1] : NaN;
  if (!Number.isInteger(b2) || Math.abs(b2) > 9) return skalarp(w, st);
  return {
    frage: `Für welche Zahl $t$ stehen $${vt(a)}$ und $${vt([b1, b2, "t"])}$ senkrecht aufeinander?`,
    felder: [{ key: "t", label: "$t$", art: "zahl", loesung: t }],
    tipps: ["Senkrecht heißt: Das Skalarprodukt ist null.", "Das ergibt eine Gleichung, in der nur t unbekannt ist."],
    weg: [`$${zt(a[0])} \\cdot ${zk(b1)} + ${zk(a[1])} \\cdot ${zk(b2)} + ${zk(a[2])} \\cdot t = 0$`, `$${zt(a[0] * b1 + a[1] * b2)} ${pm(a[2], "t")} = 0$, also $t = ${zt(t)}$`],
    daten: { typ: "senkrecht", a, b: [b1, b2] },
  };
}

function kreuzp(w: Wuerfel, st: Stufe): Aufgabe {
  const zeilen = (a: V3, b: V3) => vt([0, 1, 2].map(i => { const j = (i + 1) % 3, k = (i + 2) % 3; return `${zt(a[j])} \\cdot ${zk(b[k])} - ${zk(a[k])} \\cdot ${zk(b[j])}`; }));
  if (st === 1) {
    const a = richt(w), b = nichtKollinear(w, a), n = kreuz(a, b);
    return {
      frage: `Berechne $${vt(a)} \\times ${vt(b)}$.`,
      felder: [{ key: "n", label: "Vektorprodukt", art: "vektor", loesung: n }],
      tipps: ["Für die erste Zeile deckst du die erste Zeile ab und rechnest mit den anderen beiden über Kreuz.", "Probe: Das Ergebnis muss mit beiden Vektoren das Skalarprodukt 0 haben."],
      weg: [`$${zeilen(a, b)} = ${vt(n)}$`, `Probe: $${skTex(n, a)} = 0$`],
      daten: { typ: "kreuz", a, b },
    };
  }
  const A = v3(w, -3, 3), u = richt(w), v = nichtKollinear(w, u), n = kreuz(u, v), B = add(A, u), C = add(A, v);
  if (st === 2) return {
    frage: `Ein Dreieck hat die Ecken $A${ptx(A)}$, $B${ptx(B)}$ und $C${ptx(C)}$. Gib einen Vektor an, der senkrecht auf dem Dreieck steht, und berechne den Flächeninhalt. Runde auf zwei Nachkommastellen.`,
    felder: [{ key: "n", label: "Normalenvektor", art: "vektor", loesung: n, richtung: true }, { key: "F", label: "Flächeninhalt", art: "zahl", loesung: betrag(n) / 2, tol: 0.011 }],
    tipps: ["Bilde zwei Seitenvektoren und ihr Vektorprodukt.", "Die Länge des Vektorprodukts ist der Flächeninhalt des Parallelogramms. Das Dreieck ist die Hälfte."],
    weg: [`$\\overrightarrow{AB} \\times \\overrightarrow{AC} = ${vt(u)} \\times ${vt(v)} = ${vt(n)}$`, `$F = \\frac12 \\cdot ${lTex(n)} \\approx ${zt(betrag(n) / 2)}$`],
    daten: { typ: "dreieck", A, B, C },
  };
  const q = richt(w), V = Math.abs(spat(u, v, q));
  if (!V) return kreuzp(w, st);
  const S = add(A, q);
  return {
    frage: `Eine dreiseitige Pyramide hat die Grundfläche $A${ptx(A)}$, $B${ptx(B)}$, $C${ptx(C)}$ und die Spitze $S${ptx(S)}$. Berechne ihr Volumen. Runde auf zwei Nachkommastellen.`,
    felder: [{ key: "V", label: "Volumen", art: "zahl", loesung: V / 6 }],
    tipps: ["Das Spatprodukt $(\\vec u \\times \\vec v) \\cdot \\vec w$ ist das Volumen des schiefen Kastens.", "Die Pyramide ist ein Sechstel davon. Das Volumen ist nie negativ."],
    weg: [`$\\overrightarrow{AB} \\times \\overrightarrow{AC} = ${vt(n)}$, $\\;\\overrightarrow{AS} = ${vt(q)}$`, `$V = \\frac16 \\cdot \\left|${skTex(n, q)}\\right| = \\frac{${V}}{6} \\approx ${zt(V / 6)}$`],
    daten: { typ: "pyramidenvolumen", A, B, C, S },
  };
}

function gerade(w: Wuerfel, st: Stufe, eA: boolean): Aufgabe {
  const g: Gerade = { p: v3(w), r: richt(w) };
  if (st === 1) {
    const t = w.aus([-2, 2, 3, -1, 0.5]);
    return {
      frage: `Welcher Punkt der Geraden $${gtx(g)}$ gehört zu $t = ${zt(t)}$?`,
      felder: [{ key: "P", label: "Punkt", art: "vektor", loesung: auf(g, t) }],
      tipps: ["Multipliziere den Richtungsvektor mit dem Wert von t.", "Dann zählst du den Stützvektor dazu, Zeile für Zeile."],
      weg: [`$${vt(g.p)} + ${zk(t)} \\cdot ${vt(g.r)} = ${vt(auf(g, t))}$`],
      daten: { typ: "gpunkt", p: g.p, r: g.r, t },
    };
  }
  if (st === 2) {
    const ja = w.zufall() < 0.5, t = w.ohne0(-3, 3), i = w.ganz(0, 2), q = auf(g, t).map((x, k) => (!ja && k === i ? x + w.aus([1, -1, 2]) : x)) as V3;
    return {
      frage: `Liegt $Q${ptx(q)}$ auf der Geraden $${gtx(g)}$?`,
      felder: [{ key: "j", label: "Antwort", art: "wahl", loesung: ja ? 0 : 1, optionen: ["Ja", "Nein"] }],
      tipps: ["Setz Q für den Vektor x ein. Das sind drei Gleichungen für dasselbe t.", "Nur wenn in allen drei Zeilen dasselbe t herauskommt, liegt Q auf der Geraden."],
      weg: [`$${g.p.map((x, k) => `${zt(x)} ${pm(g.r[k], "t")} = ${zt(q[k])}`).join(",\\; ")}$`, ja ? `Alle drei Zeilen passen zu $t = ${zt(t)}$: Q liegt auf g.` : "Die Zeilen verlangen verschiedene Werte für t oder sind falsch: Q liegt nicht auf g."],
      daten: { typ: "punktprobe", p: g.p, r: g.r, q },
    };
  }
  const t = w.ohne0(-3, 3), r0 = w.ohne0(-3, 3);
  if (!eA) {
    const h: Gerade = { p: g.p, r: [r0, g.r[1], g.r[2]] }, q = auf(h, t);
    return {
      frage: `Der Punkt $P(${zt(q[0])}\\,|\\,a\\,|\\,b)$ liegt auf der Geraden durch $A${ptx(h.p)}$ und $B${ptx(add(h.p, h.r))}$. Bestimme $a$ und $b$.`,
      felder: [{ key: "a", label: "$a$", art: "zahl", loesung: q[1] }, { key: "b", label: "$b$", art: "zahl", loesung: q[2] }],
      tipps: ["Stell zuerst die Gerade auf: Stützpunkt A, Richtung von A nach B.", "Die erste Koordinate verrät t."],
      weg: [`$${gtx(h)}$`, `Erste Zeile: $${zt(h.p[0])} ${pm(r0, "t")} = ${zt(q[0])}$, also $t = ${zt(t)}$`, `$a = ${zt(q[1])}$ und $b = ${zt(q[2])}$`],
      daten: { typ: "aufgerade", A: h.p, B: add(h.p, h.r), x: q[0] },
    };
  }
  const a = w.ohne0(-4, 4), r: V3 = [r0, g.r[1], a], q = auf({ p: g.p, r }, t);
  return {
    frage: `Gegeben ist die Geradenschar $g_a: \\vec x = ${vt(g.p)} + t \\cdot ${vt([r[0], r[1], "a"])}$. Für welches $a$ geht die Gerade durch $Q${ptx(q)}$?`,
    felder: [{ key: "a", label: "$a$", art: "zahl", loesung: a }],
    tipps: ["Die Zeile, in der a nicht vorkommt, liefert t.", "Setz dieses t in die dritte Zeile ein."],
    weg: [`$${zt(g.p[0])} ${pm(r0, "t")} = ${zt(q[0])}$, also $t = ${zt(t)}$`, `$${zt(g.p[2])} + ${zk(t)} \\cdot a = ${zt(q[2])}$, also $a = ${zt(a)}$`],
    daten: { typ: "schar", p: g.p, r: [r[0], r[1]], q },
  };
}

const LAGEN = ["identisch", "echt parallel", "schneiden sich", "windschief"];
const LAGE_NR = { identisch: 0, parallel: 1, schneiden: 2, windschief: 3 } as const;
function geradenpaar(w: Wuerfel, art: keyof typeof LAGE_NR): [Gerade, Gerade] {
  const s = v3(w, -3, 3), r = richt(w), q = nichtKollinear(w, r), k = w.aus([2, -1, -2]), v = w.aus([1, 2, -1]);
  const g: Gerade = { p: add(s, mal(-w.aus([1, 2, -1]), r)), r };
  const h: Gerade = art === "identisch" ? { p: add(g.p, mal(v, r)), r: mal(k, r) } : art === "parallel" ? { p: add(g.p, q), r: mal(k, r) }
    : art === "schneiden" ? { p: add(s, mal(-v, q)), r: q } : { p: add(add(s, mal(-v, q)), w.aus([[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 2]] as V3[])), r: q };
  return lage(g, h).art === art ? [g, h] : geradenpaar(w, art);
}
function lageA(w: Wuerfel, st: Stufe): Aufgabe {
  const art = st === 1 ? w.aus(["identisch", "parallel", "schneiden", "windschief"] as const) : "schneiden", [g, h] = geradenpaar(w, art), l = lage(g, h), gh = `$${gtx(g, "g", "s")}$ und $${gtx(h, "h", "t")}$`;
  const daten = { p: g.p, r: g.r, q: h.p, u: h.r };
  if (st === 1) return {
    frage: `Wie liegen ${gh} zueinander?`,
    felder: [{ key: "l", label: "Die Geraden sind oder", art: "wahl", loesung: LAGE_NR[art], optionen: LAGEN }],
    tipps: ["Erste Frage: Sind die Richtungsvektoren Vielfache voneinander?", "Zweite Frage: Gibt es einen gemeinsamen Punkt?"],
    weg: [kollinear(g.r, h.r) ? "Die Richtungsvektoren sind Vielfache voneinander: parallel oder identisch." : "Die Richtungsvektoren sind keine Vielfachen: Schnittpunkt oder windschief.",
      art === "identisch" ? "Der Stützpunkt von h liegt auf g: Es ist dieselbe Gerade." : art === "parallel" ? "Der Stützpunkt von h liegt nicht auf g: echt parallel." : art === "schneiden" ? `Gleichsetzen liefert $s = ${zt(l.t!)}$ und $t = ${zt(l.u!)}$, alle drei Zeilen stimmen: Schnittpunkt.` : "Gleichsetzen führt in einer Zeile zu einem Widerspruch: windschief."],
    daten: { typ: "lage", ...daten },
  };
  const S = l.s!, gw = spitz(g.r, h.r);
  return {
    frage: `Die Geraden ${gh} schneiden sich. Bestimme den Schnittpunkt $S$${st === 3 ? " und den Schnittwinkel (auf eine Nachkommastelle)" : ""}.`,
    felder: [{ key: "S", label: "$S$", art: "vektor", loesung: S }, ...(st === 3 ? [{ key: "w", label: "Winkel in Grad", art: "zahl" as const, loesung: gw, tol: 0.06 }] : [])],
    tipps: ["Setz die rechten Seiten gleich. Das gibt drei Gleichungen für s und t.", "Rechne s und t aus zwei Zeilen aus und prüfe mit der dritten.", ...(st === 3 ? ["Der Schnittwinkel gehört zu den Richtungsvektoren. Mit dem Betrag im Zähler wird er höchstens 90°."] : [])],
    weg: [`Gleichsetzen: $s = ${zt(l.t!)}$, $t = ${zt(l.u!)}$`, `In g eingesetzt: $S${ptx(S)}$`, ...(st === 3 ? [`$\\cos\\alpha = \\frac{|${zt(skalar(g.r, h.r))}|}{\\sqrt{${skalar(g.r, g.r)}} \\cdot \\sqrt{${skalar(h.r, h.r)}}}$, also $\\alpha \\approx ${zt(gw, 1)}^\\circ$`] : [])],
    daten: { typ: "schnitt", ...daten },
  };
}

/** Ebene aus drei Punkten, deren Normalenvektor vorn nicht 0 und gut lesbar ist */
function ebene3(w: Wuerfel): { A: V3; u: V3; v: V3; e: Ebene } {
  const A = v3(w, -3, 3), u = richt(w, 2), v = nichtKollinear(w, u, 2), e = ebeneAus(A, u, v);
  return e.n[0] === 0 || Math.max(...e.n.map(Math.abs)) > 8 ? ebene3(w) : { A, u, v, e };
}
function ebeneA(w: Wuerfel, st: Stufe): Aufgabe {
  const { A, u, v, e } = ebene3(w);
  if (st === 1) {
    const ja = w.zufall() < 0.5, p = add(add(A, mal(w.ganz(-1, 2), u)), mal(w.ganz(-1, 2), v)), q: V3 = ja ? p : [p[0] + w.aus([1, -1]), p[1], p[2]], links0 = skalar(e.n, q);
    return {
      frage: `Liegt $P${ptx(q)}$ in der Ebene $${etx(e)}$? Gib auch an, was die linke Seite für $P$ ergibt.`,
      felder: [{ key: "l", label: "linke Seite", art: "zahl", loesung: links0 }, { key: "j", label: "P liegt in E", art: "wahl", loesung: ja ? 0 : 1, optionen: ["Ja", "Nein"] }],
      tipps: ["Setz die drei Koordinaten in die linke Seite ein.", "Der Punkt liegt in der Ebene, wenn die Gleichung stimmt."],
      weg: [`$${skTex(e.n, q)} = ${zt(links0)}$`, ja ? `Das ist genau $${zt(e.d)}$: P liegt in E.` : `Das ist nicht $${zt(e.d)}$: P liegt nicht in E.`],
      daten: { typ: "inebene", n: e.n, d: e.d, P: q },
    };
  }
  const [a, b, c] = e.n, form = `${a === 1 ? "" : a === -1 ? "-" : zt(a)}x_1 + b\\,x_2 + c\\,x_3 = d`, feld = { key: "bcd", label: "$b\\,|\\,c\\,|\\,d$", art: "vektor" as const, loesung: [b, c, e.d] };
  if (st === 2) return {
    frage: `Bring $E: \\vec x = ${vt(A)} + r \\cdot ${vt(u)} + s \\cdot ${vt(v)}$ in die Form $${form}$. Gib $b$, $c$ und $d$ an.`,
    felder: [feld],
    tipps: ["Die Vorfaktoren sind die Zeilen eines Normalenvektors. Den liefert das Vektorprodukt der Spannvektoren.", "Passt die erste Zahl nicht? Dann multipliziere den ganzen Normalenvektor mit derselben Zahl.", "d bekommst du, wenn du den Stützpunkt einsetzt."],
    weg: [`$\\vec n = ${vt(u)} \\times ${vt(v)} = ${vt(e.n)}$`, `$d = ${skTex(e.n, A)} = ${zt(e.d)}$`, `$${etx(e)}$`],
    daten: { typ: "koordform", A, B: add(A, u), C: add(A, v), a },
  };
  const p = add(add(A, mal(2, u)), mal(-1, v)), B = add(A, u), C = add(A, v);
  if (!c) return ebeneA(w, st);
  return {
    frage: `Die Punkte $A${ptx(A)}$, $B${ptx(B)}$ und $C${ptx(C)}$ liegen in der Ebene $E: ${form}$. Bestimme $b$, $c$ und $d$. Für welches $t$ liegt auch $P(${zt(p[0])}\\,|\\,${zt(p[1])}\\,|\\,t)$ in $E$?`,
    felder: [feld, { key: "t", label: "$t$", art: "zahl", loesung: p[2] }],
    tipps: ["Mach aus den drei Punkten zwei Spannvektoren und bilde das Vektorprodukt.", "Setz A ein, um d zu finden.", "Setz P in die fertige Gleichung ein und löse nach t auf."],
    weg: [`$\\overrightarrow{AB} \\times \\overrightarrow{AC} = ${vt(e.n)}$`, `$${etx(e)}$`, `P einsetzen: $${zt(a * p[0] + b * p[1])} ${pm(c, "t")} = ${zt(e.d)}$, also $t = ${zt(p[2])}$`],
    daten: { typ: "koordform", A, B, C, a, P: [p[0], p[1]] },
  };
}

function schnitt(w: Wuerfel, st: Stufe, eA: boolean): Aufgabe {
  if (!eA) {
    const i = st === 3 ? 2 : w.ganz(0, 2), t = w.aus([2, 3, -1, -2]), r = richt(w), S = v3(w).map((x, k) => (k === i ? 0 : x)) as V3;
    if (!r[i]) return schnitt(w, st, eA);
    const e: V3 = [0, 1, 2].map(k => (k === i ? 1 : 0)) as V3, g: Gerade = { p: add(S, mal(-t, r)), r }, wi = winkelGE(r, e);
    if (st < 3) return {
      frage: `Wo durchstößt $${gtx(g)}$ die $${KOORD[i]}$-Ebene?${st === 2 ? " Unter welchem Winkel? Runde auf eine Nachkommastelle." : ""}`,
      felder: [{ key: "S", label: "$S$", art: "vektor", loesung: S }, ...(st === 2 ? [{ key: "w", label: "Winkel in Grad", art: "zahl" as const, loesung: wi, tol: 0.06 }] : [])],
      tipps: [`In der $${KOORD[i]}$-Ebene gilt $x_${i + 1} = 0$. Daraus folgt t.`, "Setz dieses t in alle drei Zeilen der Geraden ein.", ...(st === 2 ? ["Mit dem Normalenvektor der Ebene rechnet man den Sinus, nicht den Kosinus: $\\sin\\alpha = \\frac{|\\vec r \\cdot \\vec n|}{|\\vec r| \\cdot |\\vec n|}$"] : [])],
      weg: [`$${zt(g.p[i])} ${pm(r[i], "t")} = 0$, also $t = ${zt(t)}$`, `$S${ptx(S)}$`, ...(st === 2 ? [`$\\sin\\alpha = \\frac{${Math.abs(r[i])}}{\\sqrt{${skalar(r, r)}}}$, also $\\alpha \\approx ${zt(wi, 1)}^\\circ$`] : [])],
      daten: { typ: "gebene", p: g.p, r, n: e, d: 0 },
    };
    const h = w.ganz(2, 5), F: V3 = [w.ganz(-4, 4), w.ganz(-4, 4), 0], T: V3 = [F[0], F[1], h * w.ganz(1, 2)], q: V3 = [w.ohne0(-3, 3), w.ohne0(-3, 3), -h], k = T[2] / h, Sch = add(T, mal(k, q)), L = betrag(sub(Sch, F));
    return {
      frage: `Ein Mast steht im Punkt $F${ptx(F)}$, seine Spitze ist $T${ptx(T)}$. Die Sonnenstrahlen haben die Richtung $${vt(q)}$. Wo endet der Schatten der Spitze auf dem Boden ($x_1x_2$-Ebene), und wie lang ist der Schatten des Mastes? Runde auf zwei Nachkommastellen.`,
      felder: [{ key: "S", label: "Schattenpunkt", art: "vektor", loesung: Sch }, { key: "l", label: "Länge", art: "zahl", loesung: L, tol: 0.011 }],
      tipps: ["Der Sonnenstrahl durch die Mastspitze ist eine Gerade.", "Auf dem Boden ist die dritte Koordinate null.", "Der Schatten reicht vom Fuß des Mastes bis zum Schattenpunkt."],
      weg: [`$${gtx({ p: T, r: q })}$, Boden: $${T[2]} - ${h}t = 0$, also $t = ${zt(k)}$`, `Schattenpunkt $${ptx(Sch)}$`, `Länge: $${lTex(sub(Sch, F))} \\approx ${zt(L)}$`],
      daten: { typ: "schatten", F, T, v: q },
    };
  }
  const n = richt(w), S = v3(w, -3, 3), r = richt(w), t = w.aus([1, 2, -1, -2]), e: Ebene = { n, d: skalar(n, S) };
  if (st < 3) {
    if (!skalar(n, r)) return schnitt(w, st, eA);
    const g: Gerade = { p: add(S, mal(-t, r)), r }, wi = winkelGE(r, n), a = skalar(n, g.p), b = skalar(n, r);
    return {
      frage: `Bestimme den Schnittpunkt $S$ von $${gtx(g)}$ mit der Ebene $${etx(e)}$${st === 2 ? " und den Schnittwinkel auf eine Nachkommastelle" : ""}.`,
      felder: [{ key: "S", label: "$S$", art: "vektor", loesung: S }, ...(st === 2 ? [{ key: "w", label: "Winkel in Grad", art: "zahl" as const, loesung: wi, tol: 0.06 }] : [])],
      tipps: ["Setz die drei Zeilen der Geraden für die Koordinaten in die Ebenengleichung ein.", "Übrig bleibt eine Gleichung für t.", ...(st === 2 ? ["$\\sin\\alpha = \\frac{|\\vec r \\cdot \\vec n|}{|\\vec r| \\cdot |\\vec n|}$: Sinus, weil der Normalenvektor senkrecht auf der Ebene steht."] : [])],
      weg: [`Einsetzen: $${zt(a)} ${pm(b, "t")} = ${zt(e.d)}$, also $t = ${zt(t)}$`, `$S${ptx(S)}$`, ...(st === 2 ? [`$\\sin\\alpha = \\frac{${Math.abs(b)}}{\\sqrt{${skalar(r, r)}} \\cdot \\sqrt{${skalar(n, n)}}}$, also $\\alpha \\approx ${zt(wi, 1)}^\\circ$`] : [])],
      daten: { typ: "gebene", p: g.p, r, n, d: e.d },
    };
  }
  const m = nichtKollinear(w, n), f: Ebene = { n: m, d: skalar(m, S) }, s = schnittEE(e, f)!, wi = spitz(n, m);
  return {
    frage: `Die Ebenen $${etx(e)}$ und $${etx(f, "F")}$ schneiden sich in einer Geraden. Gib einen Richtungsvektor der Schnittgeraden und den Schnittwinkel der Ebenen (auf eine Nachkommastelle) an.`,
    felder: [{ key: "r", label: "Richtungsvektor", art: "vektor", loesung: s.r, richtung: true }, { key: "w", label: "Winkel in Grad", art: "zahl", loesung: wi, tol: 0.06 }],
    tipps: ["Die Schnittgerade liegt in beiden Ebenen, steht also senkrecht auf beiden Normalenvektoren.", "Der Winkel zwischen den Ebenen ist der spitze Winkel zwischen den Normalenvektoren."],
    weg: [`$${vt(n)} \\times ${vt(m)} = ${vt(s.r)}$`, `$\\cos\\alpha = \\frac{|${zt(skalar(n, m))}|}{\\sqrt{${skalar(n, n)}} \\cdot \\sqrt{${skalar(m, m)}}}$, also $\\alpha \\approx ${zt(wi, 1)}^\\circ$`],
    daten: { typ: "ebenen", n, d: e.d, m, f: f.d },
  };
}

function abstand(w: Wuerfel, st: Stufe): Aufgabe {
  const n = glatt(w, [[1, 2, 2], [2, 3, 6], [0, 3, 4], [2, 4, 4]]), l = betrag(n);
  if (st === 1) {
    const P = v3(w), k = w.ohne0(-3, 3), e: Ebene = { n, d: skalar(n, P) + k * l };
    return {
      frage: `Welchen Abstand hat $P${ptx(P)}$ von der Ebene $${etx(e)}$?`,
      felder: [{ key: "a", label: "Abstand", art: "zahl", loesung: Math.abs(k) }],
      tipps: ["Setz P in die linke Seite ein und schau, wie weit das Ergebnis von der rechten Seite weg ist.", "Teile diesen Unterschied durch die Länge des Normalenvektors."],
      weg: [`Linke Seite: $${zt(skalar(n, P))}$, Unterschied zu $${zt(e.d)}$: $${Math.abs(k) * l}$`, `$|\\vec n| = ${lTex(n)} = ${l}$`, `$d = \\frac{${Math.abs(k) * l}}{${l}} = ${Math.abs(k)}$`],
      daten: { typ: "dpe", n, d: e.d, P },
    };
  }
  if (st === 2) {
    // Lotfuß vorgeben, dann einen dazu senkrechten Vektor nehmen
    const F = v3(w, -3, 3), r = richt(w), q = richt(w), u = kreuz(r, q);
    if (null3(u) || Math.max(...u.map(Math.abs)) > 7) return abstand(w, st);
    const g: Gerade = { p: add(F, mal(-w.aus([1, 2, -1]), r)), r }, P = add(F, u);
    return {
      frage: `Bestimme den Lotfußpunkt $F$ von $P${ptx(P)}$ auf der Geraden $${gtx(g)}$ und den Abstand von $P$ zu $g$ (auf zwei Nachkommastellen).`,
      felder: [{ key: "F", label: "$F$", art: "vektor", loesung: F }, { key: "a", label: "Abstand", art: "zahl", loesung: betrag(u), tol: 0.011 }],
      tipps: ["F liegt auf g, hat also die Koordinaten der Geraden mit einem unbekannten t.", "Der Vektor von P nach F steht senkrecht auf der Richtung von g: Skalarprodukt null.", "Der Abstand ist die Länge dieses Vektors."],
      weg: [`$(\\overrightarrow{PF_t}) \\cdot \\vec r = 0$ mit $\\overrightarrow{PF_t} = ${vt(sub(g.p, P))} + t \\cdot ${vt(r)}$`, `$${zt(skalar(sub(g.p, P), r))} + ${skalar(r, r)}t = 0$, also $t = ${zt(skalar(sub(F, g.p), r) / skalar(r, r))}$ und $F${ptx(F)}$`, `$|\\overrightarrow{PF}| = \\sqrt{${skalar(u, u)}} \\approx ${zt(abstandPG(P, g))}$`],
      daten: { typ: "dpg", p: g.p, r, P },
    };
  }
  const m = glatt(w, [[1, 2, 2], [1, 1, 1], [1, 1, 0], [2, 1, 0]]), F = v3(w, -3, 3), k = w.aus([1, 2, -1, -2]), P = add(F, mal(k, m)), e: Ebene = { n: m, d: skalar(m, F) }, Q = add(F, mal(-k, m)), L = Math.abs(k) * betrag(m);
  return {
    frage: `$P${ptx(P)}$ wird an der Ebene $${etx(e)}$ gespiegelt. Bestimme den Lotfußpunkt $F$, den Bildpunkt $P'$ und den Abstand von $P$ und $P'$ (auf zwei Nachkommastellen).`,
    felder: [{ key: "F", label: "$F$", art: "vektor", loesung: lotfussE(P, e) }, { key: "Q", label: "$P'$", art: "vektor", loesung: Q }, { key: "a", label: "Abstand $PP'$", art: "zahl", loesung: 2 * L, tol: 0.011 }],
    tipps: ["Die Lotgerade geht durch P und hat den Normalenvektor als Richtung.", "Schneide sie mit der Ebene, das ist F.", "Von F aus geht man noch einmal dasselbe Stück weiter."],
    weg: [`Lotgerade: $\\vec x = ${vt(P)} + t \\cdot ${vt(m)}$, eingesetzt: $${zt(skalar(m, P))} + ${skalar(m, m)}t = ${zt(e.d)}$, also $t = ${zt(-k)}$`, `$F${ptx(F)}$`, `Mit $2t = ${zt(-2 * k)}$: $P'${ptx(Q)}$`, `$|\\overrightarrow{PP'}| = ${2 * Math.abs(k)} \\cdot \\sqrt{${skalar(m, m)}} \\approx ${zt(2 * L)}$`],
    daten: { typ: "spiegel", n: m, d: e.d, P },
  };
}

export const LEKTIONEN: Lektion[] = [
  { id: "raum", icon: "📍", titel: "Punkte im Raum", ziel: "Koordinaten im Raum, Körper im Koordinatensystem", aufgabe: raum },
  { id: "vektor", icon: "➡️", titel: "Vektoren", ziel: "Addieren, Vielfache, Länge, Vektor zwischen zwei Punkten", aufgabe: vektor },
  { id: "abhaengig", icon: "🪢", titel: "Abhängig oder nicht?", ziel: "Lineare Abhängigkeit von zwei und drei Vektoren", aufgabe: abhaengig },
  { id: "skalar", icon: "📐", titel: "Skalarprodukt", ziel: "Winkel zwischen Vektoren, senkrecht erkennen", aufgabe: skalarp },
  { id: "kreuz", icon: "✖️", titel: "Vektorprodukt", ziel: "Normalenvektor, Flächeninhalt und Volumen", aufgabe: kreuzp },
  { id: "gerade", icon: "📏", titel: "Geraden", ziel: "Parametergleichung und Punktprobe, eA: Scharen", aufgabe: gerade },
  { id: "lage", icon: "🚦", titel: "Lage zweier Geraden", ziel: "Parallel, schneiden oder windschief, Schnittpunkt und Winkel", aufgabe: lageA },
  { id: "ebene", icon: "🪟", titel: "Ebenen", ziel: "Parameterform und Koordinatenform, Punktprobe", aufgabe: ebeneA },
  { id: "schnitt", icon: "🏹", titel: "Schnitte und Winkel", ziel: "Gerade und Koordinatenebene, eA: beliebige Ebenen", aufgabe: schnitt },
  { id: "abstand", icon: "📶", titel: "Abstände", eA: true, ziel: "Kürzester Weg zu Gerade und Ebene, Spiegeln", aufgabe: abstand },
];
