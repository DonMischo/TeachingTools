"use client";
/** Blatt »Zwei Linsen«: paralleles Licht auf Sammel- und Zerstreuungslinse, Brennweite mit dem Schirm messen. */
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { OEFFNUNG, bildPunkt, cmBei, fleckBild, zeichneBank, type BankStrahl } from "@/lib/anatomie/linse/bank";
import { brich, lichtfleck } from "@/lib/anatomie/linse/optik";
import { Blatt, Chips, Schieber, Werte, zahl } from "../auge/bedienung";

const HOEHEN = [-6, -3, 0, 3, 6];
const UNBEKANNT = [5.5, 6, 7, 7.5, 9, 9.5, 10, 11, 11.5];
const andere = (alt: number | null) => {
  const wahl = UNBEKANNT.filter(f => f !== alt);
  return wahl[Math.floor(Math.random() * wahl.length)];
};

/** Der Lichtfleck auf dem Schirm von vorn: Durchmesser in cm, 24 cm Schirm. */
function Fleck({ durchmesser }: { durchmesser: number }) {
  const bild = useMemo(() => fleckBild(durchmesser), [durchmesser]);
  return (
    <figure className="w-[230px] max-w-full">
      <Leinwand bild={bild} name={`Lichtfleck auf dem Schirm, ${zahl(durchmesser)} cm breit`} />
      <figcaption className="text-xs text-muted">Schirm von vorn: Fleck {zahl(durchmesser)} cm</figcaption>
    </figure>
  );
}

export default function ZweiLinsen() {
  const melden = useSimMelden();
  const [art, setArt] = useState<"sammel" | "zerstreu">("sammel");
  const [woelbung, setWoelbung] = useState(9);
  const [schirm, setSchirm] = useState(16);
  const [gesucht, setGesucht] = useState<number | null>(null);
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  const gemeldet = useRef(false), zieht = useRef(false);

  const f = gesucht ?? (art === "sammel" ? 1 : -1) * (17 - woelbung);
  const verdeckt = gesucht !== null && ergebnis !== true;      // Messen: nur der Fleck verrät etwas
  const fleck = lichtfleck(OEFFNUNG, f, schirm);

  const bild = useMemo(() => {
    const strahlen: BankStrahl[] = HOEHEN.flatMap(h => {
      const vorne: BankStrahl = { farbe: "licht", punkte: [[-36, h], [0, h]] };
      if (verdeckt) return [vorne];
      const nach = brich(h, 0, f);
      const hinten: BankStrahl = { farbe: "licht", punkte: [[0, h], [schirm, h + nach * schirm]] };
      // Zerstreuungslinse: rückwärts verlängert treffen sich die Strahlen im scheinbaren Brennpunkt.
      return f < 0 && h ? [vorne, hinten, { farbe: "brennpunkt", gestrichelt: true, punkte: [[f, 0], [0, h]] }] : [vorne, hinten];
    });
    return zeichneBank({ f, form: gesucht === null ? f : 8, schirm, strahlen, brennpunkte: gesucht === null });
  }, [f, schirm, gesucht, verdeckt]);

  const benutzt = () => {
    if (gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Zwei Linsen ausprobiert", "zweilinsen");
  };
  const schiebe = (cm: number) => {
    setSchirm(Math.min(40, Math.max(3, Math.round(cm * 2) / 2)));
    setErgebnis(e => (e === false ? null : e));
    benutzt();
  };
  const ziehe = (e: PointerEvent<HTMLDivElement>, beginn: boolean) => {
    const p = bildPunkt(e.clientX, e.clientY, e.currentTarget.querySelector("canvas")?.getBoundingClientRect());
    if (!p) return;
    if (beginn) {
      if (cmBei(p.x) < 1) return;
      zieht.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (zieht.current) schiebe(cmBei(p.x));
  };
  const starte = () => { setArt("sammel"); setGesucht(andere(gesucht)); setSchirm(20); setErgebnis(null); benutzt(); };
  const pruefe = () => {
    const ok = Math.abs(schirm - f) <= 0.5;
    setErgebnis(ok);
    melden.geloest("brennweite", ok, `Brennweite ${zahl(f)} cm, gemessen ${zahl(schirm)} cm`);
  };
  const hinweis = ergebnis !== false ? null : schirm < f
    ? "Der Schirm steht noch zu nah: Das Licht trifft sich erst hinter ihm. Schieb ihn weiter weg, bis der Fleck am kleinsten ist."
    : "Das Licht hat sich schon vor dem Schirm getroffen und läuft wieder auseinander. Schieb den Schirm näher an die Linse.";

  return (
    <Blatt bild={<>
      <div className="touch-pan-y cursor-ew-resize" onPointerDown={e => ziehe(e, true)} onPointerMove={e => ziehe(e, false)}
        onPointerUp={() => { zieht.current = false; }} onPointerCancel={() => { zieht.current = false; }}>
        <Leinwand bild={bild} name="Paralleles Licht, Linse und Schirm auf der optischen Bank" />
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <Fleck durchmesser={fleck} />
        <p className="text-sm text-muted flex-1 min-w-40">
          {verdeckt ? "Im klaren Raum sieht man den Weg hinter der Linse nicht, nur den Fleck auf dem Schirm."
            : f > 0 ? "Die Sammellinse lenkt paralleles Licht in den Brennpunkt F′. Sein Abstand zur Linse ist die Brennweite f."
              : "Die Zerstreuungslinse macht das Licht breiter. Es scheint aus dem Punkt F vor der Linse zu kommen, darum ist f negativ."}
        </p>
      </div>
    </>}>
      <Chips wahl={[["sammel", "Sammellinse"], ["zerstreu", "Zerstreuungslinse"]] as const} gewaehlt={art}
        setze={a => { setArt(a); setGesucht(null); setErgebnis(null); benutzt(); }} />
      {gesucht === null && <Schieber name="Wölbung der Linse" anzeige={`f = ${zahl(f, 0).replace("-", "−")} cm`} wert={woelbung}
        setze={n => { setWoelbung(n); benutzt(); }} min={5} max={12} />}
      <Schieber name="Schirm hinter der Linse" anzeige={`${zahl(schirm)} cm`} wert={schirm} setze={schiebe} min={3} max={40} step={0.5} />
      <Werte werte={[["Schirm", `${zahl(schirm)} cm`], ["Lichtfleck", `${zahl(fleck)} cm`]]} />

      <div className="border-t border-line pt-3 space-y-2">
        <h3 className="font-bold">Aufgabe: Miss die Brennweite</h3>
        {gesucht === null
          ? <p className="text-sm text-muted">Du bekommst eine Sammellinse mit unbekannter Brennweite.</p>
          : <p className="text-sm text-muted">Schieb den Schirm, bis der Fleck am kleinsten ist. Dann ist sein Abstand zur Linse gleich f.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary min-h-10" onClick={starte}>{gesucht === null ? "Aufgabe starten" : "Neue Linse"}</button>
          {gesucht !== null && <button type="button" className="btn-primary min-h-10" onClick={pruefe}>Prüfen</button>}
        </div>
        {ergebnis && <p className="text-sm font-bold text-ok">✓ Richtig! Die Brennweite ist {zahl(f)} cm.</p>}
        <Tipp text={hinweis} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {hinweis}</p></Tipp>
      </div>
      <p className="text-xs text-muted">Die Bank ist maßstäblich gezeichnet.</p>
    </Blatt>
  );
}
