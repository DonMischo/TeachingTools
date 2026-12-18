"use client";
/**
 * ④ Weg & Daten: Wohin reist eine Suchanfrage, wer erfährt dabei was, und wer verdient daran?
 * Fünf Stationen, dazwischen Pakete (Anfrage, Antwort, Daten, Geld). Drei Schalter: Suchmaschine,
 * angeklickte Seite, Blocker. Die Schritte rechnet lib/suche/weg.ts; hier wird nur gezeigt.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { MASCHINEN } from "@/lib/suche/maschinen";
import { ORT_NAME, ZIELE, wegSchritte, wissenBis, type Ort, type Paket, type PaketArt, type ZielId } from "@/lib/suche/weg";

const ORT: Record<Ort, { x: number; y: number; icon: string }> = {
  du: { x: 78, y: 150, icon: "🧒" },
  maschine: { x: 320, y: 52, icon: "🔎" },
  seite: { x: 562, y: 150, icon: "📄" },
  netz: { x: 446, y: 256, icon: "📡" },
  firma: { x: 194, y: 256, icon: "🏬" },
};
const ART: Record<PaketArt, { farbe: string; icon: string; name: string }> = {
  anfrage: { farbe: "#3b82f6", icon: "✉️", name: "Anfrage" },
  antwort: { farbe: "#14b8a6", icon: "📄", name: "Antwort" },
  daten: { farbe: "#d946ef", icon: "👤", name: "Daten über dich" },
  geld: { farbe: "#eab308", icon: "🪙", name: "Geld" },
};
const LEITUNGEN: [Ort, Ort][] = [["du", "maschine"], ["du", "seite"], ["du", "netz"], ["firma", "maschine"], ["firma", "netz"], ["netz", "seite"]];

const HALB = { b: 64, h: 30 };   // halbe Breite und Höhe einer Station

/** Leicht gebogene Bahn vom Rand einer Station zum Rand der nächsten; Hin- und Rückweg liegen nebeneinander. */
function bahn(von: Ort, nach: Ort): string {
  const a = ORT[von], b = ORT[nach];
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  // so weit ist es von der Mitte bis zum Rand des Kastens, dazu Platz für das Paket selbst
  const rand = Math.min(HALB.b / Math.abs(ux || 1e-6), HALB.h / Math.abs(uy || 1e-6)) + 18;
  const x1 = a.x + ux * rand, y1 = a.y + uy * rand, x2 = b.x - ux * rand, y2 = b.y - uy * rand;
  const mx = (x1 + x2) / 2 - uy * 14, my = (y1 + y2) / 2 + ux * 14;
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

function PaketBild({ p, nr }: { p: Paket; nr: number }) {
  const a = ART[p.art];
  return (
    <g className={`su-paket ${p.gestoppt ? "su-stopp" : ""}`} style={{ offsetPath: `path("${bahn(p.von, p.nach)}")`, animationDelay: `${nr * 350}ms` }}>
      <rect x={-15} y={-12} width={30} height={24} rx={7} style={{ fill: a.farbe, stroke: "var(--surface)", strokeWidth: 2 }} />
      <text y={5} textAnchor="middle" fontSize="13">{p.gestoppt ? "🛡️" : p.versprochen ? "🏷️" : a.icon}</text>
    </g>
  );
}

export default function Datenweg() {
  const melden = useSimMelden();
  const [mId, setMId] = useState(MASCHINEN[0].id);
  const [zId, setZId] = useState<ZielId>("koeder");
  const [blocker, setBlocker] = useState(false);
  const [n, setN] = useState(1);
  const gemeldet = useRef(false);
  const m = MASCHINEN.find(x => x.id === mId)!, ziel = ZIELE.find(z => z.id === zId)!;
  const schritte = useMemo(() => wegSchritte(m, ziel, blocker), [m, ziel, blocker]);
  const schritt = schritte[Math.min(n, schritte.length) - 1];
  const fertig = n >= schritte.length;
  // Jeder Schalter beginnt die Reise von vorn (die Wege sind verschieden lang)
  const stelle = (tun: () => void) => { tun(); setN(1); };
  useEffect(() => {
    if (fertig && !gemeldet.current) { gemeldet.current = true; melden.erkundet(`Weg der Daten verfolgt: ${m.name}, ${ziel.name}${blocker ? ", mit Blocker" : ""}`, "weg"); }
  }, [fertig]); // eslint-disable-line react-hooks/exhaustive-deps

  const bisher = schritte.slice(0, n);
  const wissen = wissenBis(schritte, n);
  const kasse = (o: Ort) => bisher.flatMap(s => s.pakete).filter(p => p.art === "geld" && !p.versprochen && p.nach === o).length;
  const aktiv = (o: Ort) => schritt.pakete.some(p => p.von === o || p.nach === o);
  const anDritte = bisher.flatMap(s => s.pakete).filter(p => p.art === "daten" && !p.gestoppt).length;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Eine Suche ist eine Reise: Deine Anfrage wandert zur Suchmaschine, dein Klick zu einer Seite, und manchmal reisen Daten über dich
        heimlich weiter. Stell ein, wo du suchst und was du anklickst. Dann verfolge Schritt für Schritt, <b>wer was erfährt</b> und <b>wer Geld verdient</b>.
      </p>
      <div className="grid gap-2 md:grid-cols-3">
        <div className="card p-3 flex flex-col gap-1.5" role="group" aria-label="Suchmaschine">
          <span className="label">Ich suche mit …</span>
          <div className="flex flex-wrap gap-1">
            {MASCHINEN.map(x => <button key={x.id} className={`chip ${mId === x.id ? "chip-on" : ""}`} aria-pressed={mId === x.id} onClick={() => stelle(() => setMId(x.id))}>{x.icon} {x.name}</button>)}
          </div>
        </div>
        <div className="card p-3 flex flex-col gap-1.5" role="group" aria-label="Angeklickte Seite">
          <span className="label">Ich klicke auf …</span>
          <div className="flex flex-wrap gap-1">
            {ZIELE.map(z => <button key={z.id} className={`chip ${zId === z.id ? "chip-on" : ""}`} aria-pressed={zId === z.id} onClick={() => stelle(() => setZId(z.id))}>{z.name}</button>)}
          </div>
          <span className="text-xs text-muted">{ziel.text}</span>
        </div>
        <div className="card p-3 flex flex-col gap-1.5">
          <span className="label">Schutz</span>
          <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
            <input type="checkbox" checked={blocker} onChange={e => stelle(() => setBlocker(e.target.checked))} /> 🛡️ Tracking-Blocker im Browser
          </label>
          <span className="text-xs text-muted">Er lädt die Bausteine fremder Werbenetze nicht. Gegen das, was die Suchmaschine selbst speichert, hilft er nicht.</span>
        </div>
      </div>

      <div className="card p-2">
        <svg viewBox="0 0 640 300" className="w-full h-auto max-h-[330px]" role="img"
          aria-label={`Schritt ${n} von ${schritte.length}: ${schritt.titel}. ${schritt.pakete.map(p => `${p.text} von ${ORT_NAME[p.von]} an ${ORT_NAME[p.nach]}${p.gestoppt ? " (vom Blocker gestoppt)" : ""}`).join(". ")}`}>
          {LEITUNGEN.map(([a, b]) => <line key={a + b} x1={ORT[a].x} y1={ORT[a].y} x2={ORT[b].x} y2={ORT[b].y} style={{ stroke: "var(--border)", strokeWidth: 1.2, strokeDasharray: "2 5" }} />)}
          <g key={`${mId}${zId}${blocker}${n}`}>
            {schritt.pakete.map((p, i) => (
              <path key={i} d={bahn(p.von, p.nach)} fill="none" className="su-strich" style={{ stroke: ART[p.art].farbe, strokeWidth: 2.5, opacity: p.gestoppt ? 0.35 : 0.9 }} />
            ))}
          </g>
          {(Object.keys(ORT) as Ort[]).map(o => {
            const { x, y, icon } = ORT[o], an = aktiv(o), geld = kasse(o);
            const weiss = wissen.filter(w => w.wer === o && w.speichert).length;
            const name = o === "maschine" ? m.name : o === "seite" ? ziel.seite.domain : o === "netz" ? "Werbenetz AdKit" : ORT_NAME[o];
            return (
              <g key={o} transform={`translate(${x} ${y})`}>
                <rect x={-HALB.b} y={-HALB.h} width={HALB.b * 2} height={HALB.h * 2} rx={14} style={{ fill: "var(--surface)", stroke: an ? "var(--accent)" : "var(--border)", strokeWidth: an ? 3 : 1.5 }} />
                <text y={-4} textAnchor="middle" fontSize="22">{o === "maschine" ? m.icon : icon}</text>
                <text y={18} textAnchor="middle" fontSize={name.length > 18 ? 9.5 : 10.5} fontWeight="800" style={{ fill: "var(--text)" }}>{name}</text>
                {geld > 0 && <text x={62} y={-34} textAnchor="end" fontSize="16">{"🪙".repeat(Math.min(geld, 3))}</text>}
                {weiss > 0 && o !== "du" && (
                  <g transform="translate(58 28)">
                    <circle r={10} style={{ fill: ART.daten.farbe }} />
                    <text y={4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{weiss}</text>
                  </g>
                )}
              </g>
            );
          })}
          <g key={`p${mId}${zId}${blocker}${n}`}>
            {schritt.pakete.map((p, i) => <PaketBild key={i} p={p} nr={i} />)}
          </g>
        </svg>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted" aria-label="Zeichenerklärung">
          {(Object.keys(ART) as PaketArt[]).map(a => <li key={a}><span className="inline-block size-2.5 rounded-sm mr-1" style={{ background: ART[a].farbe }} aria-hidden />{ART[a].name}</li>)}
          <li><span className="inline-block size-2.5 rounded-full mr-1" style={{ background: ART.daten.farbe }} aria-hidden />Zahl: so viel behält die Station über dich</li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={fertig} onClick={() => setN(n + 1)}>▶ Nächster Schritt</button>
        <button className="btn-secondary" disabled={n === 1} onClick={() => setN(n - 1)}>◀ Zurück</button>
        <button className="btn-secondary" disabled={n === 1} onClick={() => setN(1)}>↺ Von vorn</button>
        <span className="text-sm text-muted">Schritt <b className="text-fg">{n}</b> von {schritte.length}</span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div key={`${mId}${zId}${blocker}${n}`} className="su-schritt card p-3 flex flex-col gap-2" aria-live="polite">
          <h3 className="font-black">{n}. {schritt.titel}</h3>
          <p className="text-sm">{schritt.text}</p>
          {schritt.pakete.map((p, i) => (
            <div key={i} className="rounded-xl border border-line p-2 text-xs" style={{ borderLeft: `5px solid ${ART[p.art].farbe}` }}>
              <b>{p.gestoppt ? "🛡️" : p.versprochen ? "🏷️" : ART[p.art].icon} {p.text}: {ORT_NAME[p.von]} ➜ {p.nach === "maschine" ? m.name : ORT_NAME[p.nach]}</b>
              {p.gestoppt && <span className="font-black text-ok"> · gestoppt</span>}
              <ul className="flex flex-wrap gap-1 pt-1">{p.inhalt.map(x => <li key={x} className={`chip !py-0 ${p.gestoppt ? "line-through opacity-60" : ""}`}>{x}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="label">🗂️ Wer weiß jetzt was über dich?</h3>
          <p className="text-xs text-muted">💾 wird behalten · 🧹 wird nicht behalten</p>
          {wissen.length === 0 ? <p className="text-sm text-muted">Noch niemand.</p> : (
            <ul className="flex flex-col gap-1 text-sm">
              {wissen.map((w, i) => (
                <li key={i} className={`${i >= wissen.length - schritt.wissen.length ? "su-schritt" : ""} ${w.speichert ? "" : "text-muted"}`}>
                  <span aria-hidden>{w.speichert ? "💾" : "🧹"}</span> <b>{w.wer === "maschine" ? m.name : w.wer === "seite" ? ziel.seite.domain : ORT_NAME[w.wer]}:</b> {w.was}
                </li>
              ))}
            </ul>
          )}
          {fertig && (
            <p className="text-sm border-t border-line pt-2">
              <b>Bilanz:</b>{" "}
              {anDritte > 0 ? <>Daten über dich gingen an <b>Dritte</b>, also an jemanden, den du nie aufgerufen hast. </> : <>Kein Paket mit Daten ging an Dritte. </>}
              {(["maschine", "netz", "seite"] as Ort[]).filter(o => kasse(o) > 0).length
                ? <>Geld bekommen: {(["maschine", "netz", "seite"] as Ort[]).filter(o => kasse(o) > 0).map(o => o === "maschine" ? m.name : o === "seite" ? ziel.seite.domain : "AdKit").join(", ")}. Bezahlt hat die Firma, die wirbt: Sie hofft, dass du bei ihr kaufst.</>
                : <>Niemand hat an dieser Suche Geld verdient.</>}
              {" "}Stell die Schalter um und vergleiche.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
