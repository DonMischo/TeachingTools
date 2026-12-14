"use client";
/**
 * Figur anpassen: Gesicht, Haar, Kleidung und Zubehör (die Wahl steckt in avatar.stil, Umsetzung in anpassen.ts).
 * Was zur Klasse nicht passt (Frisur unter dem Helm, Farben einer Rüstung), bleibt gesperrt und sagt warum.
 */
import type { ReactNode } from "react";
import type { Avatar } from "./avatar";
import {
  AUGEN, AUGENFARBEN, BRILLEN, HAARFARBEN, HAARSTILE, KLEIDERFARBEN, KOPFSCHMUCK, LEIBSCHMUCK, MUND,
  darfHaar, darfKleidung, darfKopfschmuck, type Stil,
} from "./anpassen";

/** Alles zurück auf die Standardfigur der Klasse */
export const STIL_LEER: Partial<Stil> = {
  augen: undefined, augenFarbe: undefined, mund: undefined, haar: undefined, haarFarbe: undefined,
  oben: undefined, unten: undefined, kopf: undefined, brille: undefined, leib: undefined,
};

const css = (h: number) => `#${h.toString(16).padStart(6, "0")}`;
const chip = (an: boolean, aus = false) =>
  `px-2 py-1 rounded-lg text-xs font-bold border ${aus ? "opacity-40 cursor-not-allowed border-line" : an ? "border-accent bg-accent text-accent-fg" : "border-line hover:border-accent"}`;

function Zeile({ titel, hinweis, children }: { titel: string; hinweis?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{titel}{hinweis && <span className="ml-1.5 normal-case font-semibold">· {hinweis}</span>}</div>
      <div className="flex flex-wrap gap-1 items-center">{children}</div>
    </div>
  );
}

function Auswahl<T extends string>({ liste, wert, onWahl, aus, standard = "Standard" }: {
  liste: readonly { id: T; name: string }[]; wert: T | undefined; onWahl: (w: T | undefined) => void; aus?: boolean; standard?: string;
}) {
  return (
    <>
      <button type="button" disabled={aus} onClick={() => onWahl(undefined)} aria-pressed={wert === undefined} className={chip(wert === undefined, aus)}>{standard}</button>
      {liste.map(e => (
        <button key={e.id} type="button" disabled={aus} onClick={() => onWahl(e.id)} aria-pressed={wert === e.id} className={chip(wert === e.id, aus)}>{e.name}</button>
      ))}
    </>
  );
}

function Farben({ farben, wert, onWahl, aus, beschriftung, namen }: {
  farben: readonly number[]; wert: number | undefined; onWahl: (i: number | undefined) => void; aus?: boolean; beschriftung: string; namen?: readonly string[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5 items-center" role="group" aria-label={beschriftung}>
      <button type="button" disabled={aus} onClick={() => onWahl(undefined)} aria-pressed={wert === undefined} aria-label={`${beschriftung}: Standard`} title="Standard"
        className={`w-6 h-6 rounded-full border-2 text-[10px] leading-none ${aus ? "opacity-40 cursor-not-allowed" : ""} ${wert === undefined ? "border-accent" : "border-line"}`}>↺</button>
      {farben.map((f, i) => (
        <button key={f} type="button" disabled={aus} onClick={() => onWahl(i)} aria-pressed={wert === i} aria-label={`${beschriftung} ${namen?.[i] ?? i + 1}`} title={namen?.[i]}
          className={`w-6 h-6 rounded-full border-2 ${aus ? "opacity-40 cursor-not-allowed" : ""} ${wert === i ? "border-accent scale-110" : "border-line"}`} style={{ background: css(f) }} />
      ))}
    </div>
  );
}

export default function AnpassenFelder({ avatar, onStil }: { avatar: Avatar; onStil: (patch: Partial<Stil>) => void }) {
  const s: Stil = avatar.stil ?? {};
  const haarOk = darfHaar(avatar.klasse), kopfOk = darfKopfschmuck(avatar.klasse), kleidOk = darfKleidung(avatar.klasse);
  const hutHinweis = haarOk ? undefined : "nicht mit Hut oder Helm";
  return (
    <div className="flex flex-col gap-2.5 min-w-0 flex-1" data-anpassen>
      <Zeile titel="Augen"><Auswahl liste={AUGEN} wert={s.augen} onWahl={augen => onStil({ augen })} /></Zeile>
      <Zeile titel="Augenfarbe"><Farben farben={AUGENFARBEN.map(f => f.hell)} namen={AUGENFARBEN.map(f => f.name)} wert={s.augenFarbe} onWahl={augenFarbe => onStil({ augenFarbe })} beschriftung="Augenfarbe" /></Zeile>
      <Zeile titel="Mund"><Auswahl liste={MUND} wert={s.mund} onWahl={mund => onStil({ mund })} /></Zeile>
      <Zeile titel="Frisur" hinweis={hutHinweis}><Auswahl liste={HAARSTILE} wert={s.haar} onWahl={haar => onStil({ haar })} aus={!haarOk} /></Zeile>
      <Zeile titel="Haarfarbe"><Farben farben={HAARFARBEN} wert={s.haarFarbe} onWahl={haarFarbe => onStil({ haarFarbe })} beschriftung="Haarfarbe" /></Zeile>
      <Zeile titel="Oberteil" hinweis={kleidOk ? undefined : "nur bei »Normal«"}><Farben farben={KLEIDERFARBEN} wert={s.oben} onWahl={oben => onStil({ oben })} aus={!kleidOk} beschriftung="Oberteil" /></Zeile>
      <Zeile titel="Hose" hinweis={kleidOk ? undefined : "nur bei »Normal«"}><Farben farben={KLEIDERFARBEN} wert={s.unten} onWahl={unten => onStil({ unten })} aus={!kleidOk} beschriftung="Hose" /></Zeile>
      <Zeile titel="Kopfschmuck" hinweis={kopfOk ? undefined : "nicht mit Hut oder Helm"}><Auswahl liste={KOPFSCHMUCK} wert={s.kopf} onWahl={kopf => onStil({ kopf })} aus={!kopfOk} standard="Keiner" /></Zeile>
      <Zeile titel="Brille"><Auswahl liste={BRILLEN} wert={s.brille} onWahl={brille => onStil({ brille })} standard="Keine" /></Zeile>
      <Zeile titel="Dazu"><Auswahl liste={LEIBSCHMUCK} wert={s.leib} onWahl={leib => onStil({ leib })} standard="Nichts" /></Zeile>
      <button type="button" onClick={() => onStil(STIL_LEER)} disabled={!avatar.stil} className="self-start text-xs font-bold underline disabled:opacity-40 disabled:no-underline">↺ Alles zurücksetzen</button>
    </div>
  );
}
