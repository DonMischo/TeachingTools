/**
 * Zyklusmodell: alles hängt nur vom Tag, von der Länge und davon ab, ob befruchtet wurde.
 * Ein Modell, kein bestimmter Mensch. Hormone sind relative Werte von 0 bis 1.
 */
export const LAENGE = { von: 21, bis: 35 };
const BLUTUNG_BIS = 5;
export const eisprung = (laenge: number) => laenge - 14;
export const blutung = (tag: number) => tag <= BLUTUNG_BIS;

/** Dicke der Schleimhaut in mm. */
export function schleimhaut(tag: number, laenge: number, befruchtet: boolean): number {
  const e = eisprung(laenge);
  if (blutung(tag)) return 7 - (tag - 1) * 1.25;
  if (tag <= e) return 2 + (8 * (tag - BLUTUNG_BIS)) / (e - BLUTUNG_BIS);
  return befruchtet ? 10 : 10 - Math.max(0, tag - (laenge - 3));
}

/** Größe des reifenden Eibläschens (0 = keines, beim Eisprung geöffnet). */
export const follikel = (tag: number, laenge: number) => (tag < eisprung(laenge) ? 0.15 + (0.85 * (tag - 1)) / (eisprung(laenge) - 1) : 0);

export function gelbkoerper(tag: number, laenge: number, befruchtet: boolean): number {
  const seit = tag - eisprung(laenge);
  if (seit <= 0) return 0;
  const gross = Math.min(1, seit / 3);
  return befruchtet ? gross : Math.min(gross, Math.max(0.25, 1 - (seit - 10) / 4));
}

export type Hormon = "oestrogen" | "lh" | "progesteron" | "fsh";
const berg = (t: number, mitte: number, breit: number) => Math.exp(-(((t - mitte) / breit) ** 2));

export function hormon(h: Hormon, tag: number, laenge: number, befruchtet: boolean): number {
  const e = eisprung(laenge);
  if (h === "lh") return 0.08 + 0.9 * berg(tag, e - 1, 0.9);
  if (h === "fsh") return 0.18 + 0.24 * berg(tag, 3, 3.5) + 0.4 * berg(tag, e - 1, 1.2);
  if (h === "progesteron") return 0.05 + 0.85 * (befruchtet && tag > e + 7 ? 1 : berg(tag, e + 7, 3.8));
  const zweiter = 0.36 * (befruchtet && tag > e + 7 ? 1 : berg(tag, e + 7, 3.8));
  return 0.12 + 0.84 * berg(tag, e - 1.6, tag < e - 1.6 ? 4 : 1.7) + zweiter;
}

/** Wo die Eizelle oder der Keim ist: `weg` 0 (Eierstock) bis 1 (Einnistung), `zellen`, `da` 1 = ganz, 0 = aufgelöst. */
export function eizelle(tag: number, laenge: number, befruchtet: boolean): { weg: number; zellen: number; da: number } | null {
  const seit = tag - eisprung(laenge);
  if (seit < 0) return null;
  if (!befruchtet) return seit > 2 ? null : { weg: [0.16, 0.34, 0.38][seit], zellen: 1, da: [1, 0.7, 0.3][seit] };
  const n = Math.min(seit, 6);
  return { weg: [0.22, 0.32, 0.44, 0.58, 0.86, 0.93, 1][n], zellen: [1, 2, 4, 8, 16, 32, 32][n], da: 1 };
}

/** Was an diesem Tag geschieht, in einem oder zwei Sätzen. */
export function lage(tag: number, laenge: number, befruchtet: boolean): string {
  const e = eisprung(laenge), seit = tag - e;
  if (befruchtet && tag === laenge) return "Die Blutung bleibt aus. Der Gelbkörper bleibt, die Schleimhaut bleibt dick.";
  if (blutung(tag)) return "Blutung: Die Schleimhaut wird mit etwas Blut abgestoßen. Das ist gesund und normal, keine Verletzung.";
  if (seit < 0) return "Im Eierstock reift ein Eibläschen. Die Schleimhaut wird wieder dicker.";
  if (seit === 0) return befruchtet ? "Eisprung. Die Eizelle wird im Eileiter befruchtet." : "Eisprung: Die Eizelle verlässt den Eierstock, der Eileiter nimmt sie auf.";
  if (befruchtet) {
    if (seit < 4) return "Die befruchtete Eizelle teilt sich und wandert im Eileiter zur Gebärmutter.";
    if (seit < 6) return "Der Keim ist in der Gebärmutter angekommen.";
    return "Der Keim nistet sich in der Schleimhaut ein. Der Gelbkörper bleibt erhalten.";
  }
  if (seit === 1) return "Nach etwa einem Tag kann die Eizelle nicht mehr befruchtet werden. Sie löst sich auf.";
  if (seit === 2) return "Die unbefruchtete Eizelle löst sich auf.";
  if (tag > laenge - 3) return "Der Gelbkörper ist klein geworden. Die Schleimhaut wird dünner, bald beginnt die nächste Blutung.";
  return "Der Gelbkörper bildet Progesteron. Die Schleimhaut bleibt dick.";
}
