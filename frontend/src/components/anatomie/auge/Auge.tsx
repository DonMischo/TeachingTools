"use client";
/** Reiter »Auge« der Sim »Anatomie«: der Aufbau und fünf Versuche. */
import { useEffect, useState } from "react";
import Aufbau from "./Aufbau";
import BlinderFleck from "./BlinderFleck";
import Brille from "./Brille";
import Farbsehen from "./Farbsehen";
import HellDunkel from "./HellDunkel";
import NahUndFern from "./NahUndFern";

const BLAETTER = [
  { id: "aufbau", titel: "🧩 Aufbau", Blatt: Aufbau },
  { id: "nah", titel: "🔭 Nah und fern", Blatt: NahUndFern },
  { id: "brille", titel: "👓 Brille", Blatt: Brille },
  { id: "licht", titel: "💡 Hell und dunkel", Blatt: HellDunkel },
  { id: "fleck", titel: "⚫ Blinder Fleck", Blatt: BlinderFleck },
  { id: "farben", titel: "🎨 Farben sehen", Blatt: Farbsehen },
];

export default function Auge({ blatt, onBlatt }: {
  /** Fest vorgegebenes Blatt (TaskCrawler-Station) */
  blatt?: string;
  /** Sagt, welches Blatt offen ist (für das Dashboard) */
  onBlatt?: (titel: string) => void;
}) {
  const fest = BLAETTER.find(b => b.id === blatt);
  const [gewaehlt, setGewaehlt] = useState(BLAETTER[0]);
  const { titel, Blatt } = fest ?? gewaehlt;
  useEffect(() => onBlatt?.(titel), [titel, onBlatt]);
  return (
    <div className="flex flex-col gap-4">
      {!fest && (
        <div className="flex flex-wrap gap-2">
          {BLAETTER.map(b => (
            <button key={b.id} type="button" onClick={() => setGewaehlt(b)} aria-pressed={b.titel === titel}
              className={`chip ${b.titel === titel ? "chip-on" : ""}`}>
              {b.titel}
            </button>
          ))}
        </div>
      )}
      <Blatt />
    </div>
  );
}
