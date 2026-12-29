"use client";
/** Querverweise: Knopf im Fließtext, Reihe von Marken, und der Kontext, der einen Eintrag im Pop-up öffnet. */
import { createContext, useContext } from "react";
import { eintrag } from "@/lib/musik/daten";
import { zerlege } from "@/lib/musik/text";
import { ARTEN } from "@/lib/musik/typen";
import { Schwingung } from "./Schwingung";

export const EintragOeffnen = createContext<(id: string) => void>(() => {});
export const useOeffnen = () => useContext(EintragOeffnen);

export function Verweis({ id, text }: { id: string; text?: string }) {
  const oeffnen = useOeffnen(), e = eintrag(id);
  if (!e) return <>{text ?? id}</>;
  return (
    <button type="button" onClick={() => oeffnen(id)} title={`${ARTEN[e.art]}: ${e.name}`}
      className="inline text-left font-semibold text-fg underline decoration-accent decoration-2 underline-offset-3 hover:bg-accent/20">
      {text ?? e.name}
    </button>
  );
}

/** Text mit `[[id|Text]]` */
export function MitVerweisen({ text }: { text: string }) {
  return <>{zerlege(text).map((s, i) => (typeof s === "string" ? s : <Verweis key={i} id={s.id} text={s.text} />))}</>;
}

/** Marken: Bild oder Schwingungszeichen plus Name, je eine öffnet ihren Eintrag. */
export function Marken({ ids }: { ids: string[] }) {
  const oeffnen = useOeffnen();
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.flatMap(id => {
        const e = eintrag(id);
        if (!e) return [];
        const bild = "bild" in e ? e.bild : undefined;
        return [(
          <li key={id}>
            <button type="button" onClick={() => oeffnen(id)}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-line bg-surface py-1 pl-1 pr-3 text-left text-sm font-semibold hover:border-accent">
              {bild ? <img src={bild.datei.replace(".webp", "-k.webp")} alt="" loading="lazy" className="h-9 w-9 rounded-md object-cover" />
                : <span className="grid h-9 w-9 place-items-center rounded-md bg-surface-hover text-muted">{e.art === "instrument" ? <Schwingung klasse={e.klasse} className="h-7 w-7" /> : <span aria-hidden>{e.name[0]}</span>}</span>}
              {e.name}
            </button>
          </li>
        )];
      })}
    </ul>
  );
}
