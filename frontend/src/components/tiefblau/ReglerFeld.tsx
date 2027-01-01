/** WENN–DANN-Regel eines Zweipunktreglers, mit zwei Schwellen zum Verstellen. */
import { prozent, zahl } from "@/lib/tiefblau/anzeige";
import { GERAETE } from "@/lib/tiefblau/geraete";
import type { Geraet } from "@/lib/tiefblau/typen";

export function ReglerFeld({ g, startsMax, gesperrt, onVersuch, onRegeln }: {
  g: Geraet; startsMax: number; gesperrt: boolean; onVersuch: () => void; onRegeln: (ein: number, aus: number) => void;
}) {
  const r = GERAETE[g.art].regler!, temp = r.groesse === "temp";
  const wert = (x: number) => (temp ? `${zahl(x)} °C` : prozent(x, r.groesse === "akku" ? 0 : 1)), groesse = { O2: "Sauerstoff", temp: "Temperatur", akku: "Akku" }[r.groesse];
  const [erst, dann] = r.richtung === "unter" ? ["unter", "über"] : ["über", "unter"];
  const rund = (x: number) => Math.round(x / r.stufe) * r.stufe;
  const ok = (ein: number, aus: number) => [ein, aus].every(x => x >= r.min - 1e-9 && x <= r.max + 1e-9) && (r.richtung === "unter" ? ein <= aus + 1e-9 : ein >= aus - 1e-9);
  const zeile = (art: "ein" | "aus") => {
    const mit = (d: number): [number, number] => (art === "ein" ? [rund(g.ein! + d), g.aus!] : [g.ein!, rund(g.aus! + d)]);
    const knopf = (v: number) => (
      <button type="button" className="chip min-w-9 text-center" disabled={gesperrt || !ok(...mit(v * r.stufe))} onClick={() => onRegeln(...mit(v * r.stufe))}
        aria-label={`${GERAETE[g.art].name}, ${art === "ein" ? "Einschaltpunkt" : "Ausschaltpunkt"} ${v > 0 ? "höher" : "niedriger"}`}>{v > 0 ? "+" : "−"}</button>
    );
    return (
      <p className="flex items-center gap-1.5 flex-wrap text-sm">
        <b>WENN</b> {groesse} {art === "ein" ? erst : dann}
        {knopf(-1)}
        <span className="tabular-nums font-bold min-w-14 text-center">{wert(art === "ein" ? g.ein! : g.aus!)}</span>
        {knopf(1)}
        <span><b>DANN</b> {art === "ein" ? "an" : "aus"}</span>
      </p>
    );
  };
  return (
    <div className="rounded-lg bg-page p-2 flex flex-col gap-2">
      {zeile("ein")}{zeile("aus")}
      {r.verschleiss && <p className="text-xs text-muted">{g.starts} Starts{startsMax ? ` von höchstens ${startsMax}` : ""}</p>}
      {gesperrt && <button type="button" className="chip self-start" onClick={onVersuch}>🔒 Erst zum Versuch, dann einstellen</button>}
    </div>
  );
}
