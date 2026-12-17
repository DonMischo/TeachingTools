"use client";
/**
 * Bibliothek der Zettelbomben-Vorlagen (Lehrkräfte): Vorlage wählen → Sitzung anlegen → Host-Seite.
 * Neu, Importieren (Datei oder eingefügtes JSON, alle Fehler auf einmal), »📄 Vorlage für die KI«;
 * Vorlagen aus der Zeit vor der Bibliothek (nur im Browser) lassen sich übernehmen.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { SatzBibliothek } from "@/components/aktivitaet/SatzBibliothek";
import { vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";
import { useToast } from "@/contexts/ToastContext";
import { ausText, lokalLaden, lokalLoeschen } from "@/lib/zettelbombe/satz";
import type { Satz } from "@/lib/zettelbombe/typen";

export const BIBLIOTHEK = "/aktivitaeten/zettelbombe";
export const satzPfad = (id: number | "neu") => `${BIBLIOTHEK}/${id}`;
export const hostPfad = (code: string) => `${BIBLIOTHEK}/host/${code}`;

/** Ein Satz der Bearbeitung als Anfrage an die Bibliothek. */
export const alsBody = (s: Satz, geteilt = false) => ({ titel: s.titel, fach: s.fach ?? "", inhalt: { paare: s.paare }, geteilt });

export default function Bibliothek({ action }: { action?: React.ReactNode }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data = [], isLoading } = useQuery({ queryKey: ["zettelbombe"], queryFn: api.zettelbombe.liste });
  const [fehler, setFehler] = useState<string[]>([]);
  const [einfuegen, setEinfuegen] = useState<string | null>(null);
  const [lokal, setLokal] = useState(() => (typeof window === "undefined" ? [] : lokalLaden()));
  const datei = useRef<HTMLInputElement>(null);
  const neuLaden = () => qc.invalidateQueries({ queryKey: ["zettelbombe"] });

  const loeschen = useMutation({
    mutationFn: (id: number) => api.zettelbombe.loeschen(id),
    onSuccess: neuLaden,
    onError: (e: unknown) => toast(e instanceof Error ? e.message : "Löschen ging nicht", "error"),
  });

  async function importiere(roh: string) {
    const p = ausText(roh);
    if (!p.satz) { setFehler(p.fehler); return; }
    setFehler([]);
    try {
      await api.zettelbombe.anlegen(alsBody(p.satz));
      await neuLaden();
      toast(`»${p.satz.titel}« (${p.satz.paare.length} Paare) importiert`, "success");
      setEinfuegen(null);
    } catch (e) { setFehler([e instanceof Error ? e.message : "Das Speichern ging nicht"]); }
  }

  async function uebernehmen() {
    try {
      for (const e of lokal) { await api.zettelbombe.anlegen(alsBody(e.satz)); lokalLoeschen(e.id); }
      setLokal([]);
      await neuLaden();
      toast("Vorlagen aus diesem Browser sind jetzt in der Bibliothek", "success");
    } catch (e) { toast(e instanceof Error ? e.message : "Das Übernehmen ging nicht", "error"); setLokal(lokalLaden()); }
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💣 Zettelbombe" action={action}>
        Alle Fragen sind zu einem Ball gewickelt, die Antworten liegen auf den Zetteln der Klasse. Vorlage wählen, Sitzung anlegen, starten.
      </SimKopf>
      <SatzBibliothek
        zeilen={data.map(s => ({
          id: s.id, titel: s.titel, fach: s.fach, geteilt: s.geteilt, eigen: s.eigen, autor: s.autor, info: [`${s.paare} Paare`],
        }))}
        laedt={isLoading}
        leer="Noch keine Vorlage. Lege eine an oder importiere eine Datei."
        hrefFuer={satzPfad}
        onLoeschen={z => loeschen.mutate(z.id)}
        kopf={<>
          <Link href={satzPfad("neu")} className="btn-primary text-sm py-1.5 px-4">＋ Neue Vorlage</Link>
          <button className="btn-secondary" onClick={() => datei.current?.click()} title="Zettelbomben-Datei (.json)">⬆ Importieren</button>
          <button className="btn-secondary" onClick={() => setEinfuegen(einfuegen === null ? "" : null)}>📋 JSON einfügen</button>
          <button className="btn-secondary" title="Beispiel-JSON mit Anleitung für eine KI"
            onClick={async () => vorlageSpeichern(await api.zettelbombe.template(), "zettelbombe_vorlage.json")}>📄 Vorlage für die KI</button>
          <input ref={datei} type="file" accept=".json,application/json" hidden
            onChange={async e => { const f = e.target.files?.[0]; if (f) await importiere(await f.text()); e.target.value = ""; }} />
        </>}
        vor={<>
          {lokal.length > 0 && (
            <div className="card p-3 flex flex-wrap items-center gap-3 text-sm">
              <span>📝 In diesem Browser liegen noch {lokal.length} Vorlage{lokal.length === 1 ? "" : "n"} aus der Zeit vor der Bibliothek.</span>
              <button className="text-accent hover:underline" onClick={uebernehmen}>In die Bibliothek übernehmen</button>
            </div>
          )}
          {einfuegen !== null && (
            <div className="card p-3 flex flex-col gap-2">
              <label className="label" htmlFor="zb-einfuegen">JSON einfügen</label>
              <textarea id="zb-einfuegen" className="input font-mono text-xs min-h-40" value={einfuegen} onChange={e => setEinfuegen(e.target.value)} />
              <div className="flex gap-2">
                <button className="btn-primary" disabled={!einfuegen.trim()} onClick={() => importiere(einfuegen)}>Importieren</button>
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
        </>} />
    </div>
  );
}
