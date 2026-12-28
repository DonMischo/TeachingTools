"use client";
/** Blatt »Was ist sauer?«: Alltagsstoffe prüfen, ordnen und eine unbekannte Probe eingrenzen. */
import { useState } from "react";
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Ausprobieren } from "./stoffe/Ausprobieren";
import { Einordnen } from "./stoffe/Einordnen";
import { Probe } from "./stoffe/Probe";

const MODI = [
  { id: "probieren", name: "Ausprobieren", Teil: Ausprobieren },
  { id: "ordnen", name: "Einordnen", Teil: Einordnen },
  { id: "probe", name: "Unbekannte Probe", Teil: Probe },
];

export default function Stoffe(_: BlattProps) {
  const [modus, setModus] = useState("probieren");
  const { Teil } = MODI.find(m => m.id === modus)!;
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Was möchtest du tun?" className="flex flex-wrap gap-2">
        {MODI.map(m => <button key={m.id} type="button" className={`chip ${m.id === modus ? "chip-on" : ""}`} aria-pressed={m.id === modus} onClick={() => setModus(m.id)}>{m.name}</button>)}
      </div>
      <Teil />
    </div>
  );
}
