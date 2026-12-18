"use client";
/**
 * Medienart einer Station (lib/medien/medienarten.ts): rezeptiv oder interaktiv,
 * wer dahintersteckt und wer zahlt. Als Pillen für Profil und Profil-Duell.
 */
import { BETREIBER, GELD, NUTZUNG, type Marke, type Medienart } from "@/lib/medien/medienarten";

// Kein nowrap: In schmalen Spalten brechen lange Namen um. Das Zeichen bleibt am ersten Wort (&nbsp;).
const pille = "inline-block max-w-full break-words hyphens-auto rounded-lg border border-line bg-surface-hover px-2 py-0.5 text-xs font-bold";

function Pillen({ marken }: { marken: Marke[] }) {
  return <>{marken.map(x => <span key={x.name} className={pille} title={x.text}><span aria-hidden>{x.icon}</span>&nbsp;{x.name}</span>)}</>;
}

/** Die drei Zeilen, die Profil und Duell zeigen */
export const MEDIENART_ZEILEN: { id: string; icon: string; name: string; frage: string; marken: (a: Medienart) => Marke[] }[] = [
  { id: "nutzung", icon: "🎛️", name: "Nutzung", frage: "Nimmst du nur auf, oder machst du selbst mit?", marken: a => [NUTZUNG[a.nutzung]] },
  { id: "wer", icon: "🏢", name: "Betreiber", frage: "Wer steckt dahinter?", marken: a => a.wer.map(w => BETREIBER[w]) },
  { id: "zahlt", icon: "💶", name: "Wer zahlt?", frage: "Woher kommt das Geld?", marken: a => a.zahlt.map(z => GELD[z]) },
];

export function MedienartPillen({ a, zeile }: { a: Medienart; zeile: (typeof MEDIENART_ZEILEN)[number] }) {
  return <Pillen marken={zeile.marken(a)} />;
}

/** Im Profil einer Station, unter den fünf Balken */
export default function MedienartBlock({ a }: { a: Medienart }) {
  return (
    <div className="border-t border-line pt-3 flex flex-col gap-2.5" data-testid="medienart">
      {MEDIENART_ZEILEN.map(z => (
        <div key={z.id} title={z.frage}>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <span className="font-bold">{z.icon} {z.name}</span>
            <span className="flex flex-wrap justify-end gap-1"><MedienartPillen a={a} zeile={z} /></span>
          </div>
          {z.id === "nutzung" && <p className="text-xs text-muted mt-1">{a.warum}</p>}
          {z.id === "zahlt" && <p className="text-xs text-muted mt-1">{a.geld}</p>}
        </div>
      ))}
    </div>
  );
}
