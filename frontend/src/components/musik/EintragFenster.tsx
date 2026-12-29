"use client";
/** Das Pop-up für jeden Eintrag. Verweise darin öffnen den nächsten; »zurück« führt den Weg wieder heraus. */
import { useEffect, useRef, type ReactNode } from "react";
import { epochenMit, eintrag, stileMit } from "@/lib/musik/daten";
import { jahrText } from "@/lib/musik/text";
import { ARTEN, KLASSEN, REGIONEN, SPIELARTEN, type Eintrag, type Labor, type Person } from "@/lib/musik/typen";
import { Hoerprobe, Nachweis } from "./Hoerprobe";
import { Schwingung } from "./Schwingung";
import { Marken, MitVerweisen } from "./Verweis";
import { Weltkarte } from "./Weltkarte";

function Teil({ titel, children }: { titel: string; children: ReactNode }) {
  return <section className="flex flex-col gap-1.5"><h3 className="text-sm font-bold text-muted">{titel}</h3>{children}</section>;
}
const Absatz = ({ text }: { text: string }) => <p className="max-w-prose leading-relaxed"><MitVerweisen text={text} /></p>;
const Reihe = ({ titel, ids }: { titel: string; ids: string[] }) => (ids.length ? <Teil titel={titel}><Marken ids={ids} /></Teil> : null);
const Punkte = ({ liste }: { liste: string[] }) => (
  <ul className="flex max-w-prose list-disc flex-col gap-1 pl-5 marker:text-accent">{liste.map(m => <li key={m}><MitVerweisen text={m} /></li>)}</ul>
);
const Personen = ({ liste }: { liste: Person[] }) => (liste.length ? (
  <Teil titel="Menschen dahinter"><ul className="flex max-w-prose flex-col gap-1">{liste.map(p => <li key={p.name}><b>{p.name}</b>: {p.wer}</li>)}</ul></Teil>
) : null);

function fakten(e: Eintrag): string[] {
  if (e.art === "instrument") return [`${KLASSEN[e.klasse].name}, ${SPIELARTEN[e.spielart]}`, e.ort, e.seit];
  if (e.art === "stil") return [e.ort, e.zeit];
  if (e.art === "epoche") return [REGIONEN[e.regionen[0]], e.zeit];
  return ["Begriff"];
}

function Inhalt({ e, gehoert, zumLabor }: { e: Eintrag; gehoert: () => void; zumLabor: (l: Labor) => void }) {
  if (e.art === "begriff") return (
    <>
      <Absatz text={e.was} />
      {e.beispiel && <Absatz text={e.beispiel} />}
      {e.labor && <button type="button" className="btn-primary self-start" onClick={() => zumLabor(e.labor!)}>Im Labor anhören</button>}
      <Reihe titel="Dazu passt" ids={e.verwandt} />
    </>
  );
  return (
    <>
      {e.ton && <Hoerprobe key={e.id} m={e.ton} gestartet={gehoert} />}
      {e.hoer && <p className="max-w-prose border-l-4 border-accent pl-3"><b>Hör hin:</b> {e.hoer}</p>}
      <Absatz text={e.was} />
      {e.art === "instrument" && <>
        <Teil titel="So entsteht der Klang">
          <div className="flex items-start gap-3"><span className="shrink-0 text-accent"><Schwingung klasse={e.klasse} className="h-14 w-14" /></span><Absatz text={e.klang} /></div>
        </Teil>
        <Teil titel="Woher und seit wann"><Absatz text={e.geschichte} /></Teil>
        <Weltkarte punkte={[{ id: e.id, name: e.ort, lat: e.lat, lon: e.lon, an: true }]} className="max-w-md" />
        <Reihe titel="In diesen Richtungen zu hören" ids={stileMit(e.id).map(s => s.id)} />
        <Reihe titel="In diesen Zeiten wichtig" ids={epochenMit(e.id).map(s => s.id)} />
        <Reihe titel="Verwandte Instrumente" ids={e.verwandt} />
      </>}
      {e.art === "stil" && <>
        <Teil titel="Daran erkennst du es"><Punkte liste={e.merkmale} /></Teil>
        <Teil titel="Wie es entstand"><Absatz text={e.hintergrund} /></Teil>
        <Personen liste={e.personen} />
        <Reihe titel="Typische Instrumente" ids={e.instrumente} />
        <Reihe titel="Epochen dazu" ids={epochenMit(e.id).map(s => s.id)} />
        <Reihe titel="Verwandte Richtungen" ids={e.verwandt} />
      </>}
      {e.art === "epoche" && <>
        <Teil titel="Das macht die Zeit aus"><Punkte liste={e.merkmale} /></Teil>
        <Teil titel="Stationen">
          <ol className="flex max-w-prose flex-col gap-2 border-l-2 border-line pl-4">
            {e.stationen.map(s => <li key={s.jahr + s.text}><b className="tabular-nums">{jahrText(s.jahr)}</b> <MitVerweisen text={s.text} /></li>)}
          </ol>
        </Teil>
        <Personen liste={e.personen ?? []} />
        <Teil titel="Woher wir das wissen"><Absatz text={e.woher} /></Teil>
        <Reihe titel="Instrumente dieser Zeit" ids={e.instrumente} />
        <Reihe titel="Richtungen dieser Zeit" ids={e.stile} />
      </>}
      <footer className="flex flex-col gap-1 border-t border-line pt-3 text-xs text-muted">
        {e.bild && <Nachweis m={e.bild} was="Bild" />}
        <span>Quellen: {e.quellen.map((q, i) => <span key={q.url}>{i > 0 && ", "}<a href={q.url} target="_blank" rel="noreferrer" className="underline">{q.titel}</a></span>)}</span>
      </footer>
    </>
  );
}

const FOKUS = "button:not(:disabled), a[href], input, [tabindex='0']";

export function EintragFenster({ stapel, zurueck, schliessen, gehoert, zumLabor }: {
  stapel: string[]; zurueck: () => void; schliessen: () => void; gehoert: (name: string) => void; zumLabor: (l: Labor) => void;
}) {
  const e = eintrag(stapel.at(-1) ?? ""), davor = eintrag(stapel.at(-2) ?? "");
  const kasten = useRef<HTMLDivElement>(null), titel = useRef<HTMLHeadingElement>(null), vorher = useRef<HTMLElement | null>(null);
  const offen = !!e;
  useEffect(() => {
    if (!offen) return;
    vorher.current = document.activeElement as HTMLElement | null;
    return () => vorher.current?.focus?.();
  }, [offen]);
  useEffect(() => {
    if (!e) return;
    titel.current?.focus({ preventScroll: true });
    kasten.current?.scrollTo?.(0, 0);
  }, [e]);
  if (!e) return null;

  const taste = (k: React.KeyboardEvent) => {
    k.stopPropagation();
    if (k.key === "Escape") schliessen();
    if (k.key !== "Tab") return;
    const f = [...kasten.current!.querySelectorAll<HTMLElement>(FOKUS)];
    const am = document.activeElement;
    if (k.shiftKey && (am === f[0] || am === titel.current)) { k.preventDefault(); f.at(-1)?.focus(); }
    else if (!k.shiftKey && am === f.at(-1)) { k.preventDefault(); f[0]?.focus(); }
  };
  const bild = "bild" in e ? e.bild : undefined;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-6" onPointerDown={p => { if (p.target === p.currentTarget) schliessen(); }} onKeyDown={taste}>
      <div ref={kasten} role="dialog" aria-modal="true" aria-labelledby="musik-eintrag" data-lexi="aus"
        className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-y-auto rounded-t-2xl border border-line bg-surface shadow-2xl sm:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-3 py-2">
          {davor && <button type="button" onClick={zurueck} aria-label={`Zurück zu ${davor.name}`} className="btn-secondary min-h-11 min-w-0"><span aria-hidden>←</span><span className="truncate">{davor.name}</span></button>}
          <span className="ml-1 truncate text-sm text-muted">{ARTEN[e.art]}</span>
          <button type="button" onClick={schliessen} aria-label="Schließen" className="btn-secondary ml-auto min-h-11 min-w-11 px-0">✕</button>
        </div>
        <div className={`grid gap-5 p-4 sm:p-6 ${bild ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]" : ""}`}>
          <header className="flex flex-col gap-2">
            <h2 ref={titel} id="musik-eintrag" tabIndex={-1} className="text-balance text-3xl font-black tracking-tight outline-hidden hyphens-auto" lang="de">{e.name}</h2>
            {"auch" in e && !!e.auch?.length && <p className="text-sm text-muted">auch: {e.auch.join(", ")}</p>}
            <p className="text-lg leading-snug">{e.kurz}</p>
            <ul className="mt-1 flex flex-col gap-0.5 text-sm text-muted">{fakten(e).filter(Boolean).map(f => <li key={f}>{f}</li>)}</ul>
          </header>
          {bild && <figure className="flex flex-col gap-1 sm:row-span-1">
            <img src={bild.datei} alt={bild.text ? "" : e.name} className="max-h-80 w-full rounded-xl bg-page object-contain" />
            {bild.text && <figcaption className="text-xs text-muted">{bild.text}</figcaption>}
          </figure>}
          <div className="flex min-w-0 flex-col gap-5 sm:col-span-full"><Inhalt e={e} gehoert={() => gehoert(e.name)} zumLabor={zumLabor} /></div>
        </div>
      </div>
    </div>
  );
}
