/** Was der Unterricht erforscht. Am Ende jedes Themas steht eine Frage: erst verstehen, dann bauen. */
import { useState } from "react";
import { bereit, erforscht, THEMEN, waehlbar } from "@/lib/tiefblau/forschung";
import type { Zustand } from "@/lib/tiefblau/typen";
import { FrageKarte } from "./FrageKarte";
import type { SpielBefehl } from "./useSpiel";

const LISTE = "flex flex-col gap-2 list-none p-0 m-0";

export function ForschungKarte({ z, tu, onAntwort }: { z: Zustand; tu: (b: SpielBefehl) => string | null; onAntwort: (thema: string, ok: boolean, text: string) => void }) {
  const f = z.bau!.forschung, frage = Object.keys(THEMEN).find(id => bereit(z, id));
  const [wahl, setWahl] = useState<{ thema: string; id: string } | null>(null);
  const antwort = frage && wahl?.thema === frage ? THEMEN[frage].frage.wahl.find(w => w.id === wahl.id) : null;
  const zuletzt = wahl && erforscht(z, wahl.thema) ? THEMEN[wahl.thema] : null;
  const andere = Object.keys(THEMEN).filter(id => !erforscht(z, id) && id !== frage && id !== f.thema);
  const thema = (id: string) => {
    const t = THEMEN[id], an = f.thema === id, h = f.stunden[id] ?? 0, geht = waehlbar(z, id);
    return (
      <li key={id}>
        <button type="button" aria-pressed={an} disabled={!geht} onClick={() => !an && tu({ art: "forschen", thema: id })} className={`w-full text-left rounded-xl border px-3 py-2 flex flex-col gap-1 disabled:opacity-60 ${an ? "border-line-active bg-surface-hover" : "border-line bg-surface hover:bg-surface-hover"}`}>
          <span className="flex justify-between gap-2 text-sm font-bold"><span>{t.icon} {t.name}</span><span className="tabular-nums whitespace-nowrap">{Math.floor(h)} / {t.stunden} h</span></span>
          {(an || h > 0) && <span className="block h-1.5 rounded-full bg-page overflow-hidden" aria-hidden><span className="block h-full bg-accent" style={{ width: `${h / t.stunden * 100}%` }} /></span>}
          <span className="text-xs">＋ {t.gut}</span><span className="text-xs text-muted">− {t.haken}</span>
          {!geht && t.braucht && !erforscht(z, t.braucht) && <span className="text-xs">🔒 nach »{THEMEN[t.braucht].name}«</span>}
        </button>
      </li>
    );
  };
  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Forschung">
      <div><h2 className="text-lg font-black">🔬 Forschung</h2><p className="text-sm text-muted">Lernstunden fließen in ein Thema. {z.bau!.vormittags ? "Im Moment wird vormittags gearbeitet, nicht gelernt." : "Alles geht nicht: Womit fangt ihr an?"}</p></div>
      {zuletzt && <p role="status" className="rounded-xl bg-page p-3 text-sm"><b>{zuletzt.icon} {zuletzt.name} erforscht.</b> Merke: {zuletzt.merke}</p>}
      {frage && (
        <div className="rounded-xl border border-line-active p-3 flex flex-col gap-2">
          <p className="text-sm font-bold">{THEMEN[frage].icon} {THEMEN[frage].name}: Eine Frage noch.</p>
          <FrageKarte frage={THEMEN[frage].frage} gewaehlt={wahl?.thema === frage ? wahl.id : null} onWahl={id => {
            const ok = id === THEMEN[frage].frage.richtig;
            setWahl({ thema: frage, id });
            onAntwort(frage, ok, THEMEN[frage].frage.wahl.find(w => w.id === id)!.text);
            if (ok) tu({ art: "verstanden", thema: frage });
          }} />
          {antwort && <p role="status" className="text-sm font-semibold text-bad">{antwort.antwort}</p>}
        </div>
      )}
      {f.thema && <ul className="list-none p-0 m-0">{thema(f.thema)}</ul>}
      {andere.length > 0 && (f.thema ? <details><summary className="text-sm font-bold cursor-pointer">Anderes Thema wählen</summary><ul className={`${LISTE} mt-2`}>{andere.map(thema)}</ul></details> : <ul className={LISTE}>{andere.map(thema)}</ul>)}
      {f.fertig.length > 0 && <p className="text-sm text-muted">Erforscht: {f.fertig.map(id => THEMEN[id].name).join(", ")}</p>}
    </section>
  );
}
