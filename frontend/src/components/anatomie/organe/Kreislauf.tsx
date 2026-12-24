"use client";
/** Blatt »Blutkreislauf«: die Karte beider Kreisläufe, ein Blutkörperchen zum Verfolgen und das Reihenfolge-Spiel. */
import { useRef, useState } from "react";
import { Blatt, Chips, Werte, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen } from "@/components/anatomie/Einstellungen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { Reihenfolge } from "@/components/anatomie/ohr/Reihenfolge";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { mitKoerperchen, zeichneKarte } from "@/lib/anatomie/herz/bildKreislauf";
import { ANTEILE, koerperchen, LITER, ort, STATIONEN, umlauf, ZIELE, type Lage, type Weg } from "@/lib/anatomie/herz/kreislauf";
import type { TeilImBild } from "@/lib/anatomie/typen";

const LAGEN = [["ruhe", "Ruhe"], ["sport", "Sport"]] as const;
const WOHIN = [["gehirn", "Gehirn"], ["darm", "Darm und Leber"], ["niere", "Niere"], ["muskeln", "Muskel"]] as const;
/** Fest gemischt, damit die Aufgabe für alle gleich ist. */
const SPIEL = {
  id: "blutweg", mischung: [4, 8, 1, 6, 9, 0, 3, 7, 2, 5], titel: "Weg des Blutes: Tippe die Stationen der Reihe nach, beginne bei der Hohlvene",
  geschafft: "Weg des Blutes richtig geordnet", offen: "Weg des Blutes noch nicht richtig geordnet",
  richtig: "Richtig: erst durch die Lunge, dann durch den Körper.", falsch: "Noch nicht. Überlege: Wo holt das Blut Sauerstoff, und welche Herzhälfte pumpt wohin?",
};
/** Sekunden für die Fahrt zur nächsten Station. */
const FAHRT = 1.2;

export default function Kreislauf() {
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [lage, setLage] = useState<Lage>("ruhe");
  const [laeuft, setLaeuft] = useState(() => !wenigBewegung());
  const [uhr, setUhr] = useState(0);
  const [wohin, setWohin] = useState<Weg>("muskeln");
  /** null: niemandem folgen. `teil` 0 … 1: Fahrt von der vorigen Station. */
  const [folge, setFolge] = useState<{ nr: number; teil: number } | null>(null);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const gemeldet = useRef(false);

  const ref = useTakt(dt => {
    if (laeuft) setUhr(u => u + dt);
    setFolge(f => (f && f.teil < 1 ? { ...f, teil: Math.min(1, f.teil + dt / FAHRT) } : f));
  }, laeuft || (!!folge && folge.teil < 1));

  const u = umlauf("links", wohin);
  let marke = null;
  if (folge) {
    const nach = u.stationen[folge.nr];
    // Vorwärts von der vorigen Station her; am Start steht es einfach da.
    const von = u.stationen[folge.nr - 1] ?? nach;
    const weit = ((nach - von) % u.gesamt + u.gesamt) % u.gesamt;
    marke = ort(u, von + weit * folge.teil);
  }
  const bild = mitKoerperchen(gemerkt("kreislauf", zeichneKarte), folge ? [] : koerperchen(uhr, lage), marke);

  const weiter = () => {
    const nr = folge ? (folge.nr + 1) % STATIONEN.length : 0;
    setFolge({ nr, teil: wenigBewegung() || !folge ? 1 : 0 });
    if (nr === STATIONEN.length - 1 && !gemeldet.current) {
      gemeldet.current = true;
      melden.erkundet("Einem Blutkörperchen gefolgt", "kreislauf");
    }
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Blatt bild={<>
        <Buehne bild={bild} maxStufe={2} name={folge ? `Blutkreislauf, Station ${STATIONEN[folge.nr].kurz}` : "Karte des Blutkreislaufs mit Lunge, Herz und Organen"} onTipp={waehle} />
        {gewaehlt ? <TeilKarte gewaehlt={gewaehlt} /> : <p className="text-sm text-muted">Tippe ein Teil im Bild an.</p>}
        <p className="text-xs text-muted">
          Schema, nicht maßstäblich. Die rechte Körperseite liegt links. Blau heißt hier: wenig Sauerstoff. In Wirklichkeit ist Blut immer rot, mit wenig Sauerstoff nur dunkler.
        </p>
      </>}>
        <Chips wahl={LAGEN} gewaehlt={lage} setze={setLage} />
        <Werte werte={[["Blut je Minute", `${zahl(LITER[lage], 0)} Liter`], ["Gerade", lage === "ruhe" ? "Du sitzt still" : "Du rennst"]]} />
        <table className="w-full text-sm">
          <caption className="text-left text-xs text-muted">Wohin das Blut aus der linken Herzkammer fließt (gerundete Werte)</caption>
          <tbody>
            {ZIELE.map(z => (
              <tr key={z.id} className="border-b border-line">
                <th scope="row" className="text-left font-normal py-1">{z.name}</th>
                <td className="text-right font-bold whitespace-nowrap">{ANTEILE[lage][z.id]} %</td>
                <td className="text-right text-muted whitespace-nowrap pl-2">{zahl((ANTEILE[lage][z.id] / 100) * LITER[lage])} l</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="btn-secondary min-h-10" onClick={() => setLaeuft(!laeuft)}>{laeuft ? "⏸ Pause" : "▶ Weiter fließen"}</button>

        <section aria-label="Blutkörperchen folgen" className="card p-3 flex flex-col gap-2">
          <h3 className="font-black">Folge einem Blutkörperchen</h3>
          <Chips wahl={WOHIN} gewaehlt={wohin as (typeof WOHIN)[number][0]} setze={setWohin} />
          {folge && (
            <p role="status" className="text-sm">
              <strong>{folge.nr + 1}. {STATIONEN[folge.nr].kurz}:</strong> {STATIONEN[folge.nr].text}
              {folge.nr === STATIONEN.length - 1 && " Danach beginnt die Runde von vorn."}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-10" onClick={weiter}>{folge ? "Weiter" : "Los geht's"}</button>
            {folge && <button type="button" className="btn-secondary min-h-10" onClick={() => setFolge(null)}>Beenden</button>}
          </div>
        </section>
      </Blatt>
      <Reihenfolge namen={STATIONEN.map(s => s.kurz)} texte={SPIEL} />
    </div>
  );
}
