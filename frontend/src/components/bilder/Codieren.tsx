"use client";
/**
 * Blatt »Codieren«: Bild ↔ Bitfolge nach Vorschrift (MBI Kl. 5/6), dazu
 * »Gleiche Bits, andere Vorschrift« (Daten vs. Information) und das Geheimbild als Hex-Code zum Weitergeben:
 * abschreiben, kopieren oder in einer Sitzung verschicken (Geheimpost wie in den Stellenwerttafeln).
 */
import { useEffect, useMemo, useState } from "react";
import { useGemerkt } from "@/hooks/useGemerkt";
import { useStreichen } from "@/hooks/useStreichen";
import { kopiereText } from "@/lib/zwischenablage";
import { SendenLeiste, type Geheimpost } from "@/components/stellenwert/spiele/Geheimpost";
import { AUFGABEN, VORSCHRIFT_1, VORSCHRIFT_2, ausBits, ausHex, gleich, zuBits, zuHex, type Aufgabe, type Vorschrift } from "@/lib/bilder/codieren";
import { useSimMelden } from "@/hooks/useSimStand";

type Modus = "decodieren" | "codieren" | "vorschrift" | "geheim";
const MODI: { id: Modus; label: string }[] = [
  { id: "decodieren", label: "🔍 Bits → Bild" },
  { id: "codieren", label: "🔐 Bild → Bits" },
  { id: "vorschrift", label: "🤔 Gleiche Bits, andere Vorschrift" },
  { id: "geheim", label: "✉️ Geheimbild" },
];

/** Ein angenommenes Geheimbild aus der Geheimpost. */
export type EmpfangenesBild = { id: number; code: string; von: string };

export default function Codieren({ post, empfangen }: { post?: Geheimpost; empfangen?: EmpfangenesBild | null }) {
  const [gemerkt, setModus] = useGemerkt<Modus>("hp_bilder_codieren", "decodieren");
  const modus: Modus = MODI.some(m => m.id === gemerkt) ? gemerkt : "decodieren";
  useEffect(() => { if (empfangen) setModus("geheim"); }, [empfangen]);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {MODI.map(m => <button key={m.id} onClick={() => setModus(m.id)} className={`chip ${modus === m.id ? "chip-on" : ""}`}>{m.label}</button>)}
      </div>
      {modus === "decodieren" && <Decodieren />}
      {modus === "codieren" && <CodierenAufgabe />}
      {modus === "vorschrift" && <AndereVorschrift />}
      {modus === "geheim" && <Geheimbild key={empfangen?.id ?? 0} post={post} empfangen={empfangen ?? undefined} />}
    </div>
  );
}

// ── Bausteine ────────────────────────────────────────────────────────────────

export function Gitter({ pixel, v, breite = v.breite, zelle = 34, malen, falsch, label }: {
  pixel: number[]; v: Vorschrift; breite?: number; zelle?: number; malen?: (i: number) => void; falsch?: Set<number>; label?: string;
}) {
  const streichen = useStreichen(i => malen?.(i));
  return (
    <div className={`inline-grid border border-line rounded-lg overflow-hidden select-none ${malen ? "touch-none" : ""}`} aria-label={label}
      style={{ gridTemplateColumns: `repeat(${breite}, ${zelle}px)` }}>
      {pixel.map((p, i) => (
        <button key={i} type="button" disabled={!malen} aria-label={`Pixel ${i + 1}: ${v.namen[p] ?? "?"}`}
          onPointerDown={streichen.onPointerDown(i)} onPointerEnter={streichen.onPointerEnter(i)}
          // Tastatur (Enter/Leertaste) = Klick mit detail 0; Maus und Finger haben schon beim Drücken gemalt.
          onClick={e => { if (e.detail === 0) malen?.(i); }}
          className={`border-[0.5px] border-black/10 ${falsch?.has(i) ? "outline-2 outline-bad -outline-offset-2" : ""}`}
          style={{ width: zelle, height: zelle, background: v.farben[p] ?? "#f0f0f0" }} />
      ))}
    </div>
  );
}

export function VorschriftKarte({ v }: { v: Vorschrift }) {
  return (
    <div className="card p-3 flex flex-col gap-2 text-sm">
      <div className="text-xs uppercase tracking-widest text-muted">📜 Codierungsvorschrift</div>
      <div>Breite: <b>{v.breite} Pixel</b> je Zeile · <b>{v.bit} Bit</b> je Pixel · von links oben, Zeile für Zeile</div>
      <div className="flex flex-wrap gap-3">
        {v.farben.map((f, i) => (
          <span key={i} className="flex items-center gap-1.5">
            <code className="font-mono font-bold">{i.toString(2).padStart(v.bit, "0")}</code> =
            <span className="w-5 h-5 rounded border border-line" style={{ background: f }} /> {v.namen[i]}
          </span>
        ))}
      </div>
    </div>
  );
}

function Pinsel({ v, wert, setze }: { v: Vorschrift; wert: number; setze: (n: number) => void }) {
  if (v.bit === 1) return <p className="text-xs text-muted">Klick oder ziehe über die Kästchen: weiß ↔ schwarz.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      Pinsel:
      {v.farben.map((f, i) => (
        <button key={i} onClick={() => setze(i)} aria-label={`Pinsel ${v.namen[i]}`}
          className={`w-8 h-8 rounded-lg border-2 ${wert === i ? "border-accent" : "border-line"}`} style={{ background: f }} />
      ))}
    </div>
  );
}

const zufallsAufgabe = (alt?: Aufgabe) => {
  const pool = AUFGABEN.filter(a => a !== alt);
  return pool[Math.floor(Math.random() * pool.length)];
};

// ── Bits → Bild ──────────────────────────────────────────────────────────────

function Decodieren() {
  const melden = useSimMelden();
  const [aufgabe, setAufgabe] = useState(() => AUFGABEN[0]);
  const v = aufgabe.vorschrift;
  const [pixel, setPixel] = useState<number[]>(() => new Array(64).fill(0));
  const [pinsel, setPinsel] = useState(1);
  const [falsch, setFalsch] = useState<Set<number> | null>(null);
  const malen = (i: number) => {
    setFalsch(null);
    setPixel(p => p.map((x, k) => k !== i ? x : v.bit === 1 ? 1 - x : pinsel));
  };
  const pruefen = () => {
    const f = new Set(pixel.map((p, i) => (p === aufgabe.pixel[i] ? -1 : i)).filter(i => i >= 0));
    setFalsch(f);
    melden.geloest("decodieren", f.size === 0, `Bits → Bild (${aufgabe.name}): ${f.size === 0 ? "richtig ✓" : `${f.size} Pixel falsch`}`);
  };
  const neu = () => { const a = zufallsAufgabe(aufgabe); setAufgabe(a); setPixel(new Array(64).fill(0)); setFalsch(null); setPinsel(1); };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div className="flex flex-col gap-3">
        <VorschriftKarte v={v} />
        <div className="card p-3">
          <div className="text-xs uppercase tracking-widest text-muted mb-2">📡 Empfangene Bitfolge</div>
          <pre className="font-mono text-base leading-relaxed">{zuBits(aufgabe.pixel, v).join("\n")}</pre>
        </div>
      </div>
      <div className="card p-4 flex flex-col gap-3 items-start">
        <div className="text-xs uppercase tracking-widest text-muted">Male, was die Bits sagen</div>
        <Pinsel v={v} wert={pinsel} setze={setPinsel} />
        <Gitter pixel={pixel} v={v} malen={malen} falsch={falsch ?? undefined} label="Dein Bild" />
        <div className="flex gap-2">
          <button className="btn-primary" onClick={pruefen}>Prüfen</button>
          <button className="btn-secondary" onClick={neu}>Nächstes Bild</button>
        </div>
        {falsch && (falsch.size === 0
          ? <p className="text-sm rounded-lg border border-ok bg-ok/10 px-3 py-2">✅ Richtig — das Bild heißt <b>{aufgabe.name}</b>!</p>
          : <p className="text-sm rounded-lg border border-bad bg-bad/10 px-3 py-2">❌ {falsch.size} Pixel stimmen noch nicht (rot umrandet).</p>)}
      </div>
    </div>
  );
}

// ── Bild → Bits ──────────────────────────────────────────────────────────────

function CodierenAufgabe() {
  const melden = useSimMelden();
  const [aufgabe, setAufgabe] = useState(() => AUFGABEN[1]);
  const v = aufgabe.vorschrift;
  const [text, setText] = useState("");
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  const deins = useMemo(() => {
    const p = ausBits(text, v);
    return [...p, ...new Array(Math.max(0, 64 - p.length)).fill(-1)].slice(0, 64);
  }, [text, v]);
  const pruefen = () => {
    const ok = gleich(ausBits(text, v), aufgabe.pixel);
    setErgebnis(ok);
    melden.geloest("codieren", ok, `Bild → Bits (${aufgabe.name}): ${ok ? "richtig ✓" : "noch Fehler"}`);
  };
  const bits = text.replace(/[^01]/g, "").length;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div className="flex flex-col gap-3">
        <VorschriftKarte v={v} />
        <div className="card p-4 flex flex-col gap-2 items-start">
          <div className="text-xs uppercase tracking-widest text-muted">🖼️ Dieses Bild sollst du funken</div>
          <Gitter pixel={aufgabe.pixel} v={v} label="Vorlage" />
        </div>
      </div>
      <div className="card p-4 flex flex-col gap-3">
        <div className="text-xs uppercase tracking-widest text-muted">Tippe die Bitfolge (Leerzeichen und Zeilen sind egal)</div>
        <textarea className="input font-mono text-base" rows={8} value={text} spellCheck={false} aria-label="Bitfolge"
          onChange={e => { setText(e.target.value); setErgebnis(null); }}
          placeholder={v.bit === 1 ? "00000000\n01100110\n…" : "00 00 01 01 …"} />
        <p className="text-xs text-muted">{bits} von {64 * v.bit} Bit getippt.</p>
        <div className="flex flex-wrap items-start gap-4">
          <div>
            <div className="text-xs text-muted mb-1">So kommt es an:</div>
            <Gitter pixel={deins} v={v} zelle={20} label="Deine Bits als Bild" />
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={pruefen} disabled={!bits}>Prüfen</button>
          <button className="btn-secondary" onClick={() => { setAufgabe(zufallsAufgabe(aufgabe)); setText(""); setErgebnis(null); }}>Nächstes Bild</button>
        </div>
        {ergebnis !== null && <p className={`text-sm rounded-lg border px-3 py-2 ${ergebnis ? "border-ok bg-ok/10" : "border-bad bg-bad/10"}`}>
          {ergebnis ? "✅ Perfekt codiert!" : "❌ Vergleiche Vorlage und »So kommt es an« — wo weicht es ab?"}</p>}
      </div>
    </div>
  );
}

// ── Gleiche Bits, andere Vorschrift ──────────────────────────────────────────

const HERZ = AUFGABEN.find(a => a.name === "Herz")!;
const HERZ_BITS = zuBits(HERZ.pixel, VORSCHRIFT_1).join("");

function AndereVorschrift() {
  const melden = useSimMelden();
  const [breite, setBreite] = useState(8);
  const [bit, setBit] = useState<1 | 2>(1);
  const v: Vorschrift = { ...(bit === 1 ? VORSCHRIFT_1 : VORSCHRIFT_2), breite };
  const pixel = ausBits(HERZ_BITS, v);
  const wahl = (b: number, bb: 1 | 2) => { setBreite(b); setBit(bb); melden.erkundet(`Gleiche Bits mit Breite ${b} und ${bb} Bit gelesen`); };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div className="card p-4 flex flex-col gap-3">
        <div className="text-xs uppercase tracking-widest text-muted">📡 Diese 64 Bit kamen an</div>
        <pre className="font-mono text-sm break-all whitespace-pre-wrap">{HERZ_BITS.match(/.{1,16}/g)!.join("\n")}</pre>
        <div className="text-xs uppercase tracking-widest text-muted">Wie sollen wir sie lesen?</div>
        <div className="flex flex-wrap gap-2">
          {[4, 8, 16].map(b => <button key={b} onClick={() => wahl(b, bit)} className={`chip ${breite === b ? "chip-on" : ""}`}>Breite {b}</button>)}
          {([1, 2] as const).map(b => <button key={b} onClick={() => wahl(breite, b)} className={`chip ${bit === b ? "chip-on" : ""}`}>{b} Bit je Pixel</button>)}
        </div>
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
          💡 Die Bits sind immer dieselben — das sind die <b>Daten</b>. Was sie bedeuten (die <b>Information</b>), entsteht erst
          durch die Vorschrift: Breite, Bit je Pixel, Farbtabelle. Wer die Vorschrift nicht kennt, sieht nur Nullen und Einsen.
          Deshalb steht in jeder Bilddatei vorne ein <i>Kopf</i> mit dieser Vorschrift (bei PBM: »P1«, Breite, Höhe).
        </div>
      </div>
      <div className="card p-4 flex flex-col gap-3 items-start">
        <VorschriftKarte v={v} />
        <Gitter pixel={pixel} v={v} breite={breite} zelle={breite === 16 ? 22 : 34} label="So sieht es aus" />
        <p className="text-sm text-muted">{breite === 8 && bit === 1 ? "❤️ Mit der richtigen Vorschrift: ein Herz!" : "Hm … ist das noch ein Bild? Mit der falschen Vorschrift wird Unsinn daraus."}</p>
      </div>
    </div>
  );
}

// ── Geheimbild ───────────────────────────────────────────────────────────────

function Geheimbild({ post, empfangen: angenommen }: { post?: Geheimpost; empfangen?: EmpfangenesBild }) {
  const melden = useSimMelden();
  const v = VORSCHRIFT_2;
  const [pixel, setPixel] = useGemerkt<number[]>("hp_bilder_geheimbild", new Array(64).fill(0));
  const [pinsel, setPinsel] = useState(1);
  const [code, setCode] = useState(angenommen?.code ?? "");
  const [kopiert, setKopiert] = useState<boolean | null>(null);
  const empfangen = ausHex(code);
  const hex = zuHex(pixel);
  useEffect(() => {
    if (angenommen) melden.erkundet(`Geheimbild von ${angenommen.von} angenommen`, "geheim");
  }, [angenommen]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div className="card p-4 flex flex-col gap-3 items-start">
        <div className="text-xs uppercase tracking-widest text-muted">✏️ Male dein Geheimbild</div>
        <Pinsel v={v} wert={pinsel} setze={setPinsel} />
        <Gitter pixel={pixel} v={v} malen={i => { setPixel(p => p.map((x, k) => (k === i ? pinsel : x))); setKopiert(null); }} label="Geheimbild" />
        <div className="text-sm">Als Bits ({64 * 2} Bit):</div>
        <pre className="font-mono text-xs leading-snug">{zuBits(pixel, v).join("\n")}</pre>
        <div className="text-sm">Kürzer als Hex-Code (4 Bit = 1 Ziffer):</div>
        <div className="font-mono text-xl font-black tracking-wider text-accent select-all">{hex}</div>
        <p className="text-xs text-muted">Schreib den Code auf einen Zettel und gib ihn weiter — oder flüstere ihn. Wer ihn bekommt, tippt ihn rechts ein.</p>
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn-primary" onClick={async () => setKopiert(await kopiereText(hex))}>📋 Code kopieren</button>
          <button className="btn-secondary" onClick={() => { setPixel(new Array(64).fill(0)); setKopiert(null); }}>Leeren</button>
          {kopiert && <span className="text-sm text-ok font-bold" role="status">Kopiert!</span>}
        </div>
        {kopiert === false && (
          <div className="flex flex-col gap-1 w-full" role="status">
            <span className="text-sm text-bad">Der Browser lässt das Kopieren hier nicht zu. Der Code ist unten markiert — mit Strg+C kopieren:</span>
            <textarea className="input font-mono text-sm" readOnly rows={1} value={hex} aria-label="Code zum Kopieren"
              ref={el => { el?.focus(); el?.select(); }} onFocus={e => e.target.select()} />
          </div>
        )}
        <div className="w-full"><SendenLeiste post={post} inhalt={hex} basis={16} sim="Digitale Bilder" /></div>
      </div>
      <div className="card p-4 flex flex-col gap-3 items-start">
        <div className="text-xs uppercase tracking-widest text-muted">📥 Einen fremden Code entschlüsseln</div>
        {angenommen && code === angenommen.code && <p className="font-bold">📨 Geheimbild von {angenommen.von}</p>}
        <input className="input font-mono w-full" value={code} placeholder="z. B. 0000 0550 15A5 …" aria-label="Geheimcode"
          onChange={e => {
            setCode(e.target.value);
            if (ausHex(e.target.value)) melden.erkundet("Fremdes Geheimbild entschlüsselt", "geheim");
          }} />
        {empfangen ? <Gitter pixel={empfangen} v={v} label="Empfangenes Geheimbild" />
          : <p className="text-sm text-muted">Ein Code hat 32 Hex-Ziffern (0–9, A–F). Noch {32 - code.replace(/[^0-9a-fA-F]/g, "").length} Ziffern.</p>}
      </div>
    </div>
  );
}
