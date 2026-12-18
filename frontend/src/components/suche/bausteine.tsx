"use client";
/** Kleine Bausteine der Suchwerkstatt: Suchfeld mit Filtern, Trefferkarten, Signalbalken, Stand je Person. */
import { createContext, useContext, useId, type FormEvent, type ReactNode } from "react";
import { url, type Art, type Filter, type Lizenz, type Seite, type Signale } from "@/lib/suche/typen";
import type { Treffer } from "@/lib/suche/ranking";

// ── Was die Person schon geschafft hat (wandert mit dem Konto, useModulSpeicher in Suche.tsx) ─────────────────
export type SucheStand = { erledigt: string[] };
export const LEER_STAND: SucheStand = { erledigt: [] };
export const StandKontext = createContext<{ erledigt: string[]; schaffe: (id: string) => void }>({ erledigt: [], schaffe: () => {} });
export const useSucheStand = () => useContext(StandKontext);

export const ART_ICON: Record<Art, string> = { artikel: "📄", bild: "🖼️", video: "🎬", pdf: "📑", forum: "💬", shop: "🛒" };
export const ART_NAME: Record<Art, string> = { artikel: "Artikel", bild: "Bild", video: "Video", pdf: "PDF", forum: "Forum", shop: "Shop" };
export const LIZENZ_NAME: Record<Lizenz, string> = { frei: "frei nutzbar", geschuetzt: "geschützt", unbekannt: "Lizenz unbekannt" };

export const datumDe = (iso: string) => iso.split("-").reverse().join(".");

// ── Suchfeld ──────────────────────────────────────────────────────────────────────────────────────────────────
export function SuchFeld({ wert, setze, abschicken, filter, setzeFilter, platzhalter = "Suchbegriffe …", knopf = "🔎 Suchen" }: {
  wert: string; setze: (q: string) => void; abschicken: () => void;
  filter?: Filter; setzeFilter?: (f: Filter) => void; platzhalter?: string; knopf?: string;
}) {
  const id = useId();
  const los = (e: FormEvent) => { e.preventDefault(); abschicken(); };
  return (
    <form onSubmit={los} className="card p-3 flex flex-col gap-2">
      <div className="flex gap-2">
        <label htmlFor={`${id}-q`} className="sr-only">Suchanfrage</label>
        <input id={`${id}-q`} className="input flex-1 min-w-0" value={wert} placeholder={platzhalter} autoComplete="off" spellCheck={false}
          onChange={e => setze(e.target.value)} />
        <button type="submit" className="btn-primary whitespace-nowrap">{knopf}</button>
      </div>
      {filter && setzeFilter && (
        <div className="flex flex-wrap gap-3 items-end text-sm">
          <label className="flex flex-col gap-0.5">
            <span className="label">Art</span>
            <select className="input" value={filter.art ?? ""} onChange={e => setzeFilter({ ...filter, art: (e.target.value || undefined) as Art | undefined })}>
              <option value="">alle</option>
              {(Object.keys(ART_NAME) as Art[]).map(a => <option key={a} value={a}>{ART_ICON[a]} {ART_NAME[a]}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="label">Seit</span>
            <select className="input" value={filter.ab ?? ""} onChange={e => setzeFilter({ ...filter, ab: e.target.value || undefined })}>
              <option value="">egal</option>
              <option value="2025-01-01">2025</option>
              <option value="2024-01-01">2024</option>
              <option value="2023-01-01">2023</option>
              <option value="2020-01-01">2020</option>
            </select>
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="label">Lizenz</span>
            <select className="input" value={filter.lizenz ?? ""} onChange={e => setzeFilter({ ...filter, lizenz: (e.target.value || undefined) as Lizenz | undefined })}>
              <option value="">egal</option>
              <option value="frei">frei nutzbar</option>
            </select>
          </label>
          {(filter.art || filter.ab || filter.lizenz) && (
            <button type="button" className="btn-secondary" onClick={() => setzeFilter({})}>Filter zurücksetzen</button>
          )}
        </div>
      )}
    </form>
  );
}

// ── Treffer ───────────────────────────────────────────────────────────────────────────────────────────────────
export function Balken({ signale }: { signale: Signale }) {
  const namen: [keyof Signale, string][] = [["titel", "Titel"], ["text", "Text"], ["links", "Links"], ["frisch", "Frisch"]];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-0.5 text-[11px] text-muted" aria-label="Signale">
      {namen.map(([k, n]) => (
        <div key={k} className="flex items-center gap-1" title={`${n}: ${Math.round(signale[k] * 100)} %`}>
          <span className="w-9 shrink-0">{n}</span>
          <span className="h-1.5 flex-1 rounded-full bg-surface-hover overflow-hidden">
            <span className="block h-full bg-accent" style={{ width: `${Math.round(signale[k] * 100)}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

export const AnzeigePille = () => (
  <span className="inline-block rounded border border-amber-500 px-1.5 text-[11px] font-black uppercase text-amber-600">Anzeige</span>
);

export function TrefferKarte({ t, rang, balken, aktion, zeigeStand }: {
  t: Treffer | { seite: Seite }; rang?: number; balken?: boolean; aktion?: ReactNode; zeigeStand?: boolean;
}) {
  const s = t.seite;
  const anzeige = !!s.anzeige;
  return (
    <article className={`card p-3 flex flex-col gap-1 ${anzeige ? "border-amber-500" : ""}`}>
      <div className="flex items-center gap-2 text-xs text-muted flex-wrap">
        {rang !== undefined && <span className="font-black text-fg">{rang}.</span>}
        {anzeige && <AnzeigePille />}
        <span className="truncate">{url(s)}</span>
      </div>
      <h3 className="font-black text-accent leading-tight">{s.titel}</h3>
      <p className="text-sm">{s.text.length > 150 ? `${s.text.slice(0, 150)} …` : s.text}</p>
      <div className="flex flex-wrap gap-x-3 text-xs text-muted">
        <span>{ART_ICON[s.art]} {ART_NAME[s.art]}</span>
        <span>📅 {datumDe(s.datum)}</span>
        {(s.art === "bild" || s.art === "video") && <span>© {LIZENZ_NAME[s.lizenz]}</span>}
        {zeigeStand && s.stand !== "ok" && <span className="text-bad font-bold">{s.stand === "veraltet" ? "veraltet" : "falsch"}</span>}
      </div>
      {balken && "signale" in t && <Balken signale={t.signale} />}
      {aktion}
    </article>
  );
}

export function TrefferListe({ anzeigen, treffer, balken, leerText }: {
  anzeigen: Treffer[]; treffer: Treffer[]; balken?: boolean; leerText?: string;
}) {
  if (!anzeigen.length && !treffer.length) return <p className="card p-3 text-sm text-muted">{leerText ?? "Keine Treffer."}</p>;
  return (
    <div className="flex flex-col gap-2">
      {anzeigen.map(t => <TrefferKarte key={t.seite.id} t={t} />)}
      {treffer.map((t, i) => <TrefferKarte key={t.seite.id} t={t} rang={i + 1} balken={balken} />)}
    </div>
  );
}

/** Hinweise der Suchmaschine zur Anfrage (Füllwörter, ODER …). */
export const Hinweise = ({ liste }: { liste: string[] }) =>
  liste.length ? <ul className="text-xs text-muted flex flex-col gap-0.5">{liste.map(h => <li key={h}>💡 {h}</li>)}</ul> : null;

export const Erledigt = ({ an }: { an: boolean }) => an ? <span className="text-ok font-black" aria-label="geschafft">✔</span> : null;
