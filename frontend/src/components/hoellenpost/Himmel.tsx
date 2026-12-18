"use client";
/** Blatt »😇 Schutzengel«: Du rettest die zerstörten Nachrichten und formulierst daraus eure Chat-Regeln fürs Plakat. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { FAELLE } from "@/lib/hoellenpost/faelle";
import { besterTrick, fall as fallMit, regelBausteine, restDrama, MAX_LAENGE, MAX_REGELN } from "@/lib/hoellenpost/regeln";
import { ENGEL, LICHTBLICK, kanal, rettung, trick } from "@/lib/hoellenpost/tricks";
import type { Fall, HoellenStand, RettungId } from "@/lib/hoellenpost/typen";
import { Buehne, FallWahl, Handy, Meter, type BlattProps } from "./bausteine";
import { Plakat, plakatDrucken } from "./Plakat";

function Rettungsfall({ fall, setStand, schaffe }: { fall: Fall } & BlattProps) {
  const melden = useSimMelden();
  const [versuch, setVersuch] = useState<{ r: RettungId; rest: number } | null>(null);
  const schlimm = besterTrick(fall);
  const info = fall.tricks[schlimm]!;
  const k = kanal(trick(schlimm).fehlt);
  const angebot = Object.keys(fall.rettungen) as RettungId[];

  const waehle = (r: RettungId) => {
    const rest = restDrama(fall, schlimm, r);
    setVersuch({ r, rest });
    melden.geloest(`retten-${fall.id}`, rest === 0, `${fall.titel}: ${rettung(r).name}`);
    if (rest === 0) {
      schaffe(`retten-${fall.id}`);
      setStand(s => (s.rettungen.includes(r) ? s : { ...s, rettungen: [...s.rettungen, r] }));
    }
  };

  const hinweis = versuch && versuch.rest > 0
    ? (versuch.rest < info.drama ? `${LICHTBLICK.halb} Probiere eine andere Rettung.` : `${LICHTBLICK.nein} Was fehlte der Nachricht? ${k.icon} ${k.name}.`)
    : null;
  const gewirkt = versuch ? fall.rettungen[versuch.r]! : null;

  return (
    <div className="hoe-raster">
      <Handy fall={fall} text={versuch && versuch.rest === 0 ? fall.nachricht : info.ankunft}
        zustand={versuch && versuch.rest === 0 ? "heil" : "kaputt"} animKey={`${fall.id}-${versuch?.r ?? "kaputt"}`} />
      <div className="flex flex-col gap-3">
        <div className="hoe-karte">
          <p className="hoe-leise font-bold">So kam es an</p>
          <p className="hoe-gedanke">💭 {info.deutung}</p>
          <p className="mt-2 flex items-center gap-3 flex-wrap"><b>Frieden:</b> <Meter n={3 - (versuch ? versuch.rest : info.drama)} art="schein" label="Frieden" /></p>
          <p className="hoe-leise mt-1"><b>{ENGEL}:</b> {LICHTBLICK.ruhe}</p>
        </div>
        <div className="hoe-karte">
          <p className="font-black mb-2">🪽 Wie rettest du die Nachricht?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {angebot.map(r => {
              const rt = rettung(r);
              return (
                <button key={r} type="button" className="hoe-knopf" aria-pressed={versuch?.r === r} onClick={() => waehle(r)}>
                  <span className="font-black">{rt.icon} {rt.name}</span>
                  <span className="hoe-leise block">{rt.kurz}</span>
                </button>
              );
            })}
          </div>
        </div>
        {versuch && gewirkt && (
          <div className="hoe-karte flex flex-col gap-1" aria-live="polite">
            <p>{gewirkt.wirkung}</p>
            {versuch.rest === 0 && (
              <>
                <p className="font-black">✨ Gerettet! {LICHTBLICK.geschafft}</p>
                <p><b>Neue Regel:</b> »{rettung(versuch.r).regel}«</p>
              </>
            )}
            <Tipp text={hinweis} titel="✋ Noch nicht">
              {hinweis && <p className="hoe-hinweis">✋ {hinweis}</p>}
            </Tipp>
          </div>
        )}
      </div>
    </div>
  );
}

function Regeln({ stand, setStand }: Pick<BlattProps, "stand" | "setStand">) {
  const melden = useSimMelden();
  const frei = regelBausteine(stand.rettungen ?? []);
  const gewaehlt = (stand.gewaehlt ?? []).filter(id => frei.some(r => r.id === id));
  const texte = stand.texte ?? {};
  const text = (id: string, standard: string) => texte[id] ?? standard;
  const eigen = (texte.eigen ?? "").trim();

  const schalte = (id: RettungId) => setStand(s => {
    const jetzt = s.gewaehlt ?? [];
    if (jetzt.includes(id)) return { ...s, gewaehlt: jetzt.filter(x => x !== id) };
    return jetzt.length >= MAX_REGELN ? s : { ...s, gewaehlt: [...jetzt, id] };
  });
  const setzeText = (id: string, wert: string) => setStand((s: HoellenStand) => ({ ...s, texte: { ...(s.texte ?? {}), [id]: wert.slice(0, MAX_LAENGE) } }));
  const drucken = () => {
    plakatDrucken(() => melden.erkundet("Regel-Plakat gedruckt", "plakat"));
  };

  const plakat = [...gewaehlt.map(id => text(id, rettung(id).regel).trim()), ...(eigen ? [eigen] : [])].filter(Boolean);

  return (
    <>
      <section className="card p-4 flex flex-col gap-3 print:hidden" aria-label="Unsere Regeln">
        <h3 className="font-black">📜 Unsere Regeln</h3>
        {frei.length === 0
          ? <p className="text-sm text-muted">Rette Nachrichten. Jede erfolgreiche Rettung schaltet einen Regelsatz frei.</p>
          : <p className="text-sm text-muted">Wähle bis zu {MAX_REGELN} Regeln für euer Plakat und ändere sie in deine Worte. Jetzt gewählt: {gewaehlt.length} von {MAX_REGELN}.</p>}
        <ul className="flex flex-col gap-2">
          {frei.map(r => {
            const an = gewaehlt.includes(r.id);
            return (
              <li key={r.id} className="flex flex-col gap-1 rounded-lg border border-line p-2">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={an} disabled={!an && gewaehlt.length >= MAX_REGELN} onChange={() => schalte(r.id)} aria-label={`Regel wählen: ${r.name}`} className="mt-1" />
                  <span><b>{r.icon} {r.name}:</b> {r.regel}</span>
                </label>
                {an && (
                  <input className="input" maxLength={MAX_LAENGE} value={text(r.id, r.regel)} aria-label={`Regel ändern: ${r.name}`}
                    onChange={e => setzeText(r.id, e.target.value)} />
                )}
              </li>
            );
          })}
        </ul>
        <div>
          <label className="label" htmlFor="hoe-eigene-regel">Eigene Regel (ganz in deinen Worten)</label>
          <input id="hoe-eigene-regel" className="input" maxLength={MAX_LAENGE} value={texte.eigen ?? ""}
            onChange={e => setzeText("eigen", e.target.value)} placeholder="Zum Beispiel: Im Chat sind wir freundlich." />
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <button type="button" className="btn-primary" onClick={drucken} disabled={plakat.length === 0}>🖨️ Als Plakat drucken</button>
          {plakat.length === 0 && <span className="text-sm text-muted">Wähle zuerst eine Regel.</span>}
        </div>
      </section>

      <Plakat regeln={plakat} />
    </>
  );
}

export default function Himmel(props: BlattProps) {
  const { stand, setStand, schaffe } = props;
  const geloest = stand.geloest ?? [];
  const [fallId, setFallId] = useState<string | null>(null);
  const gewaehlt = fallId ? fallMit(fallId) ?? null : null;

  return (
    <>
      <Buehne art="himmel" label="Schutzengel-Dienst">
        <div>
          <h2 className="text-xl font-black">😇 Schutzengel-Dienst</h2>
          <p className="max-w-prose">
            »Guten Tag, Schutzengel! Der Teufel hat wieder zugeschlagen. Sieh dir an, wie die Nachricht angekommen ist, und finde die
            Rettung, die wirklich hilft.« <i>({ENGEL})</i>
          </p>
        </div>
        <FallWahl faelle={FAELLE} gewaehlt={fallId} geloest={geloest} vorsilbe="retten" onWahl={setFallId} />
        {gewaehlt
          ? <Rettungsfall key={gewaehlt.id} fall={gewaehlt} stand={stand} setStand={setStand} schaffe={schaffe} />
          : <p className="hoe-leise">Wähle oben einen Fall.</p>}
      </Buehne>
      <Regeln stand={stand} setStand={setStand} />
    </>
  );
}
