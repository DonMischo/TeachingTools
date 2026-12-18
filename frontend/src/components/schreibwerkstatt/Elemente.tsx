"use client";
/** Übung »Textelemente benennen« (gest-01): Element und Eigenschaft wählen, »Prüfen« färbt die Antworten. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { ARTEN, ELEMENTE, alleRichtig, pruefeElement, type Antwort, type ArtId, type Element } from "@/lib/schreibwerkstatt/elemente";

function Zeigt({ e }: { e: Element }) {
  if (e.art === "ueberschrift") return <p className="text-2xl font-black">{e.zeigt}</p>;
  if (e.art === "aufzaehlung") return <ul className="list-disc pl-6">{e.zeigt.split("\n").map(z => <li key={z}>{z.replace(/^- /, "")}</li>)}</ul>;
  if (e.art === "zitat") return <blockquote className="border-l-4 border-line pl-3 italic text-muted">{e.zeigt}</blockquote>;
  if (e.art === "tabelle") {
    const z = e.zeigt.split("\n").map(r => r.split("|"));
    return (
      <table className="border-collapse text-sm">
        <tbody>{z.map((r, i) => <tr key={i}>{r.map((c, j) => i === 0
          ? <th key={j} className="border border-line bg-surface-hover px-2 py-1 text-left">{c}</th>
          : <td key={j} className="border border-line px-2 py-1">{c}</td>)}</tr>)}</tbody>
      </table>
    );
  }
  if (e.art === "bild") return <div role="img" aria-label={e.zeigt} className="flex h-24 w-40 items-center justify-center rounded-lg border border-line bg-surface-hover text-3xl">🐱</div>;
  return <p>{e.zeigt}</p>;
}

export default function Elemente({ geschafft }: { geschafft: boolean }) {
  const melden = useSimMelden();
  const [antw, setAntw] = useState<Record<string, Antwort>>({});
  const [geprueft, setGeprueft] = useState(false);
  const aendere = (id: string, teil: Antwort) => { setAntw(a => ({ ...a, [id]: { ...a[id], ...teil } })); setGeprueft(false); };
  const pruefen = () => {
    setGeprueft(true);
    const anzahl = ELEMENTE.filter(e => pruefeElement(e, antw[e.id] ?? {})).length;
    melden.geloest("elemente", alleRichtig(antw), `Textelemente: ${anzahl} von ${ELEMENTE.length} richtig`);
  };
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">Jedes Stück eines Textes ist ein <b>Element</b> mit <b>Eigenschaften</b>. Wähle zu jedem Stück, was es ist und welche Eigenschaft gefragt ist.</p>
      {ELEMENTE.map(e => {
        const a = antw[e.id] ?? {};
        const ok = geprueft ? pruefeElement(e, a) : null;
        return (
          <section key={e.id} className={`card grid gap-2 p-3 ${ok === true ? "border-ok" : ok === false ? "border-bad" : ""}`} aria-label={`Stück ${e.id}`}>
            <div className="rounded-lg bg-page p-3"><Zeigt e={e} /></div>
            <label className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:items-center"><span className="label">Was ist das?</span>
              <select className="input" value={a.art ?? ""} aria-label={`Element von ${e.id}`} onChange={ev => aendere(e.id, { art: (ev.target.value || undefined) as ArtId | undefined })}>
                <option value="">– wählen –</option>{ARTEN.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:items-center"><span className="label">Eigenschaft</span>
              <select className="input" value={a.eigenschaft ?? ""} aria-label={`Eigenschaft von ${e.id}`} onChange={ev => aendere(e.id, { eigenschaft: ev.target.value || undefined })}>
                <option value="">– wählen –</option>{e.optionen.map(o => <option key={o} value={o}>{o}</option>)}</select></label>
            <p className="text-sm text-muted">{e.frage}</p>
            {ok === true && <p className="text-sm font-bold text-ok">✔ Richtig</p>}
            {ok === false && <p className="text-sm font-bold text-bad">Noch nicht. {a.art !== e.art ? "Schau dir das Stück noch einmal an." : "Lies die Frage unter dem Stück noch einmal."}</p>}
          </section>
        );
      })}
      <div className="flex items-center gap-3">
        <button type="button" className="btn-primary" onClick={pruefen}>Prüfen</button>
        {(geschafft || (geprueft && alleRichtig(antw))) && <span className="font-bold text-ok">✔ Geschafft: Du kennst die Elemente und ihre Eigenschaften.</span>}
      </div>
    </div>
  );
}
