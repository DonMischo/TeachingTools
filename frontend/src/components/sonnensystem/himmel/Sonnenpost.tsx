"use client";
/** Spiel »Wo bin ich?«: aus dem Sonnenstand auf einer Postkarte die Breite (und das Datum) finden. */
import { useEffect, useId, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { Knopfgruppe } from "../Bedienung";
import { Regler } from "./Teile";
import { ORTE } from "@/lib/sonnensystem/himmel";
import {
  NEIGUNG_ERDE, befund, datumsText, deklination, neuePost, passt, type Befund, type Post,
} from "@/lib/sonnensystem/jahreszeiten";

const GRAD = Math.PI / 180;
const breiteText = (b: number) => (b === 0 ? "0° (Äquator)" : `${Math.abs(Math.round(b))}° ${b > 0 ? "Nord" : "Süd"}`);
function dauer(stunden: number, kurz = false): string {
  const min = Math.round(stunden * 60);
  return kurz ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 60)} Stunden ${min % 60} Minuten`;
}
const stand = (b: Befund) => (b.richtung === "senkrecht" ? "genau senkrecht am Himmel" : `${Math.round(b.hoehe)}° hoch im ${b.richtung}`);

const SCHILDER = ORTE.filter(o => o.id !== "tromso");

/** Die Erdkugel von der Seite: Breitenkreise erscheinen als Bögen. */
function Globus({ breite }: { breite: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const R = 100;
  const kreis = (b: number) => {
    const y = -R * Math.sin(b * GRAD), r = R * Math.cos(b * GRAD);
    return `M${-r} ${y}A${r} ${r * 0.16} 0 0 0 ${r} ${y}`;
  };
  return (
    <svg viewBox="-112 -110 300 220" className="w-full max-w-xs mx-auto" role="img" aria-label={`Erdkugel mit dem Breitenkreis ${breiteText(breite)}`}>
      <defs>
        <radialGradient id={`e${id}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0c2a4d" />
        </radialGradient>
      </defs>
      <circle r={R + 6} fill="#38bdf8" opacity={0.12} />
      <circle r={R} fill={`url(#e${id})`} />
      {[-60, -30, 30, 60].map(b => <path key={b} d={kreis(b)} fill="none" stroke="#e0f2fe" strokeOpacity={0.2} />)}
      <path d={kreis(0)} fill="none" stroke="#e0f2fe" strokeOpacity={0.55} />
      {SCHILDER.map(o => {
        const y = -R * Math.sin(o.breite * GRAD);
        return (
          <g key={o.id}>
            <line x1={R * Math.cos(o.breite * GRAD)} x2={104} y1={y} y2={y} stroke="#94a3b8" strokeOpacity={0.45} strokeDasharray="2 3" />
            <text x={106} y={y + 3} fontSize={10} fill="#cbd5e1">{o.name.split(" (")[0]}</text>
          </g>
        );
      })}
      <path d={kreis(breite)} fill="none" stroke="#fbbf24" strokeWidth={7} strokeOpacity={0.3} />
      <path d={kreis(breite)} fill="none" stroke="#fde68a" strokeWidth={2} />
    </svg>
  );
}

export function Sonnenpost({ geloest, onGeloest }: { geloest: readonly string[]; onGeloest: (id: string) => void }) {
  const [post, setPost] = useState<Post | null>(null);
  const [breite, setBreite] = useState(0);
  const [tag, setTag] = useState(1);
  const [richtig, setRichtig] = useState(false);
  const [hinweis, setHinweis] = useState<string | null>(null);

  const neu = (stufe: 1 | 2) => { setPost(neuePost(Math.random, stufe)); setRichtig(false); setHinweis(null); };
  // Gewürfelt wird erst im Browser, sonst passt die Karte nicht zum Server-Bild.
  useEffect(() => neu(1), []);
  if (!post) return null;

  const soll = befund(post.breite, post.tag);
  const sonnenbreite = deklination(post.tag, NEIGUNG_ERDE);
  const abschicken = () => {
    if (passt(post, breite, tag)) {
      setRichtig(true);
      setHinweis(null);
      onGeloest(`post-${post.stufe}`);
      return;
    }
    const ist = befund(breite, post.stufe === 1 ? post.tag : tag);
    const dort = ist.hoehe <= 0 ? "Dort ginge die Sonne gar nicht auf." : `Dort stünde die Sonne mittags ${stand(ist)}, der Tag dauerte ${dauer(ist.stunden, true)}.`;
    setHinweis(`${dort} Auf der Karte steht: ${stand(soll)} und ${dauer(soll.stunden, true)}.`);
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="text-sm font-black text-slate-100">Wo bin ich?</h3>
        <Knopfgruppe
          werte={[{ wert: 1, name: `Datum bekannt${geloest.includes("post-1") ? " ✓" : ""}` }, { wert: 2, name: `Datum gesucht${geloest.includes("post-2") ? " ✓" : ""}` }]}
          aktiv={post.stufe} onWahl={neu}
        />
      </div>

      {/* Luftpost-Rand als Streifen, innen Karte mit Briefmarke */}
      <div className="rounded-xl p-2 bg-[repeating-linear-gradient(135deg,#e11d48_0_10px,#fef3c7_10px_20px,#2563eb_20px_30px,#fef3c7_30px_40px)] shadow-lg shadow-black/40">
        <div className="rounded-md bg-amber-50 p-3 flex gap-3 text-slate-800">
          <p className="flex-1 min-w-0 text-sm font-bold italic leading-relaxed">
            {post.stufe === 1 ? `Heute ist der ${datumsText(post.tag)}.` : "Welcher Tag heute ist, verrate ich nicht."}{" "}
            Mittags steht die Sonne {stand(soll)}. Der Tag dauert {dauer(soll.stunden)}. Wo bin ich?<br />
            Liebe Grüße!
          </p>
          <svg viewBox="0 0 60 72" className="w-14 shrink-0 self-start" aria-hidden="true">
            <rect x={3} y={3} width={54} height={66} fill="#fff" stroke="#fffbeb" strokeWidth={5} strokeDasharray="1 6" strokeLinecap="round" />
            <rect x={8} y={8} width={44} height={56} fill="#7dd3fc" />
            <circle cx={30} cy={28} r={16} fill="#fde68a" opacity={0.6} />
            <circle cx={30} cy={28} r={9} fill="#f59e0b" />
            <path d="M8 52Q20 38 32 50T52 46V64H8Z" fill="#15803d" />
            <text x={30} y={60} textAnchor="middle" fontSize={8} fontWeight={900} fill="#f0fdf4">SONNE</text>
          </svg>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center">
        <Globus breite={breite} />
        <div className="space-y-3 min-w-0">
          <Regler name="Geografische Breite" kennung="post-breite" wert={breite} min={-65} max={65} anzeige={breiteText(breite)} onWert={setBreite} />
          {post.stufe === 2 && <Regler name="Tag" kennung="post-tag" wert={tag} min={1} max={365} anzeige={datumsText(tag)} onWert={setTag} />}
          {richtig ? (
            <button className="px-3 py-1.5 rounded-lg text-sm font-black bg-white/10 text-sky-100 hover:bg-white/20" onClick={() => neu(post.stufe)}>Neue Karte</button>
          ) : (
            <button className="px-3 py-1.5 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300" onClick={abschicken}>Antwort abschicken</button>
          )}
        </div>
      </div>

      <Tipp text={hinweis}><p className="mt-2 text-sm text-amber-200">💡 {hinweis}</p></Tipp>
      {richtig && (
        <div role="status" className="mt-2 rounded-lg bg-emerald-400/10 border border-emerald-400/30 px-3 py-2 text-sm text-emerald-50">
          <p><b>✓ Richtig!</b> Die Karte kam von {breiteText(post.breite)}{post.stufe === 2 ? `, geschrieben am ${datumsText(post.tag)} (oder an einem Tag mit gleichem Sonnenstand)` : ""}.</p>
          <p className="mt-1">
            Die Regel: Mittagshöhe = 90° − |Breite − Sonnenbreite|. Am {datumsText(post.tag)} steht die Sonne mittags senkrecht über {breiteText(sonnenbreite)}.
          </p>
        </div>
      )}
    </div>
  );
}
