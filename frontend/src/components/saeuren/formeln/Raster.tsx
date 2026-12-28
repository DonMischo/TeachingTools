"use client";
/** Alle Paare aus Lauge und Säure: Gelöste Felder zeigen die Formel des Salzes. */
import { BASEN, gibtEs, neutralisation, SAEUREN, type BaseF, type SaeureF } from "@/lib/saeuren/formeln";

export const PAARE = BASEN.flatMap(b => SAEUREN.filter(s => gibtEs(s, b)).map(s => ({ s, b, key: `${b.id}+${s.id}` })));

export function Raster({ geloest, onWahl }: { geloest: string[]; onWahl: (s: SaeureF, b: BaseF) => void }) {
  return (
    <div className="card p-4 flex flex-col gap-2">
      <h3 className="font-bold">Salze gesammelt: {PAARE.filter(p => geloest.includes(p.key)).length} von {PAARE.length}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-separate border-spacing-1">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Lauge und Säure</span></th>
              {SAEUREN.map(s => <th key={s.id} scope="col" className="font-bold text-muted px-1">{s.formel}</th>)}
            </tr>
          </thead>
          <tbody>
            {BASEN.map(b => (
              <tr key={b.id}>
                <th scope="row" className="font-bold text-muted text-left whitespace-nowrap">{b.formel}</th>
                {SAEUREN.map(s => {
                  const fertig = geloest.includes(`${b.id}+${s.id}`), n = neutralisation(s, b);
                  return (
                    <td key={s.id} className="text-center">
                      {gibtEs(s, b) ? (
                        <button type="button" onClick={() => onWahl(s, b)} aria-label={`${b.name} und ${s.name}${fertig ? `: ${n.formel}, gelöst` : ", offen"}`}
                          className={`w-full min-w-18 rounded-md border px-1 py-1.5 font-bold ${fertig ? "border-ok/40 bg-ok/10" : "border-line text-muted hover:bg-surface-hover"}`}>
                          {fertig ? n.formel : "?"}
                        </button>
                      ) : <span className="text-muted" title="Dieses Salz gibt es in Wasser nicht">✕</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
