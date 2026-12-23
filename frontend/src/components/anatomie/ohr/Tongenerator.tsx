"use client";
/** Tongenerator der Hörreise: Tonhöhe, Lautstärke, zweiter Ton und Lautsprecher. */
import { Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";

export type Einstellton = { hz: number; db: number; zweit: number | null };

const UNTEN = 60, OBEN = 12000;
const ausRegler = (v: number) => Math.round(UNTEN * (OBEN / UNTEN) ** (v / 1000));
const inRegler = (hz: number) => Math.round((1000 * Math.log(hz / UNTEN)) / Math.log(OBEN / UNTEN));
export const hzText = (hz: number) => (hz >= 1000 ? `${zahl(hz / 1000, 1)} kHz` : `${Math.round(hz)} Hz`);

const HOEHEN = [["100", "Brummen"], ["440", "Kammerton a¹ 440 Hz"], ["2000", "Pfeifen"], ["4500", "Grillenzirpen"]] as const;
const LAUT = [["30", "Flüstern"], ["60", "Gespräch"], ["80", "Straße"], ["105", "Konzert"]] as const;

export function Tongenerator({ ton, setze, an, onAn }: {
  ton: Einstellton; setze: (t: Einstellton) => void; an: boolean; onAn: () => void;
}) {
  return (
    <section aria-label="Tongenerator" className="card p-3 flex flex-col gap-2">
      <h3 className="font-black">Dein Ton</h3>
      <Schieber name="Tonhöhe" anzeige={hzText(ton.hz)} wert={inRegler(ton.hz)} min={0} max={1000}
        setze={v => setze({ ...ton, hz: ausRegler(v) })} />
      <Chips wahl={HOEHEN} gewaehlt={HOEHEN.find(h => +h[0] === ton.hz)?.[0] ?? null} setze={h => setze({ ...ton, hz: +h })} />
      <Schieber name="Lautstärke" anzeige={`${ton.db} dB`} wert={ton.db} min={30} max={110} setze={db => setze({ ...ton, db })} />
      <Chips wahl={LAUT} gewaehlt={LAUT.find(l => +l[0] === ton.db)?.[0] ?? null} setze={db => setze({ ...ton, db: +db })} />
      {ton.db >= 85 && <p className="text-sm font-bold text-warn">⚠️ Ab 85 dB kann Lärm auf Dauer die Ohren schädigen.</p>}
      <button type="button" aria-pressed={ton.zweit !== null} className={`chip min-h-10 self-start ${ton.zweit !== null ? "chip-on" : ""}`}
        onClick={() => setze({ ...ton, zweit: ton.zweit === null ? (ton.hz < 1000 ? 3000 : 250) : null })}>
        zweiten Ton dazu
      </button>
      {ton.zweit !== null && (
        <Schieber name="Zweite Tonhöhe" anzeige={hzText(ton.zweit)} wert={inRegler(ton.zweit)} min={0} max={1000}
          setze={v => setze({ ...ton, zweit: ausRegler(v) })} />
      )}
      <button type="button" aria-pressed={an} onClick={onAn} className={`btn-secondary min-h-10 ${an ? "chip-on" : ""}`}>
        {an ? "🔇 Ton aus" : "🔊 Ton anhören"}
      </button>
      <p className="text-xs text-muted">Das Bild zeigt {ton.db} dB, dein Lautsprecher bleibt leise.</p>
    </section>
  );
}
