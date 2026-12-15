"use client";
/**
 * Zettelbombe: die Vorlagen (Sätze aus Frage-Antwort-Paaren) — importieren,
 * exportieren, bearbeiten.
 *
 * Auf dem Server wird nichts gespeichert. Vorlagen liegen als JSON-Datei
 * vor und als Komfort im Browser der Lehrkraft. Import prüft alles auf einmal
 * und übernimmt nichts, solange ein Fehler offen ist; der Editor prüft live
 * mit denselben Regeln. »📄 Vorlage« lädt ein Beispiel mit Anleitung für eine KI.
 *
 * `gesperrt`: Läuft eine Runde, lässt sich nichts tauschen oder ändern.
 */
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";
import {
  BEISPIEL, MAX_PAARE, ausText, dateiname, lokalLaden, lokalLoeschen, lokalSpeichern, neuerSatz, neuesPaar, pruefeEditor, zumExport,
  type LokalerSatz,
} from "@/lib/zettelbombe/satz";
import type { Satz } from "@/lib/zettelbombe/typen";

type Bearbeitung = { satz: Satz; id?: string } | null;

export function Vorlagen({ onWahl, gesperrt }: { onWahl: (s: Satz) => void; gesperrt: boolean }) {
  const [eigene, setEigene] = useState<LokalerSatz[]>(() => (typeof window === "undefined" ? [] : lokalLaden()));
  const [bearb, setBearb] = useState<Bearbeitung>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string[]>([]);
  const [einfuegen, setEinfuegen] = useState<string | null>(null);
  const datei = useRef<HTMLInputElement>(null);

  const neuLaden = () => setEigene(lokalLaden());

  function importiere(roh: string, woher: string) {
    const p = ausText(roh);
    if (!p.satz) { setFehler(p.fehler); setMeldung(null); return; }
    lokalSpeichern(p.satz);
    neuLaden();
    setFehler([]);
    setMeldung(`»${p.satz.titel}« (${p.satz.paare.length} Paare) ${woher} — steht unter »Meine Vorlagen«.`);
  }

  async function hochladen(f: File | undefined) {
    if (!f) return;
    importiere(await f.text(), "importiert");
    if (datei.current) datei.current.value = "";
  }

  if (bearb) {
    return (
      <Editor start={bearb.satz} onAbbrechen={() => setBearb(null)}
        onSpeichern={s => { lokalSpeichern(s, bearb.id); neuLaden(); setBearb(null); setMeldung(`»${s.titel}« gespeichert.`); }} />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {gesperrt && <p className="card p-3 text-sm text-muted">🔒 Während die Runde läuft, lässt sich keine Vorlage tauschen. Beenden Sie die Runde in der Arena.</p>}
      <div className="flex flex-wrap gap-2 items-center">
        <button className="btn-primary" onClick={() => setBearb({ satz: neuerSatz() })}>✨ Neue Vorlage</button>
        <button className="btn-secondary" onClick={() => datei.current?.click()} title="Zettelbomben-Datei (.json)">⬆ Importieren</button>
        <button className="btn-secondary" onClick={() => setEinfuegen(einfuegen === null ? "" : null)}>📋 JSON einfügen</button>
        <button className="btn-secondary" title="Beispiel-JSON mit Anleitung für eine KI"
          onClick={async () => vorlageSpeichern(await api.zettelbombe.template(), "zettelbombe_vorlage.json")}>📄 Vorlage für die KI</button>
        <input ref={datei} type="file" accept=".json,application/json" hidden onChange={e => hochladen(e.target.files?.[0])} />
        {meldung && <span role="status" className="text-sm text-muted">{meldung}</span>}
      </div>

      {einfuegen !== null && (
        <div className="card p-3 flex flex-col gap-2">
          <label className="label" htmlFor="zb-einfuegen">JSON einfügen</label>
          <textarea id="zb-einfuegen" className="input font-mono text-xs min-h-40" value={einfuegen} onChange={e => setEinfuegen(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn-primary" disabled={!einfuegen.trim()} onClick={() => { importiere(einfuegen, "importiert"); }}>Importieren</button>
            <button className="btn-secondary" onClick={() => { setEinfuegen(null); setFehler([]); }}>Schließen</button>
          </div>
        </div>
      )}

      {fehler.length > 0 && (
        <div role="alert" className="card p-3 border-bad">
          <div className="font-black text-bad mb-1">Das passt noch nicht — es wurde nichts übernommen:</div>
          <ul className="list-disc pl-5 text-sm">{fehler.slice(0, 20).map((f, i) => <li key={i}>{f}</li>)}</ul>
          {fehler.length > 20 && <p className="text-xs text-muted mt-1">… und {fehler.length - 20} weitere.</p>}
        </div>
      )}

      <section>
        <h2 className="text-lg font-black mb-2">Meine Vorlagen</h2>
        {eigene.length === 0
          ? <p className="text-sm text-muted">Noch keine eigenen Vorlagen. Neu anlegen oder eine Datei importieren. Sie werden in diesem Browser gemerkt — mit »⬇« als Datei sichern.</p>
          : (
            <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
              {eigene.map(e => (
                <Karte key={e.id} satz={e.satz} gesperrt={gesperrt} onWahl={() => onWahl(e.satz)}
                  aktionen={<>
                    <button className="chip" onClick={() => setBearb({ satz: e.satz, id: e.id })}>✏️ Bearbeiten</button>
                    <button className="chip" title="Als Datei herunterladen" onClick={() => vorlageSpeichern(zumExport(e.satz), dateiname(e.satz))}>⬇</button>
                    <button className="chip text-bad" aria-label={`${e.satz.titel} löschen`} onClick={() => {
                      if (confirm(`»${e.satz.titel}« endgültig löschen? (Nur in diesem Browser, Datei-Kopien bleiben.)`)) { lokalLoeschen(e.id); neuLaden(); }
                    }}>🗑</button>
                  </>} />
              ))}
            </div>
          )}
      </section>

      <section>
        <h2 className="text-lg font-black mb-2">Eingebaut</h2>
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          <Karte satz={BEISPIEL} gesperrt={gesperrt} onWahl={() => onWahl(BEISPIEL)}
            aktionen={<>
              <button className="chip" onClick={() => setBearb({ satz: { ...BEISPIEL, titel: `${BEISPIEL.titel} (eigene Fassung)` } })}>⧉ Anpassen</button>
              <button className="chip" title="Als Datei herunterladen" onClick={() => vorlageSpeichern(zumExport(BEISPIEL), dateiname(BEISPIEL))}>⬇</button>
            </>} />
        </div>
      </section>
    </div>
  );
}

function Karte({ satz, aktionen, onWahl, gesperrt }: { satz: Satz; aktionen: React.ReactNode; onWahl: () => void; gesperrt: boolean }) {
  return (
    <div className="card p-3 flex flex-col gap-1">
      <div className="font-black">{satz.titel}</div>
      <div className="text-xs text-muted">💣 {satz.paare.length} Paare{satz.fach ? ` · ${satz.fach}` : ""}</div>
      <p className="text-sm line-clamp-2 italic text-muted">»{satz.paare[0]?.frage}« …</p>
      <div className="flex flex-wrap gap-1 mt-auto pt-2">
        <button className="chip chip-on" disabled={gesperrt} onClick={onWahl}>▶ In die Zettelbombe</button>
        {aktionen}
      </div>
    </div>
  );
}

function Editor({ start, onAbbrechen, onSpeichern }: { start: Satz; onAbbrechen: () => void; onSpeichern: (s: Satz) => void }) {
  const [s, setS] = useState<Satz>(start);
  const pr = pruefeEditor(s);
  const ok = !pr.satz && !Object.keys(pr.paare).length;

  const paarSetzen = (i: number, f: Partial<Satz["paare"][number]>) =>
    setS(alt => ({ ...alt, paare: alt.paare.map((p, j) => (j === i ? { ...p, ...f } : p)) }));
  const verschieben = (i: number, d: number) => setS(alt => {
    const j = i + d;
    if (j < 0 || j >= alt.paare.length) return alt;
    const paare = [...alt.paare];
    [paare[i], paare[j]] = [paare[j], paare[i]];
    return { ...alt, paare };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 grid gap-3 sm:grid-cols-[3fr_2fr]">
        <label className="flex flex-col gap-1">
          <span className="label">Titel</span>
          <input className="input" value={s.titel} maxLength={120} onChange={e => setS({ ...s, titel: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Fach (optional)</span>
          <input className="input" value={s.fach ?? ""} maxLength={60} onChange={e => setS({ ...s, fach: e.target.value || undefined })} />
        </label>
      </div>

      {s.paare.map((p, i) => (
        <div key={p.id} className="card p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="font-black text-muted w-8">{i + 1}.</span>
            <input className="input flex-1" value={p.frage} maxLength={300} placeholder="Frage (LaTeX zwischen $…$ geht)"
              aria-label={`Frage ${i + 1}`} onChange={e => paarSetzen(i, { frage: e.target.value })} />
            <button className="chip" disabled={i === 0} onClick={() => verschieben(i, -1)} aria-label="nach oben">↑</button>
            <button className="chip" disabled={i === s.paare.length - 1} onClick={() => verschieben(i, 1)} aria-label="nach unten">↓</button>
            <button className="chip text-bad" disabled={s.paare.length === 1} aria-label={`Paar ${i + 1} löschen`}
              onClick={() => setS({ ...s, paare: s.paare.filter((_, j) => j !== i) })}>🗑</button>
          </div>
          <div className="pl-10 flex items-center gap-2">
            <span aria-hidden>🧾</span>
            <input className="input flex-1" value={p.antwort} maxLength={200} placeholder="Antwort auf dem Zettel"
              aria-label={`Antwort ${i + 1}`} onChange={e => paarSetzen(i, { antwort: e.target.value })} />
            <span className="text-xs text-muted font-mono" title="ID des Paares">{p.id}</span>
          </div>
          {pr.paare[i] && <p className="pl-10 text-sm text-bad">⚠ {pr.paare[i]}</p>}
        </div>
      ))}

      <div className="flex flex-wrap gap-2 items-center sticky bottom-0 bg-page py-3 border-t border-line">
        <button className="btn-secondary" disabled={s.paare.length >= MAX_PAARE}
          onClick={() => setS({ ...s, paare: [...s.paare, neuesPaar(s.paare)] })}>＋ Paar</button>
        <span className="text-sm text-muted">{s.paare.length} Paare</span>
        <span className="flex-1" />
        {pr.satz && <span className="text-sm text-bad">⚠ {pr.satz}</span>}
        <button className="btn-secondary" disabled={!ok} onClick={() => vorlageSpeichern(zumExport(s), dateiname(s))}>⬇ Als Datei</button>
        <button className="btn-secondary" onClick={onAbbrechen}>Verwerfen</button>
        <button className="btn-primary" disabled={!ok} onClick={() => onSpeichern(zumExport(s))}>💾 Speichern</button>
      </div>
    </div>
  );
}
