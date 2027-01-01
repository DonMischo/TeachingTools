/** Die Werkstatt: Arbeitsliste, Werkbänke, Teilelager. Hier entscheidet sich, was zuerst entsteht. */
import { useState } from "react";
import { uhr, zahl, zeitText } from "@/lib/tiefblau/anzeige";
import { RAEUME } from "@/lib/tiefblau/auftraege";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { einsaetze } from "@/lib/tiefblau/schritt";
import type { Projekt, Teile, Zustand } from "@/lib/tiefblau/typen";
import type { Vorausschau } from "@/lib/tiefblau/vorausschau";
import { arbeitstempo, arbeitszeit, bergungsziel, eintraege, lernbonus, ROHSTOFFE, stundenVon, TEIL, TEILE, teileVon } from "@/lib/tiefblau/werkstatt";
import { bild } from "./bilder";
import { TeilIcon } from "./TeilIcon";
import type { SpielBefehl } from "./useSpiel";

/** Was etwas kostet: als kleine Teile mit Anzahl. */
export function Stueckliste({ teile, da }: { teile: Teile; da?: Teile }) {
  return (
    <span className="flex flex-wrap gap-x-2.5 gap-y-1">
      {eintraege(teile).map(([t, n]) => {
        const hat = da?.[t] ?? 0;
        return (
          <span key={t} title={TEILE[t].name} className={`inline-flex items-center gap-1 text-xs tabular-nums ${da && hat >= n ? "text-ok font-bold" : ""}`}>
            <TeilIcon teil={t} />{da ? `${hat}/${n}` : `${n}×`}<span className="sr-only"> {n > 1 ? TEILE[t].mehrzahl : TEILE[t].name}</span>
          </span>
        );
      })}
    </span>
  );
}

export const projektName = (p: Projekt) => (p.art === "geraet" ? GERAETE[p.geraet].name : p.art === "raum" ? RAEUME[p.raumart].name : `${TEILE[p.teil].name} auf Vorrat`);
const Balken = ({ teil, name }: { teil: number; name: string }) => (
  <span className="block h-2 rounded-full bg-page overflow-hidden" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, teil) * 100)}>
    <span className="block h-full bg-accent" style={{ width: `${Math.min(100, teil * 100)}%` }} />
  </span>
);

function Vorhaben({ z, p, erstes, fertig, tu }: { z: Zustand; p: Projekt; erstes: boolean; fertig?: number; tu: (b: SpielBefehl) => string | null }) {
  const name = projektName(p), std = stundenVon(p), ort = p.art === "geraet" ? z.raeume.find(r => r.id === p.raum)?.name : null, u = fertig ? uhr(fertig) : null;
  return (
    <li className="rounded-xl border border-line p-2.5 flex flex-col gap-2">
      <div className="flex items-center gap-3">
        {p.art === "vorrat" ? <TeilIcon teil={p.teil} gross /> : <img src={bild(p.art === "geraet" ? `geraet-${p.geraet}` : `raum-${p.raumart}`)} alt="" className={p.art === "geraet" ? "size-10 object-contain shrink-0" : "w-12 h-10 object-cover rounded-md shrink-0"} />}
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-sm leading-tight">{name}{ort && <span className="font-normal text-muted"> · {ort}</span>}</span>
          <span className="block text-xs text-muted">{p.getan > 0 ? "wird zusammengebaut" : p.art === "vorrat" ? "wartet auf eine Werkbank" : "Teile werden hergestellt"}{u && <> · fertig Tag {u.tag}, {u.zeit} Uhr</>}</span>
        </span>
        <span className="flex gap-1.5 shrink-0">
          {!erstes && <button type="button" className="chip" onClick={() => tu({ art: "vorziehen", id: p.id })} aria-label={`${name} zuerst`}>⬆ Zuerst</button>}
          <button type="button" className="chip" onClick={() => tu({ art: "absagen", id: p.id })} aria-label={`${name} absagen`} title="Absagen">✕</button>
        </span>
      </div>
      {p.art !== "vorrat" && (p.getan > 0 ? <Balken teil={p.getan / std} name={`${name}: Zusammenbau`} /> : <Stueckliste teile={teileVon(p)} da={p.teile} />)}
    </li>
  );
}

export function Werkstatt({ z, schau, tu }: { z: Zustand; schau: Vorausschau | null; tu: (b: SpielBefehl) => string | null }) {
  const b = z.bau!, [offen, setOffen] = useState(false);
  const wo = einsaetze(z), baenke = z.geraete.filter(g => g.art === "werkbank"), jetzt = arbeitszeit(z);
  const namen = (f: (a: NonNullable<(typeof wo)[number]["arbeit"]>) => boolean) => wo.flatMap((e, i) => (e.arbeit && f(e.arbeit) ? [z.crew[i].name] : [])).join(" und ");
  const bergen = namen(a => a.was === "bergen"), ziel = bergungsziel(b), technik = z.raeume.find(r => r.id === baenke[0]?.raum) ?? z.raeume[0];
  return (
    <section className="card p-4 flex flex-col gap-4" aria-label="Werkstatt">
      <div className="flex items-start gap-x-4 gap-y-2 flex-wrap">
        <div className="flex-1 min-w-56">
          <h2 className="text-lg font-black">🛠️ Werkstatt</h2>
          <p className="text-sm text-muted">Was oben steht, bekommt zuerst Teile und Leute. {z.t < b.pauseBis ? `Bis ${zeitText(b.pauseBis)} ruht die Arbeit.` : jetzt ? "Jetzt wird gearbeitet." : `Gearbeitet wird von ${b.vormittags ? 7 : 13} bis 21 Uhr.`}</p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Vormittags">
          <button type="button" className={`chip ${b.vormittags ? "" : "chip-on"}`} aria-pressed={!b.vormittags} onClick={() => tu({ art: "schicht", vormittags: false })}>📚 Vormittags lernen</button>
          <button type="button" className={`chip ${b.vormittags ? "chip-on" : ""}`} aria-pressed={b.vormittags} onClick={() => tu({ art: "schicht", vormittags: true })}>🛠️ Vormittags arbeiten</button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 min-w-0">
          <h3 className="font-bold">Arbeitsliste</h3>
          {b.projekte.length ? (
            <ol className="flex flex-col gap-2 list-none p-0 m-0">{b.projekte.map((p, i) => <Vorhaben key={p.id} z={z} p={p} erstes={!i} fertig={schau?.fertig[p.id]} tu={tu} />)}</ol>
          ) : <p className="text-sm text-muted">Noch nichts geplant. Tippe oben einen Raum an und wähle ein Gerät.</p>}
        </div>
        <div className="flex flex-col gap-4 min-w-0">
          <div className="flex flex-col gap-2">
            <h3 className="font-bold flex justify-between gap-2"><span>Werkbänke</span><span className="text-sm font-normal text-muted" title="Lernen macht schneller, schlechte Luft und Hitze machen langsamer.">Tempo {zahl(arbeitstempo(z, technik) * 100, 0)} %{lernbonus(z) > 0 && `, davon ${zahl(lernbonus(z) * 100, 0)} % gelernt`}</span></h3>
            {baenke.map(g => {
              const x = b.baenke[g.id], wer = namen(a => a.was === "bank" && a.bank === g.id);
              return (
                <div key={g.id} className="flex items-center gap-3 text-sm">
                  {x ? <TeilIcon teil={x.teil} gross /> : <img src={bild("geraet-werkbank")} alt="" className="size-9 object-contain opacity-60" />}
                  <span className="flex-1 min-w-0 flex flex-col gap-1">
                    <span>{x ? <><span className="font-semibold">{TEILE[x.teil].name}</span>{wer && <span className="text-muted"> · {wer}</span>}</> : <span className="text-muted">{ziel && b.projekte.length ? "wartet auf Rohstoffe oder Teile" : "nichts zu tun"}</span>}</span>
                    {x && <Balken teil={x.getan / TEILE[x.teil].stunden} name={TEILE[x.teil].name} />}
                  </span>
                </div>
              );
            })}
            {bergen && ziel && <p className="text-sm">🦾 {bergen} {bergen.includes(" und ") ? "holen" : "holt"} {ROHSTOFFE[ziel].name} {ROHSTOFFE[ziel].woher}.</p>}
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-bold flex justify-between gap-2"><span>Teilelager</span><button type="button" className="chip" aria-expanded={offen} onClick={() => setOffen(!offen)}>{offen ? "Weniger" : "Auf Vorrat herstellen"}</button></h3>
            {!offen ? (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 list-none p-0 m-0 text-sm">{TEIL.map(t => <li key={t} title={TEILE[t].name} className="inline-flex items-center gap-1 tabular-nums"><TeilIcon teil={t} /><span className="sr-only">{TEILE[t].name}: </span>{b.teile[t] ?? 0}</li>)}</ul>
            ) : (
              <ul className="flex flex-col gap-2 list-none p-0 m-0">
                {TEIL.map(t => (
                  <li key={t} className="flex items-center gap-3 text-sm">
                    <TeilIcon teil={t} gross />
                    <span className="flex-1 min-w-0"><span className="font-semibold">{b.teile[t] ?? 0} {TEILE[t].mehrzahl}</span><span className="block text-xs text-muted">Je Stück {eintraege(TEILE[t].roh).map(([r, kg]) => `${zahl(kg, kg % 1 ? 1 : 0)} kg ${ROHSTOFFE[r].name}`).join(" und ")}, {TEILE[t].stunden} Arbeitsstunden. {TEILE[t].wie}</span></span>
                    <button type="button" className="chip" onClick={() => tu({ art: "vorrat", teil: t })} aria-label={`${TEILE[t].name} auf Vorrat`}>＋1</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
