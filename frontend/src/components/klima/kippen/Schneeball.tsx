"use client";
/** Teil »Schneeball«: an Sonne und CO₂ drehen, zusehen, wie das Eis wandert, und die Schleife selbst zeichnen. */
import { useMemo, useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { eisbedeckung, mittel, ruhe, schleife, schritt, START_STEUER, VEREIST, WARM, zustand, type Steuer } from "@/lib/klima/eisplanet";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { Globus } from "../Globus";
import { useTakt } from "../useTakt";
import { SchleifenBild, type Punkt } from "./SchleifenBild";

const JAHRE_JE_SEKUNDE = 25;
const CO2_VON = 100, CO2_SPANNE = 3000;
const co2Aus = (v: number) => Number((CO2_VON * CO2_SPANNE ** (v / 1000)).toPrecision(2));
const reglerAus = (ppm: number) => Math.round((1000 * Math.log(ppm / CO2_VON)) / Math.log(CO2_SPANNE));
export const co2Text = (ppm: number) => (ppm >= 10000 ? `${z(ppm / 10000, 0)} %` : `${z(ppm, 0)} ppm`);
const WERTE = Array.from({ length: 26 }, (_, i) => 85 + 2 * i);

export function Schneeball({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [t, setT] = useState(() => ruhe(WARM, START_STEUER));
  const [steuer, setSteuer] = useState<Steuer>(START_STEUER);
  const [laeuft, setLaeuft] = useState(false);
  const [spur, setSpur] = useState<Punkt[]>(() => [{ x: 100, y: mittel(t) }]);
  const [vermutung, setVermutung] = useState<"ja" | "nein" | null>(null);
  const [warZu, setWarZu] = useState(false);
  const [getaut, setGetaut] = useState(false);
  const [gezeigt, setGezeigt] = useState(false);
  const [geloest1, setGeloest1] = useState(false);
  const [auftauen, setAuftauen] = useState<"offen" | "laeuft" | "fertig">("offen");
  const jetzt = useRef(t), zu = useRef(false), fertig = useRef({ eins: false, zwei: false });

  const frueher1 = fortschritt.geloest.includes("schwelle:hysterese");
  const frei = vermutung !== null || frueher1;
  const zeigen = gezeigt || (warZu && getaut);
  const aeste = useMemo(() => (zeigen ? schleife(WERTE, "sonne", START_STEUER) : null), [zeigen]);

  const stelle = (neu: Steuer) => { setSteuer(neu); setLaeuft(true); };
  const setze = (neuT: number[], s: Steuer) => {
    jetzt.current = neuT;
    setT(neuT);
    setSteuer(s);
    setSpur([{ x: s.sonne, y: mittel(neuT) }]);
  };

  useTakt(dt => {
    if (dt <= 0) return;
    const jahre = JAHRE_JE_SEKUNDE * dt, alt = jetzt.current;
    const neu = schritt(alt, steuer, jahre);
    const ruhig = Math.max(...neu.map((v, i) => Math.abs(v - alt[i]))) / jahre < 0.0005;
    jetzt.current = neu;
    setT(neu);
    const p = { x: steuer.sonne, y: mittel(neu) };
    setSpur(s => {
      const l = s[s.length - 1];
      return Math.abs(l.x - p.x) < 0.5 && Math.abs(l.y - p.y) < 0.6 ? s : [...s.slice(-600), p];
    });
    if (ruhig) setLaeuft(false);
    const weiss = zustand(neu) === "schneeball";
    if (weiss) { zu.current = true; setWarZu(true); } else if (zu.current) setGetaut(true);
    if (auftauen === "laeuft") {
      if (!weiss && !fertig.current.zwei) {
        fertig.current.zwei = true;
        setAuftauen("fertig");
        melden.geloest("schwelle", true, `Schneeball-Erde nur mit CO₂ aufgetaut (${co2Text(steuer.co2)})`);
        aendere(a => ({ ...a, geloest: dazu(a.geloest, "schwelle:auftauen") }));
      }
    } else if (vermutung && !fertig.current.eins && zu.current && weiss && ruhig && steuer.sonne >= 100 && steuer.co2 <= 300) {
      fertig.current.eins = true;
      setGeloest1(true);
      melden.geloest("schwelle", true, "Schneeball: Der Rückweg ist ein anderer");
      aendere(a => ({ ...a, geloest: dazu(a.geloest, "schwelle:hysterese") }));
    }
  }, laeuft);

  const starteAuftauen = () => {
    const s = { sonne: 94, co2: 280 };
    fertig.current.zwei = false;
    zu.current = true;
    setze(ruhe(VEREIST, s), s);
    setWarZu(true);
    setAuftauen("laeuft");
  };
  const neustart = () => {
    zu.current = false;
    fertig.current = { eins: false, zwei: false };
    setze(ruhe(WARM, START_STEUER), START_STEUER);
    setLaeuft(false); setVermutung(null); setWarZu(false); setGetaut(false); setGeloest1(false); setAuftauen("offen");
  };

  const weiss = zustand(t) === "schneeball";
  const haengt = auftauen === "laeuft" && weiss && !laeuft && steuer.co2 >= 1000;
  const [hilfe, setHilfe] = useState(false);
  useHilfeAngebot({
    wann: haengt, schluessel: "klima-auftauen", text: "Die Erde bleibt weiß. Soll ich dir einen Hinweis geben?",
    ja: "Ja, einen Hinweis", onJa: () => setHilfe(true),
  });
  const temp = mittel(t), eis = eisbedeckung(t);

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0" data-lexi="globus">
        <Globus eis={t} drehen licht={steuer.sonne / 100} className="h-[20rem] sm:h-[26rem] xl:h-[33rem]"
          label={`Erde mit ${z(eis, 0)} % Eis bei ${z(temp, 0)} °C`} />
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-3 p-3">
          <label className="flex flex-col gap-1" data-lexi="sonne">
            <span className="flex justify-between text-sm font-bold"><span>☀️ Sonne</span><span>{z(steuer.sonne, 0)} %</span></span>
            <input type="range" min={85} max={135} step={1} value={steuer.sonne} aria-label="Sonne in Prozent"
              disabled={!frei || auftauen === "laeuft"} onChange={e => stelle({ ...steuer, sonne: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="flex flex-col gap-1" data-lexi="co2">
            <span className="flex justify-between text-sm font-bold"><span>🏭 CO₂</span><span>{co2Text(steuer.co2)}</span></span>
            <input type="range" min={0} max={1000} step={1} value={reglerAus(steuer.co2)} aria-label="CO₂ in der Luft" aria-valuetext={co2Text(steuer.co2)}
              disabled={!frei} onChange={e => stelle({ ...steuer, co2: co2Aus(Number(e.target.value)) })} className="w-full" />
          </label>
          <div className="grid grid-cols-2 gap-2 text-center">
            <p className="rounded-xl border border-line bg-surface p-2"><span className="block text-2xl font-extrabold tabular-nums">{z(temp, 1)} °C</span><span className="text-xs text-muted">im Mittel</span></p>
            <p className="rounded-xl border border-line bg-surface p-2"><span className="block text-2xl font-extrabold tabular-nums">{z(eis, 0)} %</span><span className="text-xs text-muted">Eisdecke</span></p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted" role="status">{laeuft ? "Die Zeit läuft: 25 Jahre je Sekunde …" : weiss ? "Ruhe. Die Erde ist ganz weiß." : "Ruhe."}</span>
            <button type="button" className="btn-secondary" onClick={neustart}>Von vorn</button>
          </div>
        </section>

        <section className="card flex flex-col gap-2 p-3">
          <h3 className="font-bold">1. Zugefroren</h3>
          <p className="text-sm">Friere die Erde ein. Stell die Sonne dann zurück auf 100 %. Taut sie wieder auf?</p>
          <div role="group" aria-label="Deine Vermutung" className="flex flex-wrap gap-1.5">
            {(["ja", "nein"] as const).map(v => (
              <button key={v} type="button" aria-pressed={vermutung === v} disabled={geloest1} onClick={() => setVermutung(v)}
                className={`chip ${vermutung === v ? "chip-on" : ""}`}>{v === "ja" ? "Ja, sie taut auf" : "Nein, sie bleibt weiß"}</button>
            ))}
          </div>
          {!frei && <p className="text-xs text-muted">Erst vermuten, dann drehen.</p>}
          {vermutung && !geloest1 && auftauen === "offen" && (
            <p className="text-sm text-accent">{!warZu ? "Dreh die Sonne herunter, bis die Erde ganz weiß ist."
              : steuer.co2 > 300 ? "Stell auch das CO₂ wieder auf 280 ppm."
                : steuer.sonne < 100 ? "Weiß! Jetzt zurück mit der Sonne auf 100 %." : weiss ? "Warte, was passiert …" : "Sie ist nicht weiß. Friere sie noch einmal ein."}</p>
          )}
          {geloest1 && (
            <div role="status" className="rounded-xl border border-ok/40 bg-ok/10 p-2 text-sm">
              <p className="font-extrabold text-ok">{vermutung === "nein" ? "Richtig vermutet: Sie bleibt weiß." : "Überraschung: Sie bleibt weiß."}</p>
              <p>Eis wirft viel Licht zurück. Darum nimmt die weiße Erde auch bei heutiger Sonne wenig Wärme auf. Der Rückweg ist ein anderer als der Hinweg. Fachleute nennen das Hysterese.</p>
            </div>
          )}
          {!geloest1 && frueher1 && <p className="text-xs text-ok">✓ Schon einmal gelöst.</p>}
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-2 p-3" data-lexi="schleife">
          <h3 className="font-bold">Deine Spur</h3>
          <SchleifenBild punkt={{ x: steuer.sonne, y: temp }} spur={spur} aeste={aeste} />
          {aeste
            ? <p className="text-sm">Zwischen den beiden Linien gibt es zu derselben Sonne zwei mögliche Erden. Welche du bekommst, hängt davon ab, woher du kommst.</p>
            : (
              <>
                <p className="text-sm text-muted">Jede Bewegung am Regler zeichnet weiter.</p>
                {vermutung && <button type="button" className="btn-secondary self-start" onClick={() => setGezeigt(true)}>Schleife zeigen</button>}
              </>
            )}
        </section>
        {(geloest1 || frueher1) && (
          <section className="card flex flex-col gap-2 p-3">
            <h3 className="font-bold">2. Auftauen</h3>
            <p className="text-sm">Taue die Schneeball-Erde bei 94 % Sonne nur mit CO₂ auf.</p>
            {auftauen === "offen" && <button type="button" className="btn-primary self-start" onClick={starteAuftauen}>Schneeball herstellen</button>}
            {auftauen === "fertig" && (
              <div role="status" className="rounded-xl border border-ok/40 bg-ok/10 p-2 text-sm">
                <p className="font-extrabold text-ok">Getaut! Dafür muss rund ein Zehntel der Luft aus CO₂ bestehen.</p>
                <p>Das ist wirklich passiert, vor etwa 717 bis 635 Millionen Jahren. Vulkane lieferten das CO₂ über Millionen Jahre.</p>
              </div>
            )}
            <Tipp text={haengt && hilfe ? "Kleine Schritte reichen hier nicht. Nimm immer das Zehnfache und warte, bis Ruhe ist." : null} />
          </section>
        )}
      </div>
    </div>
  );
}
