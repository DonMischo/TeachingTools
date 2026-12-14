"use client";
/**
 * Hinterhalt an einer Erzader im Verlies (lib/bestiarium/verliesFunde.ts): Die Ader ist bewacht. Wer die Angreifer besiegt, bekommt das
 * Material und dazu ein besseres Stück als Beute. Gerechnet wird wie bei jeder Begegnung; die eingesetzten Karten sind danach verbraucht.
 */
import { useState } from "react";
import { WERTE, karteMit, t, type Karte, type Sprache } from "@/lib/bestiarium/daten";
import { DINGE } from "@/lib/bestiarium/gegenstaende";
import { raumWert, type Verlies } from "@/lib/bestiarium/verlies";
import { hinterhaltErgebnis, type Fundstelle } from "@/lib/bestiarium/verliesFunde";
import { KleinKarte } from "./KleinKarte";

export default function Hinterhalt({ v, fund, frei, studiert, sprache, onKampf, onZurueck }: {
  v: Verlies; fund: Fundstelle;
  /** Karten des Decks, die in diesem Gang noch nicht verbraucht sind */
  frei: string[]; studiert: readonly string[]; sprache: Sprache;
  /** eingesetzte Karten: Der Aufrufer kämpft und meldet, ob es geklappt hat */
  onKampf(wahl: string[]): { sieg: boolean } | void;
  onZurueck(): void;
}) {
  const de = sprache === "de";
  const [wahl, setWahl] = useState<string[]>([]);
  const [verloren, setVerloren] = useState(false);
  const haupt = WERTE.find(w => w.key === v.haupt)!, neben = WERTE.find(w => w.key === v.neben)!;
  const e = hinterhaltErgebnis(v, fund, wahl, karteMit, studiert);
  const wert = (id: string) => raumWert(karteMit(id), v.haupt, v.neben, studiert.includes(id));
  const sortiert = [...frei].sort((a, b) => wert(b) - wert(a) || a.localeCompare(b));
  const umschalten = (id: string) => setWahl(w => (w.includes(id) ? w.filter(x => x !== id) : w.length < e.erlaubt ? [...w, id] : w));
  const name = (id: string) => `${DINGE[id]?.icon ?? ""} ${t(DINGE[id]?.name, sprache)}`;
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl border-2 p-2 text-sm" style={{ borderColor: "#dc2626" }} role="status">
        ⚠️ <b>{de ? "Hinterhalt!" : "Ambush!"}</b> {de ? "Die Ader ist bewacht. Wer die Angreifer besiegt, nimmt das Material mit und dazu Beute:" : "The vein is guarded. Beat the attackers and you keep the material, plus loot:"} {name(fund.material)} + {name(fund.beute)}
      </p>
      {verloren && <p className="rounded-xl border border-line p-2 text-sm text-bad" role="status">{de ? "Die Angreifer halten stand. Deine Karten sind verbraucht, die Ader bleibt bewacht." : "The attackers hold. Your cards are spent, the vein stays guarded."}</p>}
      <div>
        <p className="mb-1 text-sm">{de ? "Es greifen an" : "Attacking"}: <b className="tabular-nums">{e.sein}</b> · {haupt.icon} {t(haupt.name, sprache)} + ½ {neben.icon} {t(neben.name, sprache)}</p>
        <div className="flex flex-wrap gap-2">
          {(fund.hinterhalt?.angreifer ?? []).map(id => { const k = karteMit(id) as Karte; return <KleinKarte key={id} karte={k} sprache={sprache} betont={[v.haupt, v.neben]} marke={wert(id)} />; })}
        </div>
      </div>
      <div>
        <p className="mb-1 text-sm">{de ? `Dein Deck (höchstens ${e.erlaubt} Karten)` : `Your deck (at most ${e.erlaubt} cards)`}: <b className={`tabular-nums ${e.sieg ? "text-ok" : ""}`}>{e.mein}</b> / {e.sein}</p>
        <div className="flex max-h-[34vh] flex-wrap gap-2 overflow-y-auto p-1">
          {sortiert.map(id => { const k = karteMit(id) as Karte; const drin = wahl.includes(id); return <KleinKarte key={id} karte={k} sprache={sprache} betont={[v.haupt, v.neben]} marke={wert(id)} gewaehlt={drin} aus={!drin && wahl.length >= e.erlaubt} studiert={studiert.includes(id)} onClick={() => umschalten(id)} />; })}
          {!sortiert.length && <p className="text-sm text-bad">{de ? "Dein Deck ist verbraucht." : "Your deck is spent."}</p>}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn-secondary" onClick={onZurueck}>🗺️ {de ? "Zurückziehen" : "Back off"}</button>
        <button className="btn-primary" disabled={!wahl.length} onClick={() => { const r = onKampf(wahl); setWahl([]); if (r && !r.sieg) setVerloren(true); }}>
          ⚔️ {!wahl.length ? (de ? "Karten wählen" : "Choose cards") : e.sieg ? (de ? "Durchbrechen" : "Break through") : de ? "Trotzdem kämpfen" : "Fight anyway"}
        </button>
      </div>
    </div>
  );
}
