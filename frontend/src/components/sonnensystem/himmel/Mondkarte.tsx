"use client";
/** Die Vorderseite des Mondes: Ziele ansehen oder selbst suchen. */
import { useState, type MouseEvent } from "react";
import { phase } from "@/lib/sonnensystem/himmel";
import { KARTEN_AUFGABE } from "@/lib/sonnensystem/himmelsaufgaben";
import { MONDZIELE, aufDerScheibe, beschienen, type Mondziel } from "@/lib/sonnensystem/mondkunde";
import { Knopfgruppe } from "../Bedienung";
import { Mondscheibe } from "./Mondbild";
import { Kasten, Regler } from "./Teile";

const R = 100, FELD = 216;
const SUCHE = ["tycho", "ruhe", "kopernikus", "krisen", "apollo11"].map(id => MONDZIELE.find(z => z.id === id)!);
const FARBE: Record<Mondziel["art"], string> = { meer: "#7dd3fc", krater: "#fcd34d", landung: "#fb7185" };

/** In welche Richtung daneben, in Worten. */
function daneben(dx: number, dy: number): string {
  const worte = [dx < -0.08 ? "links" : dx > 0.08 ? "rechts" : "", dy < -0.08 ? "unten" : dy > 0.08 ? "oben" : ""];
  return `Noch nicht: du bist zu weit ${worte.filter(Boolean).join(" ")}.`;
}

export function Mondkarte({ geloest, onGeloest }: { geloest: readonly string[]; onGeloest: (id: string) => void }) {
  const [art, setArt] = useState<"ansehen" | "suchen">("ansehen");
  const [winkel, setWinkel] = useState(180);
  const [gewaehlt, setGewaehlt] = useState<Mondziel | null>(null);
  const [gefunden, setGefunden] = useState(0);
  const [meldung, setMeldung] = useState("");
  const suchen = art === "suchen";
  const ziel = suchen ? SUCHE[gefunden] : undefined;
  const sichtbar = suchen ? SUCHE.slice(0, gefunden) : MONDZIELE;

  const klick = (e: MouseEvent<SVGSVGElement>) => {
    const feld = e.currentTarget.getBoundingClientRect();
    if (!ziel || !feld.width) return;
    const x = (((e.clientX - feld.left) / feld.width - 0.5) * FELD) / R;
    const y = -(((e.clientY - feld.top) / feld.height - 0.5) * FELD) / R;
    if (Math.hypot(x, y) > 1.08) return;
    const p = aufDerScheibe(ziel.breite, ziel.laenge);
    if (Math.hypot(x - p.x, y - p.y) > (ziel.art === "meer" ? 0.2 : 0.13)) return setMeldung(daneben(x - p.x, y - p.y));
    setMeldung(`Richtig: ${ziel.name}!`);
    setGefunden(gefunden + 1);
    if (gefunden + 1 === SUCHE.length) onGeloest(KARTEN_AUFGABE.id);
  };

  return (
    <Kasten titel="Mondkarte">
      <Knopfgruppe
        werte={[{ wert: "ansehen", name: "Ansehen" }, { wert: "suchen", name: "Suchen" }]} aktiv={art}
        onWahl={a => { setArt(a); setMeldung(""); if (a === "suchen") setWinkel(180); }}
      />
      <div className="mt-2 flex flex-wrap items-start gap-3">
        <div className="flex-[2_1_18rem] min-w-0">
          <svg
            viewBox={`${-FELD / 2} ${-FELD / 2} ${FELD} ${FELD}`} onClick={klick} role="group" aria-label="Karte des Mondes"
            className={`block w-full max-w-[max(18rem,min(36rem,62dvh))] aspect-square mx-auto ${ziel ? "cursor-crosshair" : ""}`}
          >
            <circle r={104} fill="#e2e8f0" opacity={0.06} />
            <Mondscheibe winkel={winkel} r={R} />
            {sichtbar.map(z => {
              const p = aufDerScheibe(z.breite, z.laenge), x = p.x * R, y = -p.y * R;
              return (
                <g
                  key={z.id} transform={`translate(${x} ${y})`} className={suchen ? undefined : "cursor-pointer"}
                  {...(!suchen && {
                    role: "button", tabIndex: 0, "aria-label": z.name, "aria-pressed": gewaehlt?.id === z.id,
                    onClick: () => setGewaehlt(z),
                    onKeyDown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setGewaehlt(z); } },
                  })}
                >
                  <circle r={8} fill="transparent" />
                  <circle r={gewaehlt?.id === z.id && !suchen ? 5 : 3} fill="none" stroke={FARBE[z.art]} strokeWidth={1.2} />
                  <circle r={1} fill={FARBE[z.art]} />
                  {/* Rechts liegen die Ziele eng beieinander: Schriften nach oben, die am Rand nach innen. */}
                  <text
                    x={z.id === "krisen" ? 8 : 0} y={["ruhe", "krisen", "heiterkeit"].includes(z.id) ? -6 : 11} textAnchor={z.id === "krisen" ? "end" : "middle"} fontSize={6.5} fontWeight={700} fill="#fff"
                    stroke="#020617" strokeWidth={2} paintOrder="stroke"
                  >{z.art === "landung" ? "Apollo 11" : z.name}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="flex-[1_1_14rem] min-w-0 flex flex-col gap-2 text-sm text-slate-300">
          {!suchen ? (
            <>
              <Regler name="Phase" kennung="karte-phase" wert={winkel} min={0} max={360} anzeige={phase(winkel).name} onWert={setWinkel} />
              {gewaehlt ? (
                <div className="rounded-xl bg-white/5 p-3">
                  <b className="text-slate-100">{gewaehlt.name}</b>
                  <p className="mt-1">{gewaehlt.text}</p>
                  <p className="mt-1 text-amber-300">
                    {beschienen(gewaehlt.laenge, winkel) ? "☀️ Gerade scheint dort die Sonne." : "🌑 Gerade ist dort Nacht."}
                  </p>
                </div>
              ) : <p>Tippe auf eine Markierung.</p>}
            </>
          ) : (
            <>
              {ziel ? (
                <p className="text-base font-black text-slate-100">Finde: {ziel.name} <span className="text-xs text-slate-400">({gefunden + 1} von {SUCHE.length})</span></p>
              ) : (
                <p className="rounded-lg bg-emerald-400/10 border border-emerald-400/30 px-3 py-2 text-emerald-50">✓ Geschafft: du hast alle fünf Ziele gefunden.</p>
              )}
              <p role="status" className="text-amber-200">{meldung}</p>
              {geloest.includes(KARTEN_AUFGABE.id) && ziel && <p className="text-emerald-300">✓ Diese Aufgabe hast du schon gelöst.</p>}
            </>
          )}
          <ul className="text-xs text-slate-400">
            <li><b className="text-slate-200">Dunkle Flächen:</b> Meere (erstarrte Lava)</li>
            <li><b className="text-slate-200">Helle Flächen:</b> Hochländer</li>
            <li><b className="text-slate-200">Runde Ringe:</b> Krater von Einschlägen</li>
          </ul>
        </div>
      </div>
    </Kasten>
  );
}
