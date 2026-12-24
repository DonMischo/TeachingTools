"use client";
/** Blatt »Verdauung«: der Weg der Nahrung mit Nahaufnahmen, das Verdauungslabor, das Reihenfolge-Spiel und Fragen. */
import { useEffect, useRef, useState } from "react";
import { Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { Reihenfolge } from "@/components/anatomie/ohr/Reihenfolge";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { name, teil } from "@/lib/anatomie/teile";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";
import { bewegt, mitBissen, phase, PHASEN, standbild } from "@/lib/anatomie/verdauung/bildVerdauung";
import { FRAGEN } from "@/lib/anatomie/verdauung/fragen";
import { aufnahme } from "@/lib/anatomie/verdauung/stoffe";
import { ENDE, ort, STATIONEN, stelle, uhr, WASSER, type StationId } from "@/lib/anatomie/verdauung/weg";
import { Verdauungslabor } from "./Verdauungslabor";

const REITER = [["weg", "Weg der Nahrung"], ["labor", "Verdauungslabor"]] as const;
const ZOTTEN_WAHL = [["zotten", "Mit Zotten"], ["glatt", "Glatte Wand"]] as const;
const STATION_WAHL = STATIONEN.map((s, i) => [s.id, `${i + 1} ${s.name}`] as const);
/** Sekunden, die der Bissen beim Abspielen an jeder Station bleibt. */
const JE_STATION = 6;
/** Takte, mit denen die Zotten verglichen werden, solange nichts läuft. */
const VERGLEICH = 150;

const SPIEL = {
  id: "nahrungsweg", mischung: [4, 1, 6, 0, 3, 5, 2], titel: "Bring die Stationen in die richtige Reihenfolge",
  geschafft: "Weg der Nahrung richtig geordnet", offen: "Weg der Nahrung noch nicht richtig geordnet",
  richtig: "Richtig: Diesen Weg nimmt die Nahrung.", falsch: "Noch nicht. Überlege: Was kommt nach dem Magen, was ganz zum Schluss?",
};

/** Was sich in der Nahaufnahme bewegt, in Worten. */
const LEGENDE: Partial<Record<StationId, string>> = {
  mund: "Blaue Tropfen: Speichel aus der Ohrspeicheldrüse (hinten) und der Unterzungendrüse (unten).",
  speiseroehre: "Die Pfeile zeigen, wohin der zusammengezogene Ring wandert.",
  magen: "Brocken: Speisebrei. Blaue Tropfen: frischer Magensaft aus der Wand. Kleine rosa Punkte: Säure. Heller Streifen an der Wand: Schleim. Oben: verschluckte Luft.",
  zwoelffingerdarm: "Große gelbe Tropfen: Fett. Grüne Kugeln: Galle. Gelbe Rauten: Bauchspeichel.",
  duenndarm: "Sechseck: Zucker. Quadrat und Dreieck: Aminosäuren. Sie gehen ins Blut (rot und blau). Heller Punkt mit Schwanz: Fettbaustein, er geht in die Lymphe (grün, Mitte).",
  dickdarm: "Blaue Tropfen: Wasser, das in die Wand wandert. Stäbchen und Sternchen: Bakterien.",
};

const nahbild = (id: StationId, t: number, mit: boolean) => {
  const f = phase(id, t), zotten = id === "duenndarm" && !mit ? "glatt" : "";
  return gemerkt(`vd-${id}-${f}${zotten}`, () => standbild(id, f, mit));
};

/** Die Stellungen der Station nacheinander im Voraus zeichnen, damit die Bewegung nicht ruckelt. */
function useVorzeichnen(id: StationId) {
  useEffect(() => {
    let k = 0;
    let dran = setTimeout(function weiter() {
      // Höchstens zwei Takte bleibt eine Stellung stehen, so kommen alle dran.
      nahbild(id, k, true);
      if (++k < 2 * PHASEN) dran = setTimeout(weiter, 30);
    }, 200);
    return () => clearTimeout(dran);
  }, [id]);
}

/** Die drei Schichten des Übersichtsbilds, sobald sie geladen sind. */
function useLagen() {
  const [lagen, setLagen] = useState<PixelBild[] | null>(null);
  useEffect(() => {
    let aktuell = true;
    void ORGAN_SAMMLUNG.lade("verdauung-vorn").then(l => { if (aktuell) setLagen(l.map(s => s.bild)); });
    return () => { aktuell = false; };
  }, []);
  return lagen;
}

function Weg() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [ruhig] = useState(wenigBewegung);
  const [weg, setWeg] = useState(40);
  const [reise, setReise] = useState(false);
  const [bewegung, setBewegung] = useState(!ruhig);
  const [t, setT] = useState(0);
  const [zottenZeit, setZottenZeit] = useState(0);
  const [wand, setWand] = useState<(typeof ZOTTEN_WAHL)[number][0]>("zotten");
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const gemeldet = useRef(false);
  const lagen = useLagen();

  const { nr, anteil } = stelle(weg);
  const s = STATIONEN[nr];
  useVorzeichnen(s.id);

  const gehe = (w: number) => {
    setWeg(w);
    const ziel = STATIONEN[stelle(w).nr];
    if (ziel.id !== s.id) {
      setGewaehlt(null);
      setZottenZeit(0);
    }
    if (ziel.id !== "duenndarm" || gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Weg der Nahrung verfolgt", "verdauung");
  };

  const ref = useTakt(dt => {
    if (bewegung) {
      setT(n => n + 1);
      if (s.id === "duenndarm") setZottenZeit(n => n + 1);
    }
    if (!reise) return;
    const neu = Math.min(ENDE, weg + (dt * 100) / JE_STATION);
    gehe(neu);
    if (neu === ENDE) setReise(false);
  }, bewegung || reise);

  const mit = wand === "zotten";
  const nah = bewegt(nahbild(s.id, t, mit), s.id, t, mit);
  const waehle = (tb: TeilImBild | null) => {
    setGewaehlt(tb);
    if (tb) angesehen(tb.teil);
  };
  const [x, y] = ort(nr, anteil);
  const stunden = Math.round(uhr(weg) * 10) / 10;
  const zeit = bewegung ? zottenZeit : zottenZeit || VERGLEICH;
  /** Bei wenig Bewegung läuft nichts von selbst: ein Stück weiter von Hand. */
  const schritt = () => {
    setT(n => n + 6);
    if (s.id === "duenndarm") setZottenZeit(n => n + VERGLEICH);
  };

  return (
    <div ref={ref} className="card p-3 sm:p-4 grid gap-4 items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="min-w-0 space-y-2">
        {lagen ? <Buehne bild={mitBissen(lagen[s.schicht], x, y)} maxStufe={1.4} name={`Verdauungsorgane von vorn, der Bissen ist hier: ${s.name}`} onTipp={waehle} />
          : <p role="status" className="text-sm text-muted">Das Bild wird geladen.</p>}
        <p className="text-xs text-muted">Von vorn: Die linke Körperseite liegt rechts im Bild. Je nach Station sind Organe davor ausgeblendet.</p>
      </div>
      <div className="min-w-0 space-y-3">
        <Chips wahl={STATION_WAHL} gewaehlt={s.id} setze={id => { setReise(false); gehe(STATIONEN.findIndex(z => z.id === id) * 100 + 40); }} />
        <div className="flex flex-wrap gap-2">
          {!ruhig && <button type="button" className="btn-primary min-h-10" onClick={() => {
            if (!reise && weg === ENDE) gehe(0);
            if (!reise) setBewegung(true);
            setReise(!reise);
          }}>{reise ? "⏸ Pause" : "▶ Abspielen"}</button>}
          {!ruhig && <button type="button" aria-pressed={!bewegung} className={`chip min-h-10 ${bewegung ? "" : "chip-on"}`}
            onClick={() => { setBewegung(!bewegung); setReise(false); }}>Bild anhalten</button>}
          {ruhig && s.id !== "enddarm" && <button type="button" className="btn-secondary min-h-10" onClick={schritt}>⏭ Ein Schritt im Bild</button>}
        </div>
        {!ruhig && <Schieber name="Weg des Bissens" anzeige={s.name} wert={Math.round(weg)} setze={w => { setReise(false); gehe(w); }} min={0} max={ENDE} step={5} />}
        <p className="text-sm">Stunden seit dem Essen: <strong>etwa {zahl(stunden, stunden % 1 ? 1 : 0)}</strong> <span className="text-muted">(mittlere Werte, das ist sehr verschieden)</span></p>

        <Buehne bild={nah} name={`Nahaufnahme: ${s.name}${s.id === "duenndarm" && !mit ? ", glatte Wand" : ""}`} onTipp={waehle} />
        <p role="status" className="text-sm"><strong>{s.name}:</strong> {s.text}</p>
        <p className="text-sm text-muted">Übliche Zeit: {s.zeit}</p>
        {LEGENDE[s.id] && <p className="text-xs text-muted">{LEGENDE[s.id]}</p>}
        {s.id === "duenndarm" && (
          <div className="space-y-2">
            <Chips wahl={ZOTTEN_WAHL} gewaehlt={wand} setze={setWand} />
            <p className="text-sm" aria-live="off">
              Gleich langes Stück Darmwand, nach {Math.round(zeit / 15)} Sekunden aufgenommen:{" "}
              <strong>mit Zotten {aufnahme(zeit, true)} Bausteine</strong>, <strong>mit glatter Wand {aufnahme(zeit, false)}</strong>.
            </p>
          </div>
        )}
        {s.id === "dickdarm" && (
          <p className="text-sm">Am Tag kommen etwa {WASSER.hinein} Liter Wasser in den Darm (Getränke, Essen, Verdauungssäfte). Der Dünndarm holt {WASSER.duenndarm} Liter zurück, der Dickdarm {WASSER.dickdarm} Liter.</p>
        )}
        <div role="group" aria-label="Zu sehen" className="flex flex-wrap gap-2">
          {s.teile.map(id => (
            <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
              className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
          ))}
        </div>
        {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}
        <p className="text-xs text-muted">Vereinfacht und nicht maßstäblich gezeichnet. Beim Mund ist die Wange weggelassen. Die Wände sind viel dicker und die Zotten viel größer als in Wirklichkeit.</p>
      </div>
    </div>
  );
}

export default function Verdauung() {
  const [reiter, setReiter] = useState<(typeof REITER)[number][0]>("weg");
  return (
    <div className="flex flex-col gap-4">
      <Chips wahl={REITER} gewaehlt={reiter} setze={setReiter} />
      {/* Beide bleiben bestehen, damit beim Wechseln nichts verloren geht. */}
      <div hidden={reiter !== "weg"}>
        <div className="flex flex-col gap-4">
          <Weg />
          <Reihenfolge namen={STATIONEN.map(s => s.name)} texte={SPIEL} />
        </div>
      </div>
      <div hidden={reiter !== "labor"}><Verdauungslabor /></div>
      <Fragen id="verdauung" thema="zur Verdauung" fragen={FRAGEN} />
    </div>
  );
}
