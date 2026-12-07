"use client";
/**
 * Blatt »Formate & Packen«:
 *   💾 Speichern als  dasselbe 512 × 512-Bild als BMP, PNG, GIF, JPG, WebP — echte Dateien, echte Größen,
 *                     Lupe zum Vergleichen, Download zum Öffnen in IrfanView
 *   🏷️ Endungen      Steckbriefe der Formate und ein Zuordnungsspiel Dateiendung → Dateityp/Programm
 *   🧮 So wird gepackt Lauflänge, Palette, Wörterbuch, JPG-Kacheln, Augen-Trick (Kompression.tsx)
 */
import { useEffect, useMemo, useState, useDeferredValue } from "react";
import { useGemerkt } from "@/hooks/useGemerkt";
import { ausPalette, bmp, formatBytes, gif, type Raster } from "@/lib/bilder/raster";
import { useSimMelden } from "@/hooks/useSimStand";
import { BildWahl, Nachweis, RasterBild, browserDatei, dateiLesen, herunterladen, useBild, type BildId } from "./bildLaden";
import Kompression from "./Kompression";

type Teil = "speichern" | "endungen" | "packen";

export default function Formate() {
  const [teil, setTeil] = useGemerkt<Teil>("hp_bilder_formate", "speichern");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {([["speichern", "💾 Speichern als …"], ["endungen", "🏷️ Steckbriefe & Endungen"], ["packen", "🧮 So wird gepackt"]] as const).map(([id, l]) => (
          <button key={id} onClick={() => setTeil(id)} className={`chip ${teil === id ? "chip-on" : ""}`}>{l}</button>
        ))}
      </div>
      {teil === "speichern" && <Speichern />}
      {teil === "endungen" && <><Steckbriefe /><Endungen /></>}
      {teil === "packen" && <Kompression />}
    </div>
  );
}

// ── Speichern als ────────────────────────────────────────────────────────────

type Datei = { id: string; name: string; endung: string; bytes: number; verlust: boolean; blob: Blob | Uint8Array; bild: Raster };

const ROH = 512 * 512 * 3;

function Speichern() {
  const melden = useSimMelden();
  const [bildId, setBildId] = useState<BildId>("zeichnung");
  const [q, setQ] = useState(75);
  const qJetzt = useDeferredValue(q);
  const r = useBild(bildId);
  const [dateien, setDateien] = useState<Datei[] | null>(null);
  const [gewaehlt, setGewaehlt] = useState("jpg");
  const [lupe, setLupe] = useState({ x: 200, y: 150 });

  // verlustfreie Formate hängen nur am Bild
  const fest = useMemo(() => {
    if (!r) return null;
    const b = bmp(r), g = gif(r);
    return { b, g, gBild: ausPalette(r.w, r.h, g.pal, g.index) };
  }, [r]);

  useEffect(() => {
    if (!r || !fest) return;
    let aktiv = true;
    (async () => {
      const [png, jpg, webp] = await Promise.all([
        browserDatei(r, "image/png"), browserDatei(r, "image/jpeg", qJetzt / 100), browserDatei(r, "image/webp", qJetzt / 100),
      ]);
      const liste: Datei[] = [
        { id: "bmp", name: "BMP", endung: "bmp", bytes: fest.b.length, verlust: false, blob: fest.b, bild: r },
        ...(png ? [{ id: "png", name: "PNG", endung: "png", bytes: png.size, verlust: false, blob: png, bild: r }] : []),
        { id: "gif", name: "GIF (256 Farben)", endung: "gif", bytes: fest.g.bytes.length, verlust: true, blob: fest.g.bytes, bild: fest.gBild },
        ...(jpg ? [{ id: "jpg", name: `JPG (Qualität ${qJetzt})`, endung: "jpg", bytes: jpg.size, verlust: true, blob: jpg, bild: await dateiLesen(jpg, 512, 512) }] : []),
        ...(webp ? [{ id: "webp", name: `WebP (Qualität ${qJetzt})`, endung: "webp", bytes: webp.size, verlust: true, blob: webp, bild: await dateiLesen(webp, 512, 512) }] : []),
      ];
      if (aktiv) setDateien(liste);
    })();
    return () => { aktiv = false; };
  }, [r, fest, qJetzt]);

  const d = dateien?.find(x => x.id === gewaehlt) ?? dateien?.[0];
  const kleinste = dateien && [...dateien].sort((a, b) => a.bytes - b.bytes)[0];
  const ausschnitt = (x: Raster | null) => {
    if (!x) return null;
    const w = 96, out: Raster = { w, h: w, d: new Uint8ClampedArray(w * w * 4) };
    for (let y = 0; y < w; y++) for (let xx = 0; xx < w; xx++) {
      const i = ((lupe.y + y) * x.w + lupe.x + xx) * 4, o = (y * w + xx) * 4;
      out.d[o] = x.d[i]; out.d[o + 1] = x.d[i + 1]; out.d[o + 2] = x.d[i + 2]; out.d[o + 3] = 255;
    }
    return out;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr] gap-5 items-start">
      <div className="card p-4 flex flex-col gap-3">
        <BildWahl wert={bildId} setze={b => { setBildId(b); setDateien(null); }} />
        <div className="relative">
          <RasterBild r={r} groesse={384} className="cursor-crosshair" aria-label="Original, klicken setzt die Lupe"
            onClick={e => {
              const b = e.currentTarget.getBoundingClientRect();
              const x = Math.round(((e.clientX - b.left) / b.width) * 512 - 48), y = Math.round(((e.clientY - b.top) / b.height) * 512 - 48);
              setLupe({ x: Math.max(0, Math.min(416, x)), y: Math.max(0, Math.min(416, y)) });
            }} />
          <div className="absolute border-2 border-accent pointer-events-none rounded"
            style={{ left: (lupe.x * 384) / 512, top: (lupe.y * 384) / 512, width: 72, height: 72 }} />
        </div>
        <p className="text-xs text-muted">512 × 512 Pixel · 24 Bit · roh {formatBytes(ROH)}. Klick ins Bild: Dort sitzt die Lupe.</p>
        <Nachweis id={bildId} />
      </div>

      <div className="flex flex-col gap-4">
        <div className="card p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs uppercase tracking-widest text-muted">💾 Dasselbe Bild in fünf Formaten</div>
            <label className="flex items-center gap-2 text-sm ml-auto">
              JPG/WebP-Qualität <input type="range" min={5} max={100} value={q} onChange={e => setQ(+e.target.value)} aria-label="Qualität" /> <b className="w-8">{q}</b>
            </label>
          </div>
          {!dateien && <p className="text-sm text-muted">Dateien werden gespeichert …</p>}
          {dateien?.map(x => (
            <button key={x.id} onClick={() => { setGewaehlt(x.id); melden.erkundet(`${x.name}: ${formatBytes(x.bytes)} angesehen`); }}
              className={`grid grid-cols-[9rem_1fr_6rem] sm:grid-cols-[11rem_1fr_6rem_7rem] items-center gap-3 text-left rounded-lg px-2 py-1.5 border ${d?.id === x.id ? "border-accent bg-surface-hover" : "border-transparent hover:bg-surface-hover"}`}>
              <span className="font-bold text-sm">{x.name}{x === kleinste && " 🏆"}</span>
              <span className="h-4 rounded bg-surface-hover overflow-hidden">
                <span className={`block h-full ${x.verlust ? "bg-bad/70" : "bg-ok"}`} style={{ width: `${Math.max(0.6, (100 * x.bytes) / ROH)}%` }} />
              </span>
              <span className="font-mono text-sm text-right">{formatBytes(x.bytes)}</span>
              <span className="hidden sm:block text-xs text-muted">{Math.round((100 * x.bytes) / ROH)} % · {x.verlust ? "verlustbehaftet" : "verlustfrei"}</span>
            </button>
          ))}
          <p className="text-xs text-muted">Balken: Anteil an den Rohdaten (BMP ≈ 100 %). Grün = verlustfrei, rot = es geht etwas verloren.
            {bildId === "pixelart" && " GIF ist hier verlustfrei: Das Bild hat weniger als 256 Farben."}</p>
        </div>

        {d && (
          <div className="card p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-xs uppercase tracking-widest text-muted">🔍 Lupe: Original gegen {d.name}</div>
              <button className="btn-secondary ml-auto text-sm" onClick={() => herunterladen(d.blob, `${bildId}.${d.endung}`)}>⬇ {bildId}.{d.endung} speichern</button>
            </div>
            <div className="flex flex-wrap gap-4">
              <figure><RasterBild r={ausschnitt(r)} groesse={288} /><figcaption className="text-xs text-muted mt-1">Original</figcaption></figure>
              <figure><RasterBild r={ausschnitt(d.bild)} groesse={288} /><figcaption className="text-xs text-muted mt-1">{d.name} · {formatBytes(d.bytes)}</figcaption></figure>
            </div>
            <p className="text-sm text-muted">
              Tipp: Speichere die Dateien und öffne sie in IrfanView — mit der Taste <kbd className="font-mono">I</kbd> siehst du
              Dateigröße, Auflösung und Farbtiefe. Stell die Qualität auf 5 und schau dir JPG in der Lupe an!
            </p>
          </div>
        )}

        {kleinste && (
          <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
            🏆 Am kleinsten: <b>{kleinste.name}</b>.{" "}
            {!kleinste.verlust || kleinste.id === "gif"
              ? "Große Flächen in derselben Farbe lassen sich verlustfrei zusammenfassen — die Datei ist winzig und bleibt gestochen scharf."
              : bildId === "gemaelde"
                ? "Ein gemaltes Bild oder Foto hat weiche Übergänge und fast jedes Pixel eine andere Farbe. Verlustfreie Formate finden kaum etwas zum Zusammenfassen — JPG und WebP lassen dagegen Feinheiten weg, die man kaum sieht."
                : "Aber schau mit der Lupe an die Linien: Schlieren und Flecken! PNG ist größer, zeigt aber jedes Pixel genau so wie vorher. Für Zeichnungen, Logos und Schrift nimmt man deshalb meist PNG. Stell die Qualität auf 100: Dann ist JPG plötzlich gar nicht mehr so klein."}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Steckbriefe ──────────────────────────────────────────────────────────────

const STECKBRIEFE = [
  { f: "BMP", e: ".bmp", farben: "bis 16,7 Mio.", packen: "keins (roh)", durch: "–", anim: "–", gut: "fast nichts — riesig; zeigt gut, was »roh« heißt" },
  { f: "PNG", e: ".png", farben: "bis 16,7 Mio.", packen: "verlustfrei (Wörterbuch)", durch: "✔", anim: "–", gut: "Zeichnungen, Screenshots, Logos, Schrift" },
  { f: "GIF", e: ".gif", farben: "höchstens 256", packen: "verlustfrei (Wörterbuch), aber Palette", durch: "✔ (ganz/gar nicht)", anim: "✔", gut: "kleine Animationen, Pixel-Art" },
  { f: "JPG", e: ".jpg / .jpeg", farben: "16,7 Mio.", packen: "verlustbehaftet (Kacheln)", durch: "–", anim: "–", gut: "Fotos, gemalte Bilder" },
  { f: "WebP", e: ".webp", farben: "16,7 Mio.", packen: "beides möglich", durch: "✔", anim: "✔", gut: "Webseiten (klein und vielseitig)" },
  { f: "SVG", e: ".svg", farben: "beliebig", packen: "– (keine Pixel!)", durch: "✔", anim: "✔", gut: "Logos, Symbole — Vektorgrafik: Formen statt Pixel, beliebig vergrößerbar" },
];

function Steckbriefe() {
  return (
    <div className="card p-4 overflow-x-auto">
      <div className="text-xs uppercase tracking-widest text-muted mb-2">📇 Steckbriefe der Bildformate</div>
      <table className="text-sm w-full">
        <thead><tr className="text-left text-muted">
          <th className="p-1.5">Format</th><th className="p-1.5">Endung</th><th className="p-1.5">Farben</th><th className="p-1.5">Packen</th>
          <th className="p-1.5">Durchsichtig</th><th className="p-1.5">Animation</th><th className="p-1.5">Gut für</th>
        </tr></thead>
        <tbody>{STECKBRIEFE.map(s => (
          <tr key={s.f} className="border-t border-line">
            <td className="p-1.5 font-bold">{s.f}</td><td className="p-1.5 font-mono">{s.e}</td><td className="p-1.5">{s.farben}</td>
            <td className="p-1.5">{s.packen}</td><td className="p-1.5">{s.durch}</td><td className="p-1.5">{s.anim}</td><td className="p-1.5">{s.gut}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

// ── Endungen zuordnen (MBI Kl. 5/6: Dateitypen an der Endung erkennen, passende Anwendungen benennen) ──

const ARTEN = [
  { id: "bild", label: "🖼️ Bild", apps: "IrfanView, Paint, Fotos-App" },
  { id: "musik", label: "🎵 Musik/Ton", apps: "VLC, Medienwiedergabe" },
  { id: "video", label: "🎬 Video", apps: "VLC, Filme & TV" },
  { id: "text", label: "📄 Text/Dokument", apps: "Word, LibreOffice Writer, Editor" },
  { id: "tabelle", label: "📊 Tabelle", apps: "Excel, LibreOffice Calc" },
  { id: "folien", label: "📽️ Präsentation", apps: "PowerPoint, LibreOffice Impress" },
  { id: "pdf", label: "📕 PDF", apps: "Browser, Acrobat Reader" },
  { id: "archiv", label: "🗜️ Archiv", apps: "Explorer, 7-Zip" },
] as const;
const DATEIEN: [string, (typeof ARTEN)[number]["id"]][] = [
  ["klassenfoto.jpg", "bild"], ["logo.png", "bild"], ["katze_tanzt.gif", "bild"], ["scan.bmp", "bild"], ["banner.webp", "bild"], ["symbol.svg", "bild"],
  ["lieblingslied.mp3", "musik"], ["aufnahme.wav", "musik"], ["sprachnachricht.m4a", "musik"],
  ["urlaub.mp4", "video"], ["trickfilm.mov", "video"], ["referat.docx", "text"], ["notizen.txt", "text"], ["aufsatz.odt", "text"],
  ["noten.xlsx", "tabelle"], ["umfrage.csv", "tabelle"], ["vortrag.pptx", "folien"], ["praesentation.odp", "folien"],
  ["arbeitsblatt.pdf", "pdf"], ["fotos.zip", "archiv"],
];
const mischen = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

function Endungen() {
  const melden = useSimMelden();
  const [runde, setRunde] = useState(() => mischen(DATEIEN).slice(0, 10));
  const [k, setK] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [rueck, setRueck] = useState<string | null>(null);
  const fertig = k >= runde.length;
  const antwort = (art: string) => {
    const [name, soll] = runde[k];
    const ok = art === soll;
    const neu = punkte + (ok ? 1 : 0);
    setPunkte(neu);
    const a = ARTEN.find(x => x.id === soll)!;
    setRueck(ok ? `✅ ${name}: ${a.label} — öffnen z. B. mit ${a.apps}` : `❌ ${name} ist ${a.label} — öffnen z. B. mit ${a.apps}`);
    if (k + 1 >= runde.length) melden.geloest("endungen", neu >= 8, `Dateiendungen: ${neu} von ${runde.length} richtig`);
    setK(k + 1);
  };
  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="text-xs uppercase tracking-widest text-muted">🏷️ Welche Art Datei ist das? ({Math.min(k + 1, runde.length)}/{runde.length} · {punkte} richtig)</div>
      {!fertig ? (
        <>
          <div className="text-2xl font-mono font-black">📁 {runde[k][0].replace(/\.[^.]+$/, "")}<span className="text-accent">{runde[k][0].match(/\.[^.]+$/)![0]}</span></div>
          <div className="flex flex-wrap gap-2">{ARTEN.map(a => <button key={a.id} className="btn-secondary" onClick={() => antwort(a.id)}>{a.label}</button>)}</div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <b>{punkte} von {runde.length} richtig {punkte >= 8 ? "🎉" : ""}</b>
          <button className="btn-primary" onClick={() => { setRunde(mischen(DATEIEN).slice(0, 10)); setK(0); setPunkte(0); setRueck(null); }}>Neue Runde</button>
        </div>
      )}
      {rueck && <p className="text-sm text-muted">{rueck}</p>}
      <p className="text-xs text-muted">Die Endung hinter dem Punkt verrät, wie die Datei gebaut ist — und welches Programm sie öffnen kann. Im Explorer: Ansicht → Einblenden → Dateinamenerweiterungen.</p>
    </div>
  );
}
