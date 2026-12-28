"use client";
/** »Das Zimmer ist das All«: Beamer = Sonne, Kopf = Erde, Handy in der Hand = Mond. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { phase } from "@/lib/sonnensystem/himmel";
import { blickwinkel, zimmerPhase } from "@/lib/sonnensystem/mondkunde";
import { Mondbild } from "./Mondbild";
import { Kasten, Regler } from "./Teile";

const KNOPF = "px-3 py-2 rounded-lg text-sm font-black bg-sky-400 text-slate-950 hover:bg-sky-300";
const STILL = "px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 text-slate-100 hover:bg-white/20";

/** Schwarze Fläche über allem, nach Möglichkeit im Vollbild; Escape schließt. */
function Vollbild({ name, onZu, children }: { name: string; onZu: () => void; children: ReactNode }) {
  const flaeche = useRef<HTMLDivElement>(null);
  const zu = useRef(onZu);
  useEffect(() => { zu.current = onZu; });
  useEffect(() => {
    const el = flaeche.current;
    let war = false;
    // Im Vollbild schluckt der Browser Escape; dann zählt das Verlassen.
    const wechsel = () => { if (document.fullscreenElement === el) war = true; else if (war) zu.current(); };
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape") zu.current(); };
    document.addEventListener("fullscreenchange", wechsel);
    window.addEventListener("keydown", taste);
    el?.requestFullscreen?.()?.catch(() => {});
    return () => {
      document.removeEventListener("fullscreenchange", wechsel);
      window.removeEventListener("keydown", taste);
    };
  }, []);
  // Ist schon etwas im Vollbild, wäre eine Fläche am body unsichtbar.
  return createPortal(
    <div ref={flaeche} role="dialog" aria-label={name} className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center gap-3 p-4 overflow-auto">
      {children}
      <button className={STILL} onClick={onZu}>Schließen</button>
    </div>,
    document.fullscreenElement ?? document.body,
  );
}

type Sensor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

function HandyMond({ erlaubnis, onZu }: { erlaubnis: Promise<string> | null; onZu: () => void }) {
  const [hand, setHand] = useState(!erlaubnis);
  const [blick, setBlick] = useState<number | null>(null);
  const [lampe, setLampe] = useState<number | null>(null);
  const [drehung, setDrehung] = useState(0);

  useEffect(() => {
    if (!erlaubnis) return;
    let weg = false, da = false, uhr = 0;
    const lage = (e: DeviceOrientationEvent) => {
      if (e.alpha === null) return;
      da = true;
      setBlick(Math.round(blickwinkel(e.alpha, e.beta ?? 0, e.gamma ?? 0)));
    };
    erlaubnis.then(antwort => {
      if (weg) return;
      if (antwort !== "granted") return setHand(true);
      window.addEventListener("deviceorientation", lage);
      // Manche Geräte haben das Ereignis, aber keinen Sensor.
      uhr = window.setTimeout(() => { if (!da) setHand(true); }, 1500);
    }, () => { if (!weg) setHand(true); });
    return () => {
      weg = true;
      window.clearTimeout(uhr);
      window.removeEventListener("deviceorientation", lage);
    };
  }, [erlaubnis]);

  const winkel = hand ? drehung : blick === null || lampe === null ? 0 : zimmerPhase(blick, lampe);
  return (
    <Vollbild name="Mein Mond" onZu={onZu}>
      <Mondbild mitFoto winkel={winkel} className="w-[min(80vw,48vh)] shrink-0" />
      {(hand || lampe !== null) && (
        <p className="text-xl font-black text-slate-100 text-center" role="status">{phase(winkel).name} <span className="text-slate-400">{Math.round(winkel)}°</span></p>
      )}
      {hand ? (
        <div className="w-full max-w-sm flex flex-col gap-2">
          <Regler name="Wie weit hast du dich nach links gedreht?" kennung="zimmer-drehung" wert={drehung} min={0} max={360} anzeige={`${drehung}°`} onWert={setDrehung} />
          <div className="flex flex-wrap justify-center gap-1">
            {["zur Lampe", "¼ Drehung", "Rücken zur Lampe", "¾ Drehung"].map((name, i) => (
              <button key={name} className={STILL} onClick={() => setDrehung(i * 90)}>{name}</button>
            ))}
          </div>
          <p className="text-xs text-slate-400 text-center">{window.isSecureContext ? "Dieses Gerät meldet seine Lage nicht." : "Der Lagesensor geht hier nicht: dafür braucht der Browser https."} Stell die Drehung von Hand ein.</p>
        </div>
      ) : blick === null ? (
        <p className="text-sm text-slate-300">Warte auf den Lagesensor …</p>
      ) : (
        <button className={KNOPF} onClick={() => setLampe(blick)}>Zur Lampe zeigen und antippen</button>
      )}
    </Vollbild>
  );
}

export function Zimmer() {
  const [sonne, setSonne] = useState(false);
  const [handy, setHandy] = useState<{ erlaubnis: Promise<string> | null } | null>(null);

  const oeffneHandy = () => {
    const sensor = window.DeviceOrientationEvent as Sensor | undefined;
    let erlaubnis: Promise<string> | null = null;
    // iOS fragt nur, wenn der Aufruf direkt aus dem Antippen kommt.
    if (sensor && window.isSecureContext) {
      try { erlaubnis = sensor.requestPermission?.() ?? Promise.resolve("granted"); } catch { erlaubnis = null; }
    }
    setHandy({ erlaubnis });
  };

  return (
    <div className="flex flex-col gap-3">
      <Kasten titel="Das Zimmer ist das All">
        <div className="flex flex-wrap items-center gap-3">
          <ol className="flex-[1_1_16rem] min-w-0 list-decimal pl-5 text-sm text-slate-200 space-y-1">
            <li>Der Beamer ist die Sonne. Raum verdunkeln.</li>
            <li>Dein Kopf ist die Erde.</li>
            <li>Das Handy in deiner ausgestreckten Hand ist der Mond. Halte es etwas über Augenhöhe.</li>
            <li>Dreh dich auf der Stelle nach links. Eine ganze Runde ist ein Monat.</li>
          </ol>
          <svg viewBox="0 0 240 170" className="flex-[1_1_14rem] min-w-0 max-w-md" role="img" aria-label="Von oben: Licht vom Beamer, ein Kopf, der Mond in der ausgestreckten Hand, Drehung nach links">
            <defs>
              <linearGradient id="zimmer-licht" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fde68a" stopOpacity={0.55} /><stop offset="1" stopColor="#fde68a" stopOpacity={0.04} />
              </linearGradient>
              <marker id="zimmer-pfeil" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M0 0L10 5L0 10Z" fill="#7dd3fc" />
              </marker>
            </defs>
            <rect x={2} y={2} width={236} height={166} rx={10} fill="#0b1226" stroke="#334155" strokeWidth={2} />
            <path d="M26 76L237 12V158L26 94Z" fill="url(#zimmer-licht)" />
            <rect x={8} y={70} width={22} height={30} rx={4} fill="#64748b" /><circle cx={28} cy={85} r={7} fill="#fef9c3" />
            <text x={8} y={116} fontSize={11} fill="#fde68a">Beamer</text>
            <ellipse cx={150} cy={112} rx={32} ry={15} fill="#e4572e" />
            <path d="M172 108Q176 70 152 46" fill="none" stroke="#f2c197" strokeWidth={8} strokeLinecap="round" />
            <path d="M146 96l4 -9l4 9Z" fill="#f2c197" /><circle cx={150} cy={111} r={17} fill="#5b3a29" />
            <circle cx={148} cy={38} r={13} fill="#1e293b" /><path d="M148 25A13 13 0 0 0 148 51Z" fill="#f1f5f9" />
            <text x={166} y={38} fontSize={11} fill="#e2e8f0">Mond</text>
            <path d="M194 122A46 46 0 0 0 188 76" fill="none" stroke="#7dd3fc" strokeWidth={3} markerEnd="url(#zimmer-pfeil)" />
            <text x={232} y={140} fontSize={11} textAnchor="end" fill="#7dd3fc">nach links</text>
          </svg>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={KNOPF} onClick={() => setSonne(true)}>🔆 Ich bin die Sonne (Beamer)</button>
          <button className={KNOPF} onClick={oeffneHandy}>📱 Mein Mond (Handy)</button>
        </div>
        <p className="mt-3 text-sm text-slate-300">Ohne Handy geht es mit einem Ball: im Licht des Beamers siehst du auf ihm dieselben Phasen.</p>
        <p className="mt-2 text-sm text-amber-200">
          💬 Wo stand die Lampe, als dein Mond voll war? Und warum lag dein eigener Schatten nicht auf ihm?
        </p>
      </Kasten>

      {sonne && (
        <Vollbild name="Die Sonne" onZu={() => setSonne(false)}>
          <div
            className="w-[min(75vw,65vh)] aspect-square shrink-0 rounded-full"
            style={{ background: "radial-gradient(circle, #fff 0%, #fffef0 55%, #fde047 68%, transparent 71%)", boxShadow: "0 0 120px 40px rgba(253,224,71,0.45)" }}
          />
          <p className="text-lg font-bold text-slate-200 text-center">Raum verdunkeln. Alle schauen zuerst hierher.</p>
        </Vollbild>
      )}
      {handy && <HandyMond erlaubnis={handy.erlaubnis} onZu={() => setHandy(null)} />}
    </div>
  );
}
