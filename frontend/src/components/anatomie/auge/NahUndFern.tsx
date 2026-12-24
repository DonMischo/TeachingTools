"use client";
/** Experiment »Nah und fern«: Kerze verschieben, die Linse stellt scharf (oder du selbst). */
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { AKK_MAX, D0, akkommodation, brechkraftNoetig, lage, nahpunkt, unschaerfe } from "@/lib/anatomie/auge/optik";
import { AUGE_NORMAL } from "@/lib/anatomie/auge/schnitt";
import { abstandBeiX, formZu, gesehen, netzhautbild, zeichneSzene } from "@/lib/anatomie/auge/szene";
import { Blatt, LupenText, Schieber, Werte, meter, zahl } from "./bedienung";

/** Reglerstufen 0 … 99 = 8 cm … 10 m (logarithmisch), 100 = sehr weit weg. */
const abstand = (s: number) => (s >= 100 ? Infinity : 0.08 * 125 ** (s / 99));
const stufeVon = (m: number) => (isFinite(m) ? Math.round(99 * Math.log(m / 0.08) / Math.log(125)) : 100);
const AUSWAHL = [0.1, 0.12, 0.15, 0.2, 0.25, 0.4, 0.6, 1, 2, 5];

export default function NahUndFern() {
  const melden = useSimMelden();
  const [stufe, setStufe] = useState(52);
  const [selbst, setSelbst] = useState(true);
  const [hand, setHand] = useState(0);
  const [aufgaben, setAufgaben] = useState([2, 0.4, 0.12]);
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);
  const gemeldet = useRef(false), zieht = useRef(false);

  const a = abstand(stufe);
  const extra = selbst ? akkommodation(a, 24, 0) : hand;
  const brechkraft = D0 + extra;
  const wo = lage(a, brechkraft, 0, 24);
  const unscharf = wo === "scharf" ? 0 : unschaerfe(a, brechkraft, 0, 24, AUGE_NORMAL.pupille);
  const zuNah = brechkraftNoetig(a, 24, 0) - D0 > AKK_MAX + 0.25;

  const szene = useMemo(() => zeichneSzene({ abstandM: a, brechkraft, brille: 0, form: formZu(AUGE_NORMAL, brechkraft) }), [a, brechkraft]);
  const innen = useMemo(() => netzhautbild({ abstandM: a, unschaerfeMm: unscharf }), [a, unscharf]);
  const aussen = useMemo(() => gesehen({ abstandM: a, unschaerfeMm: unscharf }), [a, unscharf]);

  const stelle = (s: number) => {
    setStufe(s);
    setErgebnis(null);
    if (!gemeldet.current) { gemeldet.current = true; melden.erkundet("Nah und fern ausprobiert", "nahfern"); }
  };
  const ziehe = (e: PointerEvent<HTMLDivElement>, beginn: boolean) => {
    const kasten = e.currentTarget.querySelector("canvas")?.getBoundingClientRect();
    if (!kasten?.width) return;
    const x = (e.clientX - kasten.left) / kasten.width * 320;
    if (beginn) {
      if (x > 140) return;
      zieht.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (zieht.current) stelle(stufeVon(abstandBeiX(x)));
  };
  const pruefe = () => {
    const ok = wo === "scharf";
    setErgebnis(ok);
    melden.geloest("schaerfe", ok, `Kerze (${meter(a)}) ${ok ? "scharf gestellt" : "noch unscharf"}`);
  };

  const hinweis = ergebnis === false
    ? wo === "vor der Netzhaut"
      ? "Die Strahlen treffen sich vor der Netzhaut: Die Linse bricht zu stark. Mach sie flacher."
      : "Die Strahlen würden sich erst hinter der Netzhaut treffen: Die Linse bricht zu schwach. Mach sie runder."
    : null;

  return (
    <Blatt bild={<>
      <div className="touch-pan-y cursor-ew-resize" onPointerDown={e => ziehe(e, true)} onPointerMove={e => ziehe(e, false)}
        onPointerUp={() => { zieht.current = false; }} onPointerCancel={() => { zieht.current = false; }}>
        <Leinwand bild={szene} name="Kerze, Lichtstrahlen und Auge im Schnitt" className="w-full" />
      </div>
      <LupenText wo={wo} />
      <p className="text-xs text-muted">Du kannst die Kerze auch mit dem Finger oder der Maus ziehen. Die Abstände sind nicht maßstäblich, und die Linse wölbt sich etwas übertrieben.</p>
      <div className="grid grid-cols-2 gap-3 max-w-md">
        {([["So liegt das Bild auf der Netzhaut", innen], ["So siehst du es", aussen]] as const).map(([titel, bild]) => (
          <figure key={titel} className="min-w-0">
            <Leinwand bild={bild} name={titel} className="w-full" />
            <figcaption className="text-xs text-muted">{titel}</figcaption>
          </figure>
        ))}
      </div>
      <p className="text-xs text-muted">Auf der Netzhaut steht das Bild kopf und seitenverkehrt. Dein Gehirn dreht es richtig herum.</p>
    </>}>
      <Schieber name="Abstand der Kerze" anzeige={meter(a)} wert={stufe} setze={stelle} min={0} max={100} />
      <label className="flex items-center gap-2 min-h-10">
        <input type="checkbox" className="w-5 h-5 accent-accent" checked={selbst}
          onChange={e => { setSelbst(e.target.checked); setHand(extra); setErgebnis(null); }} />
        Auge stellt selbst scharf
      </label>
      {!selbst && <Schieber name="Brechkraft der Linse" anzeige={`${zahl(brechkraft)} dpt`} wert={hand}
        setze={n => { setHand(n); setErgebnis(null); }} min={0} max={AKK_MAX} step={0.25} />}
      <Werte werte={[
        ["Abstand", meter(a)],
        ["Brechkraft", `${zahl(brechkraft)} dpt`],
        ["Ziliarmuskel", extra > 0.5 ? "angespannt" : "entspannt"],
        ["Linsenbänder", extra > 0.5 ? "schlaff" : "straff"],
        ["Linse", extra <= 0.5 ? "flach" : extra < 6 ? "etwas runder" : "rund"],
        ["Bild", wo === "scharf" ? "scharf" : `unscharf (scharf ${wo})`],
      ]} />
      {selbst && zuNah && (
        <p className="text-sm text-warn">Zu nah! Näher als etwa {Math.round((nahpunkt(24, 0) ?? 0) * 100)} cm (dem Nahpunkt) kann die Linse nicht noch runder werden. Darum bleibt das Bild unscharf.</p>
      )}

      <div className="border-t border-line pt-3 space-y-2">
        <h3 className="font-bold">Aufgabe: Stelle die Kerze scharf</h3>
        <p className="text-sm text-muted">Wähle einen Abstand, stelle die Linse selbst ein und prüfe.</p>
        <div className="flex flex-wrap gap-2">
          {aufgaben.map(m => (
            <button key={m} type="button" className={`chip min-h-10 ${!selbst && stufe === stufeVon(m) ? "chip-on" : ""}`}
              onClick={() => { stelle(stufeVon(m)); setSelbst(false); setHand(0); }}>{meter(m)}</button>
          ))}
          <button type="button" className="btn-secondary min-h-10"
            onClick={() => { setAufgaben([...AUSWAHL].sort(() => Math.random() - 0.5).slice(0, 3)); setErgebnis(null); }}>Neue Abstände</button>
        </div>
        {!selbst && <button type="button" className="btn-primary min-h-10" onClick={pruefe}>Prüfen</button>}
        {ergebnis && <p className="text-sm font-bold text-ok">✓ Scharf! Die Strahlen treffen sich genau auf der Netzhaut.</p>}
        <Tipp text={hinweis} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {hinweis}</p></Tipp>
      </div>
    </Blatt>
  );
}
