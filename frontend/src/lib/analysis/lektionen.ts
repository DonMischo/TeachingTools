/** Die elf Lektionen der Analysis mit ihren Aufgaben (Lehrplan Gymnasium Thüringen 2026, 4.1). */
import { zk, zt, type Aufgabe, type Lektion, type Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { ableiten, lies, poly, polyAbl, polyStamm, polyTex, tex } from "@/lib/bausteine/oberstufe/term";

/** Koeffizienten (höchste Potenz zuerst) als lesbarer Term für `lies` */
export const pt = (k: number[]) => k.map((c, i) => `(${c})*x^${k.length - 1 - i}`).join("+");
const tx = (s: string) => tex(lies(s)!);
const dtx = (s: string) => tex(ableiten(lies(s)!).d);
const F = (k: number[]) => `f(x) = ${polyTex(k)}`;

function rate(w: Wuerfel, st: 1 | 2 | 3): Aufgabe {
  if (st === 1) {
    const k = [w.aus([1, 2, -1]), w.ganz(-3, 3), w.ganz(-4, 4)], a = w.ganz(-2, 1), b = a + w.ganz(2, 4), fa = poly(k, a), fb = poly(k, b);
    return {
      frage: `Berechne die mittlere Änderungsrate von $${F(k)}$ im Intervall $[${zt(a)};\\,${zt(b)}]$.`,
      felder: [{ key: "m", label: "mittlere Änderungsrate", art: "zahl", loesung: (fb - fa) / (b - a) }],
      tipps: ["Rechne zuerst die beiden Funktionswerte an den Rändern aus.", "Teile den Unterschied der Funktionswerte durch die Länge des Intervalls."],
      weg: [`$f(${zt(a)}) = ${zt(fa)}$ und $f(${zt(b)}) = ${zt(fb)}$`, `$\\frac{f(b)-f(a)}{b-a} = \\frac{${zt(fb)} - ${zk(fa)}}{${zt(b)} - ${zk(a)}} = ${zt((fb - fa) / (b - a))}$`],
      daten: { typ: "rate", f: pt(k), a, b },
    };
  }
  if (st === 2) {
    const a = w.ganz(1, 3), b = a + w.ganz(2, 4), c = w.aus([2, 3, 4, 5]), k = [c, w.ganz(1, 6), 0], v = (poly(k, b) - poly(k, a)) / (b - a);
    return {
      frage: `Ein Zug fährt an. Nach $t$ Sekunden hat er $s(t) = ${polyTex(k).replace(/x/g, "t")}$ Meter zurückgelegt. Wie schnell ist er im Mittel zwischen Sekunde ${a} und Sekunde ${b}? Und welche Einheit hat das Ergebnis?`,
      felder: [{ key: "v", label: "mittlere Geschwindigkeit", art: "zahl", loesung: v }, { key: "e", label: "Einheit", art: "wahl", loesung: 1, optionen: ["Meter", "Meter pro Sekunde", "Sekunden pro Meter"] }],
      tipps: ["Mittlere Geschwindigkeit ist zurückgelegter Weg geteilt durch die Zeit dafür.", "Die Einheit ist »Einheit oben geteilt durch Einheit unten«."],
      weg: [`Weg in dieser Zeit: $s(${b}) - s(${a}) = ${zt(poly(k, b))} - ${zt(poly(k, a))} = ${zt(poly(k, b) - poly(k, a))}$ m`, `Zeit: $${b - a}$ s, also $\\frac{${zt(poly(k, b) - poly(k, a))}}{${b - a}} = ${zt(v)}$ m/s`],
      daten: { typ: "rate", f: pt(k), a, b },
    };
  }
  const a = w.ganz(-3, 2), b = a + w.ganz(2, 6), p = w.ganz(-3, 3), m = a + b + p;
  return {
    frage: `Die mittlere Änderungsrate von $${F([1, p, 0])}$ im Intervall $[${zt(a)};\\,b]$ beträgt $${zt(m)}$. Bestimme $b$.`,
    felder: [{ key: "b", label: "$b$", art: "zahl", loesung: b }],
    tipps: ["Stelle den Differenzenquotienten mit der Unbekannten b auf.", `$b^2 - ${zk(a)}^2 = (b - ${zk(a)})(b + ${zk(a)})$: So lässt sich kürzen.`],
    weg: [`$\\frac{(b^2 ${p < 0 ? "-" : "+"} ${Math.abs(p)}b) - (${zt(poly([1, p, 0], a))})}{b - ${zk(a)}} = b + ${zk(a)} ${p < 0 ? "-" : "+"} ${Math.abs(p)}$`, `$b + ${zk(a + p)} = ${zt(m)}$, also $b = ${zt(b)}$`],
    daten: { typ: "rate3", f: pt([1, p, 0]), a, m },
  };
}

function ableitung(w: Wuerfel, st: 1 | 2 | 3): Aufgabe {
  if (st === 1) {
    const a = w.aus([1, 2, 3, -1, -2]), x0 = w.ohne0(-3, 3), q = (h: number) => zt(2 * a * x0 + a * h, 3);
    return {
      frage: `Für $${F([a, 0, 0])}$ wurden an der Stelle $x_0 = ${zt(x0)}$ Sekantensteigungen berechnet: für $h = 1$ ist sie $${q(1)}$, für $h = 0{,}1$ ist sie $${q(0.1)}$, für $h = 0{,}01$ ist sie $${q(0.01)}$. Wie groß ist die Tangentensteigung $f'(${zt(x0)})$?`,
      felder: [{ key: "m", label: `$f'(${zt(x0)})$`, art: "zahl", loesung: 2 * a * x0, tol: 0.001 }],
      tipps: ["Welcher Zahl nähern sich die Werte, wenn h immer kleiner wird?", "h wird nie null, aber der Grenzwert ist eine glatte Zahl."],
      weg: [`$\\frac{f(x_0+h)-f(x_0)}{h} = ${zt(2 * a * x0)} ${a < 0 ? "-" : "+"} ${Math.abs(a) === 1 ? "" : Math.abs(a)}h$`, `Für $h \\to 0$ bleibt $${zt(2 * a * x0)}$ übrig.`],
      daten: { typ: "abl", f: pt([a, 0, 0]), x: x0 },
    };
  }
  if (st === 2) {
    const k = [w.ohne0(-3, 3), w.ganz(-5, 5), w.ganz(-4, 4)], x0 = w.ganz(-3, 3), m = poly(polyAbl(k), x0);
    return {
      frage: `Welche Steigung hat der Graph von $${F(k)}$ an der Stelle $x_0 = ${zt(x0)}$?`,
      felder: [{ key: "m", label: "Steigung der Tangente", art: "zahl", loesung: m }],
      tipps: ["Die Steigung des Graphen ist der Wert der Ableitung.", "Leite zuerst ab und setze danach die Stelle ein."],
      weg: [`$f'(x) = ${polyTex(polyAbl(k))}$`, `$f'(${zt(x0)}) = ${zt(m)}$`],
      daten: { typ: "abl", f: pt(k), x: x0 },
    };
  }
  const a = w.ganz(1, 4), b = w.ganz(1, 6), t = w.ganz(2, 6), v = 2 * a * t + b;
  return {
    frage: `Ein Ball rollt einen Hang hinab: $s(t) = ${polyTex([a, b, 0]).replace(/x/g, "t")}$ ($s$ in Metern, $t$ in Sekunden). Wann ist er genau $${v}$ m/s schnell, und wie weit ist er dann gerollt?`,
    felder: [{ key: "t", label: "Zeitpunkt in s", art: "zahl", loesung: t }, { key: "s", label: "Weg in m", art: "zahl", loesung: a * t * t + b * t }],
    tipps: ["Die Momentangeschwindigkeit ist die Ableitung des Weges nach der Zeit.", "Setze die Ableitung gleich der Geschwindigkeit und löse nach t auf."],
    weg: [`$v(t) = s'(t) = ${polyTex([2 * a, b]).replace(/x/g, "t")}$`, `$${polyTex([2 * a, b]).replace(/x/g, "t")} = ${v}$, also $t = ${t}$`, `$s(${t}) = ${a * t * t + b * t}$`],
    daten: { typ: "tempo", f: pt([a, b, 0]), v },
  };
}

function graph(w: Wuerfel, st: 1 | 2 | 3): Aufgabe {
  if (st === 1) {
    const f = w.aus([
      ["An der Stelle $x_0$ ist $f'(x_0) = 0$, und $f'$ wechselt dort von $+$ nach $-$.", 0], ["An der Stelle $x_0$ ist $f'(x_0) = 0$, und $f'$ wechselt dort von $-$ nach $+$.", 1],
      ["An der Stelle $x_0$ ist $f'(x_0) = 0$, davor und danach ist $f'$ positiv.", 2], ["In einer Umgebung von $x_0$ ist $f'(x) < 0$.", 3]] as const);
    return {
      frage: `${f[0]} Was gilt für den Graphen von $f$ an dieser Stelle?`,
      felder: [{ key: "a", label: "Der Graph von $f$ hat dort …", art: "wahl", loesung: f[1], optionen: ["einen Hochpunkt", "einen Tiefpunkt", "einen Sattelpunkt", "kein Extremum, er fällt"] }],
      tipps: ["f′ positiv heißt: f steigt. f′ negativ heißt: f fällt.", "Zeichne eine kleine Skizze: erst rauf, dann runter oder umgekehrt?"],
      weg: ["$f' > 0$: der Graph steigt. $f' < 0$: er fällt.", "Aus dem Wechsel folgt, ob es oben, unten oder nur kurz flach ist."],
      daten: { typ: "vorzeichen", v: f[1] },
    };
  }
  const r = w.ganz(-4, 1), s = r + 2 * w.ganz(1, 3), a = w.aus([1, -1, 2, -2]);
  const fs = `f'(x) = ${a === 1 ? "" : a === -1 ? "-" : a}(x ${r <= 0 ? "+" : "-"} ${Math.abs(r)})(x ${s <= 0 ? "+" : "-"} ${Math.abs(s)})`.replace(/\(x \+ 0\)/g, "\\cdot x");
  if (st === 2) return {
    frage: `Von einer Funktion $f$ kennst du nur die Ableitung $${fs}$. Wie verläuft $f$ zwischen den beiden Nullstellen von $f'$? Gib auch die Nullstellen an.`,
    felder: [{ key: "r", label: "kleinere Nullstelle von $f'$", art: "zahl", loesung: r }, { key: "s", label: "größere Nullstelle von $f'$", art: "zahl", loesung: s }, { key: "m", label: "Dazwischen ist $f$ …", art: "wahl", loesung: a > 0 ? 1 : 0, optionen: ["steigend", "fallend"] }],
    tipps: ["Ein Produkt ist null, wenn ein Faktor null ist.", "Setze eine Zahl zwischen den Nullstellen in f′ ein und schau auf das Vorzeichen."],
    weg: [`Nullstellen: $x = ${zt(r)}$ und $x = ${zt(s)}$`, `Probe in der Mitte: $f'(${zt((r + s) / 2)}) = ${zt(-a * ((s - r) / 2) ** 2)}$, also ${a > 0 ? "negativ: $f$ fällt" : "positiv: $f$ steigt"}.`],
    daten: { typ: "monoton", a, r, s },
  };
  return {
    frage: `Gegeben ist $${fs}$. An welcher Stelle hat $f$ einen Hochpunkt, an welcher einen Wendepunkt?`,
    felder: [{ key: "h", label: "$x$ des Hochpunkts", art: "zahl", loesung: a > 0 ? r : s }, { key: "w", label: "$x$ des Wendepunkts", art: "zahl", loesung: (r + s) / 2 }],
    tipps: ["Beim Hochpunkt wechselt f′ von plus nach minus.", "Beim Wendepunkt hat f′ selbst ein Extremum. Wo liegt der Scheitel der Parabel f′?"],
    weg: [`$f'$ ist eine ${a > 0 ? "nach oben" : "nach unten"} geöffnete Parabel mit den Nullstellen $${zt(r)}$ und $${zt(s)}$.`, `Wechsel von $+$ nach $-$ bei $x = ${zt(a > 0 ? r : s)}$: Hochpunkt.`, `Scheitel von $f'$ genau in der Mitte bei $x = ${zt((r + s) / 2)}$: Dort ist $f$ am ${a > 0 ? "steilsten im Fallen" : "steilsten im Steigen"}, also Wendepunkt.`],
    daten: { typ: "hochwende", a, r, s },
  };
}

const termAufgabe = (f: string, was: string, tipps: string[], extra: string[] = []): Aufgabe => {
  const { d, schritte } = ableiten(lies(f)!);
  return {
    frage: `Leite ab: $f(x) = ${tx(f)}$`,
    felder: [{ key: "d", label: "$f'(x) =$", art: "term", loesung: was }],
    tipps,
    weg: [...extra, ...schritte.filter(s => s.regel !== "Summenregel").map(s => `${s.regel}: $${s.von} = ${s.zu}$`), `Zusammen: $f'(x) = ${tex(d)}$`],
    daten: { typ: "term", f },
  };
};

function regeln(w: Wuerfel, st: 1 | 2 | 3, eA: boolean): Aufgabe {
  const a = w.ohne0(-5, 5), b = w.ohne0(-6, 6), n = w.ganz(2, 5);
  if (st === 1) {
    const k = [w.ohne0(-4, 4), ...Array.from({ length: n - 1 }, () => w.ganz(-3, 3)), b];
    return termAufgabe(pt(k), pt(polyAbl(k)), ["Leite jeden Summanden einzeln ab.", "Potenzregel: Hochzahl nach vorn, dann die Hochzahl um 1 verkleinern. Eine Zahl allein fällt weg."]);
  }
  if (st === 2) {
    const [f, d] = w.aus([[`(${a})*sin(x)+(${b})*x^2`, `(${a})*cos(x)+(${2 * b})*x`], [`(${a})*x*e^x`, `(${a})*(1+x)*e^x`], [`(${a})*cos(x)+(${b})*e^x`, `(${-a})*sin(x)+(${b})*e^x`], [`x^${n}*e^x`, `(x^${n}+${n}*x^${n - 1})*e^x`], [`${Math.abs(a) + 1}*sqrt(x)+(${b})*x`, `${(Math.abs(a) + 1) / 2}/sqrt(x)+(${b})`]]);
    return termAufgabe(f, d, ["Steht x in beiden Faktoren eines Produkts? Dann brauchst du die Produktregel.", "$(u \\cdot v)' = u' \\cdot v + u \\cdot v'$, $\\;(\\sin x)' = \\cos x$, $\\;(\\cos x)' = -\\sin x$, $\\;(\\sqrt{x})' = \\frac{1}{2\\sqrt{x}}$"]);
  }
  const c = w.ganz(2, 4);
  if (!eA) {
    const [f, d] = w.aus([[`(${c}*x+(${b}))*e^x`, `(${c}*x+(${b + c}))*e^x`], [`(x^2+(${b}))*sin(x)`, `2*x*sin(x)+(x^2+(${b}))*cos(x)`], [`(x^2+(${a})*x)*e^x`, `(x^2+(${a + 2})*x+(${a}))*e^x`]]);
    return termAufgabe(f, d, ["Produktregel: Benenne zuerst u und v und leite beide einzeln ab.", "$(u \\cdot v)' = u' \\cdot v + u \\cdot v'$"]);
  }
  const [f, d] = w.aus([[`e^(${c}*x+(${b}))`, `${c}*e^(${c}*x+(${b}))`], [`(${c}*x+(${b}))^${n}`, `${n * c}*(${c}*x+(${b}))^${n - 1}`], [`sin(${c}*x^2)`, `${2 * c}*x*cos(${c}*x^2)`], [`x*e^(-${c}*x)`, `(1-${c}*x)*e^(-${c}*x)`], [`ln(x^2+${c})`, `2*x/(x^2+${c})`]]);
  return termAufgabe(f, d, ["Was ist die äußere, was die innere Funktion?", "Äußere Ableitung (innere Funktion stehen lassen) mal innere Ableitung."]);
}

function euler(w: Wuerfel, st: 1 | 2 | 3, eA: boolean): Aufgabe {
  const a = w.ganz(2, 6), b = w.ohne0(-5, 5);
  if (st === 1) return {
    frage: `Gegeben ist $f(x) = ${a}e^x ${b < 0 ? "-" : "+"} ${Math.abs(b)}x$. Berechne $f(0)$ und $f'(0)$.`,
    felder: [{ key: "y", label: "$f(0)$", art: "zahl", loesung: a }, { key: "m", label: "$f'(0)$", art: "zahl", loesung: a + b }],
    tipps: ["Hoch null ergibt immer 1.", "Die e-Funktion bleibt beim Ableiten gleich."],
    weg: [`$e^0 = 1$, also $f(0) = ${a}$`, `$f'(x) = ${a}e^x ${b < 0 ? "-" : "+"} ${Math.abs(b)}$, also $f'(0) = ${a + b}$`],
    daten: { typ: "euler", f: `${a}*e^x+(${b})*x` },
  };
  if (st === 2) {
    const c = a * w.aus([2, 3, 5, 10]);
    return {
      frage: `An welcher Stelle hat $f(x) = ${a}e^x$ die Steigung $${c}$? Runde auf zwei Nachkommastellen.`,
      felder: [{ key: "x", label: "$x$", art: "zahl", loesung: Math.log(c / a), tol: 0.011 }],
      tipps: ["Die Ableitung ist wieder dieselbe Funktion.", "Der natürliche Logarithmus macht die e-Funktion rückgängig."],
      weg: [`$f'(x) = ${a}e^x = ${c}$`, `$e^x = ${c / a}$, also $x = \\ln(${c / a}) \\approx ${zt(Math.log(c / a))}$`],
      daten: { typ: "steigung", f: `${a}*e^x`, m: c },
    };
  }
  if (!eA) {
    const p = w.aus([1, 2, 3, -1, -2]);
    return {
      frage: `Untersuche $f(x) = (x ${p < 0 ? "+" : "-"} ${Math.abs(p)}) \\cdot e^x$. An welcher Stelle liegt das Extremum, und welche Art hat es?`,
      felder: [{ key: "x", label: "$x$ der Extremstelle", art: "zahl", loesung: p - 1 }, { key: "a", label: "Art", art: "wahl", loesung: 1, optionen: ["Hochpunkt", "Tiefpunkt"] }],
      tipps: ["Leite mit der Produktregel ab und klammere die e-Funktion aus.", "Die e-Funktion ist nie null. Also entscheidet nur die Klammer."],
      weg: [`$f'(x) = (x ${1 - p < 0 ? "-" : "+"} ${Math.abs(1 - p)}) \\cdot e^x$`, `$e^x > 0$, also $x = ${zt(p - 1)}$`, "$f'$ wechselt dort von $-$ nach $+$: Tiefpunkt."],
      daten: { typ: "extrem", f: `(x-(${p}))*e^x` },
    };
  }
  const x0 = w.aus([1, 2, 4, 5]);
  return {
    frage: `Gegeben ist $f(x) = ${a}\\ln(x)$. Berechne $f'(${x0})$. Für welches $x$ ist $f(x) = ${a}$? Runde auf zwei Nachkommastellen.`,
    felder: [{ key: "m", label: `$f'(${x0})$`, art: "zahl", loesung: a / x0 }, { key: "x", label: "$x$", art: "zahl", loesung: Math.E, tol: 0.011 }],
    tipps: ["Die Ableitung von ln(x) ist 1 geteilt durch x.", "ln ist die Umkehrfunktion der e-Funktion."],
    weg: [`$f'(x) = \\frac{${a}}{x}$, also $f'(${x0}) = ${zt(a / x0)}$`, `$${a}\\ln(x) = ${a}$, also $\\ln(x) = 1$ und $x = e \\approx 2{,}72$`],
    daten: { typ: "ln", a, x: x0 },
  };
}

function kurve(w: Wuerfel, st: 1 | 2 | 3, eA: boolean): Aufgabe {
  if (st === 1) {
    const a = w.aus([1, -1, 2, -2]), x0 = w.ganz(-3, 3), y0 = w.ganz(-5, 5), k = [a, -2 * a * x0, a * x0 * x0 + y0];
    return {
      frage: `Bestimme den Extrempunkt von $${F(k)}$ und seine Art mithilfe der Ableitung.`,
      felder: [{ key: "p", label: "Extrempunkt $(x\\,|\\,y)$", art: "vektor", loesung: [x0, y0] }, { key: "a", label: "Art", art: "wahl", loesung: a > 0 ? 1 : 0, optionen: ["Hochpunkt", "Tiefpunkt"] }],
      tipps: ["Notwendig: Die erste Ableitung ist null.", "Die zweite Ableitung verrät die Art: negativ heißt Hochpunkt, positiv heißt Tiefpunkt."],
      weg: [`$f'(x) = ${polyTex(polyAbl(k))} = 0$, also $x = ${zt(x0)}$`, `$f''(${zt(x0)}) = ${2 * a} ${a > 0 ? "> 0" : "< 0"}$: ${a > 0 ? "Tiefpunkt" : "Hochpunkt"}`, `$f(${zt(x0)}) = ${zt(y0)}$`],
      daten: { typ: "extrempunkt", f: pt(k) },
    };
  }
  if (st === 2) {
    const r = w.ganz(-3, 0), s = r + 2 * w.ganz(1, 2), c = w.ganz(-3, 3), k = [1, -1.5 * (r + s), 3 * r * s, c];
    return {
      frage: `Untersuche $${F(k)}$: Hochpunkt, Tiefpunkt und Wendestelle.`,
      felder: [{ key: "h", label: "Hochpunkt $(x\\,|\\,y)$", art: "vektor", loesung: [r, poly(k, r)] }, { key: "t", label: "Tiefpunkt $(x\\,|\\,y)$", art: "vektor", loesung: [s, poly(k, s)] }, { key: "w", label: "Wendestelle $x$", art: "zahl", loesung: (r + s) / 2 }],
      tipps: ["Setze f′ null. Das ist eine quadratische Gleichung.", "Setze die Stellen in f″ ein, um die Art zu bestimmen. Für die Wendestelle setzt du f″ null."],
      weg: [`$f'(x) = ${polyTex(polyAbl(k))} = 0$, also $x_1 = ${zt(r)}$, $x_2 = ${zt(s)}$`, `$f''(x) = ${polyTex(polyAbl(polyAbl(k)))}$: $f''(${zt(r)}) = ${zt(6 * r - 3 * (r + s))} < 0$ (Hochpunkt), $f''(${zt(s)}) = ${zt(6 * s - 3 * (r + s))} > 0$ (Tiefpunkt)`, `$f(${zt(r)}) = ${zt(poly(k, r))}$, $f(${zt(s)}) = ${zt(poly(k, s))}$`, `$f''(x) = 0$ bei $x = ${zt((r + s) / 2)}$, und $f'''(x) = 6 \\neq 0$`],
      daten: { typ: "hoch-tief-wende", f: pt(k) },
    };
  }
  const c = w.ganz(1, 6);
  if (eA) return {
    frage: `Gegeben ist die Schar $f_k(x) = x^2 - 2kx + ${c}$. Alle Tiefpunkte liegen auf einer Kurve. Gib ihre Gleichung $y = \\dots$ in Abhängigkeit von $x$ an (Ortskurve).`,
    felder: [{ key: "o", label: "$y =$", art: "term", loesung: `${c}-x^2` }],
    tipps: ["Bestimme zuerst den Tiefpunkt in Abhängigkeit von k.", "Löse die x-Koordinate nach k auf und setze das in die y-Koordinate ein."],
    weg: ["$f_k'(x) = 2x - 2k = 0$, also $x = k$", `$f_k(k) = k^2 - 2k^2 + ${c} = ${c} - k^2$, Tiefpunkt $(k\\,|\\,${c} - k^2)$`, `$k = x$ einsetzen: $y = ${c} - x^2$`],
    daten: { typ: "ortskurve", c },
  };
  const k = w.ganz(1, 4), a = w.ganz(1, 2);
  return {
    frage: `Gegeben ist $f_k(x) = ${a === 1 ? "" : a}x^3 - 3kx$ mit $k > 0$. Für welchen Wert von $k$ liegt der Tiefpunkt bei $x = ${k}$?`,
    felder: [{ key: "k", label: "$k$", art: "zahl", loesung: a * k * k }],
    tipps: ["Behandle k beim Ableiten wie eine Zahl.", "Setze die Stelle in die Gleichung f′(x) = 0 ein und löse nach k auf."],
    weg: [`$f_k'(x) = ${3 * a}x^2 - 3k$`, `$${3 * a} \\cdot ${k}^2 - 3k = 0$, also $k = ${a * k * k}$`, `$f_k''(${k}) = ${6 * a * k} > 0$: wirklich ein Tiefpunkt`],
    daten: { typ: "parameter", a, x: k },
  };
}

function anwenden(w: Wuerfel, st: 1 | 2 | 3, eA: boolean): Aufgabe {
  if (st === 1) {
    const k = [w.aus([1, -1, 2]), w.ganz(-3, 3), w.ganz(-3, 3)], x0 = w.ganz(-2, 3), m = poly(polyAbl(k), x0), y0 = poly(k, x0), normale = eA && m !== 0 && w.zufall() < 0.5;
    const mm = normale ? -1 / m : m, n = y0 - mm * x0;
    return {
      frage: `Bestimme die Gleichung der ${normale ? "Normalen" : "Tangente"} an den Graphen von $${F(k)}$ an der Stelle $x_0 = ${zt(x0)}$ in der Form $y = mx + n$.`,
      felder: [{ key: "m", label: "$m$", art: "zahl", loesung: mm }, { key: "n", label: "$n$", art: "zahl", loesung: n }],
      tipps: [normale ? "Die Normale steht senkrecht auf der Tangente: Ihre Steigung ist der negative Kehrwert." : "Die Steigung der Tangente ist f′ an dieser Stelle.", "Setze den Berührpunkt in y = mx + n ein, um n zu finden."],
      weg: [`Berührpunkt: $(${zt(x0)}\\,|\\,${zt(y0)})$`, `$f'(x) = ${polyTex(polyAbl(k))}$, $f'(${zt(x0)}) = ${zt(m)}$${normale ? `, also $m = -\\frac{1}{${zt(m)}} = ${zt(mm, 3)}$` : ""}`, `$n = ${zt(y0)} - ${zk(mm, 3)} \\cdot ${zk(x0)} = ${zt(n, 3)}$`],
      daten: { typ: normale ? "normale" : "tangente", f: pt(k), x: x0 },
    };
  }
  if (st === 2) {
    const x = w.ganz(4, 15), L = 4 * x;
    return {
      frage: `An einer langen Hauswand wird mit $${L}$ m Zaun ein rechteckiges Beet abgegrenzt. An der Wand braucht man keinen Zaun. Welche Maße geben die größte Fläche?`,
      felder: [{ key: "x", label: "Seite senkrecht zur Wand in m", art: "zahl", loesung: x }, { key: "y", label: "Seite parallel zur Wand in m", art: "zahl", loesung: 2 * x }, { key: "A", label: "größte Fläche in m²", art: "zahl", loesung: 2 * x * x }],
      tipps: ["Der Zaun reicht für zweimal die eine und einmal die andere Seite. Das ist die Nebenbedingung.", "Setze die Nebenbedingung in die Fläche ein. Dann hängt sie nur noch von einer Größe ab."],
      weg: [`Hauptbedingung: $A = x \\cdot y$, Nebenbedingung: $2x + y = ${L}$`, `Zielfunktion: $A(x) = x(${L} - 2x) = ${L}x - 2x^2$ für $0 < x < ${L / 2}$`, `$A'(x) = ${L} - 4x = 0$, also $x = ${x}$, $y = ${2 * x}$`, `$A''(x) = -4 < 0$ und an den Rändern ist $A = 0$: Maximum mit $A = ${2 * x * x}$ m²`],
      daten: { typ: "zaun", L },
    };
  }
  const k = w.aus([1, 2]), m = w.aus([1, 2, -1]), h = 2 * m * k ** 3;
  return {
    frage: `Gesucht ist eine ganzrationale Funktion dritten Grades. Ihr Graph ist punktsymmetrisch zum Ursprung und hat im Punkt $(${k}\\,|\\,${zt(h)})$ einen Extrempunkt. Gib $f(x)$ an.`,
    felder: [{ key: "f", label: "$f(x) =$", art: "term", loesung: pt([-m, 0, 3 * m * k * k, 0]) }],
    tipps: ["Punktsymmetrisch zum Ursprung: Es kommen nur ungerade Hochzahlen vor.", `Zwei Bedingungen: $f(${k}) = ${zt(h)}$ und $f'(${k}) = 0$.`],
    weg: ["Ansatz: $f(x) = ax^3 + bx$, $f'(x) = 3ax^2 + b$", `$f'(${k}) = 0$: $b = ${-3 * k * k}a$`, `$f(${k}) = ${zt(h)}$: $${k ** 3}a ${-3 * k ** 3}a = ${zt(h)}$, also $a = ${-m}$ und $b = ${3 * m * k * k}$`],
    daten: { typ: "steckbrief", k, h },
  };
}

function integral(w: Wuerfel, st: 1 | 2 | 3): Aufgabe {
  if (st === 1) {
    const m = w.ganz(1, 3), n = w.ganz(1, 4), b = w.ganz(2, 5), I = (m * b * b) / 2 + n * b;
    return {
      frage: `Bestimme $\\int_0^{${b}} (${polyTex([m, n])})\\,dx$ ohne Stammfunktion, nur mit der Fläche unter der Geraden.`,
      felder: [{ key: "I", label: "Integral", art: "zahl", loesung: I }],
      tipps: ["Skizziere die Gerade. Die Fläche ist ein Trapez.", "Trapez: Mittelwert der beiden Höhen mal Breite."],
      weg: [`Höhen: $f(0) = ${n}$ und $f(${b}) = ${m * b + n}$`, `$\\frac{${n} + ${m * b + n}}{2} \\cdot ${b} = ${zt(I)}$`],
      daten: { typ: "integral", f: pt([m, n]), a: 0, b },
    };
  }
  if (st === 2) {
    const c = w.ganz(1, 4), b = c + w.ganz(1, 5), bil = (b * b) / 2 - c * b, fl = (c * c) / 2 + ((b - c) ** 2) / 2;
    return {
      frage: `Gegeben ist $f(x) = x - ${c}$ auf $[0;\\,${b}]$. Wie groß ist das Integral, und wie groß ist der Inhalt der gesamten Fläche zwischen Graph und $x$-Achse?`,
      felder: [{ key: "I", label: `$\\int_0^{${b}} f(x)\\,dx$`, art: "zahl", loesung: bil }, { key: "A", label: "Flächeninhalt", art: "zahl", loesung: fl }],
      tipps: ["Unter der x-Achse zählt das Integral negativ, ein Flächeninhalt ist nie negativ.", `Die Nullstelle $x = ${c}$ teilt die Fläche in zwei Dreiecke.`],
      weg: [`Dreieck unter der Achse: $\\frac{${c} \\cdot ${c}}{2} = ${zt((c * c) / 2)}$, darüber: $\\frac{${b - c} \\cdot ${b - c}}{2} = ${zt(((b - c) ** 2) / 2)}$`, `Integral: $${zt(((b - c) ** 2) / 2)} - ${zt((c * c) / 2)} = ${zt(bil)}$`, `Fläche: $${zt(((b - c) ** 2) / 2)} + ${zt((c * c) / 2)} = ${zt(fl)}$`],
      daten: { typ: "bilanz", f: `x-${c}`, a: 0, b },
    };
  }
  const k = w.ganz(1, 4), b = w.ganz(2, 6);
  return {
    frage: `Für welches $b > 0$ ist $\\int_0^b ${2 * k}x\\,dx = ${k * b * b}$?`,
    felder: [{ key: "b", label: "$b$", art: "zahl", loesung: b }],
    tipps: ["Die Fläche unter der Ursprungsgeraden ist ein Dreieck mit Breite b.", `Die Höhe am Ende ist $${2 * k}b$.`],
    weg: [`$\\int_0^b ${2 * k}x\\,dx = \\frac{b \\cdot ${2 * k}b}{2} = ${k === 1 ? "" : k}b^2$`, `$${k === 1 ? "" : k}b^2 = ${k * b * b}$, also $b = ${b}$`],
    daten: { typ: "grenze", f: `${2 * k}*x`, I: k * b * b },
  };
}

function hauptsatz(w: Wuerfel, st: 1 | 2 | 3, eA: boolean): Aufgabe {
  if (st === 1) {
    const g = w.ganz(2, 3), k = [w.ohne0(-3, 3) * (g + 1), ...Array.from({ length: g - 1 }, (_, i) => w.ganz(-3, 3) * (g - i)), w.ganz(-5, 5)], S = polyStamm(k);
    return {
      frage: `Gib eine Stammfunktion von $${F(k)}$ an.`,
      felder: [{ key: "F", label: "$F(x) =$", art: "term", loesung: pt(S), stamm: true }],
      tipps: ["Rückwärts ableiten: Hochzahl um 1 vergrößern, dann durch die neue Hochzahl teilen.", "Mach die Probe: Leite dein F ab. Kommt f heraus?"],
      weg: [`$F(x) = ${polyTex(S)}$`, "Probe: $F'(x) = f(x)$. Jede Konstante $+C$ ist auch richtig."],
      daten: { typ: "stamm", f: pt(k) },
    };
  }
  if (st === 2) {
    const k = [3 * w.ohne0(-2, 2), 2 * w.ganz(-3, 3), w.ganz(-4, 4)], S = polyStamm(k), a = w.ganz(-2, 1), b = a + w.ganz(1, 3), I = poly(S, b) - poly(S, a);
    return {
      frage: `Berechne mit dem Hauptsatz: $\\int_{${zt(a)}}^{${zt(b)}} \\left(${polyTex(k)}\\right) dx$`,
      felder: [{ key: "I", label: "Integral", art: "zahl", loesung: I }],
      tipps: ["Suche zuerst eine Stammfunktion F.", "Obere Grenze minus untere Grenze: F(b) − F(a)."],
      weg: [`$F(x) = ${polyTex(S)}$`, `$F(${zt(b)}) - F(${zt(a)}) = ${zt(poly(S, b))} - ${zk(poly(S, a))} = ${zt(I)}$`],
      daten: { typ: "integral", f: pt(k), a, b },
    };
  }
  if (!eA) {
    const c = w.ganz(1, 6), a = w.ohne0(-4, 4), b = 2 * w.ohne0(-3, 3);
    return {
      frage: `Gesucht ist die Stammfunktion $F$ von $f(x) = ${tx(`(${a})*e^x+(${b})*x`)}$ mit $F(0) = ${c}$.`,
      felder: [{ key: "F", label: "$F(x) =$", art: "term", loesung: `(${a})*e^x+(${b / 2})*x^2+(${c - a})` }],
      tipps: ["Schreibe erst F(x) mit einer unbekannten Konstanten C.", "Setze x = 0 ein. Denk daran: e hoch 0 ist 1."],
      weg: [`$F(x) = ${tx(`(${a})*e^x+(${b / 2})*x^2`)} + C$`, `$F(0) = ${a} + C = ${c}$, also $C = ${c - a}$`],
      daten: { typ: "stammC", f: `(${a})*e^x+(${b})*x`, c },
    };
  }
  const c = w.ganz(2, 5), d = w.ganz(1, 5), n = w.ganz(2, 4);
  const [f, S] = w.aus([[`e^(${c}*x+${d})`, `1/${c}*e^(${c}*x+${d})`], [`(${c}*x+${d})^${n}`, `1/${c * (n + 1)}*(${c}*x+${d})^${n + 1}`], [`sin(${c}*x)`, `-1/${c}*cos(${c}*x)`], [`${c}/x`, `${c}*ln(x)`]]);
  return {
    frage: `Gib eine Stammfunktion an: $f(x) = ${tx(f)}$${f.endsWith("/x") ? " für $x > 0$" : ""}`,
    felder: [{ key: "F", label: "$F(x) =$", art: "term", loesung: S, stamm: true }],
    tipps: ["Welche Funktion ergibt beim Ableiten fast das Gesuchte?", "Bei einer linearen inneren Funktion teilst du durch deren Steigung."],
    weg: [`$F(x) = ${tx(S)}$`, `Probe: $F'(x) = ${dtx(S)}$`],
    daten: { typ: "stamm", f },
  };
}

function flaeche(w: Wuerfel, st: 1 | 2 | 3): Aufgabe {
  if (st === 1) {
    const k = w.ganz(1, 4);
    return {
      frage: `Der Graph von $${F([-1, 0, k * k])}$ schließt mit der $x$-Achse eine Fläche ein. Berechne ihren Inhalt.`,
      felder: [{ key: "A", label: "Flächeninhalt", art: "zahl", loesung: (4 / 3) * k ** 3, tol: 0.011 }],
      tipps: ["Die Nullstellen sind die Grenzen.", "Achte beim Einsetzen der negativen Grenze auf die Vorzeichen."],
      weg: [`Nullstellen: $x = -${k}$ und $x = ${k}$`, `$F(x) = -\\frac{1}{3}x^3 + ${k * k}x$`, `$F(${k}) - F(-${k}) = ${zt((2 / 3) * k ** 3)} - (${zt((-2 / 3) * k ** 3)}) = ${zt((4 / 3) * k ** 3)}$`],
      daten: { typ: "zwischen", f: pt([-1, 0, k * k]), g: "0", r: -k, s: k },
    };
  }
  if (st === 2) {
    const r = w.ganz(-3, 1), s = r + w.ganz(2, 4), m = w.ganz(-2, 2), n = w.ganz(-2, 3), k = [1, m - r - s, r * s + n], A = (s - r) ** 3 / 6;
    return {
      frage: `Welchen Inhalt hat die Fläche, die die Graphen von $${F(k)}$ und $g(x) = ${polyTex([m, n])}$ einschließen?`,
      felder: [{ key: "a", label: "linke Schnittstelle", art: "zahl", loesung: r }, { key: "b", label: "rechte Schnittstelle", art: "zahl", loesung: s }, { key: "A", label: "Flächeninhalt", art: "zahl", loesung: A, tol: 0.011 }],
      tipps: ["Die Grenzen sind die Schnittstellen: Setze f und g gleich.", "Integriere die Differenz »obere minus untere Funktion«."],
      weg: [`$f(x) = g(x)$: $${polyTex([1, -r - s, r * s])} = 0$, also $x_1 = ${zt(r)}$, $x_2 = ${zt(s)}$`, `Zwischen den Schnittstellen liegt $g$ oben: $\\int_{${zt(r)}}^{${zt(s)}} (g(x) - f(x))\\,dx = \\int_{${zt(r)}}^{${zt(s)}} \\left(${polyTex([-1, r + s, -r * s])}\\right) dx$`, `$A = ${zt(A)}$`],
      daten: { typ: "zwischen", f: pt(k), g: pt([m, n]), r, s },
    };
  }
  const tm = w.ganz(2, 5), a = 2 * w.ganz(1, 3), T = tm + w.ganz(1, 3), V0 = 10 * w.ganz(2, 9), V = V0 + a * tm * T - (a / 2) * T * T;
  return {
    frage: `In einem Speicher sind $${V0}$ m³ Wasser. Es fließt mit der Rate $r(t) = ${a * tm} - ${a}t$ zu (in m³ pro Stunde; negativ heißt Abfluss). Wie viel Wasser ist nach $${T}$ Stunden im Speicher, und wann ist er am vollsten?`,
    felder: [{ key: "V", label: `Bestand nach ${T} h in m³`, art: "zahl", loesung: V }, { key: "t", label: "am vollsten nach … h", art: "zahl", loesung: tm }],
    tipps: ["Neuer Bestand = alter Bestand + Integral der Änderungsrate.", "Am vollsten ist er, wenn aus Zufluss gerade Abfluss wird."],
    weg: [`$\\int_0^{${T}} (${a * tm} - ${a}t)\\,dt = ${a * tm} \\cdot ${T} - ${a / 2} \\cdot ${T}^2 = ${zt(V - V0)}$`, `$V(${T}) = ${V0} + ${zk(V - V0)} = ${zt(V)}$`, `$r(t) = 0$ bei $t = ${tm}$, davor Zufluss, danach Abfluss`],
    daten: { typ: "bestand", f: `${a * tm}-${a}*x`, V0, T },
  };
}

function rotation(w: Wuerfel, st: 1 | 2 | 3): Aufgabe {
  const b = w.ganz(2, 4), a = w.ganz(1, 3);
  const [f, q, s] = st === 1 ? [a === 1 ? "sqrt(x)" : `${a}*sqrt(x)`, [a * a, 0], "Das Quadrat macht die Wurzel weg."] as const
    : st === 2 ? [`1/${a + 1}*x+${a}`, [1 / (a + 1) ** 2, (2 * a) / (a + 1), a * a], "Beim Quadrieren hilft die erste binomische Formel."] as const
    : [`x^2+${a}`, [1, 0, 2 * a, 0, a * a], "Beim Quadrieren hilft die erste binomische Formel."] as const;
  const S = polyStamm([...q]), V = poly(S, b);
  return {
    frage: `Der Graph von $f(x) = ${tx(f)}$ rotiert über $[0;\\,${b}]$ um die $x$-Achse. Welches Volumen hat der Körper? Runde auf zwei Nachkommastellen.`,
    felder: [{ key: "V", label: "Volumen", art: "zahl", loesung: Math.PI * V, tol: 0.02 }],
    tipps: ["Jede Scheibe ist ein Kreis mit Radius f(x). Welche Fläche hat er?", `$V = \\pi \\int_0^{${b}} (f(x))^2\\,dx$. ${s}`],
    weg: [`$(f(x))^2 = ${polyTex([...q])}$`, `$\\int_0^{${b}} (f(x))^2\\,dx = ${zt(V, 4)}$`, `$V = \\pi \\cdot ${zt(V, 4)} \\approx ${zt(Math.PI * V)}$`],
    daten: { typ: "rotation", f, b },
  };
}

export const LEKTIONEN: Lektion[] = [
  { id: "rate", icon: "🚗", titel: "Änderungsrate", ziel: "Differenzenquotient als mittlere Änderungsrate und Steigung der Sekante", aufgabe: rate },
  { id: "ableitung", icon: "📐", titel: "Ableitung", ziel: "Grenzwert, lokale Änderungsrate, Steigung der Tangente", aufgabe: ableitung },
  { id: "graph", icon: "〰️", titel: "f und f′", ziel: "Vom Funktionsgraphen zum Ableitungsgraphen und zurück", aufgabe: graph },
  { id: "regeln", icon: "🧩", titel: "Ableitungsregeln", ziel: "Potenz-, Faktor-, Summen- und Produktregel, eA: Kettenregel und ln", aufgabe: regeln },
  { id: "euler", icon: "🧬", titel: "Die Zahl e", ziel: "Eine Funktion, die ihre eigene Ableitung ist, eA: ln als Umkehrung", aufgabe: euler },
  { id: "kurve", icon: "⛰️", titel: "Extrem- und Wendepunkte", ziel: "Kurven untersuchen, Einfluss eines Parameters, eA: Scharen", aufgabe: kurve },
  { id: "anwenden", icon: "📦", titel: "Anwenden", ziel: "Tangenten, Extremwertaufgaben, Funktionen aus Eigenschaften, eA: Normalen", aufgabe: anwenden },
  { id: "integral", icon: "📊", titel: "Integral", ziel: "Das bestimmte Integral als Summe und als Flächenbilanz", aufgabe: integral },
  { id: "hauptsatz", icon: "🔗", titel: "Hauptsatz", ziel: "Stammfunktionen, Zusammenhang von Ableiten und Integrieren", aufgabe: hauptsatz },
  { id: "flaeche", icon: "🏞️", titel: "Flächen und Bestand", ziel: "Eingeschlossene Flächen, Bestand aus Änderungsrate und Anfangswert", aufgabe: flaeche },
  { id: "rotation", icon: "🏺", titel: "Rotationskörper", eA: true, ziel: "Volumen von Körpern, die um die x-Achse rotieren", aufgabe: rotation },
];
