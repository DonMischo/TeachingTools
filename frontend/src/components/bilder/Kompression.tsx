"use client";
/**
 * »So wird gepackt« — Kompression so gezeigt, dass schon Klasse 5 sie versteht:
 *   🧮 Zählen statt Aufschreiben  Lauflänge an einer Pixelreihe zum Klicken (und am ganzen Bild)
 *   🎨 Malen nach Zahlen          Palette: wenige Farben, kurze Nummern (GIF, PNG-8)
 *   📖 Wörterbuch                 LZW Schritt für Schritt (GIF, Verwandte in PNG) — eher Kl. 7/8
 *   🧩 JPG-Kacheln                8×8-Kacheln, 64 Grundmuster, feine Muster fliegen raus
 *   👁️ Augen-Trick                Farbe grob, Helligkeit fein: fällt kaum auf
 */
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useGemerkt } from "@/hooks/useGemerkt";
import { useBilderErfolg } from "./Erfolge";
import { sieht } from "@/lib/bilder/erfolge";
import {
  aufPalette, ausPalette, dct8, formatBytes, hell, idct8, jpgNachbau, lauflaenge, lauflaengeBytes, medianCut, neuesRaster, qTabelle,
  rgbHex, speicherBytes, type Raster,
} from "@/lib/bilder/raster";
import { kanalGrob, lzwSchritte } from "@/lib/bilder/packen";
import { useSimMelden } from "@/hooks/useSimStand";
import { BildWahl, RasterBild, useBild, type BildId } from "./bildLaden";

type Teil = "lauf" | "palette" | "woerterbuch" | "jpg" | "auge";
const TEILE: { id: Teil; label: string; stufe: string }[] = [
  { id: "lauf", label: "🧮 Zählen statt Aufschreiben", stufe: "ab Kl. 5" },
  { id: "palette", label: "🎨 Malen nach Zahlen", stufe: "ab Kl. 5" },
  { id: "auge", label: "👁️ Der Augen-Trick", stufe: "ab Kl. 5" },
  { id: "jpg", label: "🧩 JPG-Kacheln", stufe: "ab Kl. 6, Tiefe Kl. 7/8" },
  { id: "woerterbuch", label: "📖 Wörterbuch", stufe: "Kl. 7/8" },
];

export default function Kompression() {
  const melden = useSimMelden();
  const [teil, setTeil] = useGemerkt<Teil>("hp_bilder_packen", "lauf");
  const merken = useBilderErfolg();
  useEffect(() => merken(s => sieht(s, "packen", teil)), [teil, merken]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {TEILE.map(t => (
          <button key={t.id} onClick={() => { setTeil(t.id); melden.erkundet(`Packen: ${t.label}`, "packen"); }}
            className={`chip ${teil === t.id ? "chip-on" : ""}`} title={t.stufe}>{t.label}</button>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-surface p-3 text-sm">
        <b>Verlustfrei</b> heißt: Beim Auspacken kommt <i>genau</i> das alte Bild heraus (Lauflänge, Wörterbuch → PNG, GIF).{" "}
        <b>Verlustbehaftet</b> heißt: Es wird etwas weggelassen, das man kaum sieht (JPG). Das spart viel mehr — aber was weg ist, ist weg.
      </div>
      {teil === "lauf" && <Lauflaenge />}
      {teil === "palette" && <Palette />}
      {teil === "woerterbuch" && <Woerterbuch />}
      {teil === "jpg" && <JpgKacheln />}
      {teil === "auge" && <AugenTrick />}
    </div>
  );
}

// ── Lauflänge ────────────────────────────────────────────────────────────────

const REIHE_FARBEN = ["#60a5fa", "#ffffff", "#facc15", "#16a34a"];
const REIHE_NAMEN = ["Blau", "Weiß", "Gelb", "Grün"];
const VORLAGEN: Record<string, number[]> = {
  "Himmel mit Wolke": [0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
  "Sonne und Wiese": [0, 0, 0, 2, 2, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 3],
  "Streifen": [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1],
  "Schachbrett": [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
};

function Lauflaenge() {
  const [reihe, setReihe] = useState(VORLAGEN["Himmel mit Wolke"]);
  const laeufe = lauflaenge(reihe);
  const bildId: BildId = "pixelart";
  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 flex flex-col gap-3">
        <p className="text-sm">Statt »Blau, Blau, Blau, Blau, Blau« schreibt man »5 × Blau«. Klick die Kästchen an und schau, wie sich die Liste ändert.</p>
        <div className="flex flex-wrap gap-2">
          {Object.keys(VORLAGEN).map(v => <button key={v} className="chip" onClick={() => setReihe(VORLAGEN[v])}>{v}</button>)}
        </div>
        <div className="flex gap-0.5" role="group" aria-label="Pixelreihe">
          {reihe.map((p, i) => (
            <button key={i} aria-label={`Pixel ${i + 1}: ${REIHE_NAMEN[p]}`} onClick={() => setReihe(r => r.map((x, k) => (k === i ? (x + 1) % 4 : x)))}
              className="w-9 h-9 rounded border border-line" style={{ background: REIHE_FARBEN[p] }} />
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border border-line p-3">
            <div className="text-xs uppercase tracking-widest text-muted mb-1">Ungepackt: {reihe.length} Angaben</div>
            <div className="font-mono">{reihe.map(p => REIHE_NAMEN[p][0]).join(" ")}</div>
          </div>
          <div className={`rounded-lg border p-3 ${laeufe.length * 2 <= reihe.length ? "border-ok bg-ok/10" : "border-bad bg-bad/10"}`}>
            <div className="text-xs uppercase tracking-widest text-muted mb-1">Gepackt: {laeufe.length} × (Anzahl + Farbe) = {laeufe.length * 2} Angaben</div>
            <div className="flex flex-wrap gap-1.5 font-mono">
              {laeufe.map((l, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded border border-line px-1.5">
                  {l.anzahl} × <span className="w-3 h-3 rounded-sm border border-black/20" style={{ background: REIHE_FARBEN[l.wert] }} />
                </span>
              ))}
            </div>
          </div>
        </div>
        <p className="text-sm text-muted">
          {laeufe.length * 2 < reihe.length ? `Gespart: ${reihe.length - laeufe.length * 2} von ${reihe.length} Angaben.`
            : laeufe.length * 2 === reihe.length ? "Gleich groß — hier bringt Zählen nichts."
              : `Größer geworden! Wechselt die Farbe ständig, ist Zählen schlechter als Aufschreiben.`}
        </p>
      </div>
      <GanzesBildLauf bildId={bildId} />
    </div>
  );
}

function GanzesBildLauf({ bildId: start }: { bildId: BildId }) {
  const [bildId, setBildId] = useState<BildId>(start);
  const r = useBild(bildId);
  const werte = useMemo(() => {
    if (!r) return null;
    const v = new Array<number>(r.w * r.h);
    for (let i = 0; i < v.length; i++) v[i] = (r.d[i * 4] << 16) | (r.d[i * 4 + 1] << 8) | r.d[i * 4 + 2];
    return v;
  }, [r]);
  const roh = speicherBytes(512, 512, 24), gepackt = werte ? lauflaengeBytes(lauflaenge(werte), 24) : 0;
  return (
    <div className="card p-4 flex flex-col gap-2">
      <div className="text-xs uppercase tracking-widest text-muted">Und beim ganzen 512 × 512-Bild?</div>
      <BildWahl wert={bildId} setze={setBildId} />
      {werte && (
        <p className="text-sm">
          Roh: <b>{formatBytes(roh)}</b> · mit Lauflänge: <b>{formatBytes(gepackt)}</b> ({Math.round((100 * gepackt) / roh)} %).{" "}
          {gepackt < roh / 4 ? "Viele gleiche Flächen — Zählen lohnt sich richtig." : gepackt < roh ? "Lohnt sich ein bisschen." : "Größer als roh! Fast jedes Pixel hat eine andere Farbe."}
        </p>
      )}
    </div>
  );
}

// ── Palette ──────────────────────────────────────────────────────────────────

function Palette() {
  const [bildId, setBildId] = useState<BildId>("zeichnung");
  const [n, setN] = useState(16);
  const r = useBild(bildId);
  const nJetzt = useDeferredValue(n);
  const erg = useMemo(() => {
    if (!r) return null;
    const pal = medianCut(r, nJetzt);
    return { pal, bild: ausPalette(r.w, r.h, pal, aufPalette(r, pal)) };
  }, [r, nJetzt]);
  const bit = Math.max(1, Math.ceil(Math.log2(n)));
  const bytes = n * 3 + speicherBytes(512, 512, bit);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-start">
      <div className="card p-4 flex flex-col gap-3">
        <BildWahl wert={bildId} setze={setBildId} />
        <RasterBild r={erg?.bild ?? null} groesse={384} />
      </div>
      <div className="card p-4 flex flex-col gap-3">
        <p className="text-sm">
          Wie beim Malen nach Zahlen: Vorne in der Datei steht eine <b>Farbliste</b>. Jedes Pixel speichert nur noch die
          <b> Nummer</b> seiner Farbe. Bei 16 Farben reichen 4 Bit statt 24 Bit — sechsmal weniger!
        </p>
        <div className="flex flex-wrap gap-2">
          {[2, 4, 8, 16, 64, 256].map(x => <button key={x} onClick={() => setN(x)} className={`chip ${n === x ? "chip-on" : ""}`}>{x} Farben</button>)}
        </div>
        {erg && (
          <div className="flex flex-wrap gap-1">
            {erg.pal.slice(0, 64).map((c, i) => (
              <span key={i} className="flex flex-col items-center text-[10px] font-mono text-muted" title={rgbHex(c)}>
                <span className="w-6 h-6 rounded border border-line" style={{ background: rgbHex(c) }} />{n <= 16 ? i : ""}
              </span>
            ))}
            {erg.pal.length > 64 && <span className="text-xs text-muted self-center">… und {erg.pal.length - 64} weitere</span>}
          </div>
        )}
        <div className="font-mono text-sm leading-relaxed">
          Farbliste: {n} × 3 Byte = {n * 3} Byte<br />
          Nummern: 512 · 512 Pixel × {bit} Bit ÷ 8 = {speicherBytes(512, 512, bit).toLocaleString("de-DE")} Byte<br />
          zusammen <b className="text-accent">{formatBytes(bytes)}</b> statt {formatBytes(512 * 512 * 3)}
        </div>
        <p className="text-sm text-muted">
          So arbeitet GIF (höchstens 256 Farben). Für Zeichnungen und Pixel-Art klappt das prima — beim Gemälde sieht man bei wenigen Farben
          harte Stufen am Himmel und im Gesicht.
        </p>
      </div>
    </div>
  );
}

// ── Wörterbuch (LZW) ─────────────────────────────────────────────────────────

function Woerterbuch() {
  const [text, setText] = useState("BLAUBLAUBLAUBLAU");
  const [k, setK] = useState(0);
  const { start, schritte, codes } = useMemo(() => lzwSchritte(text.toUpperCase().slice(0, 40)), [text]);
  const bis = schritte.slice(0, k);
  const neue = bis.filter(s => s.neu).map(s => s.neu!);
  const ausgabe = bis.filter(s => s.ausgabe).map(s => s.ausgabe!);
  return (
    <div className="card p-4 flex flex-col gap-3">
      <p className="text-sm">
        Das Wörterbuch merkt sich Muster, die schon einmal vorkamen, und gibt ihnen eine Nummer. Kommt das Muster wieder,
        reicht die Nummer. So packen GIF und (mit einem Verwandten) PNG — verlustfrei. Hier mit Buchstaben statt Pixelfarben.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input font-mono w-72" value={text} maxLength={40} aria-label="Text zum Packen"
          onChange={e => { setText(e.target.value.replace(/[^A-Za-zÄÖÜäöü]/g, "")); setK(0); }} />
        <button className="btn-secondary" onClick={() => setK(Math.max(0, k - 1))} disabled={k === 0}>◀</button>
        <button className="btn-primary" onClick={() => setK(Math.min(schritte.length, k + 1))} disabled={k >= schritte.length}>Schritt ▶</button>
        <button className="btn-secondary" onClick={() => setK(schritte.length)}>Alles</button>
      </div>
      <div className="font-mono text-lg tracking-widest">
        {[...text.toUpperCase().slice(0, 40)].map((c, i) => <span key={i} className={i < k ? "text-accent font-black" : "text-muted"}>{c}</span>)}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-lg border border-line p-3">
          <div className="text-xs uppercase tracking-widest text-muted mb-1">📖 Wörterbuch</div>
          <div className="flex flex-wrap gap-1.5 font-mono text-sm">
            {start.map((c, i) => <span key={c} className="rounded border border-line px-1.5">{i + 1} = {c}</span>)}
            {neue.map(e => <span key={e.code} className="rounded border border-accent bg-accent/10 px-1.5">{e.code} = {e.text}</span>)}
          </div>
        </div>
        <div className="rounded-lg border border-line p-3">
          <div className="text-xs uppercase tracking-widest text-muted mb-1">📤 Ausgabe</div>
          <div className="font-mono text-sm">{ausgabe.map(a => a.code).join(" ") || "—"}</div>
          {k >= schritte.length && (
            <p className="text-sm mt-2">{text.length} Buchstaben → <b>{codes.length} Nummern</b>. Je öfter sich etwas wiederholt, desto mehr spart das Wörterbuch.</p>
          )}
          {k >= schritte.length && (
            <p className="text-xs text-muted mt-1">🤔 Warum steht ein langes Wort im Wörterbuch, wird aber nie benutzt? Das Wörterbuch lernt bei jedem Schritt
              nur einen Buchstaben dazu und nimmt immer das längste Stück, das es schon kennt. Ein neues Wort kennt es erst, wenn die Stelle schon vorbei ist —
              es lohnt sich erst bei langen Texten. Der Empfänger baut beim Auspacken dasselbe Wörterbuch nach, deshalb darf nur benutzt werden, was er schon kennt.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── JPG-Kacheln ──────────────────────────────────────────────────────────────

/** Die 64 Grundmuster als ein Bild (8 × 8 Muster à 8 × 8 Pixel, mit Lücke). */
function grundmuster(): Raster {
  const g = 9, r = neuesRaster(8 * g, 8 * g, [128, 128, 128]);
  for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) {
    const k = new Array(64).fill(0); k[v * 8 + u] = u + v === 0 ? 800 : 300;
    const p = idct8(k);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const val = Math.max(0, Math.min(255, p[y * 8 + x] + (u + v === 0 ? 28 : 128))), i = ((v * g + y) * r.w + u * g + x) * 4;
      r.d[i] = r.d[i + 1] = r.d[i + 2] = val;
    }
  }
  return r;
}

function JpgKacheln() {
  const [bildId, setBildId] = useState<BildId>("gemaelde");
  const [q, setQ] = useState(30);
  const [gitter, setGitter] = useState(true);
  const [kachel, setKachel] = useState({ x: 27, y: 15 });
  const r = useBild(bildId);
  const qJetzt = useDeferredValue(q);
  const jpg = useMemo(() => (r ? jpgNachbau(r, qJetzt) : null), [r, qJetzt]);
  const muster = useMemo(grundmuster, []);
  const lupe = useMemo(() => {
    if (!r) return null;
    const block: number[] = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const i = ((kachel.y * 8 + y) * r.w + kachel.x * 8 + x) * 4;
      block.push(hell([r.d[i], r.d[i + 1], r.d[i + 2]]) - 128);
    }
    const tab = qTabelle(qJetzt), k = dct8(block), qk = k.map((c, i) => Math.round(c / tab[i]));
    const zurueck = idct8(qk.map((c, i) => c * tab[i]));
    return { block, k, qk, zurueck, behalten: qk.filter(c => c !== 0).length };
  }, [r, kachel, qJetzt]);
  const grau = (v: number) => { const g = Math.max(0, Math.min(255, Math.round(v + 128))); return `rgb(${g},${g},${g})`; };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-start">
        <div className="card p-4 flex flex-col gap-3">
          <BildWahl wert={bildId} setze={setBildId} ohne={["pixelart"]} />
          <div className="relative">
            <RasterBild r={jpg?.bild ?? null} groesse={512} className="cursor-crosshair" aria-label="JPG-Nachbau, klicken wählt eine Kachel"
              onClick={e => {
                const b = e.currentTarget.getBoundingClientRect();
                setKachel({ x: Math.min(63, Math.floor(((e.clientX - b.left) / b.width) * 64)), y: Math.min(63, Math.floor(((e.clientY - b.top) / b.height) * 64)) });
              }} />
            {gitter && <div className="absolute inset-0 pointer-events-none rounded-lg"
              style={{ backgroundImage: "linear-gradient(to right, rgba(0,0,0,.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,.25) 1px, transparent 1px)", backgroundSize: "8px 8px" }} />}
            <div className="absolute border-2 border-accent pointer-events-none" style={{ left: kachel.x * 8 - 1, top: kachel.y * 8 - 1, width: 10, height: 10 }} />
          </div>
        </div>
        <div className="card p-4 flex flex-col gap-3">
          <label className="flex items-center gap-2 text-sm">Qualität <input type="range" min={1} max={100} value={q} onChange={e => setQ(+e.target.value)} aria-label="JPG-Qualität" /> <b>{q}</b></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={gitter} onChange={e => setGitter(e.target.checked)} /> 8 × 8-Kacheln zeigen</label>
          {jpg && <p className="text-sm">Geschätzte Größe: <b>{formatBytes(jpg.bytes)}</b> statt {formatBytes(512 * 512 * 3)} · behalten: {jpg.anteile.toLocaleString("de-DE")} von {(jpg.kacheln * 64).toLocaleString("de-DE")} Anteilen</p>}
          <ol className="text-sm list-decimal pl-5 flex flex-col gap-1">
            <li>JPG zerschneidet das Bild in <b>Kacheln aus 8 × 8 Pixeln</b>.</li>
            <li>Jede Kachel wird aus <b>64 Grundmustern</b> zusammengemischt — von »ganz glatt« (oben links) bis »ganz fein gestreift« (unten rechts).</li>
            <li>Feine Muster fallen dem Auge kaum auf. JPG rundet sie weg — je kleiner die Qualität, desto mehr. Übrig bleiben wenige Zahlen.</li>
            <li>Bei sehr kleiner Qualität sieht man die Kacheln: <b>Klötzchen</b> und Schlieren an Kanten (»Artefakte«).</li>
          </ol>
          <div className="text-xs uppercase tracking-widest text-muted">Die 64 Grundmuster</div>
          <RasterBild r={muster} groesse={216} />
        </div>
      </div>

      {lupe && (
        <div className="card p-4 flex flex-col gap-3">
          <div className="text-xs uppercase tracking-widest text-muted">🔬 Eine Kachel unter der Lupe (Helligkeit) — klick oben eine andere an</div>
          <div className="flex flex-wrap gap-6 items-start">
            {[
              { titel: "Original (64 Helligkeiten)", werte: lupe.block, farbe: grau },
              { titel: `Anteile der Grundmuster — ${lupe.behalten} von 64 behalten`, werte: lupe.qk, farbe: (v: number) => (v === 0 ? "transparent" : v > 0 ? `rgba(34,197,94,${Math.min(1, 0.25 + Math.abs(v) / 8)})` : `rgba(239,68,68,${Math.min(1, 0.25 + Math.abs(v) / 8)})`), zahl: true },
              { titel: "Zurückgerechnet", werte: lupe.zurueck, farbe: grau },
            ].map(t => (
              <figure key={t.titel}>
                <div className="grid border border-line" style={{ gridTemplateColumns: "repeat(8, 26px)" }}>
                  {t.werte.map((v, i) => (
                    <span key={i} className="w-[26px] h-[26px] text-[9px] font-mono flex items-center justify-center border-[0.5px] border-line/40"
                      style={{ background: t.farbe(v) }}>{t.zahl && v !== 0 ? v : ""}</span>
                  ))}
                </div>
                <figcaption className="text-xs text-muted mt-1 max-w-52">{t.titel}</figcaption>
              </figure>
            ))}
          </div>
          <p className="text-sm text-muted">Statt 64 Zahlen muss JPG nur die {lupe.behalten} übrigen speichern — und dazwischen sehr viele Nullen, die sich prima zusammenfassen lassen.</p>
        </div>
      )}
    </div>
  );
}

// ── Augen-Trick ──────────────────────────────────────────────────────────────

function AugenTrick() {
  const [bildId, setBildId] = useState<BildId>("gemaelde");
  const [f, setF] = useState(8);
  const r = useBild(bildId);
  const fJetzt = useDeferredValue(f);
  const farbe = useMemo(() => (r ? kanalGrob(r, fJetzt, "farbe") : null), [r, fJetzt]);
  const hellGrob = useMemo(() => (r ? kanalGrob(r, fJetzt, "hell") : null), [r, fJetzt]);
  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <BildWahl wert={bildId} setze={setBildId} />
        <label className="flex items-center gap-2 text-sm">Wie grob? <input type="range" min={1} max={32} value={f} onChange={e => setF(+e.target.value)} aria-label="Vergröberung" /> <b>{f}×</b></label>
      </div>
      <div className="flex flex-wrap gap-4">
        <figure><RasterBild r={farbe} groesse={360} /><figcaption className="text-sm mt-1">🎨 <b>Farbe</b> {f}× gröber, Helligkeit fein</figcaption></figure>
        <figure><RasterBild r={hellGrob} groesse={360} /><figcaption className="text-sm mt-1">💡 <b>Helligkeit</b> {f}× gröber, Farbe fein</figcaption></figure>
      </div>
      <p className="text-sm">
        Links fällt es kaum auf, rechts ist alles verschwommen! Unsere Augen sehen Hell und Dunkel viel schärfer als Farben.
        Darum speichert JPG die Farbe nur halb so fein wie die Helligkeit — ein Viertel der Farbdaten fällt weg, und niemand merkt es.
      </p>
    </div>
  );
}
