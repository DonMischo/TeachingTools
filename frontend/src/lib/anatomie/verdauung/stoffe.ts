/**
 * Modell des Verdauungslabors: welcher Saft zerschneidet was. Stärke und Eiweiß sind Ketten (gemerkt werden die
 * Längen der Stücke), Fett ist ein Tropfen aus Fettmolekülen. Dazu die Oberfläche im Dünndarm-Bild.
 */

export type StoffId = "staerke" | "eiweiss" | "fett";
export type SaftId = "speichel" | "magensaft" | "galle" | "bauchspeichel" | "darmsaft";

export const KETTE = 12, MOLEKUELE = 12;

export type Zustand = {
  /** Stärke, Eiweiß: Länge jedes Stücks der Reihe nach, zusammen immer KETTE. */
  stuecke: number[];
  /** Fett: wie viele Tröpfchen, und wie viele Moleküle schon gespalten sind. */
  tropfen: number;
  gespalten: number;
};

export const voll = (): Zustand => ({ stuecke: [KETTE], tropfen: 1, gespalten: 0 });

export const STOFFE: Record<StoffId, { name: string; ganz: string; baustein: string }> = {
  staerke: { name: "Stärke", ganz: "eine lange Kette aus lauter gleichen Zuckerbausteinen", baustein: "Traubenzucker" },
  eiweiss: { name: "Eiweiß", ganz: "eine lange Kette aus verschiedenen Aminosäuren", baustein: "Aminosäuren" },
  fett: { name: "Fett", ganz: "ein großer Tropfen aus Fettmolekülen", baustein: "Glycerin und Fettsäuren" },
};

/** Die Säfte in der Reihenfolge des Körpers. */
export const SAEFTE: { id: SaftId; name: string; woher: string }[] = [
  { id: "speichel", name: "Speichel", woher: "Mund" },
  { id: "magensaft", name: "Magensaft", woher: "Magen" },
  { id: "galle", name: "Gallensaft", woher: "Leber" },
  { id: "bauchspeichel", name: "Bauchspeichel", woher: "Bauchspeicheldrüse" },
  { id: "darmsaft", name: "Darmsaft", woher: "Wand des Dünndarms" },
];

/** Enzyme, ab Klasse 8 genannt. */
export const ENZYME: Record<StoffId, Partial<Record<SaftId, string>>> = {
  staerke: { speichel: "Amylase", bauchspeichel: "Amylase", darmsaft: "Maltase" },
  eiweiss: { magensaft: "Pepsin", bauchspeichel: "Trypsin", darmsaft: "Peptidasen" },
  fett: { bauchspeichel: "Lipase" },
};

/** Zerlegt jedes Stück, das länger als `ab` ist, in Stücke nach dem Muster. */
function schneide(stuecke: number[], ab: number, muster: number[]): number[] {
  return stuecke.flatMap(n => {
    if (n <= ab) return [n];
    const teile: number[] = [];
    for (let rest = n, i = 0; rest > 0; i++) {
      // Ein einzelner Rest bleibt nicht übrig: Er hängt am letzten Stück.
      let k = Math.min(rest, muster[i % muster.length]);
      if (rest - k === 1 && muster.every(m => m > 1)) k = rest <= 3 ? rest : k - 1;
      teile.push(k);
      rest -= k;
    }
    return teile;
  });
}

const KEINE: Record<SaftId, string> = {
  speichel: "Speichel enthält nur eine Schere für Stärke.",
  magensaft: "Magensaft enthält eine Schere für Eiweiß. Für diesen Stoff passt sie nicht.",
  galle: "Galle enthält keine Schere. Sie verteilt nur Fett in Tröpfchen.",
  bauchspeichel: "Hier gibt es für diese Schere nichts mehr zu schneiden.",
  darmsaft: "Die Scheren in der Darmwand schneiden nur kurze Stücke von Zucker und Eiweiß.",
};

export type Wirkung = {
  zustand: Zustand;
  geaendert: boolean;
  /** Es wurde eine Bindung zerschnitten (nicht nur verteilt). */
  schnitt: boolean;
  text: string;
};

export function wirke(stoff: StoffId, z: Zustand, saft: SaftId): Wirkung {
  const mit = (zustand: Zustand, text: string, schnitt = true): Wirkung => ({ zustand, geaendert: true, schnitt, text });
  const nichts = (text: string): Wirkung => ({ zustand: z, geaendert: false, schnitt: false, text });
  const kette = (ab: number, muster: number[], text: string, sonst: string) => {
    const stuecke = schneide(z.stuecke, ab, muster);
    return stuecke.length > z.stuecke.length ? mit({ ...z, stuecke }, text) : nichts(sonst);
  };
  const fertig = z.stuecke.every(n => n === 1);

  if (stoff === "staerke") {
    if (fertig) return nichts("Die Stärke ist schon ganz in Traubenzucker zerlegt.");
    if (saft === "speichel") return kette(4, [4, 2], "Die lange Kette wird in kürzere Stücke geschnitten, ein Teil davon ist Malzzucker (2 Zucker).", "Die Stücke sind dem Speichel schon kurz genug.");
    if (saft === "bauchspeichel") return kette(2, [2], "Jetzt ist alles Malzzucker, immer zwei Zucker zusammen.", "Alles ist schon Malzzucker. Den trennt erst der Darmsaft.");
    if (saft === "darmsaft") {
      const stuecke = z.stuecke.flatMap(n => (n === 2 ? [1, 1] : [n]));
      return stuecke.length > z.stuecke.length
        ? mit({ ...z, stuecke }, "Die Doppelzucker werden in Traubenzucker getrennt.")
        : nichts("Darmsaft trennt nur Doppelzucker. Zerschneide die Kette zuerst.");
    }
  }
  if (stoff === "eiweiss") {
    if (fertig) return nichts("Das Eiweiß ist schon ganz in Aminosäuren zerlegt.");
    if (saft === "magensaft") return kette(5, [5, 4, 3], "Die Säure lockert das Eiweiß auf, und die Schere schneidet es in Stücke.", "Kleiner schneidet der Magensaft diese Stücke nicht.");
    if (saft === "bauchspeichel") return kette(3, [3, 2], "Die Stücke werden zu ganz kurzen Stücken.", "Die Stücke sind schon kurz. Einzeln trennt sie erst der Darmsaft.");
    if (saft === "darmsaft") {
      const stuecke = z.stuecke.flatMap(n => (n <= 3 ? Array<number>(n).fill(1) : [n]));
      return stuecke.length > z.stuecke.length
        ? mit({ ...z, stuecke }, "Die kurzen Stücke werden in einzelne Aminosäuren getrennt.")
        : nichts("Darmsaft trennt nur kurze Stücke. Diese sind noch zu lang.");
    }
  }
  if (stoff === "fett") {
    if (z.gespalten === MOLEKUELE) return nichts("Das Fett ist schon ganz zerlegt.");
    if (saft === "galle") {
      return z.tropfen === 1
        ? mit({ ...z, tropfen: 16 }, "Galle zerschneidet nichts. Sie verteilt den großen Tropfen in viele winzige Tröpfchen.", false)
        : nichts("Das Fett ist schon in winzige Tröpfchen verteilt.");
    }
    if (saft === "bauchspeichel") {
      if (z.tropfen > 1) return mit({ ...z, gespalten: MOLEKUELE }, "An den vielen Tröpfchen kommt die Schere überall heran: Glycerin und Fettsäuren.");
      return z.gespalten < 3
        ? mit({ ...z, gespalten: 3 }, "Nur außen am großen Tropfen kommt die Schere heran. Es geht sehr langsam.")
        : nichts("Die Schere kommt nicht ins Innere des großen Tropfens. Verteile das Fett erst in Tröpfchen.");
    }
  }
  return nichts(KEINE[saft]);
}

/** Klein genug für die Darmwand? */
export const zerlegt = (stoff: StoffId, z: Zustand) => (stoff === "fett" ? z.gespalten === MOLEKUELE : z.stuecke.every(n => n === 1));

/** Das gezeichnete Stück Darmwand: sechs Zotten; die glatte Wand ist genauso lang. */
export const ZOTTEN = (() => {
  const mitten = [24, 62, 101, 139, 178, 216], fuss = 140, hoch = 82, halb = 13, flaecheGlatt = 228;
  // Umriss: die Strecke am Boden und je Zotte zwei Seiten dazu
  return { mitten, fuss, hoch, halb, flaecheGlatt, flaecheMit: flaecheGlatt + mitten.length * 2 * hoch };
})();

/** So viele Takte braucht ein Baustein vom Darm bis fort ins Blut. */
export const WEG_TAKTE = 75;
/** Bausteine gleichzeitig unterwegs: Jedes Stück Oberfläche nimmt gleich viel auf. */
export const unterwegs = (mitZotten: boolean) => (mitZotten ? 36 : Math.round((36 * ZOTTEN.flaecheGlatt) / ZOTTEN.flaecheMit));
/** Aufgenommene Bausteine nach `takte`, passend zu dem, was im Bild zu sehen ist. */
export const aufnahme = (takte: number, mitZotten: boolean) => Math.floor((takte * unterwegs(mitZotten)) / WEG_TAKTE);
