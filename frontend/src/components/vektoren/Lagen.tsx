"use client";
/** Lektionen 6 bis 10: Geraden, ihre Lage, Ebenen, Schnitte, Abstände. */
import { useMemo, useState } from "react";
import { Tex } from "@/components/Tex";
import Raum from "@/components/bausteine/oberstufe/Raum";
import { Karte, Merke, NurEA, Schieber, T, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { pm, vt, zt } from "@/lib/bausteine/oberstufe/aufgabe";
import { abstandPE, abstandPG, add, auf, betrag, kollinear, kreuz, lage, lotfussE, lotfussG, mal, null3, punktprobe, schnittEE, schnittGE, skalar, spitz, sub, winkelGE, type Ding, type Ebene, type Gerade, type V3 } from "@/lib/bausteine/oberstufe/raum";
import { z } from "@/lib/bausteine/zahlen";
import { etx, gtx, ptx } from "@/lib/vektoren/lektionen";
import { BLAU, Drei, GELB, GRAU, GRUEN, LILA, NULL, ROT, TUERKIS } from "./Grund";

const punkt = (p: V3) => `(${p.map(x => z(x)).join(" | ")})`;

export function GeradeBlatt() {
  const p: V3 = [1, -3, 1], [r, setR] = useState<V3>([-1, 2, 1]), [t, setT] = useState(1), [q, setQ] = useState<V3>([-1, 1, 3]), g: Gerade = { p, r }, X = auf(g, t), probe = null3(r) ? null : punktprobe(g, q);
  const dinge = useMemo<Ding[]>(() => [
    { art: "gerade", g: { p, r }, farbe: BLAU, name: "g" }, { art: "pfeil", von: NULL, nach: p, farbe: GRAU, name: "p" }, { art: "pfeil", von: p, nach: auf({ p, r }, t), farbe: ROT, name: "t · r" }, { art: "punkt", p: auf({ p, r }, t), farbe: ROT, name: "X" }, { art: "punkt", p: q, farbe: probe === null ? GELB : GRUEN, name: "Q", lot: true },
  ], [r.join(), t, q.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Hingehen und dann immer geradeaus">
      <p className="text-sm">Der graue Stützvektor bringt dich auf die Gerade, der rote Richtungsvektor zieht sie. Mit t wanderst du auf ihr entlang. Bring danach Q auf die Gerade.</p>
      <Raum dinge={dinge} label="Gerade im Raum mit Stütz- und Richtungsvektor" />
      <Schieber name="Parameter t" wert={t} setze={setT} min={-3} max={3} step={0.25} />
      <Drei name="r" wert={r} setze={v => setR(null3(v) ? r : v)} min={-3} max={3} />
      <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${gtx(g)} \\qquad X${ptx(X)}`} /></div>
    </Karte>
    <Karte titel="Punktprobe">
      <Drei name="Q" wert={q} setze={setQ} />
      <div className="overflow-x-auto overflow-y-hidden py-1 text-sm"><table><tbody>{p.map((x, i) => { const rest = q[i] - x; return <tr key={i}><td className="pr-4"><Tex tex={`${zt(q[i])} = ${zt(x)} ${pm(r[i], "t")}`} /></td><td className="font-bold">{r[i] ? `t = ${z(rest / r[i])}` : rest ? "geht nie" : "stimmt immer"}</td></tr>; })}</tbody></table></div>
      <p className={`font-bold ${probe === null ? "text-warn" : "text-ok"}`} aria-live="polite">{probe === null ? "Die Zeilen passen nicht zusammen: Q liegt nicht auf g." : `Überall dasselbe t = ${z(probe)}: Q liegt auf g.`}</p>
    </Karte>
    <Merke><T>{"$g: \\vec x = \\vec p + t \\cdot \\vec r$. Durch zwei Punkte: $\\vec p = \\vec a$ und $\\vec r = \\overrightarrow{AB}$. Dieselbe Gerade hat viele Gleichungen, weil man jeden ihrer Punkte als Stützpunkt nehmen darf."}</T></Merke>
    <NurEA><h3 className="font-bold">Geradenschar</h3><T>{"In $g_a: \\vec x = \\vec p + t \\cdot (1\\,|\\,2\\,|\\,a)$ gehört zu jedem $a$ eine eigene Gerade. Alle gehen durch denselben Punkt $P$. Probier es oben: Ändere nur $r_3$ und sieh zu, wie sich die Gerade um $P$ dreht."}</T></NurEA>
  </>;
}

const BEISPIELE = {
  schneiden: { name: "Beispiel 1", g: { p: [0, -4, 0], r: [1, 2, 1] }, h: { p: [4, 2, 0], r: [-2, -2, 2] } },
  windschief: { name: "Beispiel 2", g: { p: [0, -4, 0], r: [0, 2, 0.5] }, h: { p: [4, 0, 4], r: [-2, 0, 0.5] } },
  parallel: { name: "Beispiel 3", g: { p: [0, -4, 1], r: [1, 2, 0.5] }, h: { p: [3, 0, 3], r: [-2, -4, -1] } },
  identisch: { name: "Beispiel 4", g: { p: [0, -2, 1], r: [1, 2, 1] }, h: { p: [2, 2, 3], r: [-2, -4, -2] } },
} as const satisfies Record<string, { name: string; g: { p: V3; r: V3 }; h: { p: V3; r: V3 } }>;
type BeispielId = keyof typeof BEISPIELE;

export function LageBlatt() {
  const [id, setId] = useState<BeispielId>("windschief"), [auge, setAuge] = useState<V3 | undefined>(), { g, h } = BEISPIELE[id] as { g: Gerade; h: Gerade }, l = lage(g, h), par = kollinear(g.r, h.r);
  const [f1, setF1] = useState<boolean | null>(null), [f2, setF2] = useState<boolean | null>(null);
  const dinge = useMemo<Ding[]>(() => { const { g, h } = BEISPIELE[id] as { g: Gerade; h: Gerade }, s = lage(g, h).s; return [{ art: "gerade", g, farbe: ROT, name: "g" }, { art: "gerade", g: h, farbe: BLAU, name: "h" }, { art: "pfeil", von: g.p, nach: add(g.p, g.r), farbe: ROT }, { art: "pfeil", von: h.p, nach: add(h.p, h.r), farbe: BLAU }, ...(s && f2 ? [{ art: "punkt" as const, p: s, farbe: GRUEN, name: "S" }] : [])]; }, [id, f2]);
  const gemeinsam = l.art === "schneiden" || l.art === "identisch", neu = (k: BeispielId) => { setId(k); setF1(null); setF2(null); };
  const Frage = ({ text, wert, setze, soll, satz }: { text: string; wert: boolean | null; setze: (b: boolean) => void; soll: boolean; satz: string }) => <div className="flex flex-col gap-1.5"><b className="text-sm">{text}</b><div className="flex flex-wrap items-center gap-2">{[true, false].map(b => <button key={String(b)} type="button" className={`chip ${wert === b ? "chip-on" : ""}`} aria-pressed={wert === b} onClick={() => setze(b)}>{b ? "Ja" : "Nein"}</button>)}{wert !== null && <span className={`text-sm font-bold ${wert === soll ? "text-ok" : "text-bad"}`}>{wert === soll ? satz : "Schau noch einmal hin."}</span>}</div></div>;
  return <>
    <Karte titel="Zwei Fragen genügen">
      <p className="text-sm">Von oben sehen Geraden oft so aus, als träfen sie sich. Dreh den Raum, bevor du antwortest.</p>
      <Zeile><Wahl label="Beispiel" wert={id} setze={neu} von={(Object.keys(BEISPIELE) as BeispielId[]).map(k => [k, BEISPIELE[k].name] as const)} /><button type="button" className="btn-secondary" onClick={() => setAuge([0.01, 0, 20])}>Von oben</button><button type="button" className="btn-secondary" onClick={() => setAuge([20, 2, 3])}>Von vorn</button></Zeile>
      <Raum dinge={dinge} label="Zwei Geraden im Raum" blick={auge} />
      <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${gtx(g, "g", "s")} \\qquad ${gtx(h, "h", "t")}`} /></div>
      <Frage text="1. Sind die Richtungsvektoren Vielfache voneinander?" wert={f1} setze={setF1} soll={par} satz={par ? "Ja, also parallel oder identisch." : "Nein, also Schnittpunkt oder windschief."} />
      {f1 === par && <Frage text="2. Haben die Geraden einen gemeinsamen Punkt?" wert={f2} setze={setF2} soll={gemeinsam} satz={{ schneiden: `Ja, S${l.s ? punkt(l.s) : ""}. Sie schneiden sich unter ${z(spitz(g.r, h.r), 1)}°.`, windschief: "Nein, Gleichsetzen gibt einen Widerspruch. Sie sind windschief.", parallel: "Nein, der Stützpunkt von h liegt nicht auf g. Sie sind echt parallel.", identisch: "Ja, sogar alle. Es ist dieselbe Gerade." }[l.art]} />}
    </Karte>
    <Merke><T>{"Richtungen vergleichen, dann gleichsetzen. Für beide Geraden braucht man verschiedene Parameter ($s$ und $t$). Den Schnittwinkel liefern die Richtungsvektoren: $\\cos\\alpha = \\frac{|\\vec r \\cdot \\vec u|}{|\\vec r| \\cdot |\\vec u|}$."}</T></Merke>
  </>;
}

export function EbeneBlatt() {
  const [art, setArt] = useState<"para" | "koord">("para"), [r, setR] = useState(1), [s, setS] = useState(1), [n, setN] = useState<V3>([2, 1, 2]), [d, setD] = useState(6);
  const A: V3 = [1, -1, 1], u: V3 = [2, 2, 0], v: V3 = [-1, 1, 1], m = kreuz(u, v), e: Ebene = art === "para" ? { n: m, d: skalar(m, A) } : { n: null3(n) ? [0, 0, 1] : n, d };
  const X = add(A, add(mal(r, u), mal(s, v))), spur = [0, 1, 2].map(i => (e.n[i] ? ([0, 1, 2].map(j => (i === j ? e.d / e.n[i] : 0)) as V3) : null));
  const dinge = useMemo<Ding[]>(() => art === "para"
    ? [{ art: "ebene", e, farbe: TUERKIS, name: "E" }, { art: "punkt", p: A, farbe: GRAU, name: "A" }, { art: "pfeil", von: A, nach: add(A, mal(r, u)), farbe: ROT, name: "r · u" }, { art: "pfeil", von: add(A, mal(r, u)), nach: X, farbe: BLAU, name: "s · v" }, { art: "punkt", p: X, farbe: GELB, name: "X" }, { art: "pfeil", von: A, nach: add(A, mal(0.7, m)), farbe: LILA, name: "n" }]
    : [{ art: "ebene", e, farbe: TUERKIS, name: "E" }, ...spur.flatMap((p, i): Ding[] => (p && Math.abs(p[i]) <= 6 ? [{ art: "punkt", p, farbe: [ROT, GRUEN, BLAU][i], name: `S${"₁₂₃"[i]}` }] : [])), { art: "pfeil", von: lotfussE(NULL, e), nach: add(lotfussE(NULL, e), e.n), farbe: LILA, name: "n" }],
  [art, r, s, n.join(), d]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Zwei Beschreibungen für dieselbe Fläche">
      <Wahl label="Form" wert={art} setze={setArt} von={[["para", "Parameterform: laufen"], ["koord", "Koordinatenform: prüfen"]]} />
      <Raum dinge={dinge} label="Ebene im Raum" />
      {art === "para" ? <>
        <p className="text-sm">Von A aus mit zwei Richtungen kommt man zu jedem Punkt der Ebene. Der lila Normalenvektor steht senkrecht darauf.</p>
        <Zeile><Schieber name="r" wert={r} setze={setR} min={-2} max={2} step={0.25} /><Schieber name="s" wert={s} setze={setS} min={-2} max={2} step={0.25} /></Zeile>
        <div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`E: \\vec x = ${vt(A)} + r \\cdot ${vt(u)} + s \\cdot ${vt(v)}`} /></div>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm"><li><T>{`Normalenvektor: $\\vec n = \\vec u \\times \\vec v = ${vt(m)}$`}</T></li><li><T>{`$A$ einsetzen: $d = ${zt(e.d)}$, also $${etx(e)}$`}</T></li><li><T>{`Probe mit $X${ptx(X)}$: Die linke Seite ist $${zt(skalar(e.n, X))}$.`}</T></li></ol>
      </> : <>
        <p className="text-sm">Jetzt sind die Vorfaktoren der Normalenvektor. Er kippt die Ebene, d verschiebt sie. Was passiert, wenn ein Vorfaktor 0 ist?</p>
        <Drei name="n" wert={n} setze={v => setN(null3(v) ? n : v)} min={-3} max={3} /><Schieber name="d" wert={d} setze={setD} min={-8} max={8} />
        <div className="overflow-x-auto overflow-y-hidden py-1 text-center text-lg"><Tex tex={etx(e)} /></div>
        <p className="text-sm">{spur.map((p, i) => p ? `S${"₁₂₃"[i]}${punkt(p)}` : `parallel zur x${"₁₂₃"[i]}-Achse`).join(", ")}. {d === 0 && "Mit d = 0 geht die Ebene durch den Ursprung."}</p>
      </>}
    </Karte>
    <Merke><T>{"Koordinatenform: $n_1x_1 + n_2x_2 + n_3x_3 = d$. Ein Punkt liegt genau dann in $E$, wenn die Gleichung für ihn stimmt. Fehlt eine Koordinate, ist die Ebene parallel zu dieser Achse."}</T></Merke>
  </>;
}

const turmDinge = (h: number): Ding[] => { const c = 0.6, b: V3[] = [[c, c, 0], [-c, c, 0], [-c, -c, 0], [c, -c, 0]], o = b.map(([x, y]) => [x, y, h] as V3); return [...b.map((_, i): Ding => ({ art: "flaeche", ecken: [b[i], b[(i + 1) % 4], o[(i + 1) % 4], o[i]], farbe: "#d6a77a", deckkraft: 0.8 })), ...o.map((p, i): Ding => ({ art: "flaeche", ecken: [p, o[(i + 1) % 4], [0, 0, h + 1.2]], farbe: "#b45309", deckkraft: 0.85 }))]; };

export function SchnittBlatt() {
  const [q, setQ] = useState<V3>([2, 3, -3]), S0: V3 = [0, 0, 4.2], Sch = schnittGE({ p: S0, r: q }, { n: [0, 0, 1], d: 0 }).s!;
  const [r, setR] = useState<V3>([1, 1, 1]), [art, setArt] = useState<"g" | "e">("g"), e: Ebene = { n: [1, 1, 2], d: 4 }, g: Gerade = { p: [0, -2, 1], r }, sg = schnittGE(g, e), f: Ebene = { n: [2, -1, 0], d: 1 }, ss = schnittEE(e, f)!;
  const schatten = useMemo<Ding[]>(() => [...turmDinge(3), { art: "strecke", von: sub(S0, mal(0.8, q)), nach: Sch, farbe: GELB, name: "Sonnenstrahl" }, { art: "punkt", p: Sch, farbe: ROT, name: `S(${z(Sch[0], 1)} | ${z(Sch[1], 1)} | 0)` }, { art: "strecke", von: NULL, nach: Sch, farbe: GRAU, dick: 0.09 },
    { art: "flaeche", ecken: [[0.6, -0.6, 0.01], [Sch[0], Sch[1], 0.01], [-0.6, 0.6, 0.01]], farbe: "#334155", deckkraft: 0.45 }], [q.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const allg = useMemo<Ding[]>(() => art === "g" ? [{ art: "ebene", e, farbe: TUERKIS, name: "E" }, { art: "gerade", g, farbe: ROT, name: "g" }, ...(sg.s ? [{ art: "punkt" as const, p: sg.s, farbe: GELB, name: "S" }, { art: "pfeil" as const, von: sg.s, nach: add(sg.s, e.n), farbe: LILA, name: "n" }] : [])]
    : [{ art: "ebene", e, farbe: TUERKIS, name: "E" }, { art: "ebene", e: f, farbe: LILA, name: "F" }, { art: "gerade", g: ss, farbe: GELB, name: "s" }], [art, r.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Wo endet der Schatten?">
      <p className="text-sm">Der Boden ist die x₁x₂-Ebene, dort ist x₃ = 0. Dreh die Sonne: Der Strahl durch die Turmspitze trifft den Boden in S.</p>
      <Raum dinge={schatten} label="Turm mit Schatten" unten={-1} blick={[16, 9, 9]} />
      <Zeile>{[0, 1, 2].map(i => <Schieber key={i} name={`Sonnenrichtung, x${"₁₂₃"[i]}`} wert={q[i]} setze={x => setQ(q.map((y, j) => (i === j ? x : y)) as V3)} min={i === 2 ? -4 : -3} max={i === 2 ? -3 : 3} step={i === 2 ? 0.5 : 1} />)}</Zeile>
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm"><li><T>{`Strahl: $\\vec x = ${vt(S0)} + t \\cdot ${vt(q)}$`}</T></li><li><T>{`Boden: $4{,}2 - ${zt(-q[2])}t = 0$, also $t = ${zt(4.2 / -q[2])}$`}</T></li><li><T>{`$S${ptx(Sch)}$, Schattenlänge ${z(betrag(Sch))}, Sonnenhöhe ${z(winkelGE(q, [0, 0, 1]), 1)}°`}</T></li></ol>
    </Karte>
    <Merke><T>{"Gerade und Koordinatenebene: die passende Zeile null setzen, $t$ ausrechnen, einsetzen. Den Winkel zur Ebene liefert der Sinus: $\\sin\\alpha = \\frac{|\\vec r \\cdot \\vec n|}{|\\vec r| \\cdot |\\vec n|}$."}</T></Merke>
    <NurEA>
      <h3 className="font-bold">Beliebige Ebenen</h3>
      <Wahl label="Schnitt" wert={art} setze={setArt} von={[["g", "Gerade und Ebene"], ["e", "Zwei Ebenen"]]} />
      <Raum dinge={allg} label={art === "g" ? "Gerade schneidet Ebene" : "Zwei Ebenen mit Schnittgerade"} />
      {art === "g" ? <><Drei name="r" wert={r} setze={v => setR(null3(v) ? r : v)} min={-3} max={3} /><div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${gtx(g)} \\qquad ${etx(e)}`} /></div>
        <p className="text-sm">{sg.art === "schneiden" ? <T>{`Einsetzen: $${zt(skalar(e.n, g.p))} ${pm(skalar(e.n, r), "t")} = 4$, also $t = ${zt(sg.t!)}$ und $S${ptx(sg.s!)}$. Winkel ${z(winkelGE(r, e.n), 1)}°.`}</T> : sg.art === "parallel" ? "Beim Einsetzen fällt t weg und es bleibt eine falsche Aussage: g ist parallel zu E." : "Beim Einsetzen fällt t weg und es bleibt eine wahre Aussage: g liegt ganz in E."}</p></>
        : <><div className="overflow-x-auto overflow-y-hidden py-1 text-center"><Tex tex={`${etx(e)} \\qquad ${etx(f, "F")}`} /></div><T>{`Die Schnittgerade steht senkrecht auf beiden Normalenvektoren: $${vt(e.n)} \\times ${vt(f.n)} = ${vt(ss.r)}$. Der Winkel zwischen den Ebenen ist der spitze Winkel zwischen den Normalen: ${z(spitz(e.n, f.n), 1)}°.`}</T></>}
    </NurEA>
  </>;
}

export function AbstandBlatt() {
  const [art, setArt] = useState<"e" | "g">("e"), P: V3 = [3, 3, 5], e: Ebene = { n: [1, 2, 2], d: 1 }, g: Gerade = { p: [0, -3, 0], r: [1, 2, 0.5] }, [a, setA] = useState(-2), [b, setB] = useState(1.5);
  // zwei Richtungen in der Ebene; bei a = b = 0 steht man im Lotfuß
  const F = art === "e" ? lotfussE(P, e) : lotfussG(P, g), X = art === "e" ? add(F, add(mal(a, [2, -1, 0]), mal(b, [0, 1, -1]))) : add(F, mal(a, g.r)), laenge = betrag(sub(P, X)), kurz = art === "e" ? abstandPE(P, e) : abstandPG(P, g), da = laenge - kurz < 0.001;
  const dinge = useMemo<Ding[]>(() => [art === "e" ? { art: "ebene", e, farbe: TUERKIS, name: "E" } : { art: "gerade", g, farbe: TUERKIS, name: "g" }, { art: "punkt", p: P, farbe: ROT, name: "P" }, { art: "punkt", p: X, farbe: da ? GRUEN : GELB, name: da ? "F" : "X" }, { art: "strecke", von: P, nach: X, farbe: da ? GRUEN : GELB, name: z(laenge) }, ...(art === "e" ? [{ art: "pfeil" as const, von: X, nach: add(X, e.n), farbe: LILA, name: "n" }] : [])], [art, X.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Karte titel="Such den kürzesten Weg">
      <Wahl label="Abstand" wert={art} setze={setArt} von={[["e", "Punkt und Ebene"], ["g", "Punkt und Gerade"]]} />
      <p className="text-sm">Schieb den gelben Punkt so, dass die Strecke zu P möglichst kurz wird. Wie steht sie dann {art === "e" ? "zur Ebene" : "zur Geraden"}?</p>
      <Raum dinge={dinge} label="Punkt mit Verbindungsstrecke" />
      <Zeile><Schieber name="Schritt 1" wert={a} setze={setA} min={-3} max={3} step={0.25} />{art === "e" && <Schieber name="Schritt 2" wert={b} setze={setB} min={-3} max={3} step={0.25} />}</Zeile>
      <p className={`text-center text-lg font-bold ${da ? "text-ok" : ""}`} aria-live="polite">Länge {z(laenge)} {da && "Kürzer geht es nicht: Die Strecke steht senkrecht."}</p>
    </Karte>
    <Merke><T>{art === "e" ? "Zur Ebene: $d = \\frac{|\\vec n \\cdot \\vec p - d_E|}{|\\vec n|}$. Man setzt P in die linke Seite ein und teilt den Unterschied zur rechten Seite durch die Länge des Normalenvektors. Den Lotfußpunkt findet man mit der Geraden durch P in Richtung $\\vec n$." : "Zur Geraden: Der Vektor von P zum Lotfußpunkt steht senkrecht auf $\\vec r$. Aus $\\overrightarrow{PF_t} \\cdot \\vec r = 0$ folgt $t$. Alternativ: $d = \\frac{|(\\vec p - \\vec a) \\times \\vec r|}{|\\vec r|}$, also Parallelogrammfläche durch Grundseite."}</T></Merke>
    <Karte titel="Mehr Abstände, dieselbe Idee"><T>{`Parallele Ebenen oder eine zur Ebene parallele Gerade: irgendeinen Punkt der einen nehmen und seinen Abstand zur anderen ausrechnen. Hier: $${etx(e)}$ und $P${ptx(P)}$ ergeben $\\frac{|${zt(skalar(e.n, P))} - ${zt(e.d)}|}{${zt(betrag(e.n))}} = ${zt(abstandPE(P, e))}$.`}</T></Karte>
  </>;
}
