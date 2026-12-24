"use client";
/** Einstellungen einer Sitzung »Anatomie«: welche Blätter, welche Klasse und Namen, dazu ein Auftrag. */
import { useState } from "react";
import { api, type ToolSessionOut } from "@/lib/api";
import { AUFTRAG_MAX, KLASSEN, liesVorgabe, NAMEN } from "@/lib/anatomie/vorgabe";
import { BLAETTER_IDS, REITER } from "./Anatomie";

export default function AnatomieSitzungOptionen({ session }: { session: ToolSessionOut }) {
  const [start] = useState(() => liesVorgabe(session.settings, BLAETTER_IDS));
  const [blaetter, setBlaetter] = useState<string[]>(start.blaetter ?? []);
  const [klasse, setKlasse] = useState(String(start.klasse ?? ""));
  const [namen, setNamen] = useState<string>(start.namen ?? "");
  const [auftrag, setAuftrag] = useState(start.auftrag ?? "");
  const [fortpflanzung, setFortpflanzung] = useState(!!start.fortpflanzung);
  const [stand, setStand] = useState<"" | "speichert" | "gespeichert">("");
  const [fehler, setFehler] = useState("");

  const aendere = <T,>(setze: (w: T) => void) => (w: T) => { setze(w); setStand(""); };
  const waehle = aendere(setBlaetter);
  const setzeAlle = (ids: string[], an: boolean) => waehle([...blaetter.filter(b => !ids.includes(b)), ...(an ? ids : [])]);

  async function speichern() {
    setStand("speichert"); setFehler("");
    const neu: Record<string, unknown> = { ...session.settings };
    for (const k of ["blaetter", "klasse", "namen", "auftrag", "fortpflanzung"]) delete neu[k];
    Object.assign(neu, liesVorgabe({ blaetter, klasse, namen, auftrag, fortpflanzung }, BLAETTER_IDS));
    try {
      session.settings = (await api.toolSessions.einstellungen(session.code, neu)).settings;
      setStand("gespeichert");
    } catch (e) {
      setStand("");
      setFehler(e instanceof Error ? e.message : "Nicht gespeichert.");
    }
  }

  return (
    <>
      <h3 className="text-sm font-black">Was soll die Klasse machen?</h3>
      <p className="text-xs text-muted">Ohne Häkchen ist alles offen, nur »Fortpflanzung« nicht.</p>
      {REITER.map(r => {
        const wahl = r.blaetter.filter(b => !b.gesperrt);
        const ids = wahl.map(b => `${r.id}/${b.id}`);
        const an = ids.filter(id => blaetter.includes(id)).length;
        return (
          <details key={r.id} className="rounded-lg border border-line px-2">
            <summary className="min-h-10 content-center cursor-pointer text-sm font-bold">
              {r.name}{an > 0 && <span className="text-muted font-normal"> · {an} von {ids.length}</span>}
            </summary>
            <div role="group" aria-label={r.name} className="flex flex-col pb-2">
              <div className="flex gap-2">
                <button type="button" className="chip min-h-10" onClick={() => setzeAlle(ids, true)}>alle</button>
                <button type="button" className="chip min-h-10" onClick={() => setzeAlle(ids, false)}>keine</button>
              </div>
              {wahl.map((b, i) => (
                <label key={b.id} className="flex items-center gap-2 min-h-10 text-sm cursor-pointer">
                  <input type="checkbox" checked={blaetter.includes(ids[i])} onChange={e => setzeAlle([ids[i]], e.target.checked)} />
                  {b.titel}
                </label>
              ))}
            </div>
          </details>
        );
      })}
      <label className="flex items-start gap-2 min-h-10 text-sm cursor-pointer">
        <input type="checkbox" className="mt-1" checked={fortpflanzung} onChange={e => aendere(setFortpflanzung)(e.target.checked)} />
        <span>
          <span className="font-bold">Blatt »Fortpflanzung« freischalten</span>
          <span className="block text-xs text-muted">Schnittzeichnungen der Fortpflanzungsorgane, Zyklus und Entwicklung vor der Geburt, im Reiter »Organe«. Ohne diesen Haken sieht es niemand in der Klasse.</span>
        </span>
      </label>
      <label className="text-sm font-bold flex flex-col gap-1">
        Beschriftung für Klasse
        <select className="input min-h-10" value={klasse} onChange={e => aendere(setKlasse)(e.target.value)}>
          <option value="">frei wählbar</option>
          {KLASSEN.map(k => <option key={k} value={k}>{k}</option>)}
        </select>
      </label>
      <label className="text-sm font-bold flex flex-col gap-1">
        Namen
        <select className="input min-h-10" value={namen} onChange={e => aendere(setNamen)(e.target.value)}>
          <option value="">frei wählbar</option>
          {NAMEN.map(([n, text]) => <option key={n} value={n}>{text}</option>)}
        </select>
      </label>
      <label className="text-sm font-bold flex flex-col gap-1">
        Auftrag
        <textarea className="input font-normal" rows={3} maxLength={AUFTRAG_MAX} value={auftrag}
          onChange={e => aendere(setAuftrag)(e.target.value)} />
      </label>
      <p className="text-xs text-muted">{auftrag.length} von {AUFTRAG_MAX} Zeichen</p>
      <button type="button" className="btn-primary min-h-10" onClick={speichern} disabled={stand === "speichert"}>Speichern</button>
      <p role="status" className="text-xs text-ok">{stand === "gespeichert" ? "Gespeichert ✓" : ""}</p>
      {fehler && <p role="alert" className="text-xs text-bad">{fehler}</p>}
      <p className="text-xs text-muted">Wer schon drin ist, sieht die Änderung beim nächsten Neuladen.</p>
    </>
  );
}
