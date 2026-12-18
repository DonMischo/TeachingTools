"use client";
/** Die Auflösung: Alle sehen dieselbe Kette Schritt für Schritt wachsen; die Lehrkraft steuert und sieht die Namen. */
import { kanalVon } from "@/lib/stillepost/kanaele";
import type { StillepostLive, Zustand } from "@/lib/stillepost/live";
import { Anzeige, KanalMarke, farbe } from "./stil";

export function Aufloesung({ z, live }: { z: Zustand; live: StillepostLive }) {
  const lehrkraft = z.rolle === "lehrkraft";
  const kette = z.kette ?? 0, schritt = z.schritt ?? 0, laenge = z.laenge ?? 1, ketten = z.ketten ?? 1;
  const eintraege = z.eintraege ?? [];
  const ende = schritt >= laenge - 1;
  const benutzt = [...new Set(eintraege.slice(0, schritt + 1).map(e => e.kanal).filter(k => k !== "start"))];

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-4 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-black">Kette {kette + 1} von {ketten}</h2>
        <span className="text-sm text-muted">Schritt {schritt + 1} von {laenge}</span>
        {lehrkraft ? (
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" disabled={kette === 0} onClick={() => live.zeige(kette - 1, 0)}>◀ Kette</button>
            <button type="button" className="btn-secondary" disabled={schritt === 0} onClick={() => live.zeige(kette, schritt - 1)}>◀ Schritt</button>
            <button type="button" className="btn-primary" disabled={ende} onClick={() => live.zeige(kette, schritt + 1)}>Schritt ▶</button>
            <button type="button" className="btn-secondary" disabled={kette >= ketten - 1} onClick={() => live.zeige(kette + 1, 0)}>nächste Kette ▶</button>
          </div>
        ) : (
          <p className="ml-auto text-sm text-muted">Die Lehrkraft zeigt dir die Kette Schritt für Schritt.</p>
        )}
      </section>

      <ol className="flex flex-col" aria-label="Die Kette">
        {eintraege.map((e, i) => {
          const k = e.kanal === "start" ? null : kanalVon(e.kanal);
          const akzent = k?.akzent ?? "#94a3b8";
          const verdeckt = i > schritt;
          return (
            <li key={i} className="flex flex-col">
              {i > 0 && <div className="sp3-leitung" style={farbe(akzent)} aria-hidden="true" />}
              <article className={`card sp3-kanal p-4 flex flex-col gap-2 ${verdeckt ? "opacity-50" : ""}`} style={farbe(akzent)}>
                <div className="flex flex-wrap items-center gap-2">
                  <KanalMarke id={e.kanal} />
                  {verdeckt && <span className="chip chip-on text-xs">noch verdeckt</span>}
                  {i === 0 && <span className="text-xs font-bold text-muted">Original</span>}
                  {i > 0 && i === laenge - 1 && ende && <span className="text-xs font-bold text-muted">Endfassung</span>}
                  {e.durchgereicht && <span className="text-xs font-bold text-warn">↪ nichts abgeschickt, unverändert weitergereicht</span>}
                  {lehrkraft && e.von && <span className="text-xs text-muted">von {e.von}</span>}
                  {lehrkraft && !e.entfernt && (
                    <button type="button" className="btn-secondary ml-auto" onClick={() => live.entfernen(kette, i)}>🧹 entfernen</button>
                  )}
                </div>
                <Anzeige art={e.art} inhalt={e.inhalt} entfernt={e.entfernt} />
              </article>
            </li>
          );
        })}
      </ol>

      {ende && laenge > 1 && (
        <section className="card p-5 flex flex-col gap-2">
          <h2 className="text-lg font-black">Was ging hier verloren?</h2>
          <p className="text-sm text-muted">Vergleiche das Original mit der Endfassung. Welche Wörter fehlen? Welcher Kanal war schuld?</p>
          <ul className="flex flex-col gap-1 text-sm">
            {benutzt.map(id => {
              const k = kanalVon(id);
              return k ? <li key={id}><b>{k.icon} {k.name}:</b> {k.kann}</li> : null;
            })}
          </ul>
        </section>
      )}

      {lehrkraft && (
        <div>
          <button type="button" className="btn-secondary" onClick={live.neu}>🔁 Noch eine Runde</button>
        </div>
      )}
    </div>
  );
}
