"use client";
/** Kleine Karte zum Auswählen (Aufstellung vor dem Duell, Raumkampf im Verlies): Bild, Sterne und die fünf Werte auf einen Blick. */
import type { ReactNode } from "react";
import { KLASSEN, WERTE, t, type Karte, type Sprache, type Wert } from "@/lib/bestiarium/daten";
import { WesenBild } from "./WesenBild";

export function KleinKarte({ karte, sprache, gewaehlt, aus, studiert, betont, onClick, marke, titel }: {
  karte: Karte; sprache: Sprache; gewaehlt?: boolean;
  /** nicht wählbar (verbraucht oder kein Platz mehr) */
  aus?: boolean;
  /** studierte Karte: goldener Rand */
  studiert?: boolean;
  /** Werte, auf die es gerade ankommt (Schwerpunkt des Gegners, Werte des Verlieses) */
  betont?: Wert[];
  onClick?: () => void;
  /** Zahl oder Zeichen oben rechts (zum Beispiel der Wert im Raumkampf) */
  marke?: ReactNode;
  titel?: string;
}) {
  const kl = KLASSEN[karte.klasse];
  const inhalt = (
    <>
      <div className="flex items-center justify-between gap-1 text-[10px]">
        <span className="truncate font-bold">{t(karte.name, sprache)}</span>
        <span className="shrink-0" style={{ color: "#f59e0b" }}>{"★".repeat(karte.sterne)}</span>
      </div>
      <div className="relative flex justify-center rounded-md" style={{ background: `${kl.farbe}22` }}>
        <WesenBild karte={karte} groesse={48} art="karte" />
        {marke !== undefined && <span className="absolute right-0.5 top-0.5 rounded bg-surface/90 px-1 text-xs font-black tabular-nums shadow">{marke}</span>}
      </div>
      <div className="mt-0.5 grid grid-cols-5 text-center text-[10px] leading-tight">
        {WERTE.map(w => {
          const wichtig = betont?.includes(w.key);
          return <span key={w.key} title={t(w.name, sprache)} className={wichtig ? "rounded font-black" : betont?.length ? "text-muted opacity-70" : ""} style={wichtig ? { background: `${kl.farbe}33` } : undefined}>{w.icon}<br />{karte.werte[w.key]}</span>;
        })}
      </div>
      <div className="mt-0.5 truncate text-center text-[9px]" style={{ color: kl.farbe }}>{kl.icon} {t(kl.faehigkeit, sprache)}</div>
    </>
  );
  const klasse = `relative w-[108px] shrink-0 rounded-xl border-2 bg-surface p-1 text-left ${gewaehlt ? "ring-2 ring-accent shadow-lg" : ""} ${aus ? "opacity-40" : ""}`;
  const stil = { borderColor: studiert ? "#f59e0b" : kl.farbe };
  if (!onClick) return <div className={klasse} style={stil} title={titel}>{inhalt}</div>;
  return (
    <button type="button" onClick={() => !aus && onClick()} aria-disabled={aus} aria-pressed={!!gewaehlt} title={titel}
      className={`${klasse} transition-transform ${aus ? "" : "hover:-translate-y-0.5"}`} style={stil}>
      {inhalt}
      {gewaehlt && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-fg shadow">✓</span>}
    </button>
  );
}
