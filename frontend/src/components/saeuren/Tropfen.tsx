"use client";
/** Blatt »Tropfen für Tropfen«: frei titrieren, einen Gehalt bestimmen, den passenden Indikator finden. */
import { useState } from "react";
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Frei } from "./tropfen/Frei";
import { Gehalt } from "./tropfen/Gehalt";
import { Welcher } from "./tropfen/Welcher";

const TEILE = [
  { id: "frei", name: "Ausprobieren", Teil: Frei },
  { id: "welcher", name: "Welcher Indikator?", Teil: Welcher },
  { id: "gehalt", name: "Gehalt bestimmen", Teil: Gehalt },
];

export default function Tropfen(_: BlattProps) {
  const [teil, setTeil] = useState("frei");
  const { Teil } = TEILE.find(t => t.id === teil)!;
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Teil" className="flex flex-wrap gap-1.5">
        {TEILE.map(t => <button key={t.id} type="button" aria-pressed={teil === t.id} className={`chip ${teil === t.id ? "chip-on" : ""}`} onClick={() => setTeil(t.id)}>{t.name}</button>)}
      </div>
      <Teil />
    </div>
  );
}
