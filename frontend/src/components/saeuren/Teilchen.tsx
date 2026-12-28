"use client";
/** Blatt »Teilchen«: was beim Lösen in Wasser entsteht (Kl. 8) und wohin die Protonen wandern (Kl. 10). */
import { useState } from "react";
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Loesen } from "./teilchen/Loesen";
import { Protonen } from "./teilchen/Protonen";

const TEILE = [{ id: "loesen", name: "In Wasser lösen" }, { id: "protonen", name: "Protonen verschieben" }] as const;

export default function Teilchen(props: BlattProps) {
  const [teil, setTeil] = useState<(typeof TEILE)[number]["id"]>("loesen");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Teil des Blatts">
        {TEILE.map(t => (
          <button key={t.id} type="button" aria-pressed={teil === t.id} onClick={() => setTeil(t.id)} className={teil === t.id ? "chip chip-on" : "chip"}>
            {t.name}
          </button>
        ))}
      </div>
      {teil === "loesen" ? <Loesen /> : <Protonen {...props} />}
    </div>
  );
}
