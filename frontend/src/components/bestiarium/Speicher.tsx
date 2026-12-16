"use client";
/** Spielstand sichern und laden: Export als JSON-Datei, Import mit Rückfrage, bevor der aktuelle Stand überschrieben wird. */
import { useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { Sprache } from "@/lib/bestiarium/daten";
import { dateiName, exportiere, importiere, zusammenfassung } from "@/lib/bestiarium/speicher";
import type { Stand } from "@/lib/bestiarium/stand";

export function Speicher({ stand, sprache, setStand }: { stand: Stand; sprache: Sprache; setStand(s: Stand): void }) {
  const de = sprache === "de";
  const konto = !!useAuth().auth; // mit Konto wandert der Stand mit (SpeicherAbgleich)
  const datei = useRef<HTMLInputElement>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [vorschau, setVorschau] = useState<{ stand: Stand; hinweise: string[]; name: string } | null>(null);
  const [fertig, setFertig] = useState<string | null>(null);

  const [einfuegen, setEinfuegen] = useState<string | null>(null);
  /**
   * Die Datei entsteht im Browser des Geräts, an dem man spielt, und wird dort gespeichert (nichts geht an den Server oder den
   * Rechner, auf dem das Spiel läuft). Wo der Browser es kann, wählt man den Speicherort selbst (Speichern-Dialog); sonst wird
   * die Datei heruntergeladen. Als dritter Weg gibt es die Zwischenablage.
   */
  const sichern = async () => {
    setFehler(null); setFertig(null);
    const inhalt = exportiere(stand), name = dateiName();
    type Picker = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<{ createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }> }>;
    const picker = (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker;
    try {
      if (picker) {
        const h = await picker({ suggestedName: name, types: [{ description: "JSON", accept: { "application/json": [".json"] } }] });
        const w = await h.createWritable();
        await w.write(inhalt); await w.close();
        setFertig(de ? "Gesichert an dem Ort, den du gewählt hast." : "Saved where you chose.");
        return;
      }
    } catch (x) {
      if ((x as Error).name === "AbortError") return;   // Dialog abgebrochen
    }
    const blob = new Blob([inhalt], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setFertig(de ? `Gesichert: ${name} liegt in den Downloads dieses Browsers.` : `Saved: ${name} is in this browser's downloads.`);
  };
  const kopieren = async () => {
    setFehler(null); setFertig(null);
    try { await navigator.clipboard.writeText(exportiere(stand)); setFertig(de ? "In die Zwischenablage kopiert." : "Copied to the clipboard."); }
    catch { setFehler(de ? "Die Zwischenablage ist hier nicht erlaubt. Sichere stattdessen als Datei." : "The clipboard is not allowed here. Save as a file instead."); }
  };
  const ausText = (text: string) => {
    setFehler(null); setFertig(null); setVorschau(null);
    const r = importiere(text);
    if (!r.ok) { setFehler(r.fehler); return; }
    setVorschau({ stand: r.stand, hinweise: r.hinweise, name: de ? "Eingefügter Text" : "Pasted text" });
    setEinfuegen(null);
  };
  const waehlen = async (f: File | undefined) => {
    setFehler(null); setFertig(null); setVorschau(null);
    if (!f) return;
    const r = importiere(await f.text());
    if (!r.ok) { setFehler(r.fehler); return; }
    setVorschau({ stand: r.stand, hinweise: r.hinweise, name: f.name });
  };
  const z = vorschau ? zusammenfassung(vorschau.stand) : null;
  const jetzt = zusammenfassung(stand);

  return (
    <section className="card flex flex-col gap-2 p-3 text-sm">
      <h3 className="font-bold">💾 {de ? "Spielstand sichern und laden" : "Save and load your game"}</h3>
      <p className="text-muted">
        {konto
          ? (de ? "Dein Spielstand gehört zu deinem Konto und ist auch auf anderen Geräten da. Eine Datei sichert ihn zusätzlich."
            : "Your game belongs to your account and follows you to other devices. A file is an extra backup.")
          : (de ? "Der Spielstand liegt nur in diesem Browser. Sichere ihn als Datei, um ihn zu behalten oder auf ein anderes Gerät zu holen."
            : "Your game is stored in this browser only. Save it as a file to keep it or to move it to another device.")}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={() => void sichern()}>⬇️ {de ? "Als JSON sichern" : "Save as JSON"}</button>
        <button type="button" className="btn-secondary" onClick={() => datei.current?.click()}>⬆️ {de ? "JSON laden …" : "Load JSON …"}</button>
        <button type="button" className="btn-secondary" onClick={() => void kopieren()}>📋 {de ? "Kopieren" : "Copy"}</button>
        <button type="button" className="btn-secondary" onClick={() => setEinfuegen(einfuegen === null ? "" : null)}>📥 {de ? "Einfügen …" : "Paste …"}</button>
        <input ref={datei} type="file" accept=".json,application/json" className="hidden" onChange={e => { void waehlen(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <p className="text-xs text-muted">{de ? "Die Datei wird auf dem Gerät gespeichert, an dem du spielst, nicht auf dem Rechner, der das Spiel bereitstellt." : "The file is saved on the device you play on, not on the computer that serves the game."}</p>
      {einfuegen !== null && (
        <div className="flex flex-col gap-1">
          <textarea className="min-h-24 rounded-lg border border-line bg-surface p-2 font-mono text-xs" placeholder={de ? "JSON hier einfügen …" : "Paste JSON here …"} value={einfuegen} onChange={e => setEinfuegen(e.target.value)} />
          <div><button type="button" className="btn-secondary" disabled={!einfuegen.trim()} onClick={() => ausText(einfuegen)}>{de ? "Prüfen" : "Check"}</button></div>
        </div>
      )}
      {fertig && <p className="font-semibold text-ok" role="status">{fertig}</p>}
      {fehler && <p className="font-semibold text-bad" role="alert">{fehler}</p>}
      {vorschau && z && (
        <div className="flex flex-col gap-2 rounded-xl border border-line p-2" role="alertdialog" aria-label={de ? "Spielstand ersetzen?" : "Replace your game?"}>
          <p><b>{vorschau.name}</b></p>
          <p>
            {de ? `Enthält ${z.gesammelt} Karten (${z.studiert} studiert), ${z.taler} Taler, ${z.hueter} besiegte Hüter.`
              : `Contains ${z.gesammelt} cards (${z.studiert} studied), ${z.taler} talers, ${z.hueter} beaten keepers.`}
          </p>
          <p className="text-muted">
            {de ? `Dein jetziger Stand (${jetzt.gesammelt} Karten, ${jetzt.taler} Taler) wird dabei ersetzt. Sichere ihn vorher, wenn du ihn behalten willst.`
              : `Your current game (${jetzt.gesammelt} cards, ${jetzt.taler} talers) will be replaced. Save it first if you want to keep it.`}
          </p>
          {vorschau.hinweise.length > 0 && <p className="text-xs text-muted">{vorschau.hinweise.join(" · ")}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-primary" onClick={() => { setStand(vorschau.stand); setVorschau(null); setFertig(de ? "Spielstand geladen." : "Game loaded."); }}>
              {de ? "Ersetzen" : "Replace"}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setVorschau(null)}>{de ? "Abbrechen" : "Cancel"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
