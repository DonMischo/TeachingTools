/** Regeln für den Steuerrechner: WENN … UND/ODER … DANN an, SONST aus. */
import { useState } from "react";
import { zahl } from "@/lib/tiefblau/anzeige";
import { gemessen, GROESSEN, rechnerAn, regelbar, regelGilt, REGELN_MAX } from "@/lib/tiefblau/automatik";
import { GERAETE } from "@/lib/tiefblau/geraete";
import type { Bedingung, Groesse, Regel, Zustand } from "@/lib/tiefblau/typen";
import type { SpielBefehl } from "./useSpiel";

const START: Bedingung = { groesse: "akku", ueber: true, wert: 50 };
const wert = (b: Bedingung, x = b.wert) => `${zahl(x, GROESSEN[b.groesse].stellen)} ${GROESSEN[b.groesse].einheit}`;

export function AutomatikKarte({ z, tu }: { z: Zustand; tu: (b: SpielBefehl) => string | null }) {
  const geraete = z.geraete.filter(regelbar), regeln = z.bau!.regeln;
  const [neu, setNeu] = useState<Regel | null>(null), [fehler, setFehler] = useState<string | null>(null);
  const raum = (id?: string) => z.raeume.find(r => r.id === id)?.name ?? "?";
  const name = (id: string) => { const g = z.geraete.find(x => x.id === id); return g ? `${GERAETE[g.art].name} (${raum(g.raum)})` : "?"; };
  const text = (b: Bedingung) => `${GROESSEN[b.groesse].name}${GROESSEN[b.groesse].raum ? ` (${raum(b.raum)})` : ""} ${b.ueber ? "über" : "unter"} ${wert(b)}`;
  const jetzt = (b: Bedingung) => { const x = gemessen(z, b); return x === null ? "kein Sensor" : wert(b, x); };
  const zeile = (b: Bedingung, nr: string, setze: (b: Bedingung) => void) => {
    const t = GROESSEN[b.groesse];
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        <select className="input" aria-label={`Messgröße ${nr}`} value={b.groesse} onChange={e => { const g = e.target.value as Groesse; setze({ groesse: g, ueber: b.ueber, wert: GROESSEN[g].start, ...(GROESSEN[g].raum ? { raum: b.raum ?? z.raeume[0].id } : {}) }); }}>
          {(Object.keys(GROESSEN) as Groesse[]).map(g => <option key={g} value={g}>{GROESSEN[g].name}</option>)}
        </select>
        {t.raum && <select className="input" aria-label={`Raum ${nr}`} value={b.raum} onChange={e => setze({ ...b, raum: e.target.value })}>{z.raeume.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
        <select className="input" aria-label={`Vergleich ${nr}`} value={b.ueber ? "ueber" : "unter"} onChange={e => setze({ ...b, ueber: e.target.value === "ueber" })}><option value="ueber">über</option><option value="unter">unter</option></select>
        <input className="input w-20 tabular-nums" type="number" aria-label={`Wert ${nr}`} min={t.min} max={t.max} step={t.stufe} value={Number.isNaN(b.wert) ? "" : b.wert} onChange={e => setze({ ...b, wert: e.target.valueAsNumber })} />
        <span className="text-sm">{t.einheit}</span><span className="text-xs text-muted">jetzt {jetzt(b)}</span>
      </span>
    );
  };
  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Automatik">
      <div><h2 className="text-lg font-black">🖥️ Automatik</h2><p className="text-sm text-muted">{rechnerAn(z) ? "Solange eine Regel gilt, ist ihr Gerät an. Gilt sie nicht, ist es aus." : "Der Steuerrechner läuft nicht: Alle Geräte bleiben, wie sie sind."}</p></div>
      {regeln.length > 0 && (
        <ul className="flex flex-col gap-2 list-none p-0 m-0">
          {regeln.map(r => {
            const gilt = regelGilt(z, r);
            return (
              <li key={r.geraet} className="rounded-xl border border-line p-2.5 flex flex-wrap items-center gap-2 text-sm">
                <span className="flex-1 min-w-52"><b>WENN</b> {text(r.a)}{r.b && <> <b>{r.verbinden === "oder" ? "ODER" : "UND"}</b> {text(r.b)}</>} <b>DANN</b> {name(r.geraet)} an</span>
                <span className={gilt ? "text-ok font-bold" : "text-muted"}>{gilt === null ? "Messwert fehlt" : gilt ? "gilt: an" : "gilt nicht: aus"}</span>
                <button type="button" className="chip" onClick={() => { setNeu(structuredClone(r)); setFehler(null); }}>Ändern</button>
                <button type="button" className="chip" onClick={() => tu({ art: "regelweg", geraet: r.geraet })} aria-label={`Regel für ${name(r.geraet)} löschen`}>✕</button>
              </li>
            );
          })}
        </ul>
      )}
      {neu ? (
        <div className="rounded-xl bg-page p-3 flex flex-col gap-2.5">
          <span className="flex flex-wrap items-center gap-1.5"><b>WENN</b>{zeile(neu.a, "1", a => setNeu({ ...neu, a }))}</span>
          <span className="flex flex-wrap items-center gap-1.5">
            <select className="input font-bold" aria-label="Verknüpfung" value={neu.b ? neu.verbinden ?? "und" : ""} onChange={e => { const v = e.target.value as "" | "und" | "oder"; setNeu(v ? { ...neu, verbinden: v, b: neu.b ?? { groesse: "stunde", ueber: true, wert: 7 } } : { geraet: neu.geraet, a: neu.a }); }}>
              <option value="">nur diese Bedingung</option><option value="und">UND</option><option value="oder">ODER</option>
            </select>
            {neu.b && zeile(neu.b, "2", b => setNeu({ ...neu, b }))}
          </span>
          <span className="flex flex-wrap items-center gap-1.5"><b>DANN</b><select className="input" aria-label="Gerät" value={neu.geraet} onChange={e => setNeu({ ...neu, geraet: e.target.value })}>{geraete.map(g => <option key={g.id} value={g.id}>{name(g.id)}</option>)}</select> an, sonst aus</span>
          {fehler && <p role="alert" className="text-sm font-bold text-bad">{fehler}</p>}
          <span className="flex gap-2"><button type="button" className="btn-primary" onClick={() => { const f = tu({ art: "regel", regel: neu }); setFehler(f); if (!f) setNeu(null); }}>Regel speichern</button><button type="button" className="btn-secondary" onClick={() => { setNeu(null); setFehler(null); }}>Abbrechen</button></span>
        </div>
      ) : regeln.length < REGELN_MAX && geraete.length > 0 && <button type="button" className="btn-secondary self-start" onClick={() => setNeu({ geraet: geraete[0].id, a: START })}>＋ Neue Regel</button>}
    </section>
  );
}
