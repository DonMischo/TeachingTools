"use client";
/**
 * SCHLUND: Alle sind Schwarze Löcher in einer Arena. Mit Sitzung rechnet der Server (api/routers/schlund.py), ohne spielt
 * man allein gegen Computer-Löcher (lib/schlund/allein.ts). Regeln und Entwurf: docs/plan-schlund.md.
 */
import type { ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { Allein, Raum } from "./Arena";
import { SlStil } from "./stil";

export default function Schlund({ action }: { action?: ReactNode }) {
  const zugang = useLiveZugang("schlund");
  return (
    <div className="page">
      <SlStil />
      <SimKopf titel="🕳️ SCHLUND" action={action}>Du bist ein Schwarzes Loch. Verschlucke Sterne, wachse, und halte Abstand zu allem, was größer ist.</SimKopf>
      {zugang ? <Raum key={zugang.code} zugang={zugang} /> : <Allein />}
    </div>
  );
}
