"use client";
/** Drei weiße Salze mit Natronlauge erwärmen: Feuchtes Universalpapier wird nur beim Ammoniumsalz blau. */
import { useState } from "react";
import { css, farbe } from "@/lib/saeuren/indikatoren";
import { SALZE } from "@/lib/saeuren/versuche";
import { Reagenzglas } from "../Glas";
import { Blasen, Buehne, Flamme, Schrift, Schwaden, phase, useVerlauf, type SzeneProps } from "./teile";

const GLAS = ["A", "B", "C"];
const mischen = () => SALZE.map(s => ({ s, z: Math.random() })).sort((a, b) => a.z - b.z).map(x => x.s);

export default function Ammonium({ bereit, onFertig }: SzeneProps) {
  const [salze, setSalze] = useState<typeof SALZE | null>(null);
  const [dran, setDran] = useState<number | null>(null);
  const [geprueft, setGeprueft] = useState<number[]>([]);
  const richtig = salze?.findIndex(s => s.ammonium);
  const dazu = (i: number) => setGeprueft(g => (g.includes(i) ? g : [...g, i]));
  const v = useVerlauf(5, () => {
    if (dran === null) return;
    dazu(dran);
    if (GLAS.every((_, i) => i === dran || geprueft.includes(i))) onFertig(richtig);
  });
  const lege = () => { const neu = salze ?? mischen(); setSalze(neu); return neu; };
  const pruefe = (i: number) => { lege(); setDran(i); v.start(); };
  const alle = () => { const neu = lege(); setGeprueft([0, 1, 2]); setDran(neu.findIndex(s => s.ammonium)); v.ueberspringen(); onFertig(neu.findIndex(s => s.ammonium)); };

  const papier = (i: number) => {
    const k = i === dran && !v.ende ? phase(v.t, 2.2, 4) : geprueft.includes(i) ? 1 : 0;
    return { k, blau: !!salze?.[i].ammonium };
  };
  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Drei Reagenzgläser A, B und C mit weißen Salzen, darüber je ein Streifen Universalpapier">
        {GLAS.map((n, i) => {
          const x = 58 + i * 100, aktiv = i === dran && v.gestartet;
          const lauge = geprueft.includes(i) ? 0.42 : aktiv ? 0.42 * phase(v.t, 0, 1.2) : 0;
          const p = papier(i);
          return (
            <g key={n}>
              <Reagenzglas x={x} y={96} b={44} h={106} fuell={lauge} farbe="#d4eaf6" deckt={0.75}>
                <path d={`M ${x + 6} 192 Q ${x + 14} ${lauge ? 190 : 176} ${x + 22} ${lauge ? 186 : 172} Q ${x + 32} ${lauge ? 190 : 178} ${x + 38} 192 Q ${x + 22} 204 ${x + 6} 192 Z`} fill="#fbfbf8" stroke="#b9bdb4" />
                {aktiv && !v.ende && <Blasen t={v.t} x={x + 22} b={28} unten={190} oben={164} zahl={10} menge={phase(v.t, 1.4, 2.2)} />}
              </Reagenzglas>
              {aktiv && v.t < 1.2 && <path d={`M ${x + 22} ${66 + ((v.t * 130) % 80)} q 5 8 0 11 q -5 -3 0 -11 Z`} fill="#7fc4e8" />}
              {aktiv && !v.ende && v.t > 1.2 && <Flamme t={v.t} x={x + 22} y={230} h={24} />}
              {aktiv && !v.ende && p.blau && <Schwaden t={v.t} x={x + 22} y={104} breite={20} hoehe={44} menge={phase(v.t, 1.8, 2.8)} zahl={8} farbe="#4aa8e8" />}
              <rect x={x + 16} y={38} width={12} height={46} rx={1.5} fill={css(farbe("universal", 6))} stroke="#7a6a20" />
              {p.blau && <rect x={x + 16} y={38 + 46 * (1 - p.k)} width={12} height={46 * p.k} fill={css(farbe("universal", 10.5))} />}
              <Schrift x={x + 22} y={32}>{p.k >= 1 ? (p.blau ? "blau" : "gelb") : "Papier"}</Schrift>
              <Schrift x={x + 22} y={254} farbe="#dfeaf1">{`Glas ${n}`}</Schrift>
            </g>
          );
        })}
      </Buehne>
      <div className="flex flex-wrap items-center gap-2">
        {GLAS.map((n, i) => (
          <button key={n} type="button" className={geprueft.includes(i) ? "btn-secondary" : "btn-primary"} disabled={!bereit || (v.gestartet && !v.ende)} onClick={() => pruefe(i)}>
            Glas {n} prüfen
          </button>
        ))}
        <button type="button" className="btn-secondary" disabled={!bereit} onClick={alle}>Überspringen</button>
        {!bereit && <span className="text-sm text-muted">Gib zuerst deine Vorhersage ab.</span>}
      </div>
      <p role="status" className="text-sm text-muted">
        {geprueft.length ? [...geprueft].sort().map(i => `Glas ${GLAS[i]}: Papier ${salze?.[i].ammonium ? "wird blau" : "bleibt gelb"}.`).join(" ") : "Prüfe alle drei Gläser. Das Papier berührt das Glas nicht."}
      </p>
    </div>
  );
}
