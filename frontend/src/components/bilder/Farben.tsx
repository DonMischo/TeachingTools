"use client";
/**
 * Blatt »Farben« der Digitalen Bilder (früher eigene Sim »Farbmodelle«):
 *   🌈 Farbmodelle  RGB, CMYK, HSV, HSL mit Bild und Reglern, dieselbe Farbe in allen Schreibweisen
 *   🔢 Hex ↔ Dez    #RRGGBB in drei Zahlen und zurück, mit Rechenweg; freier Umrechner
 *   🎮 Farbmischer  eine Zielfarbe mit Hex-Ziffern nachmischen
 * Die ersten beiden Teile teilen sich eine Farbe. Gemeldet wird über den SimMelden-Kontext der Sim.
 */
import { useGemerkt } from "@/hooks/useGemerkt";
import type { Rgb } from "@/lib/farbmodelle";
import Farbraeume from "@/components/farbmodelle/Farbraeume";
import HexDez from "@/components/farbmodelle/HexDez";
import Farbmischer from "@/components/farbmodelle/Farbmischer";

export const FARB_TEILE = [
  { id: "modelle", icon: "🌈", label: "Farbmodelle" },
  { id: "hexdez", icon: "🔢", label: "Hex ↔ Dez" },
  { id: "spiel", icon: "🎮", label: "Farbmischer" },
] as const;
export type FarbTeil = (typeof FARB_TEILE)[number]["id"];

export default function Farben({ festerTeil }: { festerTeil?: FarbTeil | null }) {
  const [gemerkt, setTeil] = useGemerkt<FarbTeil>("hp_bilder_farbteil", "modelle");
  const teil = festerTeil ?? (FARB_TEILE.some(t => t.id === gemerkt) ? gemerkt : "modelle");
  const [farbe, setFarbe] = useGemerkt<Rgb>("hp_bilder_farbe", [255, 128, 0]);
  return (
    <div className="flex flex-col gap-4">
      {!festerTeil && <div className="flex flex-wrap items-center gap-2">
        {FARB_TEILE.map(b => (
          <button key={b.id} onClick={() => setTeil(b.id)} className={`chip ${teil === b.id ? "chip-on" : ""}`}>
            {b.icon} {b.label}
          </button>
        ))}
        <span className="text-sm text-muted">
          Ein Pixel speichert seine Farbe als drei Zahlen: Rot, Grün und Blau (RGB). Hier siehst du, wie das funktioniert.
        </span>
      </div>}
      {teil === "modelle" && <Farbraeume farbe={farbe} setFarbe={setFarbe} />}
      {teil === "hexdez" && <HexDez farbe={farbe} setFarbe={setFarbe} />}
      {teil === "spiel" && <div className="card p-4 sm:p-5"><Farbmischer /></div>}
    </div>
  );
}
