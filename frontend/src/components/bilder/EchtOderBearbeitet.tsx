"use client";
/**
 * »Echt oder bearbeitet?« (MBI Kl. 5/6, Selbst- und Sozialkompetenz: die Schwierigkeit des Erkennens
 * manipulierter Bilder diskutieren). Acht Runden: mal das Original, mal eine Fälschung. Danach Auflösung mit
 * Vorher/Nachher-Schieber, Unterschiedskarte, Spur und einer Frage zum Diskutieren.
 */
import { useMemo, useState } from "react";
import { FAELSCHUNGEN, type Faelschung } from "@/lib/bilder/bearbeiten";
import { type Raster } from "@/lib/bilder/raster";
import { useSimMelden } from "@/hooks/useSimStand";
import { RasterBild, useBild, type BildId } from "./bildLaden";

const RUNDEN = 8;
type Runde = { bild: BildId; faelschung: Faelschung | null };

function neueRunden(): Runde[] {
  const f = [...FAELSCHUNGEN].sort(() => Math.random() - 0.5);
  const out: Runde[] = [];
  for (let i = 0; i < RUNDEN; i++) {
    const bild: BildId = Math.random() < 0.5 ? "zeichnung" : "gemaelde";
    // etwa ein Viertel Originale — sonst rät man einfach immer »bearbeitet«
    out.push({ bild, faelschung: i < 6 ? f[i % f.length] : null });
  }
  return out.sort(() => Math.random() - 0.5);
}

function unterschied(a: Raster, b: Raster): Raster {
  const out: Raster = { w: a.w, h: a.h, d: new Uint8ClampedArray(a.d.length) };
  for (let i = 0; i < a.w * a.h; i++) {
    const d = Math.abs(a.d[i * 4] - b.d[i * 4]) + Math.abs(a.d[i * 4 + 1] - b.d[i * 4 + 1]) + Math.abs(a.d[i * 4 + 2] - b.d[i * 4 + 2]);
    const g = 0.299 * a.d[i * 4] + 0.587 * a.d[i * 4 + 1] + 0.114 * a.d[i * 4 + 2];
    const anders = d > 36;
    out.d[i * 4] = anders ? 239 : g * 0.35 + 160; out.d[i * 4 + 1] = anders ? 68 : g * 0.35 + 160; out.d[i * 4 + 2] = anders ? 68 : g * 0.35 + 160;
    out.d[i * 4 + 3] = 255;
  }
  return out;
}

export default function EchtOderBearbeitet() {
  const melden = useSimMelden();
  const [runden, setRunden] = useState(neueRunden);
  const [k, setK] = useState(0);
  const [antwort, setAntwort] = useState<boolean | null>(null);
  const [punkte, setPunkte] = useState(0);
  const [schieber, setSchieber] = useState(50);
  const [sicher, setSicher] = useState<number[]>([]);
  const runde = runden[Math.min(k, RUNDEN - 1)];
  const original = useBild(runde.bild);
  const gezeigt = useMemo(() => (original && runde.faelschung ? runde.faelschung.machen(original) : original), [original, runde]);
  const karte = useMemo(() => (original && gezeigt && runde.faelschung ? unterschied(original, gezeigt) : null), [original, gezeigt, runde]);
  const fertig = k >= RUNDEN;

  const raten = (bearbeitet: boolean, wie: number) => {
    const ok = bearbeitet === !!runde.faelschung;
    setAntwort(bearbeitet); setSicher(s => [...s, wie]);
    if (ok) setPunkte(p => p + 1);
    melden.geloest("echt", ok, `Echt oder bearbeitet: ${runde.faelschung ? runde.faelschung.titel : "Original"} — ${ok ? "richtig" : "daneben"}`);
  };
  const weiter = () => {
    if (k + 1 >= RUNDEN) melden.erkundet(`Echt oder bearbeitet: ${punkte} von ${RUNDEN} richtig`);
    setK(k + 1); setAntwort(null); setSchieber(50);
  };

  if (fertig) return (
    <div className="card p-5 flex flex-col gap-3">
      <div className="text-2xl font-black">{punkte} von {RUNDEN} richtig {punkte >= 6 ? "🕵️" : "🤔"}</div>
      <p>Du warst dir im Schnitt zu {Math.round(sicher.reduce((a, b) => a + b, 0) / Math.max(1, sicher.length))} % sicher.
        {punkte < 6 ? " Schwer, oder? Genau darum geht es: Bearbeitete Bilder sehen oft ganz echt aus." : " Stark! Aber Vorsicht: Mit KI-Werkzeugen wird es noch viel schwerer."}</p>
      <div className="rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm flex flex-col gap-1">
        <b>Zum Diskutieren</b>
        <span>• Warum ist es so schwer, eine Bearbeitung zu erkennen, wenn man das Original nicht kennt?</span>
        <span>• Was kannst du tun, um ein Bild zu prüfen? (Wer hat es gepostet? Gibt es das Original? Bildrückwärtssuche, Kl. 7/8)</span>
        <span>• Welche Bearbeitungen findest du in Ordnung, welche nicht? Wann wird aus »schöner machen« eine Täuschung?</span>
      </div>
      <button className="btn-primary self-start" onClick={() => { setRunden(neueRunden()); setK(0); setPunkte(0); setSicher([]); setAntwort(null); }}>Noch eine Runde</button>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-start">
      <div className="card p-4 flex flex-col gap-3">
        <div className="text-xs uppercase tracking-widest text-muted">Bild {k + 1} von {RUNDEN} · {punkte} richtig</div>
        {antwort === null || !runde.faelschung ? <RasterBild r={gezeigt} groesse={420} /> : (
          <div className="relative" style={{ width: 420, maxWidth: "100%" }}>
            <RasterBild r={gezeigt} groesse={420} />
            <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - schieber}% 0 0)` }}>
              <RasterBild r={original} groesse={420} />
            </div>
            <div className="absolute top-0 bottom-0 w-0.5 bg-accent" style={{ left: `${schieber}%` }} />
            <input type="range" min={0} max={100} value={schieber} onChange={e => setSchieber(+e.target.value)} className="w-full mt-2" aria-label="Vorher/Nachher" />
            <div className="flex justify-between text-xs text-muted"><span>◀ Original</span><span>bearbeitet ▶</span></div>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {antwort === null ? (
          <div className="card p-4 flex flex-col gap-3">
            <p className="text-lg font-bold">Ist dieses Bild echt — oder wurde es bearbeitet?</p>
            <p className="text-sm text-muted">Wie sicher bist du? Wähle eine Antwort.</p>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-secondary" onClick={() => raten(false, 90)}>✅ Sicher echt</button>
              <button className="btn-secondary" onClick={() => raten(true, 90)}>✂️ Sicher bearbeitet</button>
              <button className="btn-secondary" onClick={() => raten(false, 60)}>🤔 Eher echt</button>
              <button className="btn-secondary" onClick={() => raten(true, 60)}>🤔 Eher bearbeitet</button>
            </div>
            <p className="text-xs text-muted">Tipp: Schau auf Kanten, Schrift, Formen und Farben. Was passt nicht?</p>
          </div>
        ) : (
          <div className="card p-4 flex flex-col gap-3">
            <p className={`text-lg font-bold ${antwort === !!runde.faelschung ? "text-ok" : "text-bad"}`}>
              {antwort === !!runde.faelschung ? "Richtig!" : "Daneben!"} {runde.faelschung ? `Bearbeitet: ${runde.faelschung.titel}.` : "Das war das Original."}
            </p>
            {runde.faelschung ? (<>
              <p className="text-sm"><b>Die Spur:</b> {runde.faelschung.spur}</p>
              <div className="flex gap-3 items-start">
                <RasterBild r={karte} groesse={160} />
                <p className="text-xs text-muted">Unterschiedskarte: Rot ist, was verändert wurde. So eine Karte gibt es im echten Leben nicht — man hat das Original ja meistens nicht.</p>
              </div>
              <p className="text-sm rounded-lg bg-accent/10 border border-accent/40 p-2">💬 {runde.faelschung.frage}</p>
            </>) : <p className="text-sm">Unverändert. Wer überall eine Fälschung vermutet, liegt auch oft daneben.</p>}
            <button className="btn-primary self-start" onClick={weiter}>{k + 1 >= RUNDEN ? "Auswertung" : "Nächstes Bild"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
