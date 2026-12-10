"use client";
import { useEffect, useState } from "react";
import { erzeuge, kannHacken, punkteKnoten, sichtbar, starte, tick, alarmRate, SPERRE, type Netz, type Typ } from "@/lib/hacking/knoten";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const DX = 150, DY = 120, RAND = 70;
const SYMBOL: Record<Typ, string> = { normal: "◈", fest: "🔒", daten: "💾", start: "▶", kern: "☢", firewall: "◈" };
const NAME: Record<Typ, string> = { normal: "Knoten", fest: "Fester Knoten (langsam)", daten: "Datenknoten (Alarm −20)", start: "Dein Startknoten", kern: "Der Kern", firewall: "Knoten" };

export default function Knoten({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [n, setN] = useState<Netz>(() => erzeuge(zufall(neuerSeed())));
  const wechsle = (md: boolean) => setN(erzeuge(zufall(neuerSeed()), 5, 4, md));
  const { erg, melde } = useEnde(onEnde);

  useEffect(() => {
    if (n.ende) return;
    const t = setInterval(() => setN(x => tick(x, 0.1)), 100);
    return () => clearInterval(t);
  }, [n.ende]);
  useEffect(() => {
    if (n.ende === "sieg") melde(true, punkteKnoten(n), `Kern übernommen (${n.md ? "Mankind Divided" : "Human Revolution"}) bei ${Math.round(n.alarm)} % Alarm in ${n.zeit.toFixed(0)} s.`);
    else if (n.ende === "entdeckt") melde(false, 0, "Der Alarm hat 100 % erreicht – du wurdest zurückverfolgt.");
  }, [n, melde]);

  const W = RAND * 2 + (n.spalten - 1) * DX, H = RAND * 2 + (n.zeilen - 1) * DY;
  const pos = (id: number) => [RAND + n.knoten[id].x * DX, RAND + n.knoten[id].y * DY] as const;
  const rate = alarmRate(n);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 flex-wrap items-center" role="group" aria-label="Variante">
        <span className="hx-mono text-xs opacity-70">VARIANTE</span>
        <button className={`hx-btn ${!n.md ? "hx-feld an" : ""}`} disabled={!!erg} onClick={() => wechsle(false)}>Human Revolution</button>
        <button className={`hx-btn ${n.md ? "hx-feld an" : ""}`} disabled={!!erg} onClick={() => wechsle(true)}>Mankind Divided: Dunkelheit + Firewalls</button>
      </div>
      <div className="flex items-center gap-3 flex-wrap hx-mono text-sm">
        <span>ALARM {Math.round(n.alarm)} %</span>
        <div className={`hx-zeit flex-1 min-w-40 ${n.alarm > 70 ? "gefahr" : ""}`}><i style={{ width: `${n.alarm}%` }} /></div>
        <span className="opacity-70">+{rate.toFixed(1)} %/s</span>
      </div>
      <div className="hx-box p-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[28rem]" role="group" aria-label="Netzwerk aus Knoten">
          <defs><filter id="hx-k-bloom" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
          <g filter="url(#hx-k-bloom)">
            {n.kanten.filter(([a, b]) => sichtbar(n, a) && sichtbar(n, b)).map(([a, b]) => {
              const [x1, y1] = pos(a), [x2, y2] = pos(b);
              const an = n.knoten[a].mein && n.knoten[b].mein;
              return <line key={`${a}-${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--hx)" strokeWidth={an ? 3.5 : 1.5} opacity={an ? 1 : 0.35} className={an ? "hx-paket" : ""} />;
            })}
          </g>
          {n.knoten.filter(k => sichtbar(n, k.id)).map(k => {
            const [x, y] = pos(k.id);
            const geht = kannHacken(n, k.id);
            const aktiv = n.aktiv === k.id;
            const farbe = k.typ === "kern" ? "#ff3b5c" : k.typ === "daten" ? "#7ff5a0" : k.typ === "fest" ? "#ff9d2e" : "var(--hx)";
            return (
              <g key={k.id} onClick={() => geht && setN(s => starte(s, k.id))} className={geht ? "hx-knoten" : ""} role={geht ? "button" : undefined} tabIndex={geht ? 0 : -1}
                aria-label={`${NAME[k.typ]}${k.mein ? ", übernommen" : geht ? ", jetzt hackbar" : ""}`}
                onKeyDown={e => { if (geht && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setN(s => starte(s, k.id)); } }}>
                <circle cx={x} cy={y} r={30} fill={k.mein ? farbe : "#04141a"} fillOpacity={k.mein ? 0.35 : 1} stroke={farbe} strokeWidth={geht ? 3.5 : 2} opacity={k.mein || geht || aktiv ? 1 : 0.5} filter="url(#hx-k-bloom)" />
                {aktiv && <circle cx={x} cy={y} r={38} fill="none" stroke="#fff" strokeWidth={4} strokeDasharray={`${n.fortschritt * 238} 238`} transform={`rotate(-90 ${x} ${y})`} />}
                <text x={x} y={y + 8} textAnchor="middle" fontSize={22} fill="#fff">{k.typ === "firewall" && k.ausgeloest ? "🔥" : SYMBOL[k.typ]}</text>
                {!k.mein && k.typ !== "kern" && <text x={x} y={y + 50} textAnchor="middle" fontSize={11} fill={farbe} className="hx-mono">{k.zeit.toFixed(1)} s</text>}
              </g>
            );
          })}
        </svg>
      </div>
      {n.sperre > 0 && <p className="hx-mono text-sm hx-glow" role="status" style={{ ["--hx" as string]: "#ff7a3b" }}>🔥 FIREWALL! Der Hack steckt fest: noch {n.sperre.toFixed(1)} s von {SPERRE} s.</p>}
      <p className="hx-mono text-xs opacity-70">{n.md ? "Mankind Divided: Du siehst nur die Nachbarn deiner Knoten. Manche Knoten sind Firewalls – sie halten dich beim ersten Angriff kurz auf und erhöhen den Alarm. " : ""}▶ Start · 🔒 fest (5 s) · 💾 Daten (Alarm −20) · ☢ Kern. Leuchtende Ränder sind jetzt hackbar. Mit jedem übernommenen Knoten steigt der Alarm schneller.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
