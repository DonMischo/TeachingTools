"use client";
/** Datei statt Einfügen: JSON-Datei wählen oder die Beispieldatei mit Anleitung laden. */
import { useRef } from "react";
import { herunterladen } from "@/lib/docx";
import { dateiText, vorlageAlsText } from "@/lib/vokabeln/satz";

export default function DateiWahl({ art, geladen, fehler }: {
  art: "kapitel" | "lehrwerk";
  geladen: (text: string, name: string) => void;
  fehler: (m: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-secondary" onClick={() => ref.current?.click()}>⬆ Datei wählen (.json)</button>
      <button type="button" className="btn-secondary" title="Beispiel mit Anleitung, auch als Vorgabe für eine KI"
        onClick={() => herunterladen(new Blob([vorlageAlsText(art)], { type: "application/json" }), `vokabeln_vorlage_${art}.json`)}>📄 Vorlage herunterladen</button>
      <input ref={ref} type="file" accept=".json,application/json" hidden aria-label="JSON-Datei"
        onChange={async e => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try { geladen(await dateiText(f), f.name); } catch (x) { fehler(x instanceof Error ? x.message : "Datei nicht lesbar."); }
        }} />
    </div>
  );
}
