"use client";
/** Das Gitter: Spaltenköpfe, Zeilennummern, Zellen und das Ausfüllkästchen. */
import type { PointerEvent, ReactNode } from "react";
import { adresse, leseBezug, type Adresse } from "@/lib/tabelle/adresse";
import { istFormel } from "@/lib/tabelle/formel";
import { KOPF, NUMMER, ZEILE, kasten } from "@/lib/tabelle/masse";
import { istFehler, leseInhalt, zeige, type Blatt, type Format, type Werte } from "@/lib/tabelle/rechnen";

export type Marke = "offen" | "richtig" | "nochnicht";

const CSS = `
@keyframes tabelle-kreis { 50% { box-shadow: inset 0 0 0 3px var(--red); } }
.tabelle-kreis { animation: tabelle-kreis 1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .tabelle-kreis { animation: none; } }
`;

export default function Gitter({ blatt, werte, breiten, zeilen, format, wahl, gesperrt, markiert, nummern, jetzt, kreisZellen, ziele, kaestchen, entwurf, children }: {
  blatt: Blatt; werte: Werte; breiten: number[]; zeilen: number;
  format: Readonly<Record<Adresse, Format>>;
  wahl: Adresse; gesperrt: ReadonlySet<Adresse>;
  markiert?: ReadonlyMap<Adresse, Marke>;
  /** Zellen der Welle mit ihrer Stufe (nur bis zur gezeigten Stufe). */
  nummern: ReadonlyMap<Adresse, number>;
  jetzt: ReadonlySet<Adresse>;
  kreisZellen: ReadonlySet<Adresse>;
  /** Vorschau beim Füllen. */
  ziele: ReadonlySet<Adresse>;
  kaestchen: null | ((e: PointerEvent<HTMLButtonElement>) => void);
  /** Was gerade in die gewählte Zelle getippt wird. */
  entwurf?: string | null;
  children: ReactNode;
}) {
  const summe = breiten.reduce((s, w) => s + w, 0);
  const gewaehlt = leseBezug(wahl)!;
  const ecke = kasten(wahl, wahl, breiten);
  const kopf = (an: boolean) =>
    `flex items-center justify-center text-xs font-bold border border-line ${an ? "bg-accent/15 text-accent" : "bg-surface text-muted"}`;

  const zelle = (a: Adresse, breite: number) => {
    const inhalt = blatt[a] ?? "";
    const wert = werte[a];
    const beschriftung = inhalt !== "" && !istFormel(inhalt) && typeof leseInhalt(inhalt) === "string";
    const text = zeige(wert, format[a]);
    const label = inhalt === "" ? "leer"
      : beschriftung ? `${inhalt}, Beschriftung`
      : istFormel(inhalt) ? `${text}, Formel ${inhalt}` : text;
    const marke = markiert?.get(a);
    const nummer = nummern.get(a);
    const rahmen = kreisZellen.has(a) ? "border-2 border-bad tabelle-kreis"
      : a === wahl ? "border-2 border-accent"
      : ziele.has(a) ? "border-2 border-dashed border-accent"
      : marke === "richtig" ? "border-2 border-ok"
      : marke === "nochnicht" ? "border-2 border-warn"
      : marke === "offen" ? "border-2 border-dashed border-accent"
      : "border border-line";
    return (
      <div key={a} role="gridcell" data-adresse={a} tabIndex={a === wahl ? 0 : -1}
        aria-selected={a === wahl} aria-readonly={gesperrt.has(a) || undefined} aria-label={`${a}: ${label}`}
        style={{ width: breite, height: ZEILE }}
        className={`relative flex items-center px-1.5 text-[13px] outline-none transition-transform motion-reduce:transition-none ${rahmen} ${jetzt.has(a) ? "bg-accent/15 ring-2 ring-accent scale-105 z-10" : ""}`}>
        {a === wahl && entwurf != null ? (
          <span title={entwurf} className="w-full truncate text-accent">{entwurf}</span>
        ) : (
          <span title={text}
            className={`w-full truncate ${typeof wert === "number" ? "text-right tabular-nums" : ""} ${beschriftung ? "text-muted" : ""} ${istFehler(wert) ? "text-bad font-bold text-center text-[11px]" : ""}`}>
            {text || (marke && inhalt === "" ? <span aria-hidden className="block text-center text-muted opacity-50">?</span> : "")}
          </span>
        )}
        {nummer !== undefined && nummer > 0 && (
          <span aria-hidden className="absolute -left-px -top-px rounded-br bg-accent px-1 text-[9px] font-black leading-3 text-accent-fg">{nummer}</span>
        )}
        {(marke === "richtig" || marke === "nochnicht") && (
          <span aria-hidden className="absolute right-0.5 -top-0.5 text-[10px]">{marke === "richtig" ? "✔" : "✋"}</span>
        )}
      </div>
    );
  };

  return (
    <div className="relative select-none" style={{ width: NUMMER + summe, marginRight: 16, marginBottom: 16 }}>
      <style>{CSS}</style>
      <div role="grid" aria-label="Tabelle">
        <div role="row" className="flex" style={{ height: KOPF }}>
          <div role="columnheader" aria-label="Zeile" className={kopf(false)} style={{ width: NUMMER }} />
          {breiten.map((w, s) => (
            <div key={s} role="columnheader" className={kopf(s === gewaehlt.spalte)} style={{ width: w }}>
              {adresse(s, 0).slice(0, -1)}
            </div>
          ))}
        </div>
        {Array.from({ length: zeilen }, (_, z) => (
          <div key={z} role="row" className="flex">
            <div role="rowheader" className={kopf(z === gewaehlt.zeile)} style={{ width: NUMMER, height: ZEILE }}>{z + 1}</div>
            {breiten.map((w, s) => zelle(adresse(s, z), w))}
          </div>
        ))}
      </div>
      {children}
      {kaestchen && (
        <button type="button" aria-label="Ausfüllkästchen" tabIndex={-1} onPointerDown={kaestchen}
          className="absolute z-20 flex h-8 w-8 cursor-crosshair items-center justify-center"
          style={{ left: NUMMER + ecke.x + ecke.breite - 16, top: KOPF + ecke.y + ecke.hoehe - 16, touchAction: "none" }}>
          <span className="block h-3 w-3 border border-surface bg-accent" />
        </button>
      )}
    </div>
  );
}
