"use client";
/**
 * Stadtentwicklung — römische, europäische und amerikanische Städte auf
 * einem zufälligen Gelände (mit Erosion auf Wunsch).
 *
 * Reiter:
 *   Wachstum   — die Stadt wächst Epoche für Epoche, dazu ein Quiz
 *   Aufbau     — wichtige Gebäude setzen, Häuser und Straßen wachsen von selbst (wie Anno);
 *                »neu« mit Warenketten (europäische Stadt), »klassisch« für alle Stadttypen
 *   Planen     — Aufträge: selbst gründen, dann prüfen lassen; »neu« im Aufbauspiel, »klassisch« zum Zeichnen
 *   Sandkasten — frei bauen; »neu« im Aufbauspiel ohne Kosten, »klassisch« zum Zeichnen mit Regelprüfung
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
import Aufbau from "./aufbau/Aufbau";
import AufbauNeu from "./neu/AufbauNeu";
import NeuPlanen from "./neu/NeuPlanen";
import Planen from "./Planen";
import Erklaerung from "./Erklaerung";
import { SimKopf } from "@/components/SimKopf";
import { mitLog, useSimStand } from "@/hooks/useSimStand";
import { stadtGeprueft, stadtLeer, stadtQuiz } from "@/lib/stadt/sitzung";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

const REITER = [
  { id: "wachstum", icon: "🕰️", label: "Wachstum" },
  { id: "aufbau", icon: "🏰", label: "Aufbau" },
  { id: "planen", icon: "📐", label: "Planen" },
  { id: "sandkasten", icon: "🧱", label: "Sandkasten" },
  { id: "erklaerung", icon: "📘", label: "So geht's" },
] as const;
export const BLAETTER = REITER;
type Reiter = (typeof REITER)[number]["id"];

/** Reiter mit zwei Fassungen und was man in jeder tut */
const FASSUNGEN = {
  aufbau: { neu: "Europäische Stadt mit Warenketten: Du setzt Markt und Betriebe, die Häuser wachsen darum herum.", klassisch: "Alle Stadttypen mit Dörfern, Berufen und Handel. »neu« gibt es für die europäische Stadt." },
  planen: { neu: "Fünf Aufträge im neuen Aufbauspiel: Stadt gründen, Warenketten anlegen, prüfen lassen.", klassisch: "Sieben Aufträge zum Zeichnen: von der Römerkolonie bis zum Nahverkehr." },
  sandkasten: { neu: "Alles frei und umsonst: Gebäude setzen und sehen, wie die Stadt darum wächst.", klassisch: "Zeichnen mit allen Werkzeugen und zwölf Stadttypen, mit Regelprüfung." },
} as const;
type MitFassung = keyof typeof FASSUNGEN;
type Fassung = "neu" | "klassisch";

const chip = (an: boolean) =>
  `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;

/** `vorgabe` (TaskCrawler-Station): { reiter, stil } */
/** `speicherSchluessel`: wem der Aufbau-Spielstand gehört (Konto oder Gastname), sonst »geraet« */
export default function Stadtentwicklung({ action, vorgabe, speicherSchluessel }: { action?: ReactNode; vorgabe?: Vorgabe; speicherSchluessel?: string }) {
  // alte Stationen mit dem früheren Reiter »Bauen« öffnen den Aufbau
  const fest = vorgabe?.reiter === "bauen" ? "aufbau" : vorgabeWahl(vorgabe, "reiter", REITER.map(r => r.id));
  const [reiter, setReiter] = useState<Reiter>(fest ?? "wachstum");
  useLexiOrt(reiter); // Lexis Rundgänge (src/module/stadt/lexi.json)
  const [stil, setStil] = useState<Stil>(vorgabeWahl(vorgabe, "stil", STILE.map(x => x.id)) ?? "europaeisch");
  // Gelände passend zum Stadttyp planen (Quellsee, Erzberg, Bucht …) oder frei wählen
  const [passend, setPassend] = useState(true);
  const [wahl, setWahl] = useState<GelaendeWahl>(() => passendeWahl(stil, 12));
  // Aufbau, Planen, Sandkasten: »neu« (Aufbauspiel mit Warenketten) oder »klassisch«.
  // Eine Station, die Planen oder Sandkasten fest vorgibt, meint die Zeichen-Fassung.
  const [fassung, setFassung] = useState<Record<MitFassung, Fassung>>({ aufbau: "neu", planen: fest === "planen" ? "klassisch" : "neu", sandkasten: fest === "sandkasten" ? "klassisch" : "neu" });
  useEffect(() => {
    try {
      for (const r of Object.keys(FASSUNGEN) as MitFassung[]) if (localStorage.getItem(`hp_${r}_fassung`) === "klassisch") setFassung(f => ({ ...f, [r]: "klassisch" }));
    } catch { /* kein Speicher */ }
  }, []);
  const waehleFassung = (r: MitFassung, neu: Fassung) => {
    setFassung(f => ({ ...f, [r]: neu }));
    // nur der Aufbau braucht dafür die europäische Stadt; Planen und Sandkasten lassen Stil und Gelände stehen
    if (r === "aufbau" && neu === "neu" && stil !== "europaeisch") waehleStil("europaeisch");
    try { localStorage.setItem(`hp_${r}_fassung`, neu); } catch { /* egal */ }
  };
  // der neue Aufbau zeigt nur die europäische Stadt; Aufträge und Sandkasten hängen nicht am gewählten Stadttyp
  const neuAn: Record<MitFassung, boolean> = { aufbau: fassung.aufbau === "neu" && stil === "europaeisch", planen: fassung.planen === "neu", sandkasten: fassung.sandkasten === "neu" };
  // eine fest vorgegebene Zeichen-Station bietet keinen Wechsel an
  const mitFassung = reiter in FASSUNGEN && fest !== "planen" && fest !== "sandkasten" ? (reiter as MitFassung) : null;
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
          {mitFassung && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <div className="inline-flex rounded-xl border border-line p-1 bg-surface">
                {(["neu", "klassisch"] as const).map(f => {
                  const an = (f === "neu") === neuAn[mitFassung];
                  return <button key={f} onClick={() => waehleFassung(mitFassung, f)} aria-pressed={an} className={chip(an)}>{f === "neu" ? "✨ neu" : "🏛️ klassisch"}</button>;
                })}
              </div>
              <span className="text-muted">{FASSUNGEN[mitFassung][neuAn[mitFassung] ? "neu" : "klassisch"]}</span>
            </div>
          )}
          {/* die neuen Fassungen rechnen und zeichnen in 3D: nur der offene Reiter wird eingehängt */}
          {reiter === "aufbau" && (neuAn.aufbau
            ? <AufbauNeu key="aufbau" g={g} speicherSchluessel={speicherSchluessel} melde={text => aendern(s => mitLog(s, text))} />
            : <Aufbau g={g} stil={stil} setStil={waehleStil} speicherSchluessel={speicherSchluessel} />)}
          {reiter === "planen" && neuAn.planen && <NeuPlanen g={g} speicherSchluessel={speicherSchluessel} geprueft={geprueft} />}
          {reiter === "sandkasten" && neuAn.sandkasten && <AufbauNeu key="sandkasten" g={g} speicherSchluessel={speicherSchluessel} sandkasten platzZusatz="sandkasten" />}
          <div hidden={reiter !== "planen" || neuAn.planen}><Planen g={g} bild={bild} aktiv={reiter === "planen" && !neuAn.planen} geprueft={geprueft} /></div>
          <div hidden={reiter !== "sandkasten" || neuAn.sandkasten}><Planen g={g} bild={bild} sandkasten aktiv={reiter === "sandkasten" && !neuAn.sandkasten} geprueft={geprueft} /></div>
          {reiter === "erklaerung" && <Erklaerung />}
        </>
      )}
    </div>
  );
}

