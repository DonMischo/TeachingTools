"use client";
/**
 * Das Verlies zum Begehen: die freie Welt des TaskCrawlers (3D über die Schulter, oben rechts auch von oben) mit einer Station je
 * Begegnung. Wer an der nächsten Station ankommt, steht der Begegnung gegenüber (VerliesFenster); das Tor am Ende führt ins Innerste.
 * Die Minispiele des TaskCrawlers sind aus: Gekämpft wird mit Karten.
 */
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { Avatar } from "@/components/gebaeude/avatar";
import { STANDARD_AVATAR } from "@/components/gebaeude/avatar";
import type { Objekt } from "@/lib/gebaeude/objekte";
import type { Verlies } from "@/lib/bestiarium/verlies";
import { ankunft, stationsZustaende, verliesPlan, verliesSaat } from "@/lib/bestiarium/verliesKarte";
import type { FundStatus } from "@/lib/bestiarium/verliesFunde";
import type { FreiOrt } from "@/lib/gebaeude/frei";

// three.js erst laden, wenn jemand das Verlies betritt
const FreiWelt = dynamic(() => import("@/components/gebaeude/frei/FreiWelt"), { ssr: false });

export default function VerliesWelt({ v, geschafft, avatar, de, aktiv = true, adern, abAdern, nachricht, onKampf, onAder, onInnerstes }: {
  /** Ergebnis von außen (Erz abgebaut, Hinterhalt besiegt): erscheint im Bild */
  nachricht?: string | null;
  v: Verlies; geschafft: number; avatar?: Avatar; de: boolean;
  /** Tasten und Zeiger an (aus, solange ein Fenster über der Karte liegt) */
  aktiv?: boolean;
  /** Stand der Erzadern (verliesFunde.ts) und ab welcher Begegnung jede erreichbar ist */
  adern: FundStatus[]; abAdern: number[];
  /** Erz abgebaut: die Ader (Nummer) ist dran */
  onAder(nr: number): void;
  /** angekommen bei der Begegnung, die dran ist */
  onKampf(raum: number): void;
  /** angekommen am geöffneten Tor */
  onInnerstes(): void;
}) {
  const { plan, stil } = useMemo(() => verliesPlan(v), [v.key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const anzahl = v.raeume.length;
  const aderKey = adern.join();
  const zustaende = useMemo(() => [stationsZustaende(anzahl, geschafft, adern)], [anzahl, geschafft, aderKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const objekte = useMemo<Objekt[][]>(() => [[...Array.from({ length: anzahl }, () => "monster" as Objekt), ...adern.map(() => "tresor" as Objekt)]], [anzahl, adern.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [meldung, setMeldung] = useState<string | null>(null);
  const [auftrag, setAuftrag] = useState<{ ort: FreiOrt; nr: number } | null>(null);
  const offen = geschafft >= anzahl;
  useEffect(() => { if (nachricht) setMeldung(nachricht); }, [nachricht]);
  // Hinweise erscheinen im Bild (über der Figur) und verschwinden nach ein paar Sekunden
  useEffect(() => { if (!meldung) return; const id = window.setTimeout(() => setMeldung(null), 4500); return () => window.clearTimeout(id); }, [meldung]);

  // Jede Station sagt am Knopf, wie es um sie steht: bestanden, dran, gesperrt, abgebaut
  const beschrifte = (ort: FreiOrt): string | undefined => {
    if (ort.art !== "raum") return undefined;
    const i = ort.raum;
    if (i < anzahl) {
      if (i < geschafft) return de ? `✓ Begegnung ${i + 1} bestanden` : `✓ Encounter ${i + 1} cleared`;
      if (i === geschafft) return de ? `⚔️ E · Begegnung ${i + 1} von ${anzahl}` : `⚔️ E · Encounter ${i + 1} of ${anzahl}`;
      return de ? `🔒 Begegnung ${i + 1}: erst Nr. ${geschafft + 1} bestehen` : `🔒 Encounter ${i + 1}: clear no. ${geschafft + 1} first`;
    }
    const st = adern[i - anzahl];
    if (st === "gehoben") return de ? "✓ Ader abgebaut" : "✓ Vein mined";
    if (st === "gesperrt") return de ? "🔒 Ader" : "🔒 Vein";
    return undefined;   // abbaubar: der Knopf zählt die Hiebe
  };

  const angekommen = (ort: FreiOrt) => {
    const a = ankunft(ort, anzahl, geschafft);
    if (a.art === "kampf") { setMeldung(null); onKampf(a.raum); }
    else if (a.art === "innerstes") { setMeldung(null); onInnerstes(); }
    else if (a.art === "ader") {
      const st = adern[a.nr];
      if (st === "gesperrt") setMeldung(de ? `Diese Ader erreichst du, wenn du ${abAdern[a.nr]} Begegnungen geschafft hast.` : `You reach this vein after clearing ${abAdern[a.nr]} encounters.`);
      else if (st === "gehoben") setMeldung(de ? "Diese Ader ist leer." : "This vein is empty.");
      else { setMeldung(null); onAder(a.nr); }
    }
    else if (a.art === "nichts") setMeldung(de ? "Diese Begegnung hast du schon bestanden." : "You already cleared this encounter.");
    else if (a.art === "reihenfolge") setMeldung(de ? `Erst die Begegnung ${a.naechste + 1} bestehen: Die Gänge sind der Reihe nach zu gehen.` : `Clear encounter ${a.naechste + 1} first: the passages are taken in order.`);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted" title={de ? "Erzadern: Material für die Schmiede. Manche sind bewacht." : "Ore veins: smithing material. Some are guarded."}>⛏️ {adern.filter(a => a === "gehoben").length}/{adern.length}</span>
        <b>{offen ? (de ? "🚪 Das Tor ins Innerste ist offen" : "🚪 The gate to the heart is open") : (de ? `Begegnung ${geschafft + 1} von ${anzahl}` : `Encounter ${geschafft + 1} of ${anzahl}`)}</b>
        <span className="ml-auto flex gap-2">
        {adern.some(x => x === "bereit" || x === "hinterhalt") && (
          <button type="button" className="btn-secondary" title={de ? "Zur nächsten Erzader, die du erreichen kannst" : "To the next ore vein you can reach"}
            onClick={() => setAuftrag(o => ({ ort: { art: "raum", raum: anzahl + adern.findIndex(x => x === "bereit" || x === "hinterhalt") }, nr: (o?.nr ?? 0) + 1 }))}>⛏️ {de ? "Zur Ader" : "To the vein"}</button>
        )}
        <button type="button" className="btn-secondary" onClick={() => setAuftrag(a => ({ ort: offen ? { art: "ziel" } : { art: "raum", raum: geschafft }, nr: (a?.nr ?? 0) + 1 }))}>
          🧭 {offen ? (de ? "Zum Tor" : "To the gate") : (de ? "Zur nächsten Begegnung" : "To the next encounter")}
        </button>
        </span>
      </div>
      <div className="relative h-[60vh] min-h-[340px] overflow-hidden rounded-2xl border border-line bg-black">
        <FreiWelt plan={plan} stock={0} zustaende={zustaende} zielOffen={[offen]} objekte={objekte} stile={[stil]} waechter={[true]} erscheint="innerstes"
          seed={verliesSaat(v.key)} stufe="aus" ortText={beschrifte} avatar={avatar ?? STANDARD_AVATAR} aktiv={aktiv} auftrag={auftrag} onAnkunft={angekommen} />
        {meldung && <p key={meldung} className="be-auftauchen pointer-events-none absolute inset-x-0 top-1/3 mx-auto w-fit max-w-[90%] rounded-2xl bg-black/80 px-4 py-2.5 text-base font-bold text-white shadow-xl" role="status">{meldung}</p>}
        <style>{`@keyframes be-auftauchen{0%{opacity:0;transform:translateY(8px) scale(.92)}100%{opacity:1;transform:none}}.be-auftauchen{animation:be-auftauchen .18s ease-out}`}</style>
      </div>
    </div>
  );
}
