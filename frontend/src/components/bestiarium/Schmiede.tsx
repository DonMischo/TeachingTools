"use client";
/**
 * Die Schmiede: Aus Material (und dem schwächeren Vorgänger) entsteht Ausrüstung. Das gewöhnliche Material kauft man beim
 * Hausierer; Mondsilber, Drachenschuppen und andere seltene Stoffe liegen nur in Verliesen, Spaß-Verliesen und als Preis in der Arena.
 */
import { t, type Sprache } from "@/lib/bestiarium/daten";
import { DINGE, REZEPTE, rezeptFehlt, rezeptSchonGefertigt, schmieden, type Rezept } from "@/lib/bestiarium/gegenstaende";
import type { Stand } from "@/lib/bestiarium/stand";
import { brauchtStoff, reisestoffFuer, stoffQuelleText } from "@/lib/bestiarium/zugang";
import { Fenster } from "./Begegnung";
import { DingBild, Zeile } from "./Tasche";

export function Schmiede({ name, stand, sprache, setStand, onSchliessen, rezepte = REZEPTE, kopf, fuss, symbol = "⚒️", tat = { de: "Schmieden", en: "Forge" } }: {
  name: string; stand: Stand; sprache: Sprache; setStand(f: (s: Stand) => Stand): void; onSchliessen(): void;
  /** welche Rezepte angeboten werden (Schmiede: Ausrüstung, Fallensteller: Köder) */
  rezepte?: Rezept[]; kopf?: { de: string; en: string }; fuss?: { de: string; en: string }; symbol?: string; tat?: { de: string; en: string };
}) {
  const de = sprache === "de";
  const hat = (id: string) => stand.tasche.filter(x => x === id).length;
  return (
    <Fenster titel={name} onSchliessen={onSchliessen}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-bold">{symbol} {name}</h2>
        <span className="rounded-xl border border-line px-2 py-0.5 text-sm font-semibold">🪙 {stand.taler ?? 0}</span>
      </div>
      <p className="text-sm text-muted">
        {kopf ? (de ? kopf.de : kopf.en) : de ? "Bring Material und Taler, ich mache Ausrüstung daraus. Die starken Stücke brauchen das schwächere als Grundlage und seltenen Stoff aus den Verliesen."
          : "Bring material and talers and I will turn them into gear. The strong pieces need the weaker one as a base and rare stuff from the dungeons."}
      </p>
      <ul className="flex max-h-[52vh] flex-col gap-2 overflow-y-auto pr-1">
        {rezepte.map(r => {
          const fehlt = rezeptFehlt(stand, r);
          // Reisebedarf: Fehlt der besondere Stoff, steht darunter, wo es ihn gibt
          const rs = reisestoffFuer(r.ergebnis);
          const unten = rs && brauchtStoff(stand, rs) ? <div className="mt-0.5 text-xs text-muted">📍 {DINGE[rs.stoff]?.icon} {stoffQuelleText(rs, sprache)}</div> : undefined;
          return (
            <Zeile key={r.id} id={r.ergebnis} sprache={sprache} anzahl={hat(r.ergebnis) || undefined} unten={unten} rechts={
              <div className="flex flex-col items-end gap-1">
                <div className="flex flex-wrap justify-end gap-x-2 text-xs">
                  {Object.entries(r.zutaten).map(([id, n]) => (
                    <span key={id} className={hat(id) >= n ? "text-ok" : "text-bad"} title={t(DINGE[id]?.name, sprache)}>
                      <DingBild id={id} groesse={18} klein /> {Math.min(hat(id), n)}/{n}
                    </span>
                  ))}
                </div>
                <button className="btn-primary shrink-0 px-2 py-1 text-sm" disabled={fehlt.length > 0} onClick={() => setStand(s => schmieden(s, r.id))}>
                  {rezeptSchonGefertigt(stand, r) ? `✓ ${de ? "schon gefertigt" : "already made"}` : `${symbol} ${de ? tat.de : tat.en} · 🪙 ${r.taler}`}
                </button>
              </div>
            } />
          );
        })}
      </ul>
      <p className="text-xs text-muted">{fuss ? (de ? fuss.de : fuss.en) : de ? "Eisen, Leder und Holz gibt es beim Hausierer. Seltenes Material: Verliese, Spaß-Verliese und die Arena." : "Iron, leather and wood come from the peddler. Rare material: dungeons, fun dungeons and the arena."}</p>
      <div className="flex justify-end"><button className="btn-secondary" autoFocus onClick={onSchliessen}>{de ? "Fertig" : "Done"}</button></div>
    </Fenster>
  );
}
