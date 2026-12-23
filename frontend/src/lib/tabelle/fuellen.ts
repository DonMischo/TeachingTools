/** Ausfüllen: am Kästchen ziehen und eine Zelle in eine Richtung weiterkopieren. */
import { adresse, leseBezug, type Adresse } from "./adresse";
import { verschiebe } from "./formel";
import type { Blatt } from "./rechnen";

export function fuellZiele(quelle: Adresse, bis: Adresse): Adresse[] {
  const q = leseBezug(quelle)!;
  const b = leseBezug(bis)!;
  const ds = b.spalte - q.spalte;
  const dz = b.zeile - q.zeile;
  const senkrecht = Math.abs(dz) >= Math.abs(ds);
  const weit = senkrecht ? dz : ds;
  return Array.from({ length: Math.abs(weit) }, (_, i) => {
    const schritt = Math.sign(weit) * (i + 1);
    return senkrecht ? adresse(q.spalte, q.zeile + schritt) : adresse(q.spalte + schritt, q.zeile);
  });
}

export function fuelle(blatt: Blatt, quelle: Adresse, ziele: readonly Adresse[], gesperrt?: ReadonlySet<Adresse>): Blatt {
  const neu: Record<Adresse, string> = { ...blatt };
  const inhalt = blatt[quelle];
  if (!inhalt) return neu;
  const q = leseBezug(quelle)!;
  for (const ziel of ziele) {
    if (gesperrt?.has(ziel)) continue;
    const b = leseBezug(ziel)!;
    neu[ziel] = verschiebe(inhalt, b.spalte - q.spalte, b.zeile - q.zeile);
  }
  return neu;
}
