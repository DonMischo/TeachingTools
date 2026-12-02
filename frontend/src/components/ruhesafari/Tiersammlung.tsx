"use client";
/**
 * Tiersammlung über alle Safaris: je Szene die häufigen und die seltenen
 * Tiere, wie oft sie gesehen wurden, und ihr Steckbrief-Satz. Noch nicht
 * entdeckte Tiere bleiben Schattenrisse ohne Text.
 */
import { useState } from "react";
import { Schublade } from "@/components/sitzung/Schublade";
import { entdeckt, gesehenAnzahl, type SammlungStand } from "@/lib/ruhesafari/sammlung";
import { SZENEN } from "@/lib/ruhesafari/szenen";
import { SELTENHEIT_NAME, SELTENHEIT_ZEICHEN, type Seltenheit, type Szene, type Tier } from "@/lib/ruhesafari/typen";
import type { StilDef } from "./stile/typen";

const GRUPPEN: { seltenheit: Seltenheit; text: string }[] = [
  { seltenheit: "haeufig", text: "zeigen sich in fast jeder ruhigen Stunde" },
  { seltenheit: "ungewoehnlich", text: "brauchen eine längere ruhige Phase" },
  { seltenheit: "selten", text: "kommen nur mit etwas Glück aus dem Versteck" },
  { seltenheit: "episch", text: "zeigen sich fast nie – ein echter Glücksfall" },
];

/** Rahmen je Stufe: nur Tokens, stärker je seltener */
const RAHMEN: Record<Seltenheit, string> = {
  haeufig: "border-line bg-surface",
  ungewoehnlich: "border-accent/30 bg-surface",
  selten: "border-accent/60 bg-accent/5",
  episch: "border-accent border-2 bg-accent/10",
};

function Karte({ szene, tier, anzahl, heute, stil }: { szene: Szene; tier: Tier; anzahl: number; heute: boolean; stil: StilDef }) {
  const da = anzahl > 0;
  return (
    <li className={`relative rounded-2xl border p-3 flex flex-col items-center text-center gap-1 ${RAHMEN[tier.seltenheit]}`}>
      {heute && <span className="absolute top-2 right-2 text-[10px] rounded-full bg-ok/15 text-ok px-1.5 py-0.5">heute</span>}
      <div style={{ filter: da ? undefined : "brightness(0)", opacity: da ? 1 : 0.18 }} aria-hidden>
        <stil.TierBild szene={szene.id} tier={tier.id} groesse={72} />
      </div>
      <div className="font-semibold leading-tight">{da ? tier.name : "???"}</div>
      <div className="text-xs text-muted">{da ? `${anzahl}× gesehen` : "noch nicht entdeckt"}</div>
      {da && <p className="text-xs leading-snug mt-1">{tier.info}</p>}
    </li>
  );
}

export function Tiersammlung({ stand, heute, szeneStart, stil, klasse, onClose, onZuruecksetzen }: {
  stand: SammlungStand;
  /** in der laufenden Safari schon gesehen (tierId) */
  heute: Record<string, number>;
  /** welche Szene zuerst offen ist */
  szeneStart: string;
  stil: StilDef;
  /** »9a«, wenn eine Klasse verknüpft ist */
  klasse?: string | null;
  onClose: () => void;
  onZuruecksetzen: () => void;
}) {
  const [szeneId, setSzeneId] = useState(szeneStart);
  const szene = SZENEN.find(s => s.id === szeneId) ?? SZENEN[0];
  const alle = entdeckt(stand, SZENEN);
  const hier = entdeckt(stand, [szene]);
  return (
    <Schublade titel="📖 Tiersammlung" onClose={onClose}>
      <p className="text-sm text-muted">
        {klasse ? `Klasse ${klasse}` : "Auf diesem Gerät"}: {alle.gesehen} von {alle.gesamt} Tieren entdeckt
        {" · "}{szene.name}: {hier.gesehen} von {hier.gesamt}
      </p>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Szene">
        {SZENEN.map(s => {
          const e = entdeckt(stand, [s]);
          return (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === szene.id} onClick={() => setSzeneId(s.id)}
              className={`chip ${s.id === szene.id ? "chip-on" : ""}`}>
              {s.icon} {s.name} <span className="opacity-70">{e.gesehen}/{e.gesamt}</span>
            </button>
          );
        })}
      </div>
      {GRUPPEN.map(g => {
        const tiere = szene.tiere.filter(t => t.seltenheit === g.seltenheit);
        return (
          <section key={g.seltenheit} className="flex flex-col gap-2" aria-label={SELTENHEIT_NAME[g.seltenheit]}>
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted">
              {SELTENHEIT_ZEICHEN[g.seltenheit]} {SELTENHEIT_NAME[g.seltenheit]} <span className="normal-case font-normal tracking-normal">– {g.text}</span>
            </h3>
            <ul className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(9.5rem, 1fr))" }}>
              {tiere.map(t => (
                <Karte key={t.id} szene={szene} tier={t} stil={stil}
                  anzahl={gesehenAnzahl(stand, szene.id, t.id)} heute={szene.id === szeneStart && !!heute[t.id]} />
              ))}
            </ul>
          </section>
        );
      })}
      <button type="button" className="text-xs text-muted hover:text-bad self-start mt-2"
        onClick={() => { if (window.confirm("Die ganze Tiersammlung löschen? Das lässt sich nicht rückgängig machen.")) onZuruecksetzen(); }}>
        🗑 Sammlung zurücksetzen
      </button>
    </Schublade>
  );
}
