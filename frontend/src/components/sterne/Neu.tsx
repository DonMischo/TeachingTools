"use client";
/** Blatt 7: neue Ergebnisse einschätzen; die Quellen stehen dabei */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { FUNDE, URTEILE, type Fund, type Urteil } from "@/lib/sterne/forschung";
import { nachweisFuer } from "@/lib/sterne/galerie";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";

function Karte({ f, erledigt, fertig }: { f: Fund; erledigt: boolean; fertig: (ok: boolean, u: Urteil) => void }) {
  const [wahl, setWahl] = useState<Urteil | null>(null), n = nachweisFuer(f.bild)!, ok = !!wahl && f.gut.includes(wahl), best = URTEILE.find(u => u.id === f.gut[0])!;
  return <article className="card flex min-w-0 flex-col gap-2 p-4">
    <figure><img src={n.datei} alt="" loading="lazy" className="h-44 w-full rounded-xl object-cover" /><figcaption className="mt-1 text-[11px] text-muted">{n.urheber}, <a className="underline" href={n.seite} target="_blank" rel="noreferrer">{n.lizenz}</a></figcaption></figure>
    <h2 className="font-bold">{erledigt && "✓ "}{f.titel}</h2><p className="text-sm">{f.wasMan}</p><p className="rounded-lg border-l-4 border-accent bg-surface-hover px-3 py-2 text-sm font-bold">»{f.aussage}«</p>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Wie sicher ist: ${f.aussage}`}>{URTEILE.map(u => <button key={u.id} type="button" title={u.sagt} disabled={!!wahl} aria-pressed={wahl === u.id} onClick={() => { setWahl(u.id); fertig(f.gut.includes(u.id), u.id); }} className={`chip ${wahl === u.id ? "chip-on" : ""}`}>{u.name}</button>)}</div>
    {wahl && <div role="status" className="flex flex-col gap-1 text-sm"><p className={`font-bold ${ok ? "text-ok" : "text-bad"}`}>{ok ? (wahl === f.gut[0] ? "✓ So sehen wir es auch." : `✓ Vertretbar. Wir sagen: ${best.name}.`) : `✗ Wir sagen: ${best.name} (${best.sagt}).`}</p><p>{f.weil}</p><p className="text-xs text-muted">Nachlesen (meist englisch): {f.quellen.map((q, i) => <span key={q.url}>{i > 0 && " · "}<a className="underline" href={q.url} target="_blank" rel="noreferrer">{q.name}</a></span>)}</p></div>}
  </article>;
}
export default function Neu({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  return <div className="flex flex-col gap-4">
    <section className="card p-4 text-sm"><p>Forschung ist nicht fertig. Lies, was gemessen wurde, und entscheide dann: Wie sicher ist die Aussage? Stand Dezember 2026, {fortschritt.funde.length} von {FUNDE.length} passend eingeschätzt.</p><ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-muted">{URTEILE.map(u => <li key={u.id}><b className="text-fg">{u.name}:</b> {u.sagt}</li>)}</ul></section>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{FUNDE.map(f => <Karte key={f.id} f={f} erledigt={fortschritt.funde.includes(f.id)} fertig={(ok, u) => { melden.geloest("forschung", ok, `${f.titel}: ${u}`); if (ok) aendere(a => ({ ...a, funde: dazu(a.funde, f.id), geloest: dazu(a.geloest, "forschung") })); }} />)}</div>
  </div>;
}
