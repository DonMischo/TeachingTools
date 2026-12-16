"use client";
/**
 * Periodensystem als Szene: die Tabelle aus der Sim Periodensystem (Daten
 * lib/pse/elemente.ts) als SVG. Klickziele sind Elementsymbole. Wer per Klick
 * antwortet, sieht nur die Antwort-Elemente kräftig, die übrigen blass — so
 * ist klar, was antippbar ist.
 */
import { KATEGORIEN, PSE, type PseElement } from "@/lib/pse/elemente";
import { ZIEL_FARBE, type SkizzenZiele } from "@/components/bausteine/geometrie/Skizze";

export type PseAusschnitt = "ganz" | "haupt";

const F = 40, LUECKE = 3;

/** Spalte/Zeile im gewählten Ausschnitt; Hauptgruppen-Tabelle: 8 Spalten, Perioden 1–7 */
function platz(e: PseElement, a: PseAusschnitt): { x: number; y: number } | null {
  if (a === "haupt") {
    if (e.hauptgruppe === null) return null;
    return { x: e.hauptgruppe - 1, y: e.periode - 1 };
  }
  // f-Block (Zeile 9/10) mit einem halben Feld Abstand darunter
  return { x: e.spalte - 1, y: e.zeile >= 9 ? e.zeile - 0.5 : e.zeile - 1 };
}

export function PseSzene({ ausschnitt = "haupt", farben = true, markiert = [], ohneSymbole = false, ziele }: {
  ausschnitt?: PseAusschnitt; farben?: boolean;
  /** vorgegeben hervorgehobene Elemente (z. B. »Was haben diese gemeinsam?«) */
  markiert?: string[];
  /** leere Felder: Lage statt Symbol erkennen */
  ohneSymbole?: boolean;
  ziele?: SkizzenZiele;
}) {
  const felder = PSE.map(e => ({ e, p: platz(e, ausschnitt) })).filter((f): f is { e: PseElement; p: { x: number; y: number } } => !!f.p);
  const spalten = ausschnitt === "haupt" ? 8 : 18;
  const zeilen = ausschnitt === "haupt" ? 7 : 9.5;
  const W = spalten * (F + LUECKE) + 30, H = zeilen * (F + LUECKE) + 24;
  const klickModus = !!ziele?.onKlick && Object.keys(ziele.zustand).length > 0;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Periodensystem">
      {/* Gruppen oben, Perioden links */}
      {Array.from({ length: spalten }, (_, i) => (
        <text key={`g${i}`} x={26 + i * (F + LUECKE) + F / 2} y={14} textAnchor="middle" fontSize={10} fill="var(--text-muted)">
          {ausschnitt === "haupt" ? ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][i] : i + 1}
        </text>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <text key={`p${i}`} x={10} y={22 + i * (F + LUECKE) + F / 2 + 4} textAnchor="middle" fontSize={10} fill="var(--text-muted)">{i + 1}</text>
      ))}
      {felder.map(({ e, p }) => {
        const z = ziele?.zustand[e.symbol];
        const blass = klickModus && !z;
        const rand = (z && ZIEL_FARBE[z]) ?? (markiert.includes(e.symbol) ? "var(--accent)" : "var(--border)");
        const x = 26 + p.x * (F + LUECKE), y = 20 + p.y * (F + LUECKE);
        const klickbar = !!(z && ziele?.onKlick);
        return (
          <g key={e.z} data-ziel={z ? e.symbol : undefined} data-zustand={z}
            role={klickbar ? "button" : undefined} aria-label={klickbar ? `Element ${ohneSymbole ? "" : e.symbol}` : undefined}
            style={{ cursor: klickbar ? "pointer" : undefined }} opacity={blass ? 0.35 : 1}
            onClick={klickbar ? () => ziele!.onKlick!(e.symbol) : undefined}>
            <rect x={x} y={y} width={F} height={F} rx={4}
              fill={farben ? KATEGORIEN[e.kategorie].farbe : "var(--surface)"} fillOpacity={farben ? 0.35 : 1}
              stroke={rand} strokeWidth={z && z !== "waehlbar" ? 3.5 : markiert.includes(e.symbol) ? 3 : 1} />
            {!ohneSymbole && <>
              <text x={x + 3} y={y + 9} fontSize={7.5} fill="var(--text-muted)">{e.z}</text>
              <text x={x + F / 2} y={y + F / 2 + 6} textAnchor="middle" fontSize={15} fontWeight={800} fill="var(--text)">{e.symbol}</text>
            </>}
          </g>
        );
      })}
    </svg>
  );
}

/** Alle Symbole im Ausschnitt (für das Formular) */
export function pseSymbole(a: PseAusschnitt): string[] {
  return PSE.filter(e => platz(e, a)).map(e => e.symbol);
}
