"use client";
/**
 * IrfanView-Trainer: ein vereinfachter Nachbau der deutschen IrfanView-Oberfläche (Menüs, Tastenkürzel,
 * Statuszeile, Dialoge) mit zehn Aufträgen. So üben Klassen die Handgriffe, bevor sie am echten
 * Programm arbeiten. Menünamen nach der deutschen Sprachdatei; je nach Version weichen sie leicht ab.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { aufPalette, ausPalette, bmp, farbtiefe, formatBytes, gif, medianCut, skalieren, type Raster } from "@/lib/bilder/raster";
import { drehen, farbkorrektur, freistellen, graustufen, negativ, spiegeln } from "@/lib/bilder/bearbeiten";
import { useSimMelden } from "@/hooks/useSimStand";
import { RasterBild, browserDatei, herunterladen, useBild } from "./bildLaden";

type Aktion = "info" | "speichern" | "neu" | "undo" | "freistellen" | "links" | "rechts" | "vspiegeln" | "hspiegeln"
  | "groesse" | "farbtiefe" | "grau" | "negativ" | "farbe" | "plus" | "minus" | "original" | "kuerzel";
type Eintrag = { a: Aktion; text: string; kurz?: string } | "—";

const MENUES: { name: string; eintraege: Eintrag[] }[] = [
  { name: "Datei", eintraege: [
    { a: "neu", text: "Öffnen…", kurz: "O" }, { a: "speichern", text: "Speichern unter…", kurz: "S" }, "—",
    { a: "info", text: "Informationen…", kurz: "I" },
  ] },
  { name: "Bearbeiten", eintraege: [
    { a: "undo", text: "Rückgängig", kurz: "Strg+Z" }, "—", { a: "freistellen", text: "Freistellen (Markierung)", kurz: "Strg+Y" },
  ] },
  { name: "Bild", eintraege: [
    { a: "links", text: "Nach links drehen", kurz: "L" }, { a: "rechts", text: "Nach rechts drehen", kurz: "R" },
    { a: "vspiegeln", text: "Vertikal spiegeln", kurz: "V" }, { a: "hspiegeln", text: "Horizontal spiegeln", kurz: "H" }, "—",
    { a: "groesse", text: "Größe ändern/Umrechnen…", kurz: "Strg+R" }, "—",
    { a: "farbtiefe", text: "Farbtiefe reduzieren…" }, { a: "grau", text: "In Graustufen umwandeln", kurz: "Strg+G" },
    { a: "negativ", text: "Negativ (ganzes Bild)", kurz: "Strg+Umschalt+N" }, { a: "farbe", text: "Farbkorrektur…", kurz: "Umschalt+G" },
  ] },
  { name: "Ansicht", eintraege: [
    { a: "plus", text: "Vergrößern", kurz: "+" }, { a: "minus", text: "Verkleinern", kurz: "−" }, { a: "original", text: "Originalgröße" },
  ] },
  { name: "Hilfe", eintraege: [{ a: "kuerzel", text: "Tastenkürzel…" }] },
];
const ALLE = MENUES.flatMap(m => m.eintraege.filter((e): e is Exclude<Eintrag, "—"> => e !== "—").map(e => ({ ...e, menue: m.name })));

const AUFTRAEGE: { id: string; text: string; weg: Aktion }[] = [
  { id: "info", text: "Finde heraus, wie viele Pixel das Bild hat und wie viel Speicher es braucht.", weg: "info" },
  { id: "rechts", text: "Dreh das Bild nach rechts.", weg: "rechts" },
  { id: "hspiegeln", text: "Spiegle das Bild, sodass sie in die andere Richtung schaut.", weg: "hspiegeln" },
  { id: "freistellen", text: "Schneide nur das Gesicht aus: erst mit gedrückter Maustaste einen Rahmen ziehen, dann freistellen.", weg: "freistellen" },
  { id: "groesse", text: "Mach das Bild halb so groß (50 %).", weg: "groesse" },
  { id: "grau", text: "Mach ein Schwarz-Weiß-Bild (Graustufen).", weg: "grau" },
  { id: "farbe", text: "Mach das Bild heller.", weg: "farbe" },
  { id: "farbtiefe", text: "Reduziere auf 16 Farben — und schau danach in den Informationen nach.", weg: "farbtiefe" },
  { id: "speichern", text: "Speichere als JPG mit Qualität 50. Wie groß wird die Datei?", weg: "speichern" },
  { id: "undo", text: "Mach den letzten Schritt rückgängig.", weg: "undo" },
];

type Dialog = "info" | "groesse" | "farbtiefe" | "farbe" | "speichern" | "kuerzel" | null;
type Stand = { bild: Raster; bpp: number };

export default function IrfanTrainer() {
  const melden = useSimMelden();
  const original = useBild("zeichnung");
  const [stand, setStand] = useState<Stand | null>(null);
  const [verlauf, setVerlauf] = useState<Stand[]>([]);
  const [menue, setMenue] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [anzeige, setAnzeige] = useState(0.75);
  const [auswahl, setAuswahl] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [erledigt, setErledigt] = useState<Set<string>>(new Set());
  const [zuletzt, setZuletzt] = useState("");
  const [dateiBytes, setDateiBytes] = useState(0);
  const fenster = useRef<HTMLDivElement>(null);
  const ziehen = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!original || stand) return;
    setStand({ bild: original, bpp: 24 });
    browserDatei(original, "image/png").then(b => b && setDateiBytes(b.size));
  }, [original, stand]);

  const geschafft = (id: string) => {
    if (erledigt.has(id)) return;
    setErledigt(s => new Set(s).add(id));
    const a = AUFTRAEGE.find(x => x.id === id)!;
    melden.geloest("irfan", true, `IrfanView-Auftrag: ${a.text.split(/[.:—]/)[0]} ✓`);
  };
  const setze = (neu: Stand, auftrag?: string) => {
    if (stand) setVerlauf(v => [...v.slice(-19), stand]);
    setStand(neu); setAuswahl(null);
    if (auftrag) geschafft(auftrag);
  };

  const tun = (a: Aktion) => {
    setMenue(null);
    const e = ALLE.find(x => x.a === a);
    if (e) setZuletzt(`${e.menue} → ${e.text}${e.kurz ? ` · ${e.kurz}` : ""}`);
    if (!stand) return;
    const b = stand.bild;
    switch (a) {
      case "info": setDialog("info"); geschafft("info"); break;
      case "speichern": setDialog("speichern"); break;
      case "kuerzel": setDialog("kuerzel"); break;
      case "groesse": setDialog("groesse"); break;
      case "farbtiefe": setDialog("farbtiefe"); break;
      case "farbe": setDialog("farbe"); break;
      case "neu": if (original) { setStand({ bild: original, bpp: 24 }); setVerlauf([]); setAuswahl(null); } break;
      case "undo": if (verlauf.length) { setStand(verlauf[verlauf.length - 1]); setVerlauf(v => v.slice(0, -1)); geschafft("undo"); } break;
      case "freistellen":
        if (!auswahl || auswahl.w < 4 || auswahl.h < 4) { setZuletzt("Freistellen geht erst, wenn du mit der Maus einen Rahmen gezogen hast."); break; }
        setze({ ...stand, bild: freistellen(b, auswahl.x, auswahl.y, auswahl.w, auswahl.h) }, "freistellen"); break;
      case "links": setze({ ...stand, bild: drehen(b, false) }); break;
      case "rechts": setze({ ...stand, bild: drehen(b, true) }, "rechts"); break;
      case "vspiegeln": setze({ ...stand, bild: spiegeln(b, false) }); break;
      case "hspiegeln": setze({ ...stand, bild: spiegeln(b, true) }, "hspiegeln"); break;
      case "grau": setze({ bild: graustufen(b), bpp: 8 }, "grau"); break;
      case "negativ": setze({ ...stand, bild: negativ(b) }); break;
      case "plus": setAnzeige(z => Math.min(4, z * 1.25)); break;
      case "minus": setAnzeige(z => Math.max(0.1, z / 1.25)); break;
      case "original": setAnzeige(1); break;
    }
    fenster.current?.focus();
  };

  const taste = (e: React.KeyboardEvent) => {
    if (dialog) { if (e.key === "Escape") setDialog(null); return; }
    const k = e.key.toLowerCase(), strg = e.ctrlKey || e.metaKey;
    const a: Aktion | null =
      strg && e.shiftKey && k === "n" ? "negativ" : strg && k === "z" ? "undo" : strg && k === "y" ? "freistellen" : strg && k === "r" ? "groesse"
      : strg && k === "g" ? "grau" : strg ? null : e.shiftKey && k === "g" ? "farbe"
      : k === "i" ? "info" : k === "s" ? "speichern" : k === "o" ? "neu" : k === "l" ? "links" : k === "r" ? "rechts" : k === "h" ? "hspiegeln"
      : k === "v" ? "vspiegeln" : k === "+" ? "plus" : k === "-" ? "minus" : null;
    if (a) { e.preventDefault(); tun(a); }
  };

  const bild = stand?.bild ?? null;
  const ziel = Math.round((bild?.w ?? 512) * anzeige);
  const imBild = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * (bild?.w ?? 1), y: ((e.clientY - r.top) / r.height) * (bild?.h ?? 1) };
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 text-sm flex flex-col gap-2">
        <div className="text-xs uppercase tracking-widest text-muted">🛠️ IrfanView kennenlernen</div>
        <p><b>IrfanView</b> ist ein kleines, schnelles Bildprogramm für Windows — für Schulen kostenlos (irfanview.de). Hier übst du an einem
          vereinfachten <b>Nachbau</b>: Menüs und Tastenkürzel sind wie im echten Programm.</p>
        <ul className="list-disc pl-5 text-muted">
          <li>Auf Deutsch stellen: <i>Options → Change language…</i> → <i>DEUTSCH.DLL</i> (Sprachpaket muss installiert sein).</li>
          <li>Tastenkürzel gelten in jeder Sprache: <b>I</b> Informationen, <b>S</b> Speichern unter, <b>R</b>/<b>L</b> drehen, <b>H</b>/<b>V</b> spiegeln, <b>Strg+R</b> Größe, <b>Strg+Y</b> Freistellen, <b>Strg+Z</b> Rückgängig.</li>
          <li>Immer <b>Speichern unter</b> mit neuem Namen — sonst ist das Original weg!</li>
          <li>In älteren Versionen heißt »Farbkorrektur« noch »Farben ändern« und »Größe ändern/Umrechnen« nur »Größe ändern«.</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_20rem] gap-4 items-start">
        {/* Fenster */}
        <div ref={fenster} tabIndex={0} onKeyDown={taste} onClick={() => fenster.current?.focus()}
          className="relative rounded-lg border border-line overflow-hidden bg-white text-black text-[13px] outline-none focus:ring-2 focus:ring-accent select-none"
          aria-label="IrfanView-Nachbau, Tastenkürzel aktiv, wenn angeklickt">
          <div className="flex items-center gap-2 px-2 py-1 bg-[#dfe7f3] border-b border-[#b9c3d1]">
            <span>🖼️</span><span className="flex-1 truncate">wikipe-tan.png — IrfanView (Nachbau zum Üben)</span>
            <span className="px-2">—</span><span className="px-2">☐</span><span className="px-2">✕</span>
          </div>
          <div className="relative flex bg-[#f3f3f3] border-b border-[#ccc]">
            {MENUES.map(m => (
              <div key={m.name} className="relative">
                <button className={`px-3 py-1 hover:bg-[#cde4f7] ${menue === m.name ? "bg-[#cde4f7]" : ""}`}
                  onClick={e => { e.stopPropagation(); setMenue(menue === m.name ? null : m.name); }}
                  onMouseEnter={() => menue && setMenue(m.name)}>{m.name}</button>
                {menue === m.name && (
                  <div className="absolute left-0 top-full z-20 min-w-64 bg-[#f9f9f9] border border-[#999] shadow-lg py-1" role="menu">
                    {m.eintraege.map((e, i) => e === "—" ? <div key={i} className="my-1 border-t border-[#ccc]" /> : (
                      <button key={e.a} role="menuitem" onClick={ev => { ev.stopPropagation(); tun(e.a); }}
                        disabled={e.a === "freistellen" && !auswahl}
                        className="w-full flex justify-between gap-6 px-6 py-1 text-left hover:bg-[#cde4f7] disabled:text-[#999] disabled:hover:bg-transparent">
                        <span>{e.text}</span><span className="text-[#555]">{e.kurz ?? ""}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="relative h-[460px] overflow-auto bg-[#808080] flex items-center justify-center" onClick={() => setMenue(null)}>
            {bild && (
              <div className="relative" style={{ width: ziel, height: Math.round(bild.h * anzeige) }}>
                <RasterBild r={bild} groesse={ziel} className="!rounded-none !border-0 cursor-crosshair"
                  style={{ maxWidth: "none" }}
                  onMouseDown={e => { const p = imBild(e); ziehen.current = p; setAuswahl({ x: p.x, y: p.y, w: 0, h: 0 }); }}
                  onMouseMove={e => {
                    const s = ziehen.current; if (!s) return;
                    const p = imBild(e);
                    setAuswahl({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
                  }}
                  onMouseUp={() => { ziehen.current = null; setAuswahl(a => (a && a.w > 3 ? a : null)); }} />
                {auswahl && auswahl.w > 0 && (
                  <div className="absolute border border-dashed border-white outline outline-1 outline-black pointer-events-none"
                    style={{ left: auswahl.x * anzeige, top: auswahl.y * anzeige, width: auswahl.w * anzeige, height: auswahl.h * anzeige }} />
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 px-2 py-0.5 bg-[#f0f0f0] border-t border-[#ccc] text-[12px] font-mono">
            {bild && <>
              <span>{bild.w} x {bild.h} x {stand!.bpp} BPP</span><span>|</span>
              <span>{Math.round(anzeige * 100)} %</span><span>|</span>
              <span>{formatBytes(dateiBytes)} / {formatBytes(bild.w * bild.h * 3)}</span>
              {auswahl && auswahl.w > 3 && <><span>|</span><span>Markierung: {Math.round(auswahl.w)} x {Math.round(auswahl.h)}</span></>}
            </>}
          </div>
          {dialog && stand && <IrfanDialog art={dialog} stand={stand} dateiBytes={dateiBytes} schliessen={() => { setDialog(null); fenster.current?.focus(); }}
            anwenden={(neu, auftrag) => { setze(neu, auftrag); setDialog(null); fenster.current?.focus(); }}
            gespeichert={(typ, bytes) => { setZuletzt(`Gespeichert als ${typ}: ${formatBytes(bytes)}`); if (typ === "JPG") geschafft("speichern"); }} />}
        </div>

        {/* Aufträge */}
        <div className="card p-4 flex flex-col gap-2">
          <div className="text-xs uppercase tracking-widest text-muted">📋 Aufträge ({erledigt.size}/{AUFTRAEGE.length})</div>
          {AUFTRAEGE.map(a => {
            const weg = ALLE.find(x => x.a === a.weg)!;
            return (
              <details key={a.id} className={`rounded-lg border px-2 py-1.5 text-sm ${erledigt.has(a.id) ? "border-ok bg-ok/10" : "border-line"}`}>
                <summary className="cursor-pointer">{erledigt.has(a.id) ? "✅" : "⬜"} {a.text}</summary>
                <p className="text-xs text-muted mt-1">Tipp: {weg.menue} → {weg.text}{weg.kurz ? ` · Taste ${weg.kurz}` : ""}</p>
              </details>
            );
          })}
          {zuletzt && <p className="text-xs rounded bg-surface-hover px-2 py-1 mt-1">↪ {zuletzt}</p>}
          <button className="btn-secondary text-sm mt-1" onClick={() => tun("neu")}>Original neu laden</button>
        </div>
      </div>
    </div>
  );
}

// ── Dialoge ──────────────────────────────────────────────────────────────────

function IrfanDialog({ art, stand, dateiBytes, schliessen, anwenden, gespeichert }: {
  art: Exclude<Dialog, null>; stand: Stand; dateiBytes: number; schliessen: () => void;
  anwenden: (s: Stand, auftrag?: string) => void; gespeichert: (typ: string, bytes: number) => void;
}) {
  const b = stand.bild;
  const [prozent, setProzent] = useState(50);
  const [farben, setFarben] = useState(16);
  const [rastern, setRastern] = useState(true);
  const [hell, setHell] = useState(30);
  const [kontrast, setKontrast] = useState(0);
  const [saett, setSaett] = useState(0);
  const [typ, setTyp] = useState<"BMP" | "PNG" | "GIF" | "JPG">("JPG");
  const [q, setQ] = useState(50);
  const [groesse, setGroesse] = useState<number | null>(null);
  const vorschau = useMemo(() => (art === "farbe" ? farbkorrektur(skalieren(b, 160, Math.round((160 * b.h) / b.w)), hell, kontrast, saett) : null), [art, b, hell, kontrast, saett]);
  const datei = useRef<Blob | Uint8Array | null>(null);

  useEffect(() => {
    if (art !== "speichern") return;
    let aktiv = true;
    (async () => {
      const d: Blob | Uint8Array | null = typ === "BMP" ? bmp(b) : typ === "GIF" ? gif(b).bytes
        : await browserDatei(b, typ === "PNG" ? "image/png" : "image/jpeg", q / 100);
      if (!aktiv || !d) return;
      datei.current = d;
      setGroesse(d instanceof Blob ? d.size : d.length);
    })();
    return () => { aktiv = false; };
  }, [art, b, typ, q]);

  const knopf = "px-4 py-1 border border-[#999] bg-[#f0f0f0] hover:bg-[#e5f1fb] rounded-sm";
  const titel = { info: "Bildinformationen", groesse: "Größe ändern/Umrechnen", farbtiefe: "Farbtiefe reduzieren", farbe: "Farbkorrektur", speichern: "Bild speichern unter …", kuerzel: "Tastenkürzel" }[art];
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/20" onClick={e => e.stopPropagation()}>
      <div className="bg-[#f3f3f3] border border-[#777] shadow-2xl min-w-80 max-w-[92%]" role="dialog" aria-label={titel}>
        <div className="flex px-2 py-1 bg-[#dfe7f3] border-b border-[#b9c3d1]"><span className="flex-1">{titel}</span><button onClick={schliessen} aria-label="Schließen">✕</button></div>
        <div className="p-4 flex flex-col gap-2">
          {art === "info" && (
            <table className="text-[13px]"><tbody>
              {[["Dateiname", "wikipe-tan.png"], ["Bildgröße", `${b.w} x ${b.h} Pixel (${((b.w * b.h) / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Megapixel)`],
                ["Bildfarben", stand.bpp === 24 ? "16,7 Millionen (24 BitsPerPixel)" : `${2 ** stand.bpp} (${stand.bpp} BitsPerPixel)`],
                ["Dateigröße", `${formatBytes(dateiBytes)} (die gespeicherte, gepackte Datei)`],
                ["Speichergröße", `${formatBytes(b.w * b.h * 3)} (${b.w} · ${b.h} · 3 Byte im Arbeitsspeicher)`]].map(([k, v]) => (
                <tr key={k}><td className="pr-4 py-0.5 text-[#555]">{k}:</td><td>{v}</td></tr>
              ))}
            </tbody></table>
          )}
          {art === "groesse" && (<>
            <label className="flex items-center gap-2">Prozent vom Original: <input type="number" className="w-20 border border-[#999] px-1 bg-white" value={prozent} min={5} max={400} onChange={e => setProzent(+e.target.value)} /> %</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked readOnly /> Proportional (Seitenverhältnis beibehalten)</label>
            <p>Neue Größe: {Math.round((b.w * prozent) / 100)} x {Math.round((b.h * prozent) / 100)} Pixel</p>
            <div className="flex gap-2 justify-end"><button className={knopf} onClick={() => {
              const w = Math.max(1, Math.round((b.w * prozent) / 100)), h = Math.max(1, Math.round((b.h * prozent) / 100));
              anwenden({ ...stand, bild: skalieren(b, w, h) }, prozent === 50 ? "groesse" : undefined);
            }}>OK</button><button className={knopf} onClick={schliessen}>Abbrechen</button></div>
          </>)}
          {art === "farbtiefe" && (<>
            {[2, 16, 256].map(n => <label key={n} className="flex items-center gap-2"><input type="radio" checked={farben === n} onChange={() => setFarben(n)} /> {n} Farben ({Math.log2(n)} BPP)</label>)}
            {farben === 2 && <label className="flex items-center gap-2"><input type="checkbox" checked={rastern} onChange={e => setRastern(e.target.checked)} /> Floyd-Steinberg-Dithering verwenden</label>}
            <div className="flex gap-2 justify-end"><button className={knopf} onClick={() => {
              const neu = farben === 2 ? farbtiefe(b, 1, rastern).bild : (() => { const pal = medianCut(b, farben); return ausPalette(b.w, b.h, pal, aufPalette(b, pal)); })();
              anwenden({ bild: neu, bpp: Math.log2(farben) }, farben === 16 ? "farbtiefe" : undefined);
            }}>OK</button><button className={knopf} onClick={schliessen}>Abbrechen</button></div>
          </>)}
          {art === "farbe" && (<>
            <div className="flex gap-4 items-start">
              <div className="flex flex-col gap-1">
                {([["Helligkeit", hell, setHell, -100, 100], ["Kontrast", kontrast, setKontrast, -60, 100], ["Sättigung", saett, setSaett, -100, 100]] as const).map(([n, v, s, lo, hi]) => (
                  <label key={n} className="flex items-center gap-2">{n} <input type="range" min={lo} max={hi} value={v} onChange={e => s(+e.target.value)} /> <span className="w-8">{v}</span></label>
                ))}
              </div>
              <RasterBild r={vorschau} groesse={160} />
            </div>
            <div className="flex gap-2 justify-end"><button className={knopf} onClick={() => anwenden({ ...stand, bild: farbkorrektur(b, hell, kontrast, saett) }, hell > 0 ? "farbe" : undefined)}>OK</button>
              <button className={knopf} onClick={schliessen}>Abbrechen</button></div>
          </>)}
          {art === "speichern" && (<>
            <label className="flex items-center gap-2">Dateiname: <input className="border border-[#999] px-1 bg-white" readOnly value={`wikipe-tan.${typ.toLowerCase()}`} /></label>
            <label className="flex items-center gap-2">Dateityp:
              <select className="border border-[#999] bg-white" value={typ} onChange={e => setTyp(e.target.value as typeof typ)}>
                <option value="BMP">BMP - Windows Bitmap</option><option value="GIF">GIF - Compuserve GIF</option>
                <option value="JPG">JPG - JPG/JPEG Format</option><option value="PNG">PNG - Portable Network Graphics</option>
              </select></label>
            {typ === "JPG" && <label className="flex items-center gap-2">Qualität: <input type="range" min={1} max={100} value={q} onChange={e => setQ(+e.target.value)} /> {q}</label>}
            <p>Die Datei wird <b>{groesse === null ? "…" : formatBytes(groesse)}</b> groß (Speichergröße: {formatBytes(b.w * b.h * 3)}).</p>
            <div className="flex gap-2 justify-end"><button className={knopf} disabled={!groesse} onClick={() => {
              if (datei.current && groesse) { herunterladen(datei.current, `wikipe-tan.${typ.toLowerCase()}`); gespeichert(typ, groesse); }
              schliessen();
            }}>Speichern</button><button className={knopf} onClick={schliessen}>Abbrechen</button></div>
          </>)}
          {art === "kuerzel" && (
            <table className="text-[13px]"><tbody>
              {ALLE.filter(e => e.kurz).map(e => <tr key={e.a}><td className="pr-4 font-mono">{e.kurz}</td><td>{e.menue} → {e.text}</td></tr>)}
            </tbody></table>
          )}
          {(art === "info" || art === "kuerzel") && <div className="flex justify-end"><button className={knopf} onClick={schliessen}>OK</button></div>}
        </div>
      </div>
    </div>
  );
}
