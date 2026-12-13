"use client";
/**
 * Das Verlies zum Begehen: die freie Welt des TaskCrawlers (3D über die Schulter, oben rechts auch von oben) mit einer Station je
 * Begegnung. Wer an der nächsten Station ankommt, steht der Begegnung gegenüber (VerliesFenster); das Tor am Ende führt ins Innerste.
 * Gekämpft wird mit Karten; von den Minispielen des TaskCrawlers gibt es nur zwei: Erz wird im Takt abgebaut (ein Hieb in der
 * Mitte zählt doppelt), und gegen den Wächter einer bewachten Ader wehrt man sich mit einem Stationsspiel, bis zu drei Versuche,
 * danach mit Karten (verliesFunde.ts). Wie schwer beides ist, richtet sich nach dem Verlies.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { Avatar } from "@/components/gebaeude/avatar";
import { STANDARD_AVATAR } from "@/components/gebaeude/avatar";
import type { Objekt } from "@/lib/gebaeude/objekte";
import type { Verlies } from "@/lib/bestiarium/verlies";
import { ankunft, stationsZustaende, verliesPlan, verliesSaat } from "@/lib/bestiarium/verliesKarte";
import { WAECHTER_VERSUCHE, minispielStufe, waechterSpiel, type FundStatus } from "@/lib/bestiarium/verliesFunde";
import type { FreiOrt } from "@/lib/gebaeude/frei";
import { KAMPF_NAME, KEIN_KAMPF, type KampfArt } from "@/lib/gebaeude/kampf";

const SPIEL_EN: Record<KampfArt, string> = {
  konter: "Counter", ausweichen: "Dodge", folge: "Combo", block: "Shield block", ziel: "Weak spot", runen: "Runes", kraft: "Test of strength",
};
/** am Tor kein Minispiel: Hinter dem offenen Tor wartet das Duell mit Karten */
const BOSSE = [KEIN_KAMPF];

// three.js erst laden, wenn jemand das Verlies betritt
const FreiWelt = dynamic(() => import("@/components/gebaeude/frei/FreiWelt"), { ssr: false });

export default function VerliesWelt({ v, geschafft, avatar, de, aktiv = true, adern, abAdern, wachen, nachricht, onKampf, onAder, onWaechter, onInnerstes }: {
  /** Ergebnis von außen (Erz abgebaut, Hinterhalt besiegt): erscheint im Bild */
  nachricht?: string | null;
  v: Verlies; geschafft: number; avatar?: Avatar; de: boolean;
  /** Tasten und Zeiger an (aus, solange ein Fenster über der Karte liegt) */
  aktiv?: boolean;
  /** Stand der Erzadern (verliesFunde.ts) und ab welcher Begegnung jede erreichbar ist */
  adern: FundStatus[]; abAdern: number[];
  /** je Ader: Ist ihr Wächter wach, wie oft das Minispiel gegen ihn verloren ging (null: schläft oder keiner da) */
  wachen: (number | null)[];
  /** Erz abgebaut (bewacht: der Wächter wacht auf) bzw. am Wächter ohne Versuche übrig: die Ader (Nummer) ist dran */
  onAder(nr: number): void;
  /** Minispiel gegen den Wächter einer Ader gewonnen oder verloren */
  onWaechter(nr: number, gut: boolean): void;
  /** angekommen bei der Begegnung, die dran ist */
  onKampf(raum: number): void;
  /** angekommen am geöffneten Tor */
  onInnerstes(): void;
}) {
  const { plan, stil } = useMemo(() => verliesPlan(v), [v.key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const anzahl = v.raeume.length;
  const aderKey = adern.join();
  const wach = adern.map((a, i) => a === "hinterhalt" && wachen[i] !== null && wachen[i] !== undefined);
  const wachKey = wach.join() + ":" + wachen.join();
  const zustaende = useMemo(() => [stationsZustaende(anzahl, geschafft, adern, wach)], [anzahl, geschafft, aderKey, wachKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  // an einer Ader steht Erz; ist ihr Wächter wach, steht er dort
  const objekte = useMemo<Objekt[][]>(() => [[...Array.from({ length: anzahl }, () => "monster" as Objekt), ...wach.map(w => (w ? "monster" : "tresor") as Objekt)]], [anzahl, wachKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Minispiele: keines vor den Begegnungen (dort kämpfen Karten), Erz im Takt, am wachen Wächter sein Spiel, solange Versuche übrig sind
  const kaempfe = useMemo(() => [[
    ...Array.from({ length: anzahl }, () => KEIN_KAMPF),
    ...wach.map((w, i) => (!w ? undefined : (wachen[i] ?? 0) >= WAECHTER_VERSUCHE ? KEIN_KAMPF : waechterSpiel(v, i))),
  ]], [anzahl, wachKey, v.key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const stufe = minispielStufe(v);
  /** Ader, deren Wächter eben im Minispiel abgewehrt wurde: Die Ankunft danach bringt die Beute */
  const abgewehrt = useRef<number | null>(null);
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
    const st = adern[i - anzahl], w = wachen[i - anzahl];
    if (st === "hinterhalt" && w !== null && w !== undefined) {
      if (w >= WAECHTER_VERSUCHE) return de ? "🃏 E · Wächter der Ader: mit Karten kämpfen" : "🃏 E · Vein guard: fight with cards";
      const art = waechterSpiel(v, i - anzahl);
      return de ? `⚔️ E · Wächter der Ader: ${KAMPF_NAME[art]} · Versuch ${w + 1} von ${WAECHTER_VERSUCHE}`
        : `⚔️ E · Vein guard: ${SPIEL_EN[art]} · try ${w + 1} of ${WAECHTER_VERSUCHE}`;
    }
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
      if (abgewehrt.current === a.nr) { abgewehrt.current = null; setMeldung(null); onWaechter(a.nr, true); return; }
      if (st === "gesperrt") setMeldung(de ? `Diese Ader erreichst du, wenn du ${abAdern[a.nr]} Begegnungen geschafft hast.` : `You reach this vein after clearing ${abAdern[a.nr]} encounters.`);
      else if (st === "gehoben") setMeldung(de ? "Diese Ader ist leer." : "This vein is empty.");
      else { setMeldung(null); onAder(a.nr); }
    }
    else if (a.art === "nichts") setMeldung(de ? "Diese Begegnung hast du schon bestanden." : "You already cleared this encounter.");
    else if (a.art === "reihenfolge") setMeldung(de ? `Erst die Begegnung ${a.naechste + 1} bestehen: Die Gänge sind der Reihe nach zu gehen.` : `Clear encounter ${a.naechste + 1} first: the passages are taken in order.`);
  };

  /** Ausgang eines Minispiels: am Wächter einer Ader zählt er (gewonnen: erst die Ankunft danach bringt die Beute) */
  const gekaempft = (gut: boolean, _art: KampfArt, _reaktion: number | null, ort: FreiOrt) => {
    if (ort.art !== "raum" || ort.raum < anzahl) return;
    const nr = ort.raum - anzahl;
    if (!wach[nr]) return;
    if (gut) abgewehrt.current = nr;
    else onWaechter(nr, false);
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
          kaempfe={kaempfe} bosse={BOSSE} onKampf={gekaempft}
          seed={verliesSaat(v.key)} stufe={stufe} ortText={beschrifte} avatar={avatar ?? STANDARD_AVATAR} aktiv={aktiv} auftrag={auftrag} onAnkunft={angekommen} />
        {meldung && <p key={meldung} className="be-auftauchen pointer-events-none absolute inset-x-0 top-1/3 mx-auto w-fit max-w-[90%] rounded-2xl bg-black/80 px-4 py-2.5 text-base font-bold text-white shadow-xl" role="status">{meldung}</p>}
        <style>{`@keyframes be-auftauchen{0%{opacity:0;transform:translateY(8px) scale(.92)}100%{opacity:1;transform:none}}.be-auftauchen{animation:be-auftauchen .18s ease-out}`}</style>
      </div>
    </div>
  );
}
