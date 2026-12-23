"use client";
/** Experiment »Brille«: zu lange und zu kurze Augäpfel, mit Zerstreuungs- und Sammellinse ausgleichen. */
import { useMemo, useState } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { D0, akkommodation, brilleNoetig, fehlsichtigkeit, lage, unschaerfe } from "@/lib/anatomie/auge/optik";
import { AUGE_NORMAL } from "@/lib/anatomie/auge/schnitt";
import { formZu, gesehen, zeichneSzene } from "@/lib/anatomie/auge/szene";
import { Blatt, Chips, LupenText, Schieber, Werte, dpt, zahl } from "./bedienung";

const AUGEN = { A: 25.5, B: 24, C: 22.8 };
type Auge = keyof typeof AUGEN;
const glasName = (d: number) => (d < 0 ? "Zerstreuungslinse" : d > 0 ? "Sammellinse" : "keine Brille");

export default function Brille() {
  const melden = useSimMelden();
  const [auge, setAuge] = useState<Auge | null>("A");
  const [laenge, setLaenge] = useState(AUGEN.A);
  const [weite, setWeite] = useState<"fern" | "nah">("fern");
  const [glas, setGlas] = useState(0);
  const [ergebnis, setErgebnis] = useState<boolean | null>(null);

  const a = weite === "fern" ? Infinity : 0.25;
  const extra = akkommodation(a, laenge, glas);
  const wo = lage(a, D0 + extra, glas, laenge);
  const unscharf = wo === "scharf" ? 0 : unschaerfe(a, D0 + extra, glas, laenge, AUGE_NORMAL.pupille);
  const szene = useMemo(() => zeichneSzene({ abstandM: a, brechkraft: D0 + extra, brille: glas, form: formZu({ ...AUGE_NORMAL, laenge }, D0 + extra) }),
    [a, extra, glas, laenge]);
  const sicht = useMemo(() => gesehen({ abstandM: a, unschaerfeMm: unscharf }), [a, unscharf]);

  const pruefe = () => {
    const ok = Math.abs(glas - brilleNoetig(laenge)) <= 0.25;
    setErgebnis(ok);
    melden.geloest("brille", ok, `${auge ? `Auge ${auge}` : `Augapfel ${zahl(laenge)} mm`}: ${dpt(glas)}`);
  };
  // Zum Nachdenken zählt der Blick in die Ferne mit entspannter Linse.
  const entspannt = lage(Infinity, D0, glas, laenge);
  const hinweis = ergebnis !== false ? null
    : entspannt === "vor der Netzhaut"
      ? "Schau bei »weit weg«: Mit entspannter Linse liegt der scharfe Punkt vor der Netzhaut. Die Strahlen müssen erst etwas auseinanderlaufen: mehr Minus (Zerstreuungslinse)."
      : entspannt === "hinter der Netzhaut"
        ? "Schau bei »weit weg«: Mit entspannter Linse läge der scharfe Punkt hinter der Netzhaut. Das Auge muss sich anstrengen. Es braucht mehr Plus (Sammellinse)."
        : "Fast! Stelle die Stärke noch ein kleines Stück nach.";

  const art = fehlsichtigkeit(laenge);
  return (
    <Blatt bild={<>
      <Leinwand bild={szene} name="Kerze, Brillenglas und Auge im Schnitt" className="w-full" />
      <LupenText wo={wo} />
      <figure className="max-w-44">
        <Leinwand bild={sicht} name="So sieht dieses Auge" className="w-full" />
        <figcaption className="text-xs text-muted">So sieht dieses Auge</figcaption>
      </figure>
    </>}>
      <h3 className="font-bold">Welche Brille hilft?</h3>
      <Chips wahl={(["A", "B", "C"] as const).map(k => [k, `Auge ${k}`] as const)} gewaehlt={auge}
        setze={k => { setAuge(k); setLaenge(AUGEN[k]); setGlas(0); setErgebnis(null); }} />
      <Chips wahl={[["fern", "weit weg"], ["nah", "nah (25 cm)"]] as const} gewaehlt={weite} setze={setWeite} />
      <Schieber name="Brille" anzeige={`${dpt(glas)} (${glasName(glas)})`} wert={glas}
        setze={n => { setGlas(n); setErgebnis(null); }} min={-8} max={8} step={0.25} />
      <Werte werte={[
        ["Bild", wo === "scharf" ? "scharf" : `unscharf (scharf ${wo})`],
        ["Linse stellt nach", extra > 0.5 ? `+${zahl(extra)} dpt (angespannt)` : "nein (entspannt)"],
      ]} />
      {weite === "fern" && wo === "scharf" && extra > 0.5 && (
        <p className="text-sm text-warn">Scharf, aber nur mit Anstrengung: Die Linse muss schon beim Blick in die Ferne arbeiten.</p>
      )}
      <button type="button" className="btn-primary min-h-10" onClick={pruefe}>Prüfen</button>
      {ergebnis && (
        <p className="text-sm font-bold text-ok">
          ✓ Richtig! {art === "normal" ? "Dieses Auge ist normalsichtig und braucht keine Brille."
            : art === "kurzsichtig" ? "Dieses Auge ist kurzsichtig: Der Augapfel ist zu lang. Eine Zerstreuungslinse hilft."
              : "Dieses Auge ist weitsichtig: Der Augapfel ist zu kurz. Eine Sammellinse hilft."}
        </p>
      )}
      <Tipp text={hinweis} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {hinweis}</p></Tipp>
      <div className="border-t border-line pt-3">
        <Schieber name="Länge des Augapfels" anzeige={`${zahl(laenge)} mm`} wert={laenge}
          setze={n => { setLaenge(n); setAuge(null); setErgebnis(null); }} min={21} max={27} step={0.1} />
        <p className="text-xs text-muted">Vereinfacht: Hier gibt es nur einen Fehler, die Länge. Echte Augen haben oft auch eine Hornhautverkrümmung. Eine Brille passt die Augenoptikerin oder der Augenarzt an.</p>
      </div>
    </Blatt>
  );
}
