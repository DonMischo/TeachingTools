/**
 * Das Minenfeld: reine Rechnung, ohne React.
 *
 * Die Minen liegen erst nach dem ersten Aufdecken (das erste Feld und seine
 * Nachbarn bleiben frei, wenn Platz ist). Aufdecken einer Mine heißt
 * Explosion — das Spiel beginnt von vorn. Eine Mine wird nur durch eine
 * richtig beantwortete Frage entschärft; wer alle entschärft, gewinnt.
 */

export interface Zelle {
  mine: boolean;
  /** Minen ringsum (entschärfte zählen mit — sie liegen ja noch da) */
  zahl: number;
  offen: boolean;
  markiert: boolean;
  entschaerft: boolean;
}

export interface Feld {
  breite: number;
  hoehe: number;
  minen: number;
  gelegt: boolean;
  zellen: Zelle[];
}

const leereZelle = (): Zelle => ({ mine: false, zahl: 0, offen: false, markiert: false, entschaerft: false });

export function neuesFeld(breite: number, hoehe: number, minen: number): Feld {
  return {
    breite, hoehe,
    minen: Math.max(1, Math.min(minen, breite * hoehe - 1)),
    gelegt: false,
    zellen: Array.from({ length: breite * hoehe }, leereZelle),
  };
}

export function nachbarn(f: Pick<Feld, "breite" | "hoehe">, i: number): number[] {
  const x = i % f.breite;
  const y = Math.floor(i / f.breite);
  const r: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < f.breite && ny < f.hoehe) r.push(ny * f.breite + nx);
    }
  }
  return r;
}

/** Minen verteilen, `start` (und wenn möglich seine Nachbarn) bleibt frei; `null` spart nichts aus. */
export function legeMinen(f: Feld, start: number | null, zufall: () => number = Math.random): Feld {
  const frei = new Set<number>();
  if (start !== null) {
    frei.add(start);
    if (f.breite * f.hoehe - 9 >= f.minen) for (const n of nachbarn(f, start)) frei.add(n);
  }
  const kandidaten = f.zellen.map((_, i) => i).filter(i => !frei.has(i));
  for (let i = kandidaten.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [kandidaten[i], kandidaten[j]] = [kandidaten[j], kandidaten[i]];
  }
  const minen = new Set(kandidaten.slice(0, f.minen));
  const zellen = f.zellen.map((z, i) => ({ ...z, mine: minen.has(i) }));
  for (let i = 0; i < zellen.length; i++) zellen[i].zahl = nachbarn(f, i).filter(n => zellen[n].mine).length;
  return { ...f, gelegt: true, zellen };
}

export type Ergebnis = "weiter" | "explodiert" | "nichts";

/**
 * Feld aufdecken; Nullen decken ihre Nachbarn mit auf. Markierte und
 * entschärfte Felder bleiben zu. Beim ersten Aufdecken werden die Minen gelegt.
 */
export function aufdecken(f: Feld, i: number, zufall: () => number = Math.random): { feld: Feld; ergebnis: Ergebnis } {
  let feld = f.gelegt ? f : legeMinen(f, i, zufall);
  const z = feld.zellen[i];
  if (!z || z.offen || z.markiert || z.entschaerft) return { feld, ergebnis: "nichts" };
  if (z.mine) {
    const zellen = feld.zellen.map((c, k) => (k === i ? { ...c, offen: true } : c));
    return { feld: { ...feld, zellen }, ergebnis: "explodiert" };
  }
  const zellen = feld.zellen.map(c => ({ ...c }));
  const stapel = [i];
  while (stapel.length) {
    const k = stapel.pop()!;
    const c = zellen[k];
    if (c.offen || c.mine || c.entschaerft) continue;
    c.offen = true;
    c.markiert = false;
    if (c.zahl === 0) for (const n of nachbarn(feld, k)) if (!zellen[n].offen) stapel.push(n);
  }
  feld = { ...feld, zellen };
  return { feld, ergebnis: "weiter" };
}

export function markieren(f: Feld, i: number): Feld {
  const z = f.zellen[i];
  if (!z || z.offen || z.entschaerft) return f;
  return { ...f, zellen: f.zellen.map((c, k) => (k === i ? { ...c, markiert: !c.markiert } : c)) };
}

/** Kann man hier entschärfen? Nur verdeckte, noch nicht entschärfte Felder. */
export const entschaerfbar = (f: Feld, i: number) => {
  const z = f.zellen[i];
  return !!z && !z.offen && !z.entschaerft;
};

export type Entschaerfung = "entschaerft" | "fehlalarm" | "fehlgeschlagen";

/**
 * Nach der Frage: richtig + Mine → entschärft; richtig + keine Mine →
 * Fehlalarm, das Feld geht auf; falsch → nichts passiert, das Feld bleibt
 * markiert. Ein Entschärfen vor dem ersten Aufdecken legt die Minen um
 * dieses Feld herum nicht frei — es ist ein ganz normales Feld.
 */
export function entschaerfen(f: Feld, i: number, richtig: boolean, zufall: () => number = Math.random): { feld: Feld; ergebnis: Entschaerfung } {
  const feld = f.gelegt ? f : legeMinen(f, null, zufall);
  if (!richtig) {
    return { feld: { ...feld, zellen: feld.zellen.map((c, k) => (k === i ? { ...c, markiert: true } : c)) }, ergebnis: "fehlgeschlagen" };
  }
  if (feld.zellen[i].mine) {
    return { feld: { ...feld, zellen: feld.zellen.map((c, k) => (k === i ? { ...c, entschaerft: true, markiert: false } : c)) }, ergebnis: "entschaerft" };
  }
  const zu = { ...feld, zellen: feld.zellen.map((c, k) => (k === i ? { ...c, markiert: false } : c)) };
  return { feld: aufdecken(zu, i, zufall).feld, ergebnis: "fehlalarm" };
}

export const entschaerftZahl = (f: Feld) => f.zellen.filter(z => z.entschaerft).length;
export const gewonnen = (f: Feld) => f.gelegt && entschaerftZahl(f) === f.minen;

/** Nach der Explosion: alle Minen zeigen. */
export const allesZeigen = (f: Feld): Feld => ({ ...f, zellen: f.zellen.map(z => (z.mine ? { ...z, offen: true } : z)) });
