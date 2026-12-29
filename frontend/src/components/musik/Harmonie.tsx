"use client";
/** Blatt »Harmonie«: fünf Stationen zum Anhören. Warum reiben sich Töne, und warum hört das nicht jeder gleich? */
import type { Labor } from "@/lib/musik/typen";
import Akkorde from "./labor/Akkorde";
import Obertoene from "./labor/Obertoene";
import Ohr from "./labor/Ohr";
import Stimmungen from "./labor/Stimmungen";
import ZweiToene from "./labor/ZweiToene";

const STATIONEN: [Labor, string, string][] = [
  ["zwei", "Zwei Töne", "Wann reibt es sich?"],
  ["obertoene", "Obertöne", "Was steckt in einem Ton?"],
  ["akkorde", "Akkorde", "Spannung und Lösung"],
  ["stimmungen", "Stimmungen", "Leitern aus aller Welt"],
  ["ohr", "Dein Ohr", "Was klingt für dich gut?"],
];

export default function Harmonie({ labor, setLabor }: { labor: Labor; setLabor: (l: Labor) => void }) {
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Stationen" className="grid grid-cols-2 gap-x-4 sm:grid-cols-3 lg:grid-cols-5">
        {STATIONEN.map(([id, name, frage]) => (
          <button key={id} type="button" aria-current={labor === id ? "step" : undefined} onClick={() => setLabor(id)}
            className={`min-h-14 border-b-4 px-1 pb-2 pt-1 text-left ${labor === id ? "border-accent" : "border-line text-muted hover:text-fg"}`}>
            <span className="block font-bold text-fg">{name}</span><span className="block text-xs">{frage}</span>
          </button>
        ))}
      </nav>
      {labor === "zwei" && <ZweiToene />}
      {labor === "obertoene" && <Obertoene />}
      {labor === "akkorde" && <Akkorde />}
      {labor === "stimmungen" && <Stimmungen />}
      {labor === "ohr" && <Ohr />}
    </div>
  );
}
