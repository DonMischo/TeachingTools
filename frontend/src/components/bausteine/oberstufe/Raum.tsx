"use client";
/** Der Vektorraum: 3D mit three.js, ohne WebGL (und im Test) als Schrägbild in SVG. */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ebeneImKasten, imKasten, schraeg, type Ding, type V3 } from "@/lib/bausteine/oberstufe/raum";
import type { RaumSzene, Stil } from "./raumSzene";

const namen = (a: string) => [...a].map(k => ("123".includes(k) ? `x${"₁₂₃"[Number(k) - 1]}` : k));
const NICHTS: Ding[] = [];
const nie = () => () => {};
const webglDa = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

export default function Raum({ dinge, bewegt = NICHTS, label, w = 6, unten = -w, hoehe = 460, stil = "labor", blick, achsen = "123" }: {
  dinge: Ding[]; /** eigene Schicht für das, was sich in jedem Bild ändert */ bewegt?: Ding[]; label: string; /** halbe Kantenlänge des Ausschnitts */ w?: number; /** unterer Rand der x₃-Achse */ unten?: number;
  hoehe?: number; stil?: Stil; /** Kamerastandort in Schulkoordinaten */ blick?: V3; /** Namen der Achsen: Ziffern oder Buchstaben, z. B. "zxy" */ achsen?: string;
}) {
  const mitGL = useSyncExternalStore(nie, webglDa, () => false), halter = useRef<HTMLDivElement>(null);
  const [szene, setSzene] = useState<RaumSzene | null>(null), [kaputt, setKaputt] = useState(false);
  useEffect(() => {
    if (!mitGL || kaputt || !halter.current) return;
    let s: RaumSzene | null = null, weg = false;
    import("./raumSzene").then(({ RaumSzene }) => {
      if (weg || !halter.current) return;
      const rgb = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255];
      s = new RaumSzene(halter.current, 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 110, stil, w, unten, namen(achsen));
      setSzene(s);
    }).catch(() => setKaputt(true));
    return () => { weg = true; s?.zerstoere(); setSzene(null); };
  }, [mitGL, kaputt, stil, w, unten, achsen]);
  useEffect(() => { szene?.zeige(dinge); }, [szene, dinge]);
  useEffect(() => { szene?.zeige(bewegt, 1); }, [szene, bewegt]);
  const ort = blick?.join();
  useEffect(() => { if (szene && ort) szene.blick(ort.split(",").map(Number) as V3); }, [szene, ort]);

  if (!mitGL || kaputt) return <Ersatz dinge={[...dinge, ...bewegt]} label={label} w={w} unten={unten} achsen={achsen} />;
  return (
    <div className="flex flex-col gap-1">
      <div ref={halter} role="img" aria-label={label} className="relative w-full overflow-hidden rounded-xl border border-line bg-surface"
        style={{ height: `min(${hoehe}px, 70vh)`, background: stil === "labor" ? "radial-gradient(ellipse at 50% 30%, rgba(120,160,225,.18), transparent 70%)" : "#141a3d" }} />
      <span className="text-xs text-muted">Ziehen dreht, Mausrad oder zwei Finger zoomen.</span>
    </div>
  );
}

function Ersatz({ dinge, label, w, unten, achsen }: { achsen: string; dinge: Ding[]; label: string; w: number; unten: number }) {
  const teile = useMemo(() => {
    const P = (p: V3) => schraeg(p).map(x => x.toFixed(2)).join(" "), aus: React.ReactNode[] = [], d = w * 0.012;
    const linie = (k: string, a: V3, b: V3, f: string, dick = d, str?: boolean) => aus.push(<path key={k} d={`M${P(a)}L${P(b)}`} stroke={f} strokeWidth={dick} strokeDasharray={str ? `${d * 5} ${d * 4}` : undefined} fill="none" strokeLinecap="round" />);
    const text = (k: string, p: V3, t?: string) => t && aus.push(<text key={k} x={schraeg(p)[0] + w * 0.03} y={schraeg(p)[1] - w * 0.03} fontSize={w * 0.09} fontWeight={700} style={{ fill: "var(--text)" }}>{t}</text>);
    ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).forEach((e, i) => { const z = e.map(x => x * w) as V3; linie(`a${i}`, e.map(x => x * (i === 2 ? unten : -w)) as V3, z, "#94a3b8", d * 0.6); text(`t${i}`, z, namen(achsen)[i]); });
    dinge.forEach((x, i) => {
      const k = `d${i}`;
      if (x.art === "punkt" || x.art === "modell") { const [a, b] = schraeg(x.p); aus.push(<circle key={k} cx={a} cy={b} r={d * 2.4} fill={x.farbe} />); text(`${k}t`, x.p, x.name); }
      else if (x.art === "pfeil" || x.art === "strecke") { linie(k, x.von, x.nach, x.farbe, d * 1.4, x.art === "strecke" && x.gestrichelt); if (x.art === "pfeil") { const [a, b] = schraeg(x.nach); aus.push(<circle key={`${k}s`} cx={a} cy={b} r={d * 1.8} fill={x.farbe} />); } text(`${k}t`, x.nach, x.name); }
      else if (x.art === "gerade") { const s = imKasten(x.g, w, unten); if (s) { linie(k, s[0], s[1], x.farbe); text(`${k}t`, s[1], x.name); } }
      else if (x.art === "ebene" || x.art === "flaeche") { const e = x.art === "ebene" ? ebeneImKasten(x.e, w, unten) : x.ecken; if (e.length > 2) aus.push(<path key={k} d={`M${e.map(P).join("L")}Z`} fill={x.farbe} fillOpacity={0.25} stroke={x.farbe} strokeWidth={d * 0.6} />); }
      else if (x.art === "dreh") aus.push(<path key={k} d={`M${x.profil.map(([a, r]) => `${a} ${-r}`).join("L")}L${[...x.profil].reverse().map(([a, r]) => `${a} ${r}`).join("L")}Z`} fill={x.farbe} fillOpacity={0.35} stroke={x.farbe} strokeWidth={d} />);
      else { const [a, b] = schraeg(x.p); aus.push(<rect key={k} x={a - x.b / 2} y={b - x.h} width={x.b} height={x.h} fill="#475569" fillOpacity={0.6} />); }
    });
    return aus;
  }, [dinge, w, unten, achsen]);
  const g = w * 1.45;
  return <svg viewBox={`${-g} ${-w * 1.2} ${2 * g} ${w * 1.6 + Math.min(w, -unten) * 1.05}`} role="img" aria-label={label} className="max-h-[56vh] w-full rounded-xl border border-line">{teile}</svg>;
}
