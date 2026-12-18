"use client";
/**
 * »Meine Dokumente«: die Dateiverwaltung der Schreibwerkstatt (Vorbild: Meine Projekte im Pixel-Studio).
 * Neu anlegen, öffnen, umbenennen, kopieren, als .md-Datei herunterladen, löschen; eine Datei von der
 * Platte oder vom USB-Stick öffnen (Knopf oder auf die Seite ziehen).
 */
import { useRef, useState } from "react";
import { useDialog } from "@/components/bausteine/Dialog";
import { vor, type ProjektKurz } from "@/lib/schreibwerkstatt/projekte";

export type DokumenteAktionen = {
  neu: (geruest: boolean) => void;
  oeffnen: (id: string) => void;
  datei: (f: File) => void;
  umbenennen: (id: string, name: string) => void;
  kopieren: (id: string) => void;
  herunterladen: (id: string) => void;
  loeschen: (id: string) => void;
};

export default function Dokumente({ liste, meldung, ...a }: { liste: ProjektKurz[] | null; meldung?: string | null } & DokumenteAktionen) {
  const dlg = useDialog();
  const datei = useRef<HTMLInputElement>(null);
  const [zieht, setZieht] = useState(false);

  async function umbenennen(k: ProjektKurz) {
    const name = await dlg.eingabe("Dokument umbenennen", "Neuer Name", k.name === "Ohne Titel" ? "" : k.name);
    if (name) a.umbenennen(k.id, name);
  }
  async function loeschen(k: ProjektKurz) {
    if (await dlg.bestaetigen(`»${k.name}« löschen?`, "Das Dokument ist danach weg. Hast du es als Datei gespeichert, bleibt die Datei erhalten.", { ok: "Löschen", gefahr: true })) a.loeschen(k.id);
  }

  return (
    <div className={`grid gap-4 rounded-xl ${zieht ? "outline-2 outline-dashed outline-accent" : ""}`}
      onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setZieht(true); } }}
      onDragLeave={() => setZieht(false)}
      onDrop={e => { e.preventDefault(); setZieht(false); const f = e.dataTransfer.files[0]; if (f) a.datei(f); }}>
      <section className="card flex flex-wrap items-center gap-2 p-3">
        <h2 className="mr-2 font-bold">✨ Neues Dokument</h2>
        <button type="button" className="btn-primary" onClick={() => a.neu(false)}>📄 Leeres Dokument</button>
        <button type="button" className="btn-secondary" onClick={() => a.neu(true)}>📋 Spielkonzept mit Gerüst</button>
        <button type="button" className="btn-secondary" onClick={() => datei.current?.click()}>📂 Datei öffnen …</button>
        <input ref={datei} type="file" accept=".md,.markdown,.txt,text/plain,text/markdown" className="hidden" aria-label="Datei von der Platte öffnen"
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) a.datei(f); }} />
        <span className="text-sm text-muted">Du kannst eine .md-Datei auch auf diese Seite ziehen.</span>
      </section>
      {meldung && <p role="status" className="text-sm font-semibold">👉 {meldung}</p>}

      <section className="flex flex-col gap-2">
        <h2 className="font-bold">📁 Meine Dokumente</h2>
        <p className="text-sm text-muted">Deine Dokumente bleiben in diesem Browser. Für die Platte oder den USB-Stick speicherst du sie im Dokument mit »Datei → Speichern unter …« oder hier mit ⬇.</p>
        {liste === null ? <p className="text-sm text-muted">Lade …</p>
          : liste.length === 0 ? <p className="text-sm text-muted">Noch keine Dokumente. Leg oben eins an!</p>
          : (
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {liste.map(k => (
                <div key={k.id} className="card flex flex-col gap-1 p-2 hover:border-line-active">
                  <button type="button" onClick={() => a.oeffnen(k.id)} aria-label={`»${k.name}« öffnen`} className="flex h-28 overflow-hidden rounded-lg border border-line bg-page p-2 text-left text-xs text-muted">
                    {k.vorschau || "(leer)"}
                  </button>
                  <button type="button" onClick={() => a.oeffnen(k.id)} className="min-w-0 text-left">
                    <div className="truncate text-sm font-semibold">{k.name}</div>
                    <div className="text-xs text-muted">
                      {k.kapitel} Kapitel{k.bilder ? ` · ${k.bilder} ${k.bilder === 1 ? "Bild" : "Bilder"}` : ""} · {vor(k.geaendert)}
                    </div>
                  </button>
                  <div className="flex gap-1 text-sm">
                    <button type="button" title="Umbenennen" aria-label={`»${k.name}« umbenennen`} className="px-1 text-muted hover:text-fg" onClick={() => umbenennen(k)}>✏️</button>
                    <button type="button" title="Kopie anlegen" aria-label={`»${k.name}« kopieren`} className="px-1 text-muted hover:text-fg" onClick={() => a.kopieren(k.id)}>📄</button>
                    <button type="button" title="Als .md-Datei herunterladen" aria-label={`»${k.name}« als Datei herunterladen`} className="px-1 text-muted hover:text-fg" onClick={() => a.herunterladen(k.id)}>⬇</button>
                    <button type="button" title="Löschen" aria-label={`»${k.name}« löschen`} className="ml-auto px-1 text-muted hover:text-bad" onClick={() => loeschen(k)}>🗑</button>
                  </div>
                </div>
              ))}
            </div>
          )}
      </section>
      {dlg.element}
    </div>
  );
}
