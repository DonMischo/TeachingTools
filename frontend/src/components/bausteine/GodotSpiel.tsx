"use client";
/**
 * Ein Godot-Spiel im Rahmen: Start auf Knopfdruck (die Engine ist groß), Vollbild
 * und der Spielstand je Person (lib/bausteine/godot.ts). Das Spiel selbst liegt als
 * `public/godot/<spiel>.pck`, gebaut mit `scripts/godot-spiel.mjs`.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { holeHeraus, legeHinein, type Dateien } from "@/lib/bausteine/godot";

/** So oft wird nachgesehen, ob das Spiel etwas gespeichert hat. */
const TAKT = 1500;

export function GodotSpiel({ spiel, name, titel, dateien, vorgaben, namen, onDateien, children }: {
  /** Dateiname der .pck */
  spiel: string;
  /** Projektname in Godot; danach heißt der Ordner mit den Spielständen. */
  name: string;
  titel: string;
  /** Spielstand der Person */
  dateien: Dateien;
  /** Dateien im Klartext für alle, die noch keine eigenen haben, etwa die Sprache */
  vorgaben?: Record<string, string>;
  /** Welche Dateien aus `user://` zum Spielstand gehören */
  namen: readonly string[];
  /** Geänderte Dateien, sobald das Spiel sie geschrieben hat */
  onDateien: (neu: Dateien) => void;
  /** Steht vor dem Start neben dem Knopf */
  children?: ReactNode;
}) {
  const [phase, setPhase] = useState<"vor" | "laedt" | "laeuft">("vor");
  const [ohneStand, setOhneStand] = useState(false);
  const [gesichert, setGesichert] = useState<string | null>(null);
  const rahmen = useRef<HTMLIFrameElement>(null);
  const melde = useRef(onDateien);
  useEffect(() => { melde.current = onDateien; });

  const starte = async () => {
    setPhase("laedt");
    try { await legeHinein(name, dateien, vorgaben); } catch { setOhneStand(true); }
    setPhase("laeuft");
  };

  useEffect(() => {
    if (phase !== "laeuft" || ohneStand) return;
    let aus = false, uhr = 0;
    const seit = new Map<string, number>();
    const schau = async (erst: boolean) => {
      try {
        const neu = await holeHeraus(name, namen, seit);
        if (aus) return;
        // Der erste Blick merkt sich nur, was TT selbst hineingelegt hat.
        if (!erst && Object.keys(neu).length) {
          melde.current(neu);
          setGesichert(new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }));
        }
      } catch { /* beim nächsten Mal wieder */ }
      if (!aus) uhr = window.setTimeout(() => void schau(false), TAKT);
    };
    void schau(true);
    return () => { aus = true; window.clearTimeout(uhr); };
  }, [phase, ohneStand, name, namen]);

  if (phase !== "laeuft") return (
    <section className="card p-4 sm:p-6 flex flex-col gap-4 items-start">
      {children}
      <button type="button" className="btn-primary" disabled={phase === "laedt"} onClick={() => void starte()}>▶ Spiel starten</button>
    </section>
  );
  return (
    <section className="flex flex-col gap-3">
      {/* Ganz im Bild: Das Mausrad gehört dem Spiel, die Seite ließe sich darüber nicht scrollen. */}
      <iframe ref={rahmen} src={`/godot/spiel.html?spiel=${spiel}`} title={titel} allow="fullscreen; autoplay"
        onLoad={() => rahmen.current?.contentWindow?.focus()} className="block mx-auto aspect-video w-[min(100%,calc(max(100dvh-13rem,18rem)*16/9))] rounded-2xl border border-line" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn-secondary" onClick={() => void rahmen.current?.requestFullscreen?.().catch(() => {})}>⛶ Vollbild</button>
        <p className="text-sm text-muted" role="status">
          {ohneStand ? "Dein Browser lässt hier nichts speichern. Der Spielstand geht beim Schließen verloren."
            : gesichert ? `Spielstand übernommen um ${gesichert} Uhr.` : "Was du im Spiel speicherst, bleibt bei dir."}
        </p>
      </div>
    </section>
  );
}
