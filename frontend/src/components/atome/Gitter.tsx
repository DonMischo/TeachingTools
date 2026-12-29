"use client";
/** Reiter »Gitter«: Metall und Ionengitter verschieben, und Salz, das sich in Wasser löst. */
import { useState } from "react";
import Metall from "./Metall";
import SalzWasser from "./SalzWasser";

const BLAETTER = [["metall", "🔩 Metall und Salz schieben"], ["salz", "🧂 Salz in Wasser"]] as const;

export default function Gitter({ onVersuch }: { onVersuch?: (text: string) => void }) {
  const [blatt, setBlatt] = useState<"metall" | "salz">("metall");
  return (
    <div className="flex flex-col gap-3">
      <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
        {BLAETTER.map(([id, label]) => (
          <button key={id} onClick={() => setBlatt(id)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${blatt === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
            {label}
          </button>
        ))}
      </div>
      {blatt === "metall" ? <Metall onVersuch={onVersuch} zumLoesen={() => setBlatt("salz")} /> : <SalzWasser onVersuch={onVersuch} zumMetall={() => setBlatt("metall")} />}
    </div>
  );
}
