"use client";
/** ShroomWorld: ein Pilzgeflecht als Aufbauspiel. Das Spiel ist ein Godot-Export, hier stehen nur Rahmen, Spielstand und Meldung an die Sitzung. */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { GodotSpiel } from "@/components/bausteine/GodotSpiel";
import { ereignisName, useLexiEreignis } from "@/components/begleiterin/useLexiOrt";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useSimStand } from "@/hooks/useSimStand";
import type { Dateien } from "@/lib/bausteine/godot";
import { DATEIEN, fortschrittAus, istLeer, leererStand, mitFortschritt, type Fortschritt, type ShroomStand } from "@/lib/shroomworld/fortschritt";

/** TT ist deutsch, auch wenn der Browser es nicht ist. Im Menü des Spiels lässt sich umschalten. */
const VORGABEN = { "language.txt": "de" };
const START: { dateien: Dateien } = { dateien: {} };

export default function Shroomworld({ action }: { action?: ReactNode }) {
  const [stand, setStand, bereit] = useModulSpeicher("shroomworld", START);
  const { aendern } = useSimStand<ShroomStand>("shroomworld", leererStand);
  const lexi = useLexiEreignis();
  const vorher = useRef<Fortschritt | null>(null);
  const dateien = stand.dateien ?? START.dateien;
  const uebernimm = useCallback((neu: Dateien) => setStand(s => ({ dateien: { ...s.dateien, ...neu } })), [setStand]);

  useEffect(() => {
    let aus = false;
    void fortschrittAus(dateien).then(f => {
      if (aus) return;
      // Lexi nur sagen, was beim Spielen neu dazukam, nicht den mitgebrachten Stand.
      const alt = vorher.current;
      if (alt) {
        f.gefunden.filter(id => !alt.gefunden.includes(id)).forEach(id => lexi(ereignisName("erkundet", id)));
        f.erfolge.filter(id => !alt.erfolge.includes(id)).forEach(id => lexi(ereignisName("geloest", id)));
      }
      if (bereit) vorher.current = f;
      if (!istLeer(f)) aendern(s => mitFortschritt(s, f));
    });
    return () => { aus = true; };
  }, [dateien, bereit, aendern, lexi]);

  return (
    <div className="page relative">
      <SimKopf titel="🍄 ShroomWorld" action={action}>Du bist ein Pilz. Lass dein Geflecht wachsen, tausche mit Bäumen und bring den Wald zum Blühen.</SimKopf>
      {bereit && (
        <GodotSpiel spiel="shroomworld" name="ShroomWorld" titel="ShroomWorld" dateien={dateien} vorgaben={VORGABEN} namen={DATEIEN} onDateien={uebernimm}>
          <div className="flex flex-col gap-3">
            <p>{dateien["autosave.save"] || dateien["shroomworld.save"] ? "Willkommen zurück! Dein Wald wartet: Drück im Spiel unten auf »Weiter«." : "Zieh mit der Maus durch die Erde: Dort wächst dein Geflecht hin. Totes Holz gibt Zucker, feuchter Boden gibt Wasser."}</p>
            <ul className="list-disc pl-5 flex flex-col gap-1 text-sm">
              <li>💾 Das Spiel speichert jede Minute von selbst. Vor etwas Gewagtem speicherst du mit <kbd>F5</kbd>, mit <kbd>F9</kbd> kommst du dorthin zurück.</li>
              <li>❓ <kbd>F1</kbd> zeigt alle Tasten, <kbd>F</kbd> den Pilzführer.</li>
              <li>🖱️ Am besten spielst du am Computer mit Maus. Der erste Start lädt etwa 30 MB.</li>
            </ul>
          </div>
        </GodotSpiel>
      )}
    </div>
  );
}
