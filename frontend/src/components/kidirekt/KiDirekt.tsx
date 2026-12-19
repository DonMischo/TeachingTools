"use client";
/**
 * »✨ Direkt mit KI«: die gemeinsame Stelle, an der ein Werkzeug seine KI-Vorlage
 * direkt an OpenRouter schickt, statt sie zum Kopieren anzubieten.
 *
 *   <KiDirekt titel="Vokabeln" anweisung={vorlage} werkzeug="vokabeln"
 *             onErgebnis={(json) => importieren(json)} />
 *
 * `anweisung` ist dasselbe Format- und Auftragsstück, das sonst in die Zwischenablage
 * geht. Der Knopf erscheint nur für Lehrkräfte und nur, wenn ein Admin die KI
 * eingeschaltet hat und Schlüssel und Modelle hinterlegt sind (Admin → KI).
 * Vor der ersten Anfrage bestätigt jede Lehrkraft einmal den Hinweis (Kinderschutz,
 * keine personenbezogenen Daten, EU-KI-Verordnung); bei jedem Senden steht die Kurzform daneben.
 */
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type KiAntwort } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { bildZuDataUrl, dateiAlsDataUrl, kiFehlertext, pdfSeiten, PDF_MAX_BYTES } from "@/lib/kidirekt/dateien";

type Vorschau = { name: string; url: string };
const MAX_PDFS = 2; // wie api/routers/ki.py

type KiProps = {
  titel: string;
  anweisung: string;
  werkzeug: string;
  /** Bekommt das gelesene JSON (null, wenn `jsonErwartet` aus ist) und den Rohtext. */
  onErgebnis: (json: unknown, text: string) => void;
  jsonErwartet?: boolean;
  platzhalter?: string;
  className?: string;
};

export function KiDirekt(props: KiProps) {
  const { auth } = useAuth();
  // Schüler, Gäste und Abgemeldete fragen den Server gar nicht erst.
  if (!auth || auth.user_type !== "teacher") return null;
  return <KiKnopf {...props} />;
}

function KiKnopf({ titel, anweisung, werkzeug, onErgebnis, jsonErwartet = true, platzhalter, className }: KiProps) {
  const { data: status } = useQuery({
    queryKey: ["ki-status"], queryFn: () => api.ki.status(), staleTime: 60_000, retry: false,
  });
  const [offen, setOffen] = useState(false);
  if (!status?.aktiv) return null;
  return (
    <>
      <button type="button" className={className ?? "btn-secondary text-sm"} onClick={() => setOffen(true)}>
        ✨ Direkt mit KI
      </button>
      {offen && (
        <KiDialog titel={titel} anweisung={anweisung} werkzeug={werkzeug} jsonErwartet={jsonErwartet}
          platzhalter={platzhalter} onClose={() => setOffen(false)}
          onErgebnis={(j, t) => { setOffen(false); onErgebnis(j, t); }} />
      )}
    </>
  );
}

function KiDialog({ titel, anweisung, werkzeug, jsonErwartet, platzhalter, onClose, onErgebnis }: {
  titel: string; anweisung: string; werkzeug: string; jsonErwartet: boolean; platzhalter?: string;
  onClose: () => void; onErgebnis: (json: unknown, text: string) => void;
}) {
  const qc = useQueryClient();
  const { data: status } = useQuery({ queryKey: ["ki-status"], queryFn: api.ki.status, staleTime: 60_000 });
  const [haken, setHaken] = useState(false);
  const [text, setText] = useState("");
  const [bilder, setBilder] = useState<(Vorschau & { daten: string })[]>([]);
  const [pdfs, setPdfs] = useState<{ name: string; daten: string }[]>([]);
  const [lade, setLade] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [antwort, setAntwort] = useState<KiAntwort | null>(null);
  const dateiRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const zu = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", zu);
    return () => window.removeEventListener("keydown", zu);
  }, [onClose]);

  const bestaetigen = useMutation({
    mutationFn: () => api.ki.bestaetigen(status!.hinweis.version),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ki-status"] }),
    onError: (e: Error) => setMeldung(kiFehlertext(e)),
  });
  const senden = useMutation({
    mutationFn: () => api.ki.anfrage({
      anweisung, text, bilder: bilder.map(b => b.daten), pdfs: pdfs.map(p => p.daten), json_erwartet: jsonErwartet, werkzeug,
    }),
    onSuccess: setAntwort,
    onError: (e: Error) => setMeldung(kiFehlertext(e)),
  });

  const max = status?.max_bilder ?? 8;

  async function dateienWaehlen(liste: FileList | null) {
    if (!liste?.length) return;
    setLade(true);
    setMeldung(null);
    try {
      const neu: (Vorschau & { daten: string })[] = [];
      const neuePdfs: { name: string; daten: string }[] = [];
      for (const f of Array.from(liste)) {
        if (f.type === "application/pdf" && status?.pdf_direkt) {
          // Jedes Bildmodell der Kette liest PDFs selbst: unverändert schicken, kein Umweg über Bilder.
          if (pdfs.length + neuePdfs.length >= MAX_PDFS) { setMeldung(`Höchstens ${MAX_PDFS} PDFs je Anfrage.`); break; }
          if (f.size > PDF_MAX_BYTES) { setMeldung(`${f.name} ist zu groß (höchstens ${PDF_MAX_BYTES / 1_000_000} MB).`); continue; }
          neuePdfs.push({ name: f.name, daten: await dateiAlsDataUrl(f) });
          continue;
        }
        if (bilder.length + neu.length >= max) { setMeldung(`Höchstens ${max} Bilder oder Seiten je Anfrage.`); break; }
        if (f.type === "application/pdf") {
          const { seiten, gesamt } = await pdfSeiten(f, max - bilder.length - neu.length);
          seiten.forEach((daten, i) => neu.push({ name: `${f.name}, Seite ${i + 1}`, url: daten, daten }));
          if (gesamt > seiten.length) setMeldung(`Von ${f.name} werden nur die ersten ${seiten.length} von ${gesamt} Seiten gesendet.`);
        } else if (f.type.startsWith("image/")) {
          const daten = await bildZuDataUrl(f);
          neu.push({ name: f.name, url: daten, daten });
        } else {
          setMeldung(`${f.name}: nur Bilder und PDFs.`);
        }
      }
      setBilder(b => [...b, ...neu]);
      setPdfs(p => [...p, ...neuePdfs]);
    } catch {
      setMeldung("Die Datei konnte nicht gelesen werden.");
    } finally {
      setLade(false);
      if (dateiRef.current) dateiRef.current.value = "";
    }
  }

  const hinweis = status?.hinweis;

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-60" onClick={onClose} />
      <div role="dialog" aria-label={`KI: ${titel}`}
        className="card fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2xl max-w-[calc(100vw-2rem)] max-h-[88vh] overflow-y-auto shadow-2xl p-5 flex flex-col gap-4 z-70">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">✨ {titel}</h3>
          <button onClick={onClose} aria-label="Schließen" className="text-muted hover:text-fg text-lg leading-none">×</button>
        </div>

        {!status && <p className="text-xs text-muted">Lade …</p>}

        {status && !status.bestaetigt && hinweis && (
          <section className="flex flex-col gap-3">
            <h4 className="font-semibold text-sm">{hinweis.titel}</h4>
            <ul className="flex flex-col gap-2">
              {hinweis.punkte.map(p => (
                <li key={p.titel} className="rounded-lg border border-line p-2 text-sm">
                  <b>{p.titel}.</b> <span className="text-muted">{p.text}</span>
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="mt-0.5" checked={haken} onChange={e => setHaken(e.target.checked)} />
              <span>{hinweis.bestaetigung}</span>
            </label>
            <p className="text-xs text-muted">Du bestätigst das einmal. Ändert sich der Hinweis, fragen wir neu.</p>
            <button type="button" className="btn-primary self-start" disabled={!haken || bestaetigen.isPending}
              onClick={() => bestaetigen.mutate()}>
              {bestaetigen.isPending ? "Speichere…" : "Bestätigen und weiter"}
            </button>
          </section>
        )}

        {status?.bestaetigt && !antwort && (
          <section className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="label">Was soll die KI erstellen?</span>
              <textarea className="input min-h-28" value={text} onChange={e => setText(e.target.value)}
                placeholder={platzhalter ?? "Thema, Klassenstufe, Umfang … oder Text einfügen"} />
            </label>

            {status.bilder ? (
              <div className="flex flex-col gap-2">
                <span className="label">Fotos, Scans oder PDF (optional, bis {max} Seiten)</span>
                <input ref={dateiRef} type="file" multiple accept="image/*,application/pdf"
                  onChange={e => dateienWaehlen(e.target.files)} className="text-xs" disabled={lade} />
                {lade && <p className="text-xs text-muted">Bereite vor …</p>}
                {pdfs.length > 0 && (
                  <ul className="flex gap-2 flex-wrap text-xs">
                    {pdfs.map((p, i) => (
                      <li key={i} className="flex items-center gap-1 rounded border border-line px-2 py-1">
                        📄 {p.name}
                        <button type="button" aria-label={`${p.name} entfernen`} onClick={() => setPdfs(pdfs.filter((_, k) => k !== i))}
                          className="text-muted hover:text-fg leading-none">×</button>
                      </li>
                    ))}
                  </ul>
                )}
                {bilder.length > 0 && (
                  <ul className="flex gap-2 flex-wrap">
                    {bilder.map((b, i) => (
                      <li key={i} className="relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={b.url} alt={b.name} title={b.name} className="h-20 w-auto rounded border border-line" />
                        <button type="button" aria-label={`${b.name} entfernen`}
                          onClick={() => setBilder(bilder.filter((_, k) => k !== i))}
                          className="absolute -top-1.5 -right-1.5 bg-surface border border-line rounded-full w-5 h-5 text-xs leading-none">×</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted">Kein Modell der Kette liest Bilder, daher nur Text.</p>
            )}

            <p className="text-xs rounded-lg bg-warn/10 text-warn p-2">
              Keine Namen, Gesichter oder anderen Angaben zu Personen senden. Die Eingabe geht an OpenRouter und das Modell.
              Das Ergebnis ist KI-erzeugt: vor dem Einsatz prüfen.
            </p>
            {meldung && <p className="text-xs text-bad" role="alert">{meldung}</p>}
            <button type="button" className="btn-primary self-start"
              disabled={senden.isPending || lade || (!text.trim() && bilder.length === 0 && pdfs.length === 0)}
              onClick={() => { setMeldung(null); senden.mutate(); }}>
              {senden.isPending ? "Die KI arbeitet … (bis zu 2 Minuten)" : "An die KI senden"}
            </button>
          </section>
        )}

        {antwort && (
          <section className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              Antwort von <b>{antwort.modell}</b>
              {antwort.versuche.length > 1 && ` (nach ${antwort.versuche.length - 1} übersprungenen Modellen)`}.
              Bitte prüfen, bevor es verwendet wird.
            </p>
            <pre className="text-xs bg-surface-hover rounded-lg p-3 max-h-72 overflow-auto whitespace-pre-wrap">
              {jsonErwartet ? JSON.stringify(antwort.json, null, 2) : antwort.text}
            </pre>
            <div className="flex gap-2">
              <button type="button" className="btn-primary" onClick={() => onErgebnis(jsonErwartet ? antwort.json : null, antwort.text)}>
                Übernehmen
              </button>
              <button type="button" className="btn-secondary" onClick={() => { setAntwort(null); setMeldung(null); }}>Anpassen und neu senden</button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
