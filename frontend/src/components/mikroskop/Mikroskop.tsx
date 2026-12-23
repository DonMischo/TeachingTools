"use client";
/**
 * Mikroskop: ein Zoom vom Baum auf der Wiese bis in den Chloroplasten, mit Schnitt durch das Blatt.
 * Die Sim selbst steckt in lib/mikroskop und arbeitet direkt am DOM (auch in »Baumleben«).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useStandMelden } from "@/hooks/useSimStand";
import type { Meldung } from "@/lib/mikroskop/oberflaeche";
import { STATIONEN } from "@/lib/mikroskop/zoom";

export default function Mikroskop({ action }: { action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [station, setStation] = useState("Baum");
  const { melden } = useStandMelden("mikroskop", station);
  const erkundet = useRef(new Set<string>());
  const meldeRef = useRef<(e: Meldung) => void>(() => {});
  useEffect(() => {
    meldeRef.current = (e: Meldung) => {
      if (e.art === "teil") return;
      const id = e.art === "schnitt" ? "blattschnitt" : e.id;
      const name = e.art === "schnitt" ? "Blatt geschnitten" : STATIONEN.find(s => s.id === e.id)!.name;
      if (e.art === "station") setStation(name);
      if (erkundet.current.has(id)) return;
      erkundet.current.add(id);
      melden.erkundet(e.art === "schnitt" ? name : `Station »${name}« erreicht`, e.art === "schnitt" ? "schnitt" : "station");
    };
  }, [melden]);
  useEffect(() => {
    let aus = () => {};
    let lebt = true;
    import("@/lib/mikroskop/oberflaeche").then(m => {
      if (lebt && ref.current) aus = m.baueMikroskop(ref.current, { melde: e => meldeRef.current(e) });
    });
    return () => { lebt = false; aus(); };
  }, []);
  return (
    <div className="page">
      <SimKopf titel="🔬 Mikroskop" action={action}>
        Zoome vom Baum bis in den Chloroplasten und schneide unterwegs ein Blatt auf. Mit Licht, CO₂ und Temperatur
        steuerst du, wie viel Zucker es baut.
      </SimKopf>
      <div ref={ref} />
    </div>
  );
}
