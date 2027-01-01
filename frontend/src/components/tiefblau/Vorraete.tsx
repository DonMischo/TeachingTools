import { zahl } from "@/lib/tiefblau/anzeige";
import { tageEssen } from "@/lib/tiefblau/hinweise";
import { h2Max } from "@/lib/tiefblau/schritt";
import { molmasse } from "@/lib/tiefblau/stoffe";
import type { LagerStoff, Zustand } from "@/lib/tiefblau/typen";
import { ROH, ROHSTOFFE } from "@/lib/tiefblau/werkstatt";

/** Was im Lager liegt. Der Kalk zeigt sich nur, wo er eine Rolle spielt. */
export function Vorraete({ z }: { z: Zustand }) {
  const kg = (s: LagerStoff) => `${zahl(z.lager[s] * molmasse(s), 0)} kg`;
  const tank = h2Max(z), essen = tageEssen(z), kalk = z.geraete.some(g => g.art === "waescher" || g.art === "kalkofen");
  const teile: [string, string, boolean][] = [
    ...(z.bau ? ROH.map(r => [`${ROHSTOFFE[r].icon} ${ROHSTOFFE[r].name}`, `${zahl(z.bau!.roh[r], 0)} kg`, false]) as [string, string, boolean][] : [["🔩 Bauteile", String(z.material), false]] as [string, string, boolean][]),
    ["🍲 Essen", `${kg("Nahrung")} (${zahl(essen, 0)} Tage)`, essen < 2],
    ["💧 Wasser", kg("H2O"), z.lager.H2O * molmasse("H2O") < 30],
    ...(tank ? [["🎈 Wasserstoff", `${zahl(z.wasserstoff * molmasse("H2"))} von ${zahl(tank * molmasse("H2"), 0)} kg`, false]] as [string, string, boolean][] : []),
    ...(kalk ? [["⚪ Löschkalk", kg("CaOH2"), z.lager.CaOH2 * molmasse("CaOH2") < 4], ["🪨 Kalkstein", kg("CaCO3"), false]] as [string, string, boolean][] : []),
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm list-none p-0 m-0" aria-label="Vorräte">
      {teile.map(([n, w, knapp]) => <li key={n} className={knapp ? "font-bold text-bad" : ""}><span className={knapp ? "" : "text-muted"}>{n}</span> <span className="tabular-nums">{w}</span>{knapp && " · knapp"}</li>)}
    </ul>
  );
}
