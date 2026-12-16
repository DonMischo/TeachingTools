"use client";
/**
 * Stadtentwicklung — römische, europäische und amerikanische Städte auf
 * einem zufälligen Gelände (mit Erosion auf Wunsch).
 *
 * Reiter:
 *   Wachstum   — die Stadt wächst Epoche für Epoche, dazu ein Quiz
 *   Bauen      — wichtige Orte setzen, Häuser und Straßen wachsen von selbst (2D)
 *   Aufbau     — dasselbe in 2,5D auf einem Raster, drehbar, Zoom vom Haus bis zur Stadt (wie Anno)
 *   Planen     — Aufträge: selbst gründen, dann prüfen lassen
 *   Sandkasten — frei bauen, optional prüfen
 *   So geht's  — Stadttypen im Vergleich, Quellen
 * Vorbilder: MapGenerator (Straßen aus Tensorfeldern), Voxel Space (3D-Flug),
 * terrain-erosion-3-ways (Erosion) — alles neu geschrieben.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { wahl as vorgabeWahl, type Vorgabe } from "@/lib/vorgabe";
import { erzeuge, type Gelaende, type GelaendeWahl } from "@/lib/gelaende/gelaende";
import { STILE, type Stil } from "@/lib/stadt/modell";
import { passendeWahl } from "@/lib/stadt/landschaft";
import { MERKMALE } from "@/lib/gelaende/gelaende";
import GelaendeLeiste from "@/components/gelaende/GelaendeLeiste";
import { erodiereNebenbei, gelaendeLeinwand, wasserLeinwand, type GelaendeBilder } from "@/components/gelaende/leinwand";
import { waldMaske } from "@/lib/gelaende/wald";
import WachstumAnsicht from "./WachstumAnsicht";
import BauModus from "./BauModus";
import Aufbau from "./aufbau/Aufbau";
import AufbauNeu from "./neu/AufbauNeu";
import Planen from "./Planen";
import Erklaerung from "./Erklaerung";
import { SimKopf } from "@/components/SimKopf";
import { mitLog, useSimStand } from "@/hooks/useSimStand";
import { stadtGeprueft, stadtLeer, stadtQuiz } from "@/lib/stadt/sitzung";

const REITER = [
  { id: "wachstum", icon: "🕰️", label: "Wachstum" },
  { id: "bauen", icon: "🏗️", label: "Bauen" },
  { id: "aufbau", icon: "🏰", label: "Aufbau" },
  { id: "planen", icon: "📐", label: "Planen" },
  { id: "sandkasten", icon: "🧱", label: "Sandkasten" },
  { id: "erklaerung", icon: "📘", label: "So geht's" },
] as const;
type Reiter = (typeof REITER)[number]["id"];

const chip = (an: boolean) =>
  `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;

/** `vorgabe` (TaskCrawler-Station): { reiter, stil } */
/** `speicherSchluessel`: wem der Aufbau-Spielstand gehört (Konto oder Gastname), sonst »geraet« */
export default function Stadtentwicklung({ action, vorgabe, speicherSchluessel }: { action?: ReactNode; vorgabe?: Vorgabe; speicherSchluessel?: string }) {
  const fest = vorgabeWahl(vorgabe, "reiter", REITER.map(r => r.id));
  const [reiter, setReiter] = useState<Reiter>(fest ?? "wachstum");
  const [stil, setStil] = useState<Stil>(vorgabeWahl(vorgabe, "stil", STILE.map(x => x.id)) ?? "europaeisch");
  // Gelände passend zum Stadttyp planen (Quellsee, Erzberg, Bucht …) oder frei wählen
  const [passend, setPassend] = useState(true);
  const [wahl, setWahl] = useState<GelaendeWahl>(() => passendeWahl(stil, 12));
  // Aufbau: »neu« (Produktionsketten, nur europäisch) oder »klassisch«
  const [fassung, setFassung] = useState<"neu" | "klassisch">("neu");
  useEffect(() => { try { if (localStorage.getItem("hp_aufbau_fassung") === "klassisch") setFassung("klassisch"); } catch { /* kein Speicher */ } }, []);
  const waehleFassung = (f: "neu" | "klassisch") => { setFassung(f); try { localStorage.setItem("hp_aufbau_fassung", f); } catch { /* egal */ } };
  const { aendern } = useSimStand("stadt", stadtLeer,
    `${REITER.find(r => r.id === reiter)!.label} · ${STILE.find(x => x.id === stil)?.label ?? stil}`);
  const geprueft = (p: Parameters<typeof stadtGeprueft>[1]) => aendern(s => stadtGeprueft(s, p));
  const quizGemeldet = (frage: string, ok: boolean) => aendern(s => stadtQuiz(s, frage, ok));
  const waehleStil = (s: Stil) => { setStil(s); if (passend) setWahl(w => passendeWahl(s, w.seed)); };
  const roh = useMemo(() => erzeuge(wahl), [wahl]);
  const [erodiert, setErodiert] = useState<Gelaende | null>(null);
  const [fortschritt, setFortschritt] = useState<number | null>(null);
  const abbruch = useRef<(() => void) | null>(null);
  useEffect(() => { abbruch.current?.(); setErodiert(null); setFortschritt(null); }, [roh]);
  useEffect(() => () => abbruch.current?.(), []);
  const g = erodiert ?? roh;
  const [bild, setBild] = useState<GelaendeBilder | null>(null);
  useEffect(() => { const land = gelaendeLeinwand(g, { aue: true, wald: waldMaske(g) }); setBild({ land, wasser: wasserLeinwand(g, land) }); }, [g]);

  const erosion = () => {
    setFortschritt(0);
    abbruch.current = erodiereNebenbei(roh, setFortschritt, ge => { setErodiert(ge); setFortschritt(null); });
  };

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🏘️ Stadtentwicklung" action={action}>
        Warum liegt eine Stadt, wo sie liegt — und warum sieht sie so aus? Zwölf Stadttypen — von der Römerstadt bis zum Silicon Valley — wachsen auf einem Gelände, das du passend zum Typ formen lassen oder frei wählen kannst.
      </SimKopf>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!fest && (
          <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
            {REITER.map(r => <button key={r.id} onClick={() => { if (r.id !== reiter) aendern(s => mitLog(s, `Reiter: ${r.label}`)); setReiter(r.id); }} className={chip(reiter === r.id)}>{r.icon} {r.label}</button>)}
          </div>
        )}
        {reiter !== "erklaerung" && (
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-sm text-muted" title="Landschaft so formen, wie dieser Stadttyp sie braucht — nach echten Vorbildern">
              <input type="checkbox" checked={passend} onChange={x => { setPassend(x.target.checked); if (x.target.checked) setWahl(w => passendeWahl(stil, w.seed)); }} /> 🧭 passend zum Stadttyp
            </label>
            <GelaendeLeiste wahl={wahl} setWahl={w => { setWahl(passend ? { ...w, merkmale: passendeWahl(stil, w.seed).merkmale } : { ...w, merkmale: undefined }); }} erosion={erodiert ? undefined : erosion} erosionLaeuft={fortschritt} />
            {wahl.merkmale?.map(m => <span key={m} className="chip" title={MERKMALE[m].text}>{MERKMALE[m].icon} {MERKMALE[m].label}</span>)}
            {erodiert && <span className="chip chip-on">🌧️ erodiert</span>}
          </div>
        )}
      </div>
      {!bild ? <div className="h-[600px]" /> : (
        <>
          {/* Planen und Sandkasten bleiben eingehängt, damit Pläne beim Reiterwechsel erhalten bleiben */}
          <div hidden={reiter !== "wachstum"}>{reiter === "wachstum" && <WachstumAnsicht g={g} bild={bild} stil={stil} setStil={waehleStil} quizGemeldet={quizGemeldet} />}</div>
          <div hidden={reiter !== "bauen"}><BauModus g={g} bild={bild} stil={stil} setStil={waehleStil} aktiv={reiter === "bauen"} /></div>
          {reiter === "aufbau" && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <div className="inline-flex rounded-xl border border-line p-1 bg-surface">
                  <button onClick={() => { waehleFassung("neu"); if (stil !== "europaeisch") waehleStil("europaeisch"); }} aria-pressed={fassung === "neu" && stil === "europaeisch"} className={chip(fassung === "neu" && stil === "europaeisch")}>✨ neu</button>
                  <button onClick={() => waehleFassung("klassisch")} aria-pressed={fassung === "klassisch" || stil !== "europaeisch"} className={chip(fassung === "klassisch" || stil !== "europaeisch")}>🏛️ klassisch</button>
                </div>
                <span className="text-muted">{fassung === "neu" && stil === "europaeisch"
                  ? "Europäische Stadt mit Warenketten: Du setzt Markt und Betriebe, die Häuser wachsen darum herum."
                  : "Alle Stadttypen mit Dörfern, Berufen und Handel. »neu« gibt es für die europäische Stadt."}</span>
              </div>
              {fassung === "neu" && stil === "europaeisch"
                ? <AufbauNeu g={g} speicherSchluessel={speicherSchluessel} melde={text => aendern(s => mitLog(s, text))} />
                : <Aufbau g={g} stil={stil} setStil={waehleStil} speicherSchluessel={speicherSchluessel} />}
            </div>
          )}
          <div hidden={reiter !== "planen"}><Planen g={g} bild={bild} aktiv={reiter === "planen"} geprueft={geprueft} /></div>
          <div hidden={reiter !== "sandkasten"}><Planen g={g} bild={bild} sandkasten aktiv={reiter === "sandkasten"} geprueft={geprueft} /></div>
          {reiter === "erklaerung" && <Erklaerung />}
        </>
      )}
    </div>
  );
}

