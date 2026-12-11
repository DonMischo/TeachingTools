"use client";
/**
 * Die Arena: Gegen Eintritt tritt man gegen einen Meister der Arena zum Duell an. Wer gewinnt, bekommt Taler und ein Stück Material;
 * wer verliert, hat den Eintritt gezahlt. Bei Remis gibt es den Eintritt zurück. Der zweite Rang öffnet mit Stufe 2, der dritte mit Stufe 3.
 */
import { t, type Sprache } from "@/lib/bestiarium/daten";
import { ARENA, type ArenaRang } from "@/lib/bestiarium/gegenstaende";
import type { Stand } from "@/lib/bestiarium/stand";
import { stufeVon } from "@/lib/bestiarium/stufen";
import { Fenster } from "./Begegnung";
import { DingBild } from "./Tasche";

export function Arena({ name, stand, sprache, onKampf, onSchliessen }: {
  name: string; stand: Stand; sprache: Sprache; onKampf(r: ArenaRang): void; onSchliessen(): void;
}) {
  const de = sprache === "de";
  const stufe = stufeVon(stand).nr;
  const taler = stand.taler ?? 0;
  return (
    <Fenster titel={name} onSchliessen={onSchliessen}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-bold">🏟️ {name}</h2>
        <span className="rounded-xl border border-line px-2 py-0.5 text-sm font-semibold">🪙 {taler}</span>
      </div>
      <p className="text-sm text-muted">
        {de ? `Hier gilt kein Hüter und keine Rangliste, nur das Duell. Eintritt zahlst du vorher; wer gewinnt, nimmt Preis und Material mit. Bisher hast du ${stand.arenaSiege ?? 0} Mal gesiegt.`
          : `No keeper and no ranking here, just the duel. You pay the entry first; the winner takes the prize and material. So far you have won ${stand.arenaSiege ?? 0} times.`}
      </p>
      <ul className="flex flex-col gap-2">
        {ARENA.map(r => {
          const offen = stufe >= r.nr;
          return (
            <li key={r.nr} className="flex items-center gap-3 rounded-xl border border-line p-2">
              <span className="text-3xl" aria-hidden>{["🥉", "🥈", "🥇"][r.nr - 1]}</span>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-bold">{t(r.name, sprache)}</div>
                <div className="text-muted">
                  {de ? "Preis" : "Prize"}: 🪙 {r.preis} + {r.material.map(id => <DingBild key={id} id={id} groesse={20} klein />)}
                </div>
                {!offen && <div className="text-xs text-bad">{de ? `Ab Stufe ${r.nr}` : `From level ${r.nr}`}</div>}
              </div>
              <button className="btn-primary shrink-0" disabled={!offen || taler < r.eintritt} onClick={() => onKampf(r)}>
                ⚔️ {de ? "Antreten" : "Enter"} · 🪙 {r.eintritt}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">{de ? "Tipp: Seltenes Material wie Drachenschuppen gibt es auch in den Verliesen der Regionen." : "Tip: rare material such as dragon scales is also found in the dungeons of the regions."}</p>
      <div className="flex justify-end"><button className="btn-secondary" autoFocus onClick={onSchliessen}>{de ? "Später" : "Later"}</button></div>
    </Fenster>
  );
}
