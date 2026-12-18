"use client";
/** Gemeinsame Bausteine der Blätter: Bühne, Handy mit Chat, Flammen-/Halo-Anzeige, Fallwahl. */
import type { ReactNode } from "react";
import type { Fall, HoellenStand } from "@/lib/hoellenpost/typen";

export type BlattProps = {
  stand: HoellenStand;
  setStand: (f: (s: HoellenStand) => HoellenStand) => void;
  /** Eine Aufgaben-Kennung als gelöst merken. */
  schaffe: (id: string) => void;
};

/** Bühne: art bestimmt Farben und Dekoration (Glut oder Wolken). */
export function Buehne({ art, children, label }: { art: "hoelle" | "himmel" | "tor"; children: ReactNode; label?: string }) {
  return (
    <section className={`hoe-buehne hoe-${art} flex flex-col gap-3 print:hidden`} aria-label={label}>
      {art === "hoelle" && Array.from({ length: 16 }, (_, i) => (
        <span key={i} className="hoe-glut" aria-hidden="true"
          style={{ left: `${(i * 37 + 6) % 96}%`, animationDelay: `${(i * 0.7) % 6}s`, animationDuration: `${4 + (i % 5)}s`, ["--dx" as string]: `${((i % 7) - 3) * 14}px` }} />
      ))}
      {art === "himmel" && [8, 38, 66].map((top, i) => (
        <span key={i} className="hoe-wolke" aria-hidden="true"
          style={{ top: `${top}%`, width: `${110 + i * 30}px`, animationDuration: `${38 + i * 14}s`, animationDelay: `${-i * 13}s` }} />
      ))}
      {children}
    </section>
  );
}

/** Flammen (Hölle) oder Heiligenscheine (Himmel): n von 3 sind an. */
export function Meter({ n, art, label }: { n: number; art: "flamme" | "schein"; label: string }) {
  return (
    <span className="hoe-meter" role="img" aria-label={`${label}: ${n} von 3`}>
      {[1, 2, 3].map(i => art === "flamme"
        ? <span key={i} className="hoe-flamme" data-an={i <= n ? "1" : "0"} aria-hidden="true">🔥</span>
        : <span key={i} className="hoe-schein" data-an={i <= n ? "1" : "0"} aria-hidden="true" />)}
    </span>
  );
}

/** Das Handy: harmlose Chat-Zeilen, dann die Nachricht (eigene Blasen rechts, fremde links). */
export function Handy({ fall, text, zustand, animKey }: { fall: Fall; text: string; zustand: "normal" | "kaputt" | "heil"; animKey: string }) {
  return (
    <div className="hoe-handy" role="group" aria-label={`Handy: ${fall.ort}`}>
      <div className="hoe-schirm">
        <div className="hoe-kopfzeile">💬 {fall.ort}</div>
        {fall.chat.map((z, i) => (
          <div key={i} className={`hoe-blase ${z.von === fall.von ? "hoe-eigen" : ""}`}>
            <b className="block text-[0.65rem] opacity-70">{z.von}</b>{z.text}
          </div>
        ))}
        <div key={animKey} className={`hoe-blase hoe-eigen ${zustand === "kaputt" ? "hoe-kaputt" : zustand === "heil" ? "hoe-heil" : ""}`} data-testid="nachricht">
          <b className="block text-[0.65rem] opacity-70">{fall.von}</b>{text}
        </div>
      </div>
    </div>
  );
}

/** Auswahl der acht Fälle mit Haken für gelöste. */
export function FallWahl({ faelle, gewaehlt, geloest, vorsilbe, onWahl }: {
  faelle: Fall[]; gewaehlt: string | null; geloest: string[]; vorsilbe: "stoeren" | "retten"; onWahl: (id: string) => void;
}) {
  return (
    <div className="hoe-wahl">
      {faelle.map(f => {
        const fertig = geloest.includes(`${vorsilbe}-${f.id}`);
        return (
          <button key={f.id} type="button" className="hoe-knopf" aria-pressed={gewaehlt === f.id} onClick={() => onWahl(f.id)}>
            <span className="font-black">{fertig ? "✅" : "📨"} {f.titel}</span>
            <span className="hoe-leise block">{f.von} an {f.an}</span>
          </button>
        );
      })}
    </div>
  );
}
