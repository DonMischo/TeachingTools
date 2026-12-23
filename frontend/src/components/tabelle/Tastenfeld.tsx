"use client";
/** Chips zum Bauen: Funktionen, Ziffern und Zeichen. Jede Taste meldet sich wie ein Tastendruck. */
import { darf, uebernimm } from "@/lib/tabelle/eingabe";
import { FUNKTIONEN, type Funktion, type Teil, type TeilArt } from "@/lib/tabelle/formel";
import type { Arbeit } from "./Formelzeile";

const ZIFFERN = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ","];
const ZEICHEN = ["+", "-", "*", "/", "(", ")", ";", ":", "$", "<", ">", "="];
const NAMEN: Record<string, string> = {
  "+": "plus", "-": "minus", "*": "mal", "/": "geteilt durch", "(": "Klammer auf", ")": "Klammer zu", ";": "Strichpunkt",
  ":": "Bereich (Doppelpunkt)", "$": "Anker", "<": "kleiner", ">": "größer", "=": "gleich", ",": "Komma",
  Backspace: "Löschen", ArrowLeft: "Marke nach links", ArrowRight: "Marke nach rechts", "±": "Vorzeichen",
};
const ARTEN: Record<string, TeilArt> = {
  "+": "rechen", "-": "rechen", "*": "rechen", "/": "rechen", "(": "auf", ")": "zu", ";": "trenner",
  "<": "vergleich", ">": "vergleich", "=": "vergleich",
};

const FUNKTIONS_HILFE: [Funktion, string][] = [
  ["SUMME", "zählt zusammen"],
  ["MITTELWERT", "Durchschnitt, leere Zellen zählen nicht mit"],
  ["MIN", "kleinste Zahl"],
  ["MAX", "größte Zahl"],
  ["ANZAHL", "wie viele Zahlen es sind"],
  ["WENN", "(Bedingung; dann; sonst)"],
];

/** Passt die Taste an die Einfügemarke? Unpassende sind blass, bleiben aber antippbar (dann kommt die Meldung). */
function passt(arbeit: Arbeit, taste: string): boolean {
  if (!arbeit.formel) return true;
  const e = arbeit.eingabe.puffer ? uebernimm(arbeit.eingabe) : arbeit.eingabe;
  const links = e.teile[e.marke - 1];
  if (/^[0-9,]$/.test(taste)) return !!arbeit.eingabe.puffer || links?.art === "zahl" || darf(e, { art: "zahl", text: "1" });
  if (taste === ":") return links?.art === "bezug";
  if (taste === "$") return links?.art === "bezug" || links?.art === "bereich";
  if (taste === "=" && (links?.text === "<" || links?.text === ">")) return true;
  const art = ARTEN[taste];
  return !art || darf(e, { art, text: taste } as Teil);
}

export default function Tastenfeld({ arbeit, onTaste, onFunktion }: {
  arbeit: Arbeit | null; onTaste: (taste: string) => void; onFunktion: (teil: Teil) => void;
}) {
  const formel = !!arbeit?.formel;
  // Der Fokus bleibt im Gitter
  const halt = {
    onPointerDown: (e: { preventDefault: () => void }) => e.preventDefault(),
    onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
  const taste = (t: string, text = t, breit = "") => {
    const ok = !arbeit || passt(arbeit, t);
    return (
      <button key={t} type="button" {...halt} aria-label={NAMEN[t]} aria-disabled={!ok || undefined} onClick={() => onTaste(t === "$" ? "F4" : t)}
        className={`btn-secondary min-h-10 min-w-10 px-2 text-base font-bold ${ok ? "" : "opacity-40"} ${breit}`}>{text}</button>
    );
  };

  return (
    <div className="card flex flex-col gap-2 p-2">
      {formel && (
        <div className="flex flex-wrap gap-1.5">
          {FUNKTIONEN.map(f => {
            const teil: Teil = { art: "funktion", text: `${f}(` };
            const ok = darf(arbeit!.eingabe.puffer ? uebernimm(arbeit!.eingabe) : arbeit!.eingabe, teil);
            return (
              <button key={f} type="button" {...halt} aria-disabled={!ok || undefined} onClick={() => onFunktion(teil)}
                className={`chip min-h-10 font-black ${ok ? "" : "opacity-40"}`}>{f}</button>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {ZIFFERN.map(t => taste(t))}
        {!formel && taste("±")}
        {taste("Backspace", "⌫", formel ? "" : "col-span-3")}
      </div>
      {formel ? (
        <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-4">
          {ZEICHEN.map(t => taste(t))}
          {taste("ArrowLeft", "◀")}
          {taste("ArrowRight", "▶")}
        </div>
      ) : (
        <button type="button" {...halt} className="btn-primary min-h-12 text-lg" onClick={() => onTaste("=")}>= Formel</button>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer font-bold">Was können die Funktionen?</summary>
        <ul className="mt-1 text-muted">
          {FUNKTIONS_HILFE.map(([f, t]) => <li key={f}><b>{f}</b> {t}</li>)}
        </ul>
      </details>
    </div>
  );
}
