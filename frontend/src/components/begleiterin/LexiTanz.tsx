"use client";
/**
 * Lexi tanzt im Play-Along mit: Outfit und Tanz nach dem Groove (Hard Rock mit
 * Headbangen, Disco, Hip-Hop …), im Takt der gemeinsamen Uhr. Bild = Phase in
 * der Tanzrunde; das erste Bild sitzt auf dem Schlag. Steht der Transport,
 * steht sie im Outfit da. Schreibt direkt ins DOM, damit React nicht 60-mal je
 * Sekunde neu rendert. Ist Lexi in der Seitenleiste aus, tanzt sie nicht.
 *
 * Sprite und Tänze: scripts/begleiterin/musik.py.
 */
import { useEffect, useRef } from "react";
import musik from "@/lib/lexiMusik.json";
import { useBegleiterin, useLexiAufDerBuehne } from "@/contexts/BegleiterinContext";
import { schlaegeSeit, type Transport } from "@/lib/playalong/zeit";

export const MUSIK_URL = "/begleiterin/lexi_musik.png";

interface Stil { ruhe: number; tanz: number[]; schlaege: number }
const STILE = musik.stile as Record<string, Stil>;
const GROOVE = musik.groove as Record<string, string>;

/** Der Stil zu einem Groove aus klang.ts; unbekannt oder ohne Groove: Schuloutfit. */
export function stilFuer(groove: string | undefined): string {
  return GROOVE[groove ?? "aus"] ?? "schule";
}

/** Welches Bild bei `u` Schlägen seit dem Start (u < 0: Vorzählen = Ruhe). */
export function tanzBild(stil: Stil, laeuft: boolean, u: number): number {
  if (!laeuft || u < 0) return stil.ruhe;
  const runde = ((u % stil.schlaege) + stil.schlaege) % stil.schlaege;
  return stil.tanz[Math.min(stil.tanz.length - 1, Math.floor((runde / stil.schlaege) * stil.tanz.length))];
}

export function LexiTanz({ groove, transport, uhr, groesse = 96, className = "" }: {
  groove: string | undefined;
  transport: Transport;
  uhr: () => number;
  groesse?: number;
  className?: string;
}) {
  const { an } = useBegleiterin();
  useLexiAufDerBuehne(an);
  const el = useRef<HTMLDivElement>(null);
  const d = useRef({ groove, transport, uhr, groesse });
  d.current = { groove, transport, uhr, groesse };

  useEffect(() => {
    if (!an) return;
    let raf = 0, alt = -1;
    const los = () => {
      raf = requestAnimationFrame(los);
      const { groove: g, transport: tr, uhr: jetzt, groesse: gr } = d.current;
      const stil = STILE[stilFuer(g)];
      const bild = tanzBild(stil, tr.laeuft, tr.laeuft ? schlaegeSeit(tr, jetzt()) : 0);
      if (bild !== alt && el.current) {
        el.current.style.backgroundPosition = `${-bild * gr}px 0`;
        el.current.dataset.bild = String(bild);
        alt = bild;
      }
    };
    raf = requestAnimationFrame(los);
    return () => cancelAnimationFrame(raf);
  }, [an]);

  if (!an) return null;
  const ruhe = STILE[stilFuer(groove)].ruhe;
  return (
    <div ref={el} aria-hidden data-testid="lexi-tanz" data-bild={ruhe} className={`pointer-events-none ${className}`} style={{
      width: groesse, height: groesse,
      backgroundImage: `url(${MUSIK_URL})`,
      backgroundSize: `${musik.frames.length * groesse}px ${groesse}px`,
      backgroundPosition: `${-ruhe * groesse}px 0`,
      imageRendering: "pixelated",
    }} />
  );
}
