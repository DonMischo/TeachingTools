"use client";
/** Blatt »Thermostat Erde«: der Strahlungshaushalt als Bild, die Temperatur pendelt sich ein, fünf Aufträge. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import {
  albedo, AUFTRAEGE, FLAECHEN, fluesse, gleichgewicht, HEUTE, raus, rein, schritt, stelleAnteil, ueberschuss,
  type Auftrag, type Regler,
} from "@/lib/klima/haushalt";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { Kurve, Thermometer, Waage } from "./bilanz/Anzeigen";
import { zeichneErde } from "./bilanz/zeichne";
import { flaeche, useTakt } from "./useTakt";

const JAHRE_JE_SEKUNDE = 4, RUHE = 0.05;
const still = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const T_HEUTE = gleichgewicht(HEUTE);
const ruht = (r: Regler, t: number) => Math.abs(ueberschuss(r, t)) < RUHE;

type Welt = { r: Regler; t: number; jahre: number; punkte: [number, number][] };
const anfang = (a: Auftrag | null): Welt => ({ r: { ...HEUTE, ...a?.start }, t: T_HEUTE, jahre: 0, punkte: [[0, T_HEUTE]] });

const HINWEISE: Record<string, string> = {
  ohne: "Zieh den Regler für die Treibhausgase ganz nach links und warte, bis die Waage gerade steht.",
  plus: "Es geht nur um einen einzigen Schritt am Regler: von 32 auf 33.",
  ausgleich: "Welche Flächen sind hell? Mach sie größer. Die anderen werden dann von selbst kleiner.",
  wald: "Schieb bei den Flächen »Eis und Schnee« nach links.",
  jung: "Die Sonne ist schwach. Probier deutlich mehr Treibhausgase als heute.",
};

function Schieber({ name, label = name, wert, min, max, anzeige, lexi, aus, setze }: {
  name: string; label?: string; wert: number; min: number; max: number; anzeige: string; lexi?: string; aus: boolean; setze: (n: number) => void;
}) {
  return (
    <label className={`flex flex-col text-sm min-w-0 ${aus ? "opacity-50" : ""}`}>
      <span className="flex justify-between gap-2 font-bold"><span>{label}</span><span className="tabular-nums">{anzeige}</span></span>
      <input type="range" aria-label={name} min={min} max={max} step={1} value={Math.round(wert)} disabled={aus}
        onChange={e => setze(Number(e.target.value))} data-lexi={lexi} className="accent-accent w-full min-w-0" />
    </label>
  );
}

export default function Bilanz({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [modus, setModus] = useState<"frei" | "auftrag">("frei");
  const [nummer, setNummer] = useState(0);
  const auftrag = modus === "auftrag" ? AUFTRAEGE[nummer] : null;
  const [bild, setBild] = useState<Welt>(() => anfang(null));
  const [tipp, setTipp] = useState(5);
  const [vermutung, setVermutung] = useState<number | null>(null);
  const [ergebnis, setErgebnis] = useState<number | null>(null);
  const [fehler, setFehler] = useState(0);
  const [hilfe, setHilfe] = useState(false);
  const [zahlen, setZahlen] = useState(true);
  const [offen, setOffen] = useState(false);

  // Die Wahrheit liegt neben React: Mehrere Bilder können vor dem nächsten Rendern kommen.
  const welt = useRef<Welt>(anfang(null));
  const neu = useRef(false), fertig = useRef(false), phase = useRef(0);
  const leinwand = useRef<HTMLCanvasElement>(null);

  const darf = !auftrag || vermutung !== null;
  const laeuft = darf && !ruht(bild.r, bild.t);

  const male = useCallback((w: Welt) => {
    const f = flaeche(leinwand.current);
    if (f) zeichneErde(f.g, f.b, f.h, w.r, fluesse(w.r, w.t), phase.current, zahlen);
  }, [zahlen]);
  useEffect(() => { male(bild); }, [male, bild]);
  useEffect(() => {
    const c = leinwand.current;
    if (!c || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(() => male(welt.current));
    o.observe(c);
    return () => o.disconnect();
  }, [male]);

  /** Einmal je Änderung, sobald rein und raus gleich sind */
  const eingependelt = () => {
    const { r, t } = welt.current;
    if (!neu.current || !ruht(r, t)) return;
    neu.current = false;
    if (!auftrag) { melden.erkundet(`Gleichgewicht bei ${z(t, 1)} °C`, "bilanz"); return; }
    if (vermutung === null || fertig.current) return;
    if (!auftrag.erfuellt(r, t)) { setFehler(n => n + 1); return; }
    fertig.current = true;
    setErgebnis(t);
    melden.geloest("haushalt", true, `${auftrag.titel}: vermutet ${z(vermutung, 1)} °C, gemessen ${z(t, 1)} °C`);
    aendere(alt => ({ ...alt, geloest: dazu(alt.geloest, `haushalt:${auftrag.id}`) }));
  };

  const setze = (w: Welt) => { welt.current = w; setBild(w); };
  const weiter = (t: number, jahre: number): Welt => {
    const w = welt.current, j = w.jahre + jahre;
    const punkte: [number, number][] = [...w.punkte, [j, t]];
    // Alte Punkte ausdünnen, damit die Kurve kurz bleibt
    return { r: w.r, t, jahre: j, punkte: punkte.length > 240 ? punkte.filter((_, i) => i % 2 === 0 || i === punkte.length - 1) : punkte };
  };

  useTakt(dt => {
    const w = welt.current;
    const jahre = dt * JAHRE_JE_SEKUNDE;
    setze(weiter(schritt(w.r, w.t, jahre), jahre));
    eingependelt();
  }, laeuft);
  // Die Teilchen in den Pfeilen fließen auch, wenn die Temperatur steht: rein und raus hören nie auf.
  useTakt(dt => { if (!still()) { phase.current += dt; male(welt.current); } });

  const stelle = (teil: Partial<Regler>) => {
    neu.current = true;
    setze({ ...welt.current, r: { ...welt.current.r, ...teil } });
    eingependelt();
  };
  const spule = () => {
    setze(weiter(gleichgewicht(welt.current.r), 30));
    eingependelt();
  };
  const beginne = (a: Auftrag | null) => {
    neu.current = false; fertig.current = false;
    setze(anfang(a));
    setVermutung(null); setErgebnis(null); setFehler(0); setHilfe(false); setTipp(5);
    setOffen(!!a?.frei.includes("flaechen"));
  };
  const waehle = (m: "frei" | "auftrag", n = nummer) => {
    setModus(m); setNummer(n);
    beginne(m === "auftrag" ? AUFTRAEGE[n] : null);
  };

  useHilfeAngebot({
    wann: !!auftrag && ergebnis === null && fehler >= 2,
    schluessel: `klima-bilanz-${auftrag?.id}`,
    text: "Der Auftrag ist noch offen. Willst du einen Hinweis?",
    ja: "Ja, einen Hinweis",
    onJa: () => setHilfe(true),
  });

  const { r, t } = bild;
  /** Im Auftrag stehen nur die Regler da, die man benutzen darf. */
  const zeigt = (was: Auftrag["frei"][number]) => !auftrag || auftrag.frei.includes(was);
  const f = fluesse(r, t);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Art" className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={modus === "frei"} className={`chip ${modus === "frei" ? "chip-on" : ""}`} onClick={() => waehle("frei")}>Ausprobieren</button>
        <button type="button" aria-pressed={modus === "auftrag"} className={`chip ${modus === "auftrag" ? "chip-on" : ""}`} onClick={() => waehle("auftrag")}>Aufträge</button>
        {auftrag && AUFTRAEGE.map((a, i) => (
          <button key={a.id} type="button" aria-label={`Auftrag ${i + 1}`} aria-pressed={i === nummer} onClick={() => waehle("auftrag", i)}
            className={`chip ${i === nummer ? "chip-on" : ""}`}>
            {i + 1}{fortschritt.geloest.includes(`haushalt:${a.id}`) ? " ✓" : ""}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden" aria-label="Bühne" data-lexi="buehne">
          <canvas ref={leinwand} role="img" aria-label="Schnitt durch die Erde mit Sonnenlicht und Wärmestrahlung als fließende Pfeile"
            className="block w-full h-80 sm:h-auto sm:aspect-[16/11] sm:max-h-130" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-xs text-muted">
            {([["#ffd23c", "Sonnenlicht"], ["#eb5a28", "Wärmestrahlung"], ["#5aaaf0", "Verdunstung"], ["#e6edf2", "warme Luft"]] as const).map(([farbe, name]) => (
              <span key={name} className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full border border-line" style={{ background: farbe }} />{name}
              </span>
            ))}
            <span className="ml-auto flex flex-wrap gap-1.5">
              <button type="button" className="chip" onClick={() => beginne(auftrag)}>Zurück auf heute</button>
              <button type="button" className="chip disabled:opacity-40" onClick={spule} disabled={!laeuft}>Vorspulen</button>
              <button type="button" className={`chip ${zahlen ? "chip-on" : ""}`} aria-pressed={zahlen} onClick={() => setZahlen(!zahlen)}>Zahlen zeigen</button>
            </span>
          </div>
          <ul className="sr-only" aria-label="Pfeile in Watt je Quadratmeter">
            <li>Sonnenlicht {z(f.sonne, 0)}</li>
            <li>Von Wolken und Luft zurückgeworfen {z(f.zurueckLuft, 0)}</li>
            <li>Vom Boden zurückgeworfen {z(f.zurueckBoden, 0)}</li>
            <li>In der Luft aufgenommen {z(f.luftNimmt, 0)}</li>
            <li>Am Boden aufgenommen {z(f.bodenNimmt, 0)}</li>
            <li>Wärmestrahlung des Bodens {z(f.bodenStrahlt, 0)}</li>
            <li>Direkt ins All {z(f.durchFenster, 0)}</li>
            <li>Gegenstrahlung {z(f.gegen, 0)}</li>
            <li>Verdunstung und warme Luft {z(f.verdunstung + f.luftWarm, 0)}</li>
            <li>Wärmestrahlung ins All {z(f.insAll, 0)}</li>
          </ul>
        </section>

        <div className="flex flex-col gap-3">
          {auftrag && (
            <section className="card p-3 flex flex-col gap-2" aria-label="Auftrag" data-lexi="auftrag">
              <h2 className="font-black">{auftrag.titel}</h2>
              {ergebnis === null && (
                <>
                  <p className="text-sm">{auftrag.frage}</p>
                  <p className="text-xs text-muted">Ziel: {auftrag.ziel}</p>
                </>
              )}
              {vermutung === null ? (
                <div className="flex flex-col gap-1">
                  <label className="text-sm">
                    <span className="font-bold">Deine Vermutung: {z(tipp, 0)} °C</span>
                    <input type="range" aria-label="Vermutete Temperatur" min={-50} max={40} value={tipp} onChange={e => setTipp(Number(e.target.value))} className="accent-accent w-full" />
                  </label>
                  <button type="button" className="btn-primary self-start" onClick={() => setVermutung(tipp)}>Meine Vermutung</button>
                </div>
              ) : ergebnis === null ? (
                <p className="text-sm text-muted">Du vermutest {z(vermutung, 0)} °C. Jetzt bist du dran.</p>
              ) : (
                <div role="status" className="rounded-xl border border-ok/40 bg-ok/10 p-2 flex flex-col gap-1 text-sm">
                  <p className="font-black">Vermutet {z(vermutung, 0)} °C, gemessen {z(ergebnis, 1)} °C</p>
                  <p>{auftrag.merke}</p>
                  {nummer + 1 < AUFTRAEGE.length && <button type="button" className="btn-secondary self-start" onClick={() => waehle("auftrag", nummer + 1)}>Nächster Auftrag</button>}
                </div>
              )}
              {ergebnis === null && <Tipp text={hilfe ? HINWEISE[auftrag.id] : null} />}
            </section>
          )}

          <section className="card p-3 flex flex-col gap-2" aria-label="Messwerte">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Waage rein={rein(r)} raus={raus(r, t)} />
              <Thermometer t={t} heute={T_HEUTE} />
            </div>
            <Kurve punkte={bild.punkte} heute={T_HEUTE} />
          </section>

          <section className="card p-3 flex flex-col gap-1.5" aria-label="Regler">
            {zeigt("sonne") && <Schieber name="Sonne" wert={r.sonne} min={70} max={130} anzeige={`${z(r.sonne, 0)} %`} lexi="sonne" aus={!darf} setze={n => stelle({ sonne: n })} />}
            {zeigt("wolken") && <Schieber name="Wolken" wert={r.wolken} min={0} max={200} anzeige={`${z(r.wolken, 0)} %`} aus={!darf} setze={n => stelle({ wolken: n })} />}
            {zeigt("gase") && <Schieber name="Treibhausgase" label="Treibhausgase halten zurück:" wert={r.gase} min={0} max={60} anzeige={`${z(r.gase, 0)} %`} lexi="gase" aus={!darf} setze={n => stelle({ gase: n })} />}
            {auftrag && (
              <p className="text-xs text-muted">
                Fest: {[!zeigt("sonne") && `Sonne ${z(r.sonne, 0)} %`, !zeigt("wolken") && `Wolken ${z(r.wolken, 0)} %`, !zeigt("gase") && `Gase ${z(r.gase, 0)} %`, !zeigt("flaechen") && "Oberfläche wie heute"].filter(Boolean).join(", ")}
              </p>
            )}
            <p className="text-sm">Die Erde wirft <b>{z(albedo(r) * 100, 0)} %</b> des Lichts zurück.</p>
            {zeigt("flaechen") && (
              <div data-lexi="flaechen" className="min-w-0">
                <button type="button" className="chip" aria-expanded={offen} onClick={() => setOffen(!offen)}>{offen ? "▾" : "▸"} Oberfläche der Erde</button>
                {offen && (
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                    {FLAECHEN.map(x => (
                      <Schieber key={x.id} name={x.name} label={`${x.icon} ${x.name}`} wert={r.flaechen[x.id]} min={0} max={100} anzeige={`${z(r.flaechen[x.id], 0)} %`} aus={!darf}
                        setze={n => stelle({ flaechen: stelleAnteil(welt.current.r.flaechen, x.id, n) })} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
