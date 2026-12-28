"use client";
/**
 * Zustand des Titrierstands: was aus der Bürette gelaufen ist, was im Kolben ankommt, was die Lupe zeigt.
 * Gilt für eine Füllung: Zum Neubeginn bekommt das Bauteil einen neuen `key`.
 */
import { useCallback, useMemo, useState } from "react";
import { farbe, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { cH, cOH, pH } from "@/lib/saeuren/loesung";
import { Mischung } from "@/lib/saeuren/mischung";
import { Teilchenwelt } from "@/lib/saeuren/teilchenwelt";
import { BUERETTE, farbtabelle, nach, pHTabelle, TROPFEN, type Paarung } from "@/lib/saeuren/titration";
import { spiegel, START_Y, type Bild } from "./zeichne";

/** Ein Teilchen in der Lupe steht für so viele Millimol: 1 mL aus der Bürette bringt genau eins */
export const EINHEIT = 0.1;
const anteil = (x: Paarung, ml: number) => ml / (x.ml + ml);

function fuelleWelt(x: Paarung, saat: number) {
  const w = new Teilchenwelt(0.42, saat);
  for (let i = 0; i < Math.round((x.vorlage.c * x.ml) / EINHEIT); i++) w.gib(x.vorlage.stoff);
  return w;
}

export function useStand(x: Paarung, ind: IndikatorId) {
  const tabelle = useMemo(() => pHTabelle(x), [x]);
  const farben = useMemo(() => farbtabelle(tabelle, ind), [tabelle, ind]);
  const [ml, setMl] = useState(0);
  const [hahn, setHahnStand] = useState(0);
  const [ruehrt, setRuehrt] = useState(true);
  const [welt] = useState(() => fuelleWelt(x, 7));
  // Alles, was sich je Bild ändert, liegt neben dem Zustand von React.
  const [m] = useState(() => ({ mischung: new Mischung(), tropfen: [] as { y: number; v: number; ml: number }[], ml: 0, gelandet: 0, dreh: 0, rest: 0, einheiten: 0 }));

  const setHahn = useCallback((h: number) => setHahnStand(m.ml >= BUERETTE ? 0 : Math.max(0, Math.min(1, h))), [m]);

  /** Sofort `menge` mL ablassen; im Kolben kommt sie als Tropfen an. */
  const gib = useCallback((menge: number) => {
    const alt = m.ml, neuMl = Math.min(BUERETTE, Math.round((alt + menge) * 1000) / 1000);
    if (neuMl === alt) return;
    m.ml = neuMl;
    m.tropfen.push({ y: START_Y, v: 40, ml: neuMl });
    // Eine Einheit im Bild fällt, sobald die Zugabe sie voll macht
    const soll = Math.floor((neuMl * x.mass.c) / EINHEIT + 1e-9);
    for (; m.einheiten < soll; m.einheiten++) welt.gib(x.mass.stoff, [0.5, 0.05]);
    setMl(neuMl);
  }, [m, welt, x]);

  const schritt = useCallback((dt: number) => {
    if (hahn > 0) {
      const rate = 0.04 + 2.6 * hahn ** 2.2; // mL je Sekunde
      m.rest += rate * dt;
      const portion = rate > 0.9 ? rate * dt : TROPFEN;
      if (m.rest >= portion) {
        const n = rate > 0.9 ? m.rest : Math.floor(m.rest / TROPFEN) * TROPFEN;
        m.rest -= n; gib(n);
      }
      if (m.ml >= BUERETTE) setHahnStand(0);
    }
    const boden = spiegel(x.ml + m.gelandet);
    for (const t of m.tropfen) { t.v += 900 * dt; t.y += t.v * dt; }
    while (m.tropfen.length && m.tropfen[0].y >= boden) {
      m.gelandet = m.tropfen.shift()!.ml;
      m.mischung.tropfen(anteil(x, m.gelandet));
    }
    if (ruehrt) m.dreh += dt * 13;
    m.mischung.schritt(dt, ruehrt ? 1 : 0);
    const t = nach(x, m.ml), ph = pH(t);
    welt.gleicheAn(Math.floor((cH(ph) * t.ml) / EINHEIT + 0.7), Math.floor((cOH(ph) * t.ml) / EINHEIT + 0.7));
  }, [gib, hahn, m, ruehrt, welt, x]);

  const bild = useCallback((): Bild => ({
    ml: m.ml, hahn, volumen: x.ml + m.gelandet, tropfen: m.tropfen, strahl: hahn > 0 && 0.04 + 2.6 * hahn ** 2.2 > 0.9,
    mischung: m.mischung, farben, dreh: m.dreh, ruehrt, mittel: farbe(ind, tabelle[Math.round(anteil(x, m.gelandet) * (tabelle.length - 1))]),
  }), [farben, hahn, ind, m, ruehrt, tabelle, x]);

  const lauge = nach(x, ml);
  return { ml, ph: pH(lauge), lauge, hahn, setHahn, ruehrt, setRuehrt, gib, schritt, bild, welt };
}
export type Stand = ReturnType<typeof useStand>;
