"use client";
/** Runoff: ein Denk- und Hüpfspiel in einem Tuschebild. Das Spiel ist ein Godot-Export, hier stehen nur Rahmen, Spielstand und Meldung an die Sitzung. */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { GodotSpiel } from "@/components/bausteine/GodotSpiel";
import { ereignisName, useLexiEreignis } from "@/components/begleiterin/useLexiOrt";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useSimStand } from "@/hooks/useSimStand";
import type { Dateien } from "@/lib/bausteine/godot";
import { DATEIEN, fortschrittAus, istLeer, leererStand, mitFortschritt, neues, type Fortschritt, type RunoffStand } from "@/lib/runoff/fortschritt";

/** TT ist deutsch, auch wenn der Browser es nicht ist. Auf der Titelseite des Spiels lässt sich umschalten. */
const VORGABEN = { "save.json": JSON.stringify({ v: 3, tongue: "de" }) };
const START: { dateien: Dateien } = { dateien: {} };

export default function Runoff({ action }: { action?: ReactNode }) {
  const [stand, setStand, bereit] = useModulSpeicher("runoff", START);
  const { aendern } = useSimStand<RunoffStand>("runoff", leererStand);
  const lexi = useLexiEreignis();
  const vorher = useRef<Fortschritt | null>(null);
  const dateien = stand.dateien ?? START.dateien;
  const uebernimm = useCallback((neu: Dateien) => setStand(s => ({ dateien: { ...s.dateien, ...neu } })), [setStand]);

  useEffect(() => {
    let aus = false;
    void fortschrittAus(dateien).then(f => {
      if (aus) return;
      // Lexi nur sagen, was beim Spielen neu dazukam, nicht den mitgebrachten Stand.
      if (vorher.current) neues(vorher.current, f).forEach(e => lexi(ereignisName(e.art, e.id)));
      if (bereit) vorher.current = f;
      if (!istLeer(f)) aendern(s => mitFortschritt(s, f));
    });
    return () => { aus = true; };
  }, [dateien, bereit, aendern, lexi]);

  return (
    <div className="page relative">
      <SimKopf titel="🖋️ Runoff" action={action}>Ein Tropfen Tinte läuft durch ein Bild, das von der Seite rinnt. Was du aus dem Bild nimmst, fehlt dir später.</SimKopf>
      {bereit && (
        <GodotSpiel spiel="runoff" name="Runoff" titel="Runoff" dateien={dateien} vorgaben={VORGABEN} namen={DATEIEN} onDateien={uebernimm}>
          <div className="flex flex-col gap-3">
            <p>{dateien["save.json"] ? "Willkommen zurück! Mit »Weiter« geht es im Spiel dort weiter, wo du aufgehört hast." : "Zieh Tinte aus Dingen, dann kannst du mehr. Gieß sie in Dinge, dann können die mehr. Beides geht nur einmal, also denk voraus."}</p>
            <ul className="list-disc pl-5 flex flex-col gap-1 text-sm">
              <li>⌨️ Laufen mit <kbd>←</kbd> <kbd>→</kbd>, springen mit der <kbd>Leertaste</kbd>, ziehen mit <kbd>E</kbd>, gießen mit <kbd>F</kbd>.</li>
              <li>💾 Geschaffte Kapitel, Farben und Zettel speichert das Spiel von selbst. Ein Kapitel dauert etwa 15 Minuten und fängt nach einer Pause von vorn an.</li>
              <li>🖱️ Am besten spielst du am Computer mit Tastatur. Der erste Start lädt etwa 60 MB.</li>
            </ul>
          </div>
        </GodotSpiel>
      )}
    </div>
  );
}
