"use client";
/** Die Formelzeile über dem Gitter: Adresse und Inhalt als Chips, in Arbeit mit Einfügemarke. */
import type { Adresse } from "@/lib/tabelle/adresse";
import type { Eingabe } from "@/lib/tabelle/eingabe";
import { istFormel, zerlege, type Teil } from "@/lib/tabelle/formel";

export type Arbeit = { formel: boolean; eingabe: Eingabe };

const WORTE: Record<string, string> = {
  "+": "plus", "-": "minus", "*": "mal", "/": "geteilt durch", "(": "Klammer auf", ")": "Klammer zu", ";": "Strichpunkt",
  "<": "kleiner als", ">": "größer als", "<=": "höchstens", ">=": "mindestens", "=": "gleich", "<>": "ungleich",
};

function name(t: Teil): string {
  if (t.art === "funktion") return `Funktion ${t.text.slice(0, -1)}`;
  if (t.art === "bezug" || t.art === "bereich") {
    const wo = t.text.replace(/\$/g, "").replace(":", " bis ");
    const anker = (t.text.match(/\$/g)?.length ?? 0) / (t.art === "bereich" ? 4 : 2);
    return `${t.art === "bezug" ? "Zelle" : "Bereich"} ${wo}${anker === 1 ? ", fest verankert" : anker > 0 ? ", teils verankert" : ""}`;
  }
  return WORTE[t.text] ?? t.text;
}

function stil(t: Teil): string {
  const basis = "rounded-md border px-1.5 py-0.5 text-sm";
  if (t.art === "bezug" || t.art === "bereich")
    return `${basis} font-bold ${t.text.includes("$") ? "border-accent bg-accent/15 text-accent" : "border-info/40 bg-info/10 text-info"}`;
  if (t.art === "kaputt") return `${basis} border-bad/40 bg-bad/10 text-bad font-bold`;
  return `${basis} border-line bg-surface ${t.art === "funktion" ? "font-black" : ""}`;
}

export default function Formelzeile({ adresse, inhalt, arbeit, gesperrt, onMarke, onAendern, onLeeren, onZurueck, onNochmal, onOk, onVerwerfen }: {
  adresse: Adresse; inhalt: string; arbeit: Arbeit | null; gesperrt: boolean;
  onMarke: (stelle: number) => void;
  onAendern: () => void; onLeeren: () => void;
  onZurueck: (() => void) | null; onNochmal: (() => void) | null;
  onOk: () => void; onVerwerfen: () => void;
}) {
  // Der Fokus bleibt beim Antippen im Gitter
  const halt = { onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() };
  const teile = istFormel(inhalt) ? zerlege(inhalt) : null;
  const marke = <span key="marke" aria-hidden className="inline-block h-6 w-0.5 animate-pulse motion-reduce:animate-none bg-accent" />;

  return (
    <div className="card flex flex-col gap-2 p-2">
      <div className="flex min-h-9 items-center gap-2">
        <span className="w-12 shrink-0 text-xl font-black">{adresse}</span>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {arbeit?.formel ? (
            <>
              <button type="button" {...halt} aria-label="an den Anfang" className="px-1 font-black" onClick={() => onMarke(0)}>=</button>
              {arbeit.eingabe.marke === 0 && marke}
              {arbeit.eingabe.teile.map((t, i) => (
                <span key={i} className="flex items-center gap-1">
                  <button type="button" {...halt} aria-label={name(t)} className={stil(t)} onClick={() => onMarke(i + 1)}>{t.text}</button>
                  {arbeit.eingabe.marke === i + 1 && marke}
                </span>
              ))}
              {arbeit.eingabe.puffer && (
                <span className="rounded-md border border-dashed border-accent px-1.5 py-0.5 text-sm">{arbeit.eingabe.puffer}</span>
              )}
            </>
          ) : arbeit ? (
            <><span className="text-lg tabular-nums">{arbeit.eingabe.puffer}</span>{marke}</>
          ) : teile ? (
            <>
              <span className="font-black">=</span>
              {teile.map((t, i) => <span key={i} role="img" aria-label={name(t)} className={stil(t)}>{t.text}</span>)}
            </>
          ) : (
            <span className={inhalt ? "" : "text-muted"}>{inhalt || "leer"}</span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {arbeit ? (
          <>
            <button type="button" {...halt} className="btn-primary text-sm" onClick={onOk}>✔ Übernehmen</button>
            <button type="button" {...halt} className="btn-secondary text-sm" onClick={onVerwerfen}>✕ Verwerfen</button>
          </>
        ) : (
          <>
            <button type="button" {...halt} className="btn-secondary text-sm" disabled={gesperrt} onClick={onAendern}>✏️ Ändern</button>
            <button type="button" {...halt} className="btn-secondary text-sm" disabled={gesperrt || !inhalt} onClick={onLeeren}>🗑 Leeren</button>
            <button type="button" {...halt} className="btn-secondary text-sm" disabled={!onZurueck} onClick={onZurueck ?? undefined}>↩ Rückgängig</button>
            <button type="button" {...halt} className="btn-secondary text-sm" disabled={!onNochmal} onClick={onNochmal ?? undefined}>🌊 Welle nochmal</button>
          </>
        )}
      </div>
    </div>
  );
}
