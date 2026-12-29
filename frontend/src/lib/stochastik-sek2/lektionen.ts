/** Die neun Lektionen der Stochastik mit ihren Aufgaben (Lehrplan Gymnasium Thüringen 2026, 4.3). */
import { zt, type Aufgabe, type Lektion, type Stufe, type Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { binom, konfidenz, mu, phi, pmf, prognose, quantil, SICHER, sigma, zwischen } from "./verteilung";

/** Wahrscheinlichkeiten auf drei Nachkommastellen */
const TOL = 0.0006, R3 = "Runde auf drei Nachkommastellen.";
const bi = (n: number | string, k: number | string) => `\\binom{${n}}{${k}}`;
const SITUATIONEN = [
  { n: "Körbe", satz: (n: number, p: string) => `Eine Basketballspielerin trifft jeden Freiwurf mit der Wahrscheinlichkeit ${p}. Sie wirft ${n}-mal.` },
  { n: "Keimlinge", satz: (n: number, p: string) => `Eine Bohnensorte keimt mit der Wahrscheinlichkeit ${p}. ${n} Bohnen werden gesät.` },
  { n: "defekte Lampen", satz: (n: number, p: string) => `Aus einer sehr großen Lieferung ist jede Lampe mit der Wahrscheinlichkeit ${p} defekt. ${n} Lampen werden geprüft.` },
  { n: "Personen mit Brille", satz: (n: number, p: string) => `In einer Großstadt trägt eine zufällig gewählte Person mit der Wahrscheinlichkeit ${p} eine Brille. ${n} Personen werden befragt.` },
];

/** [Beschreibung, ist eine Bernoulli-Kette, Begründung (Nummer in GRUENDE)] */
const GRUENDE = ["Alle drei Bedingungen sind erfüllt", "Es gibt mehr als zwei Ausgänge, die gezählt werden", "Die Wahrscheinlichkeit bleibt nicht gleich", "Die Anzahl der Versuche steht nicht fest"];
const KETTEN: [string, number][] = [
  ["Ein Würfel wird 12-mal geworfen. Gezählt wird, wie oft die Sechs fällt.", 0], ["Eine Münze wird 20-mal geworfen. Gezählt wird »Kopf«.", 0], ["Ein Glücksrad mit einem roten Viertel wird 8-mal gedreht. Gezählt wird »rot«.", 0], ["Aus einer Urne mit 4 roten und 6 blauen Kugeln wird 5-mal gezogen, jede Kugel kommt zurück. Gezählt wird »rot«.", 0],
  ["Ein Würfel wird 12-mal geworfen. Notiert wird jedes Mal die Augenzahl.", 1], ["An einer Kreuzung wird bei 30 Autos notiert, ob sie links, rechts oder geradeaus fahren.", 1],
  ["Aus einer Urne mit 4 roten und 6 blauen Kugeln wird 5-mal gezogen, ohne Zurücklegen. Gezählt wird »rot«.", 2], ["Aus einem Skatspiel werden 10 Karten ausgeteilt. Gezählt werden die Asse.", 2], ["Jemand übt 50 Freiwürfe und trifft dabei von Mal zu Mal besser. Gezählt werden die Treffer.", 2],
  ["Eine Münze wird so lange geworfen, bis zum ersten Mal »Kopf« fällt. Gezählt werden die Würfe.", 3], ["Man dreht ein Glücksrad, bis man dreimal gewonnen hat, und zählt die Runden.", 3],
];

function bernoulli(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const g = w.ganz(0, 3), [text] = w.aus(KETTEN.filter(k => k[1] === g));
    return {
      frage: `${text} Ist das eine Bernoulli-Kette? Wähl die passende Begründung.`,
      felder: [{ key: "g", label: "Begründung", art: "wahl", loesung: g, optionen: [`Ja: ${GRUENDE[0]}`, ...GRUENDE.slice(1).map(x => `Nein: ${x}`)] }],
      tipps: ["Prüfe der Reihe nach: Steht fest, wie oft es passiert? Gibt es nur Treffer und Niete?", "Bleibt die Trefferwahrscheinlichkeit bei jedem Versuch gleich, egal was vorher war?"],
      weg: ["Eine Bernoulli-Kette hat eine feste Zahl von Versuchen, nur zwei Ausgänge und immer dieselbe Trefferwahrscheinlichkeit.", `${GRUENDE[g]}.`],
      daten: { typ: "kette", text, g },
    };
  }
  const s = w.aus(SITUATIONEN), p = w.aus([0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8]);
  if (st === 2) {
    const a = w.ganz(1, 3), b = w.ganz(1, 2), n = a + b;
    return {
      frage: `${s.satz(n, zt(p).replace("{,}", ","))} Wie wahrscheinlich ist genau diese Reihenfolge: erst ${a === 1 ? "ein Treffer" : `${a} Treffer`}, danach ${b === 1 ? "eine Niete" : `${b} Nieten`}? Runde auf vier Nachkommastellen.`,
      felder: [{ key: "P", label: "Wahrscheinlichkeit", art: "zahl", loesung: p ** a * (1 - p) ** b, tol: 0.00006 }],
      tipps: ["Das ist ein einziger Pfad im Baumdiagramm. Entlang des Pfades wird multipliziert.", "Eine Niete hat die Wahrscheinlichkeit 1 − p."],
      weg: [`$${zt(p)}^{${a}} \\cdot ${zt(1 - p)}^{${b}} \\approx ${zt(p ** a * (1 - p) ** b, 4)}$`],
      daten: { typ: "pfad", p, a, b },
    };
  }
  const n = w.ganz(3, 10), P = 1 - (1 - p) ** n;
  return {
    frage: `${s.satz(n, zt(p).replace("{,}", ","))} Wie wahrscheinlich ist mindestens ein Treffer? ${R3}`,
    felder: [{ key: "P", label: "Wahrscheinlichkeit", art: "zahl", loesung: P, tol: TOL }],
    tipps: ["Mindestens einer: Was wäre das Gegenteil?", "Das Gegenteil ist »kein einziger Treffer«, also nur Nieten."],
    weg: [`$P(X \\ge 1) = 1 - P(X = 0) = 1 - ${zt(1 - p)}^{${n}}$`, `$\\approx ${zt(P, 3)}$`],
    daten: { typ: "mindestens", n, p },
  };
}

function wege(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const n = w.ganz(4, 9), k = w.ganz(2, n - 2);
    return {
      frage: `Berechne $${bi(n, k)}$.`,
      felder: [{ key: "b", label: "Ergebnis", art: "zahl", loesung: binom(n, k) }],
      tipps: ["Oben stehen k Faktoren, von n abwärts. Unten steht k Fakultät.", "Alternativ: Lies die Zahl im Pascalschen Dreieck in Zeile n ab. Gezählt wird ab 0."],
      weg: [`$${bi(n, k)} = \\frac{${Array.from({ length: k }, (_, i) => n - i).join(" \\cdot ")}}{${Array.from({ length: k }, (_, i) => k - i).join(" \\cdot ")}} = ${binom(n, k)}$`],
      daten: { typ: "binom", n, k },
    };
  }
  if (st === 2) {
    const [n, k, text] = w.aus([
      (([n, k]) => [n, k, `Aus ${n} Personen werden ${k} für ein Team ausgelost. Wie viele verschiedene Teams sind möglich?`]) as (x: number[]) => [number, number, string],
      (([n, k]) => [n, k, `Bei ${n} Freiwürfen gab es genau ${k} Treffer. Wie viele Reihenfolgen von Treffern und Nieten sind möglich?`]) as (x: number[]) => [number, number, string],
      (([n, k]) => [n, k, `Ein Quiz hat ${n} Fragen, man sucht sich ${k} davon aus. Wie viele Möglichkeiten gibt es?`]) as (x: number[]) => [number, number, string],
    ])([w.ganz(6, 12), w.ganz(2, 4)]);
    return {
      frage: text, felder: [{ key: "b", label: "Anzahl", art: "zahl", loesung: binom(n, k) }],
      tipps: ["Es zählt nur, welche Plätze dabei sind, nicht in welcher Reihenfolge sie gewählt wurden.", `Das ist »${k} aus ${n}«.`],
      weg: [`$${bi(n, k)} = ${binom(n, k)}$`], daten: { typ: "binom", n, k },
    };
  }
  const n = w.ganz(5, 16);
  return {
    frage: `Auf einer Feier stößt jeder mit jedem genau einmal an. Es klingt $${binom(n, 2)}$-mal. Wie viele Personen sind da?`,
    felder: [{ key: "n", label: "Personen", art: "zahl", loesung: n }],
    tipps: ["Jedes Anstoßen ist eine Auswahl von 2 aus n.", "$\\binom{n}{2} = \\frac{n(n-1)}{2}$. Das gibt eine quadratische Gleichung, oder du probierst."],
    weg: [`$\\frac{n(n-1)}{2} = ${binom(n, 2)}$, also $n(n-1) = ${n * (n - 1)}$`, `$n = ${n}$, denn $${n} \\cdot ${n - 1} = ${n * (n - 1)}$. Die zweite Lösung ist negativ.`],
    daten: { typ: "anstossen", s: binom(n, 2) },
  };
}

function formel(w: Wuerfel, st: Stufe): Aufgabe {
  const s = w.aus(SITUATIONEN);
  if (st === 1) {
    const n = w.ganz(4, 10), p = w.aus([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7]), k = Math.max(1, Math.min(n - 1, Math.round(n * p) + w.ganz(-1, 1))), P = pmf(n, p, k);
    return {
      frage: `${s.satz(n, zt(p).replace("{,}", ","))} Wie wahrscheinlich sind genau ${k} ${s.n}? ${R3}`,
      felder: [{ key: "P", label: `$P(X = ${k})$`, art: "zahl", loesung: P, tol: TOL }],
      tipps: ["Drei Zutaten: Anzahl der Pfade, Treffer, Nieten.", "$P(X=k) = \\binom{n}{k} \\cdot p^k \\cdot (1-p)^{n-k}$"],
      weg: [`$${bi(n, k)} \\cdot ${zt(p)}^{${k}} \\cdot ${zt(1 - p)}^{${n - k}} = ${binom(n, k)} \\cdot ${zt(p)}^{${k}} \\cdot ${zt(1 - p)}^{${n - k}} \\approx ${zt(P, 3)}$`],
      daten: { typ: "bereich", n, p, a: k, b: k },
    };
  }
  if (st === 2) {
    const n = w.ganz(5, 12), p = w.aus([0.1, 0.2, 0.3]), P = zwischen(n, p, 0, 1), hoch = w.zufall() < 0.5;
    return {
      frage: `${s.satz(n, zt(p).replace("{,}", ","))} Wie wahrscheinlich sind ${hoch ? "mindestens zwei" : "höchstens ein(e)"} ${s.n}? ${R3}`,
      felder: [{ key: "P", label: hoch ? "$P(X \\ge 2)$" : "$P(X \\le 1)$", art: "zahl", loesung: hoch ? 1 - P : P, tol: TOL }],
      tipps: ["Höchstens eins heißt: keins oder genau eins.", ...(hoch ? ["Mindestens zwei ist das Gegenteil von höchstens eins."] : ["Rechne beide Wahrscheinlichkeiten aus und zähl sie zusammen."])],
      weg: [`$P(X=0) = ${zt(1 - p)}^{${n}} \\approx ${zt(pmf(n, p, 0), 4)}$`, `$P(X=1) = ${n} \\cdot ${zt(p)} \\cdot ${zt(1 - p)}^{${n - 1}} \\approx ${zt(pmf(n, p, 1), 4)}$`, hoch ? `$P(X \\ge 2) = 1 - P(X \\le 1) \\approx ${zt(1 - P, 3)}$` : `$P(X \\le 1) \\approx ${zt(P, 3)}$`],
      daten: hoch ? { typ: "bereich", n, p, a: 2, b: n } : { typ: "bereich", n, p, a: 0, b: 1 },
    };
  }
  const p = w.aus([0.05, 0.1, 0.15, 0.2, 0.25, 0.3]), b = w.aus([0.9, 0.95, 0.99]), x = Math.log(1 - b) / Math.log(1 - p), n = Math.ceil(x - 1e-9);
  return {
    frage: `Ein Los gewinnt mit der Wahrscheinlichkeit ${zt(p).replace("{,}", ",")}. Wie viele Lose muss man mindestens kaufen, um mit einer Wahrscheinlichkeit von mindestens ${Math.round(b * 100)} % mindestens einmal zu gewinnen?`,
    felder: [{ key: "n", label: "Anzahl der Lose", art: "zahl", loesung: n }],
    tipps: ["Wieder hilft das Gegenteil: kein einziger Gewinn.", "Löse die Ungleichung mit dem Logarithmus nach n auf. Beim Teilen durch eine negative Zahl dreht sich das Zeichen um.", "Es gibt nur ganze Lose, also aufrunden."],
    weg: [`$1 - ${zt(1 - p)}^n \\ge ${zt(b)}$, also $${zt(1 - p)}^n \\le ${zt(1 - b)}$`, `$n \\ge \\frac{\\ln ${zt(1 - b)}}{\\ln ${zt(1 - p)}} \\approx ${zt(x)}$`, `Mindestens $${n}$ Lose.`],
    daten: { typ: "dreimal", p, b },
  };
}

function verteilung(w: Wuerfel, st: Stufe): Aufgabe {
  const n = w.aus([10, 15, 20, 25, 30, 50]), p = w.aus([0.2, 0.3, 0.4, 0.5, 0.6]), m = Math.round(n * p), s = Math.max(1, Math.round(sigma(n, p)));
  if (st === 1) {
    const k = m + w.ganz(-s, s), unten = w.zufall() < 0.5, P = unten ? zwischen(n, p, 0, k) : zwischen(n, p, k, n);
    return {
      frage: `$X$ ist binomialverteilt mit $n = ${n}$ und $p = ${zt(p)}$. Bestimme $P(X ${unten ? "\\le" : "\\ge"} ${k})$. ${R3}`,
      felder: [{ key: "P", label: "Wahrscheinlichkeit", art: "zahl", loesung: P, tol: TOL }],
      tipps: ["Der Rechner oben in dieser Lektion oder dein Taschenrechner kann summieren.", ...(unten ? ["Alle Säulen von 0 bis zu diesem Wert zusammen."] : [`Mindestens ${k} ist das Gegenteil von höchstens ${k - 1}.`])],
      weg: [unten ? `$P(X \\le ${k}) \\approx ${zt(P, 3)}$` : `$P(X \\ge ${k}) = 1 - P(X \\le ${k - 1}) \\approx 1 - ${zt(1 - P, 3)} = ${zt(P, 3)}$`],
      daten: { typ: "bereich", n, p, a: unten ? 0 : k, b: unten ? k : n },
    };
  }
  if (st === 2) {
    const a = m - w.ganz(1, s), b = m + w.ganz(1, s), echt = w.zufall() < 0.5, P = zwischen(n, p, a, b);
    return {
      frage: `$X$ ist binomialverteilt mit $n = ${n}$ und $p = ${zt(p)}$. Bestimme $P(${echt ? `${a - 1} < X < ${b + 1}` : `${a} \\le X \\le ${b}`})$. ${R3}`,
      felder: [{ key: "P", label: "Wahrscheinlichkeit", art: "zahl", loesung: P, tol: TOL }],
      tipps: ["Schreib zuerst auf, welche Werte wirklich dazugehören.", "Von der Summe bis zum oberen Wert zieht man die Summe ab, die unterhalb des unteren Werts liegt."],
      weg: [`Dazu gehören die Werte von $${a}$ bis $${b}$.`, `$P(X \\le ${b}) - P(X \\le ${a - 1}) \\approx ${zt(zwischen(n, p, 0, b), 4)} - ${zt(zwischen(n, p, 0, a - 1), 4)} \\approx ${zt(P, 3)}$`],
      daten: { typ: "bereich", n, p, a, b },
    };
  }
  const q = w.aus([0.9, 0.95, 0.99]); let k = 0, F = pmf(n, p, 0);
  while (F < q) F += pmf(n, p, ++k);
  return {
    frage: `Ein Flug hat ${n} gebuchte Gäste. Jeder bestellt unabhängig mit der Wahrscheinlichkeit ${zt(p).replace("{,}", ",")} das vegetarische Essen. Wie viele vegetarische Essen müssen mindestens an Bord sein, damit sie mit einer Wahrscheinlichkeit von mindestens ${Math.round(q * 100)} % reichen?`,
    felder: [{ key: "k", label: "Anzahl", art: "zahl", loesung: k }],
    tipps: [`Gesucht ist das kleinste k mit $P(X \\le k) \\ge ${zt(q)}$.`, "Probier mit dem Rechner oben, bis die Summe die Grenze zum ersten Mal erreicht."],
    weg: [`$P(X \\le ${k - 1}) \\approx ${zt(zwischen(n, p, 0, k - 1), 3)}$ reicht nicht.`, `$P(X \\le ${k}) \\approx ${zt(F, 3)}$ reicht, also $${k}$ Essen.`],
    daten: { typ: "reicht", n, p, q },
  };
}

function kenn(w: Wuerfel, st: Stufe): Aufgabe {
  const n = w.aus([20, 25, 40, 50, 80, 100, 150, 200, 400]), p = w.aus([0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 0.8]), m = mu(n, p), s = sigma(n, p);
  const F = { m: { key: "m", label: "$\\mu$", art: "zahl" as const, loesung: m }, s: { key: "s", label: "$\\sigma$", art: "zahl" as const, loesung: s }, n: { key: "n", label: "$n$", art: "zahl" as const, loesung: n }, p: { key: "p", label: "$p$", art: "zahl" as const, loesung: p, tol: 0.001 } };
  if (st === 1) return {
    frage: `$X$ ist binomialverteilt mit $n = ${n}$ und $p = ${zt(p)}$. Berechne Erwartungswert und Standardabweichung (auf zwei Nachkommastellen).`,
    felder: [F.m, F.s], tipps: ["Der Erwartungswert ist der Anteil p von allen n Versuchen.", "$\\sigma = \\sqrt{n \\cdot p \\cdot (1-p)}$"],
    weg: [`$\\mu = ${n} \\cdot ${zt(p)} = ${zt(m)}$`, `$\\sigma = \\sqrt{${n} \\cdot ${zt(p)} \\cdot ${zt(1 - p)}} \\approx ${zt(s)}$`], daten: { typ: "kenn", n, p },
  };
  if (st === 2) return {
    frage: `Bei ${n} Versuchen erwartet man im Mittel ${zt(m).replace("{,}", ",")} Treffer. Wie groß ist die Trefferwahrscheinlichkeit $p$, und wie groß ist die Standardabweichung?`,
    felder: [F.p, F.s], tipps: ["Stell die Formel für den Erwartungswert nach p um."],
    weg: [`$p = \\frac{\\mu}{n} = \\frac{${zt(m)}}{${n}} = ${zt(p)}$`, `$\\sigma = \\sqrt{${n} \\cdot ${zt(p)} \\cdot ${zt(1 - p)}} \\approx ${zt(s)}$`], daten: { typ: "kenn", n, p },
  };
  return {
    frage: `Eine binomialverteilte Zufallsgröße hat den Erwartungswert $\\mu = ${zt(m)}$ und die Varianz $\\sigma^2 = ${zt(s * s, 4)}$. Bestimme $n$ und $p$.`,
    felder: [F.n, F.p], tipps: ["In der Varianz steckt der Erwartungswert als Faktor.", "$\\frac{\\sigma^2}{\\mu} = 1 - p$"],
    weg: [`$1 - p = \\frac{${zt(s * s, 4)}}{${zt(m)}} = ${zt(1 - p)}$, also $p = ${zt(p)}$`, `$n = \\frac{\\mu}{p} = \\frac{${zt(m)}}{${zt(p)}} = ${n}$`], daten: { typ: "kenn", n, p },
  };
}

function prognoseA(w: Wuerfel, st: Stufe): Aufgabe {
  const n = w.aus([100, 200, 400, 500, 1000]), p = w.aus([0.1, 0.2, 0.3, 0.4, 0.5, 0.6]), [pr, c] = w.aus(SICHER), m = mu(n, p), s = sigma(n, p);
  if (st === 1) return {
    frage: `$X$ ist binomialverteilt mit $n = ${n}$ und $p = ${zt(p)}$. In welchem Bereich um den Erwartungswert liegt die Trefferzahl mit einer Wahrscheinlichkeit von etwa ${pr} %? Gib die Grenzen $\\mu \\pm ${zt(c)}\\sigma$ auf zwei Nachkommastellen an.`,
    felder: [{ key: "a", label: "untere Grenze", art: "zahl", loesung: m - c * s, tol: 0.011 }, { key: "b", label: "obere Grenze", art: "zahl", loesung: m + c * s, tol: 0.011 }],
    tipps: ["Rechne zuerst Erwartungswert und Standardabweichung aus.", "Runde erst ganz am Ende."],
    weg: [`$\\mu = ${zt(m)}$, $\\sigma \\approx ${zt(s, 3)}$`, `$${zt(m)} \\pm ${zt(c)} \\cdot ${zt(s, 3)}$: von $${zt(m - c * s)}$ bis $${zt(m + c * s)}$`], daten: { typ: "sigma", n, p, c },
  };
  if (st === 2) {
    const [a, b] = prognose(p, n, c);
    return {
      frage: `Eine Partei hat in der Bevölkerung einen Anteil von ${zt(p * 100)} %. Befragt werden ${n} zufällig gewählte Personen. In welchem Intervall liegt der Anteil in der Umfrage mit einer Wahrscheinlichkeit von etwa ${pr} %? ${R3}`,
      felder: [{ key: "a", label: "untere Grenze", art: "zahl", loesung: a, tol: 0.0011 }, { key: "b", label: "obere Grenze", art: "zahl", loesung: b, tol: 0.0011 }],
      tipps: ["Gesucht ist eine relative Häufigkeit. Teile die Grenzen für die Anzahl durch n.", `$p \\pm ${zt(c)} \\cdot \\sqrt{\\frac{p(1-p)}{n}}$`],
      weg: [`$${zt(p)} \\pm ${zt(c)} \\cdot \\sqrt{\\frac{${zt(p)} \\cdot ${zt(1 - p)}}{${n}}} \\approx ${zt(p)} \\pm ${zt(b - p, 4)}$`, `Prognoseintervall: $[${zt(a, 3)};\\,${zt(b, 3)}]$`], daten: { typ: "prognose", n, p, c },
    };
  }
  const f = w.aus([-3, -2.5, -1.5, -1, 0.8, 1.4, 2.6, 3.2]), k = Math.round(m + f * s), zz = (k - m) / s;
  return {
    frage: `Ein Hersteller behauptet, dass ${zt(p * 100)} % seiner Überraschungseier eine Figur enthalten. In ${n} Eiern stecken ${k} Figuren. Um wie viele Standardabweichungen weicht das vom Erwartungswert ab (Betrag, zwei Nachkommastellen)? Passt das Ergebnis zur Behauptung, wenn man das 95-%-Prognoseintervall zugrunde legt?`,
    felder: [{ key: "z", label: "Abweichung in σ", art: "zahl", loesung: Math.abs(zz), tol: 0.011 }, { key: "j", label: "Das Ergebnis", art: "wahl", loesung: Math.abs(zz) <= 1.96 ? 0 : 1, optionen: ["passt zur Behauptung", "liegt außerhalb des Prognoseintervalls"] }],
    tipps: ["Abstand vom Erwartungswert, geteilt durch die Standardabweichung.", "Vergleiche mit 1,96."],
    weg: [`$\\mu = ${zt(m)}$, $\\sigma \\approx ${zt(s, 3)}$`, `$\\frac{|${k} - ${zt(m)}|}{${zt(s, 3)}} \\approx ${zt(Math.abs(zz))}$`, Math.abs(zz) <= 1.96 ? "Kleiner als 1,96: Das kann gut Zufall sein. Bewiesen ist die Behauptung damit nicht." : "Größer als 1,96: So stark weicht der Zufall nur in etwa 5 von 100 Fällen ab. Ein Beweis ist auch das nicht."],
    daten: { typ: "abweichung", n, p, k },
  };
}

function trichter(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 1) {
    const f = w.aus([4, 9, 16, 25, 100]), n = w.aus([50, 100, 200]);
    return {
      frage: `Bei $n = ${n}$ ist das Prognoseintervall für die relative Häufigkeit $${zt(0.18)}$ breit. Wie breit ist es bei $n = ${n * f}$? ${R3}`,
      felder: [{ key: "b", label: "Breite", art: "zahl", loesung: 0.18 / Math.sqrt(f), tol: TOL }],
      tipps: ["In der Formel steht n unter der Wurzel im Nenner.", `n ist ${f}-mal so groß. Was macht die Wurzel daraus?`],
      weg: [`$\\sqrt{${f}} = ${Math.sqrt(f)}$: Das Intervall wird ${Math.sqrt(f)}-mal schmaler.`, `$0{,}18 : ${Math.sqrt(f)} = ${zt(0.18 / Math.sqrt(f), 3)}$`], daten: { typ: "wurzel", n, f },
    };
  }
  if (st === 2) {
    const p = w.aus([0.1, 0.2, 0.3, 0.5, 1 / 6]), d = w.aus([0.05, 0.04, 0.02, 0.01]), x = (1.96 * 1.96 * p * (1 - p)) / (d * d), pt = p === 1 / 6 ? "\\frac16" : zt(p), qt = p === 1 / 6 ? "\\frac56" : zt(1 - p);
    return {
      frage: `Die Trefferwahrscheinlichkeit ist $p = ${pt}$. Wie oft muss man den Versuch mindestens durchführen, damit die relative Häufigkeit mit etwa 95 % Wahrscheinlichkeit höchstens um $${zt(d)}$ von $p$ abweicht?`,
      felder: [{ key: "n", label: "$n$", art: "zahl", loesung: Math.ceil(x - 1e-9) }],
      tipps: [`Es soll $1{,}96 \\cdot \\sqrt{\\frac{p(1-p)}{n}} \\le ${zt(d)}$ gelten.`, "Quadrieren, nach n auflösen, aufrunden."],
      weg: [`$n \\ge \\left(\\frac{1{,}96}{${zt(d)}}\\right)^2 \\cdot ${pt} \\cdot ${qt} \\approx ${zt(x)}$`, `Mindestens $${Math.ceil(x - 1e-9)}$ Versuche.`], daten: { typ: "umfang", p, d },
    };
  }
  const p = w.aus([0.2, 0.3, 0.4, 0.5]), nA = w.aus([50, 100]), nB = w.aus([1000, 2000]), c = (n: number) => 1.96 * Math.sqrt((p * (1 - p)) / n), wert = (n: number) => Math.round((p + w.aus([-1.5, -0.6, 0.6, 1.5]) * c(n)) * n) / n, a = wert(nA), b = wert(nB), rausA = Math.abs(a - p) > c(nA), rausB = Math.abs(b - p) > c(nB);
  return {
    frage: `Zwei Spielautomaten sollen beide mit der Wahrscheinlichkeit $${zt(p)}$ gewinnen lassen. Automat A: ${nA} Spiele, Gewinnanteil $${zt(a, 4)}$. Automat B: ${nB} Spiele, Gewinnanteil $${zt(b, 4)}$. Welcher liegt außerhalb des 95-%-Trichters?`,
    felder: [{ key: "w", label: "Außerhalb liegt", art: "wahl", loesung: (rausA ? 1 : 0) + (rausB ? 2 : 0), optionen: ["keiner", "nur A", "nur B", "beide"] }],
    tipps: ["Rechne für beide die erlaubte Abweichung aus. Bei B ist sie viel kleiner.", "$1{,}96 \\cdot \\sqrt{\\frac{p(1-p)}{n}}$"],
    weg: [`A: erlaubt $\\pm ${zt(c(nA), 4)}$, tatsächlich $${zt(Math.abs(a - p), 4)}$`, `B: erlaubt $\\pm ${zt(c(nB), 4)}$, tatsächlich $${zt(Math.abs(b - p), 4)}$`], daten: { typ: "automaten", p, nA, a, nB, b },
  };
}

function konf(w: Wuerfel, st: Stufe): Aufgabe {
  if (st === 3) {
    const [pr, c] = w.aus(SICHER), l = w.aus([0.1, 0.08, 0.06, 0.05, 0.04, 0.02]), x = (c / l) ** 2;
    return {
      frage: `Ein unbekannter Anteil soll geschätzt werden. Wie viele Personen muss man mindestens befragen, damit das ${pr}-%-Konfidenzintervall höchstens $${zt(l)}$ breit wird? Rechne mit der Näherung $2c\\sqrt{\\frac{p(1-p)}{n}}$ für die Breite und dem ungünstigsten Fall $p = 0{,}5$.`,
      felder: [{ key: "n", label: "$n$", art: "zahl", loesung: Math.ceil(x - 1e-9) }],
      tipps: ["$p(1-p)$ ist höchstens $0{,}25$. Damit wird die Breite zu $\\frac{c}{\\sqrt n}$.", `Hier ist $c = ${zt(c)}$. Nach n auflösen und aufrunden.`],
      weg: [`Breite: $2 \\cdot ${zt(c)} \\cdot \\sqrt{\\frac{0{,}25}{n}} = \\frac{${zt(c)}}{\\sqrt n} \\le ${zt(l)}$`, `$n \\ge \\left(\\frac{${zt(c)}}{${zt(l)}}\\right)^2 \\approx ${zt(x)}$, also mindestens $${Math.ceil(x - 1e-9)}$`], daten: { typ: "befragen", c, l },
    };
  }
  const n = w.aus([100, 200, 400, 500, 1000]), h = w.aus([0.12, 0.2, 0.25, 0.32, 0.4, 0.48, 0.55, 0.64]), k = Math.round(h * n), [a, b] = konfidenz(h, n), felder: Aufgabe["felder"] = [{ key: "a", label: "untere Grenze", art: "zahl", loesung: a, tol: 0.0011 }, { key: "b", label: "obere Grenze", art: "zahl", loesung: b, tol: 0.0011 }];
  const tipps = ["Gesucht sind alle p, zu denen die Beobachtung passt: $|h - p| \\le 1{,}96 \\cdot \\sqrt{\\frac{p(1-p)}{n}}$", "An den Grenzen gilt »gleich«. Quadrieren gibt eine quadratische Gleichung für p, oder der Rechner löst sie."];
  const weg = [`$h = \\frac{${k}}{${n}} = ${zt(h)}$`, `$(${zt(h)} - p)^2 = 1{,}96^2 \\cdot \\frac{p(1-p)}{${n}}$`, `$p_1 \\approx ${zt(a, 3)}$, $p_2 \\approx ${zt(b, 3)}$`];
  if (st === 1) return { frage: `Von ${n} zufällig befragten Jugendlichen spielen ${k} ein Instrument. Bestimme das 95-%-Konfidenzintervall für den unbekannten Anteil $p$. ${R3}`, felder, tipps, weg, daten: { typ: "konfidenz", n, k } };
  const p = Math.round((w.zufall() < 0.5 ? h + w.aus([-0.4, 0.5]) * (b - a) / 2 : h + w.aus([-1.7, 1.8]) * (b - a) / 2) * 100) / 100, drin = p >= a && p <= b;
  if (Math.min(Math.abs(p - a), Math.abs(p - b)) < 0.002) return konf(w, st);
  return {
    frage: `Ein Reiseportal wirbt: »${zt(p * 100)} % unserer Gäste kommen wieder.« Von ${n} zufällig ausgewählten Gästen kamen ${k} wieder. Bestimme das 95-%-Konfidenzintervall ${R3.replace("Runde", "(runde").replace(".", ")")} und beurteile die Werbung.`,
    felder: [...felder, { key: "j", label: "Der beworbene Wert", art: "wahl", loesung: drin ? 0 : 1, optionen: ["ist mit den Daten verträglich", "ist mit den Daten nicht verträglich"] }], tipps,
    weg: [...weg, drin ? `$${zt(p)}$ liegt im Intervall. Die Daten sprechen nicht dagegen, beweisen es aber auch nicht.` : `$${zt(p)}$ liegt außerhalb des Intervalls.`], daten: { typ: "konfidenz", n, k, p },
  };
}

function normal(w: Wuerfel, st: Stufe): Aufgabe {
  const [was, m, s, e] = w.aus([["Die Körpergröße einer Gruppe", 172, 8, "cm"], ["Das Gewicht von Äpfeln einer Sorte", 180, 15, "g"], ["Die Füllmenge einer Flasche", 500, 4, "ml"], ["Die Lebensdauer einer Lampe", 1200, 100, "h"]] as const), satz = `${was} ist normalverteilt mit $\\mu = ${m}$ und $\\sigma = ${s}$ (in ${e}).`;
  const schritt = s / 4, x = () => m + schritt * w.ohne0(-8, 8);
  if (st === 1) {
    const g = x(), unten = w.zufall() < 0.5, P = unten ? phi(g, m, s) : 1 - phi(g, m, s);
    return {
      frage: `${satz} Wie wahrscheinlich ist ein Wert von ${unten ? "höchstens" : "mindestens"} ${zt(g).replace("{,}", ",").replace("\\,", " ")} ${e}? ${R3}`,
      felder: [{ key: "P", label: "Wahrscheinlichkeit", art: "zahl", loesung: P, tol: TOL }],
      tipps: ["Die Wahrscheinlichkeit ist die Fläche unter der Glockenkurve auf einer Seite dieses Werts.", "Der Rechner oben oder dein Taschenrechner bestimmt sie. Grob prüfen: Links vom Erwartungswert liegt genau die Hälfte."],
      weg: [`$P(X ${unten ? "\\le" : "\\ge"} ${zt(g)}) \\approx ${zt(P, 3)}$`, `Der Wert liegt ${zt(Math.abs(g - m) / s).replace("{,}", ",")} Standardabweichungen ${g < m ? "unter" : "über"} dem Erwartungswert.`], daten: { typ: "normal", m, s, a: unten ? -1e9 : g, b: unten ? g : 1e9 },
    };
  }
  if (st === 2) {
    const a = m - schritt * w.ganz(1, 8), b = m + schritt * w.ganz(1, 8), P = phi(b, m, s) - phi(a, m, s);
    return {
      frage: `${satz} Welcher Anteil liegt zwischen $${zt(a)}$ und $${zt(b)}$? ${R3}`,
      felder: [{ key: "P", label: "Anteil", art: "zahl", loesung: P, tol: TOL }],
      tipps: ["Fläche bis zum oberen Wert minus Fläche bis zum unteren Wert.", "Ob die Grenzen dazugehören, ist hier egal: Ein einzelner Wert hat die Wahrscheinlichkeit 0."],
      weg: [`$P(X \\le ${zt(b)}) - P(X \\le ${zt(a)}) \\approx ${zt(phi(b, m, s), 4)} - ${zt(phi(a, m, s), 4)} \\approx ${zt(P, 3)}$`], daten: { typ: "normal", m, s, a, b },
    };
  }
  const q = w.aus([0.05, 0.1, 0.2, 0.8, 0.9, 0.95]), g = quantil(q, m, s);
  return {
    frage: `${satz} Unter welchem Wert liegen genau ${Math.round(q * 100)} % aller Werte? Runde auf eine Nachkommastelle.`,
    felder: [{ key: "x", label: `Grenze in ${e}`, art: "zahl", loesung: g, tol: 0.06 }],
    tipps: ["Diesmal ist die Fläche gegeben und die Grenze gesucht.", `${q < 0.5 ? "Weniger" : "Mehr"} als die Hälfte: Die Grenze liegt ${q < 0.5 ? "links" : "rechts"} vom Erwartungswert.`],
    weg: [`Gesucht ist $x$ mit $P(X \\le x) = ${zt(q)}$.`, `$x \\approx ${zt(g, 1)}$`], daten: { typ: "quantil", m, s, q },
  };
}

export const LEKTIONEN: Lektion[] = [
  { id: "bernoulli", icon: "🏀", titel: "Bernoulli-Kette", ziel: "Treffer oder Niete: Bedingungen und Grenzen des Modells", aufgabe: bernoulli },
  { id: "wege", icon: "🔺", titel: "Wege zählen", ziel: "Binomialkoeffizienten und was sie zählen", aufgabe: wege },
  { id: "formel", icon: "🧮", titel: "Formel von Bernoulli", ziel: "Genau k Treffer, mindestens ein Treffer", aufgabe: formel },
  { id: "verteilung", icon: "📊", titel: "Binomialverteilung", ziel: "Rechnen, zeichnen, ablesen, auch mit Summen", aufgabe: verteilung },
  { id: "kenn", icon: "⚖️", titel: "Mitte und Streuung", ziel: "Erwartungswert und Standardabweichung", aufgabe: kenn },
  { id: "prognose", icon: "🔮", titel: "Prognose", eA: true, ziel: "Sigma-Regeln und Prognoseintervall", aufgabe: prognoseA },
  { id: "trichter", icon: "🌪️", titel: "Wurzeltrichter", eA: true, ziel: "Das 1/√n-Gesetz und nötige Versuchszahlen", aufgabe: trichter },
  { id: "konfidenz", icon: "🎯", titel: "Konfidenzintervall", eA: true, ziel: "Von der Stichprobe auf den unbekannten Anteil, Ellipse, Stichprobenumfang", aufgabe: konf },
  { id: "normal", icon: "🔔", titel: "Glockenkurve", eA: true, ziel: "Dichte und Normalverteilung", aufgabe: normal },
];
