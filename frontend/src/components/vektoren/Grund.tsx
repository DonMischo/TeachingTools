"use client";
/** Lektionen 1 bis 5: Punkte, Vektoren, lineare Abhängigkeit, Skalar- und Vektorprodukt. */
import { useMemo, useState } from "react";
import { Tex } from "@/components/Tex";
import Raum from "@/components/bausteine/oberstufe/Raum";
import { Karte, Merke, Schieber, T, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { vt, zk, zt } from "@/lib/bausteine/oberstufe/aufgabe";
import { add, betrag, kollinear, kreuz, lotfussG, mal, null3, skalar, spat, sub, winkel, type Ding, type V3 } from "@/lib/bausteine/oberstufe/raum";
import { z } from "@/lib/bausteine/zahlen";
import { ptx } from "@/lib/vektoren/lektionen";

export const ROT = "#e11d48", GRUEN = "#16a34a", BLAU = "#2563eb", LILA = "#9333ea", GELB = "#f59e0b", TUERKIS = "#0891b2", GRAU = "#64748b";
export const NULL: V3 = [0, 0, 0];

/** Drei Regler für einen Vektor oder Punkt */
export function Drei({ name, wert, setze, min = -5, max = 5 }: { name: string; wert: V3; setze: (v: V3) => void; min?: number; max?: number }) {
  return <Zeile>{wert.map((x, i) => <Schieber key={i} name={`${name}, x${"₁₂₃"[i]}`} wert={x} setze={n => setze(wert.map((y, j) => (i === j ? n : y)) as V3)} min={min} max={max} />)}</Zeile>;
}

export function RaumBlatt() {
  const [p, setP] = useState<V3>([3, 4, 2]), [haus, setHaus] = useState(false), [ziel, setZiel] = useState<V3>([-2, 3, 4]), da = p.every((x, i) => x === ziel[i]);
  const dinge = useMemo<Ding[]>(() => {
    const d: Ding[] = [{ art: "punkt", p, farbe: da ? GRUEN : ROT, name: `P(${p.map(x => z(x)).join(" | ")})`, lot: true }, { art: "punkt", p: ziel, farbe: GELB, name: "Ziel", r: 0.2 }];
    if (haus) { // Haus 4 × 3 mit Satteldach
      const e: V3[] = [[0, 0, 0], [4, 0, 0], [4, 3, 0], [0, 3, 0]], o = e.map(([a, b]) => [a, b, 2.5] as V3), f: V3[] = [[0, 1.5, 4], [4, 1.5, 4]];
      const wand = (ecken: V3[], farbe: string) => d.push({ art: "flaeche", ecken, farbe, deckkraft: 0.55 });
      e.forEach((_, i) => wand([e[i], e[(i + 1) % 4], o[(i + 1) % 4], o[i]], "#d6a77a"));
      wand([o[0], o[1], f[1], f[0]], "#b45309"); wand([o[3], o[2], f[1], f[0]], "#b45309"); wand([o[1], o[2], f[1]], "#d6a77a"); wand([o[0], o[3], f[0]], "#d6a77a");
    }
    return d;
  }, [p, ziel, haus, da]);
  return <>
    <Karte titel="Finde den Punkt">
      <p className="text-sm">Bring P auf den gelben Zielpunkt. Dreh dabei den Raum: Aus nur einer Richtung kann man nicht sicher sagen, wo ein Punkt liegt. Die gestrichelten Linien zeigen den Weg: erst nach vorn (x₁), dann nach rechts (x₂), dann nach oben (x₃).</p>
      <Raum dinge={dinge} label={`Punkt P bei ${p.join(", ")}`} />
      <Drei name="P" wert={p} setze={setP} />
      <Zeile><p className={`font-bold ${da ? "text-ok" : ""}`} role="status">{da ? `Getroffen! Das Ziel ist (${ziel.map(x => z(x)).join(" | ")}).` : "Noch nicht am Ziel."}</p>
        <button type="button" className="btn-secondary" onClick={() => setZiel([0, 1, 2].map(() => Math.floor(Math.random() * 10) - 4) as V3)}>Neues Ziel</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={haus} onChange={e => setHaus(e.target.checked)} />Haus als Vergleich</label></Zeile>
    </Karte>
    <Merke><T>{"$P(x_1\\,|\\,x_2\\,|\\,x_3)$. In der $x_1x_2$-Ebene (dem Boden) ist $x_3 = 0$, in der $x_2x_3$-Ebene ist $x_1 = 0$, in der $x_1x_3$-Ebene ist $x_2 = 0$."}</T></Merke>
  </>;
}

export function VektorBlatt() {
  const [art, setArt] = useState<"plus" | "minus" | "mal" | "ab">("plus"), [a, setA] = useState<V3>([2, 3, 1]), [b, setB] = useState<V3>([-1, 2, 3]), [k, setK] = useState(2);
  const erg = art === "plus" ? add(a, b) : art === "minus" ? sub(a, b) : art === "mal" ? mal(k, a) : sub(b, a);
  const dinge = useMemo<Ding[]>(() => {
    if (art === "mal") return [{ art: "pfeil", von: NULL, nach: erg, farbe: LILA, name: "k · a" }, { art: "pfeil", von: NULL, nach: a, farbe: ROT, name: "a" }];
    if (art === "ab") return [{ art: "punkt", p: a, farbe: ROT, name: "A", lot: true }, { art: "punkt", p: b, farbe: BLAU, name: "B", lot: true }, { art: "pfeil", von: NULL, nach: a, farbe: ROT }, { art: "pfeil", von: NULL, nach: b, farbe: BLAU }, { art: "pfeil", von: a, nach: b, farbe: LILA, name: "AB" }];
    return [{ art: "pfeil", von: NULL, nach: a, farbe: ROT, name: "a" }, { art: "pfeil", von: a, nach: erg, farbe: BLAU, name: art === "plus" ? "b" : "−b" }, { art: "pfeil", von: NULL, nach: erg, farbe: LILA, name: art === "plus" ? "a + b" : "a − b" }, { art: "strecke", von: NULL, nach: b, farbe: BLAU, gestrichelt: true }];
  }, [art, a, b, erg.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const zeichen = art === "plus" ? "+" : "-";
  return <>
    <Karte titel="Rechnen mit Pfeilen">
      <Wahl label="Rechnung" wert={art} setze={setArt} von={[["plus", "$\\vec a + \\vec b$"], ["minus", "$\\vec a - \\vec b$"], ["mal", "$k \\cdot \\vec a$"], ["ab", "von $A$ nach $B$"]]} />
      <Raum dinge={dinge} label="Vektoren im Raum" />
      <Drei name={art === "ab" ? "A" : "a"} wert={a} setze={setA} min={-3} max={3} />
      {art === "mal" ? <Schieber name="k" wert={k} setze={setK} min={-2} max={2} step={0.5} /> : <Drei name={art === "ab" ? "B" : "b"} wert={b} setze={setB} min={-3} max={3} />}
      <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={art === "mal" ? `${zt(k)} \\cdot ${vt(a)} = ${vt(erg)}` : art === "ab" ? `\\overrightarrow{AB} = ${vt(b)} - ${vt(a)} = ${vt(erg)}` : `${vt(a)} ${zeichen} ${vt(b)} = ${vt(erg)}`} /></div>
      <p className="text-center"><T>{`Länge des lila Pfeils: $\\sqrt{${erg.map(x => `${zk(x)}^2`).join(" + ")}} \\approx ${zt(betrag(erg))}$`}</T></p>
    </Karte>
    <Merke><T>{"Ein Punkt sagt, wo etwas ist. Ein Vektor sagt, wie weit und wohin es geht, egal von wo aus. $\\overrightarrow{AB} = \\vec b - \\vec a$: Spitze minus Anfang."}</T></Merke>
  </>;
}

export function AbhaengigBlatt() {
  const a: V3 = [3, 1, 1], b: V3 = [-1, 3, 1], [r, setR] = useState(1), [s, setS] = useState(1), [h, setH] = useState(2), basis = add(mal(r, a), mal(s, b)), c: V3 = [basis[0], basis[1], basis[2] + h], frei = Math.abs(h) > 1e-9;
  const dinge = useMemo<Ding[]>(() => [
    { art: "ebene", e: { n: kreuz(a, b), d: 0 }, farbe: TUERKIS }, { art: "pfeil", von: NULL, nach: a, farbe: ROT, name: "a" }, { art: "pfeil", von: NULL, nach: b, farbe: BLAU, name: "b" }, { art: "pfeil", von: NULL, nach: c, farbe: frei ? GELB : GRUEN, name: "c" },
    { art: "strecke", von: NULL, nach: mal(r, a), farbe: ROT, gestrichelt: true }, { art: "strecke", von: mal(r, a), nach: basis, farbe: BLAU, gestrichelt: true }, ...(frei ? [{ art: "strecke" as const, von: basis, nach: c, farbe: GRAU, gestrichelt: true }] : []),
  ], [r, s, h]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Kommt c aus der Ebene heraus?">
      <p className="text-sm">Alles, was man mit a und b erreichen kann, liegt in der türkisen Ebene. Heb den Vektor c mit dem dritten Regler heraus und leg ihn wieder hinein.</p>
      <Raum dinge={dinge} label="Ebene aus zwei Vektoren und ein dritter Vektor" />
      <Zeile><Schieber name="r (Anteil von a)" wert={r} setze={setR} min={-1.5} max={1.5} step={0.5} /><Schieber name="s (Anteil von b)" wert={s} setze={setS} min={-1.5} max={1.5} step={0.5} /><Schieber name="c anheben" wert={h} setze={setH} min={-3} max={3} step={0.5} /></Zeile>
      <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`\\vec c = ${vt(c)} ${frei ? "\\neq" : "="} ${zt(r)} \\cdot ${vt(a)} + ${zk(s)} \\cdot ${vt(b)}`} /></div>
      <p className={`text-center font-bold ${frei ? "text-warn" : "text-ok"}`} aria-live="polite">{frei ? "Linear unabhängig: Mit a und b allein kommt man nicht zu c." : "Linear abhängig: c lässt sich aus a und b bauen."}</p>
      <p className="text-center text-sm"><T>{`Spatprodukt $(\\vec a \\times \\vec b) \\cdot \\vec c = ${zt(spat(a, b, c))}$. Es ist genau dann null, wenn die drei abhängig sind.`}</T></p>
    </Karte>
    <Merke><T>{"Zwei Vektoren sind linear abhängig, wenn einer ein Vielfaches des anderen ist (sie sind parallel). Drei sind linear abhängig, wenn sie in einer Ebene liegen: $r\\vec a + s\\vec b + t\\vec c = \\vec 0$ geht dann auch mit Zahlen, die nicht alle null sind."}</T></Merke>
  </>;
}

export function SkalarBlatt() {
  const a: V3 = [0, 4, 0], [b, setB] = useState<V3>([1, 3, 3]), s = skalar(a, b), F = lotfussG(b, { p: NULL, r: a }), w = null3(b) ? null : winkel(a, b), farbe = s > 0 ? GRUEN : s < 0 ? ROT : GELB;
  const dinge = useMemo<Ding[]>(() => [
    { art: "pfeil", von: NULL, nach: a, farbe: BLAU, name: "a" }, { art: "pfeil", von: NULL, nach: b, farbe: LILA, name: "b" }, { art: "strecke", von: b, nach: F, farbe: GRAU, gestrichelt: true }, { art: "strecke", von: NULL, nach: F, farbe, dick: 0.14, name: "Schatten" },
  ], [b.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Der Schatten von b auf a">
      <p className="text-sm">Licht fällt senkrecht auf a. Das Skalarprodukt ist die Länge von a mal die Länge des Schattens. Zeigt der Schatten rückwärts, ist es negativ. Wann ist es null?</p>
      <Raum dinge={dinge} label="Zwei Vektoren mit Projektion" />
      <Drei name="b" wert={b} setze={setB} min={-4} max={4} />
      <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${vt(a)} \\cdot ${vt(b)} = ${a.map((x, i) => `${x} \\cdot ${zk(b[i])}`).join(" + ")} = ${zt(s)}`} /></div>
      <p className="text-center font-bold" style={{ color: farbe }} aria-live="polite">{w === null ? "Der Nullvektor hat keinen Winkel." : <>Winkel {z(w, 1)}°: {s > 0 ? "spitz" : s < 0 ? "stumpf" : "senkrecht"}</>}</p>
    </Karte>
    <Merke><T>{"$\\vec a \\cdot \\vec b = a_1b_1 + a_2b_2 + a_3b_3 = |\\vec a| \\cdot |\\vec b| \\cdot \\cos\\alpha$. Das Ergebnis ist eine Zahl. Null heißt senkrecht. Umgestellt liefert die Formel den Winkel: $\\cos\\alpha = \\frac{\\vec a \\cdot \\vec b}{|\\vec a| \\cdot |\\vec b|}$."}</T></Merke>
  </>;
}

export function KreuzBlatt() {
  const [a, setA] = useState<V3>([2, 1, 0]), [b, setB] = useState<V3>([0, 2, 1]), [tausch, setTausch] = useState(false), n = tausch ? kreuz(b, a) : kreuz(a, b), par = kollinear(a, b);
  const [x, y] = tausch ? [b, a] : [a, b];
  const dinge = useMemo<Ding[]>(() => [
    { art: "pfeil", von: NULL, nach: a, farbe: ROT, name: "a" }, { art: "pfeil", von: NULL, nach: b, farbe: BLAU, name: "b" }, ...(par ? [] : [{ art: "flaeche" as const, ecken: [NULL, a, add(a, b), b], farbe: TUERKIS }, { art: "pfeil" as const, von: NULL, nach: n, farbe: LILA, name: tausch ? "b × a" : "a × b" }]),
  ], [a.join(), b.join(), tausch]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Ein Vektor, der auf beiden senkrecht steht">
      <p className="text-sm">Der lila Pfeil ist das Vektorprodukt. Je größer das Parallelogramm, desto länger ist er. Tausch die Reihenfolge: Was passiert?</p>
      <Raum dinge={dinge} label="Vektorprodukt und Parallelogramm" />
      <Drei name="a" wert={a} setze={setA} min={-3} max={3} /><Drei name="b" wert={b} setze={setB} min={-3} max={3} />
      <button type="button" className="btn-secondary self-start" aria-pressed={tausch} onClick={() => setTausch(!tausch)}>Reihenfolge tauschen</button>
      <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${vt(x)} \\times ${vt(y)} = ${vt([0, 1, 2].map(i => { const j = (i + 1) % 3, k = (i + 2) % 3; return `${zt(x[j])} \\cdot ${zk(y[k])} - ${zk(x[k])} \\cdot ${zk(y[j])}`; }))} = ${vt(n)}`} /></div>
      <p className="text-center text-sm">{par ? "Die Vektoren sind parallel. Es gibt kein Parallelogramm, das Vektorprodukt ist der Nullvektor." : <>Fläche des Parallelogramms: <b>{z(betrag(n))}</b>. Probe: Skalarprodukt mit a ist {z(skalar(n, a))}, mit b ist {z(skalar(n, b))}.</>}</p>
    </Karte>
    <Merke><T>{"$\\vec a \\times \\vec b$ steht senkrecht auf $\\vec a$ und $\\vec b$, und seine Länge ist der Flächeninhalt des Parallelogramms. Rechte-Hand-Regel: Daumen $\\vec a$, Zeigefinger $\\vec b$, Mittelfinger $\\vec a \\times \\vec b$. Vertauscht man, dreht sich das Vorzeichen um."}</T></Merke>
    <Karte titel="Wozu das gut ist"><T>{`Dreieck: $\\frac12|\\vec a \\times \\vec b|$. Schiefer Kasten (Spat): $|(\\vec a \\times \\vec b) \\cdot \\vec c|$. Dreiseitige Pyramide: ein Sechstel davon. Und in der Lektion »Ebenen« wird $\\vec a \\times \\vec b$ zum Normalenvektor, zum Beispiel für das Dreieck mit $O(0\\,|\\,0\\,|\\,0)$, $A${ptx(a)}$ und $B${ptx(b)}$.`}</T></Karte>
  </>;
}
