"use client";
/** Die zwei Bilder des »Röntgen-Detektivs«: der Film am Leuchtkasten und das Farbbild mit dem markierten Teil. */
import { useMemo } from "react";
import { ladeOrt, ladeSchatten, markiert } from "@/lib/anatomie/roentgen/bilder";
import { fall, type Blick } from "@/lib/anatomie/roentgen/faelle";
import { hoeheCm, leuchtkasten } from "@/lib/anatomie/roentgen/film";
import { Laden } from "../../Laden";
import { Buehne } from "../../ohr/buehne";
import type { Schicht } from "../../PixelAnsicht";
import { useAnsichten } from "../../useAnsichten";

/** `schluessel` und `lade` wie bei useAnsichten; der Name des geladenen Bildes wird vorgelesen. */
function Bild({ schluessel, lade, maxStufe, platz }: {
  schluessel: string; lade: (s: string) => Promise<Schicht>; maxStufe: number;
  /** Klassen des Platzhalters: so groß wie das Bild, damit nichts springt. */
  platz: string;
}) {
  const liste = useMemo(() => [schluessel], [schluessel]);
  const { schichten, fehler, nochmal } = useAnsichten(liste, lade);
  if (fehler) return <Laden fehler nochmal={nochmal} />;
  if (!schichten) return <p className={`w-full text-sm text-muted ${platz}`}>Das Bild wird geladen …</p>;
  return <Buehne bild={schichten[0].bild} name={schichten[0].name} maxStufe={maxStufe} />;
}

const ladeFilm = async (schluessel: string): Promise<Schicht> => {
  const [id, blick] = schluessel.split("/");
  const schatten = await ladeSchatten(id, blick as Blick);
  return { id: schluessel, name: `Röntgenbild, gesuchter Knochen oder gesuchtes Organ, etwa ${hoeheCm(schatten)} cm hoch`, bild: leuchtkasten(schatten) };
};

export const Film = ({ id, blick }: { id: string; blick: Blick }) => <Bild schluessel={`${id}/${blick}`} lade={ladeFilm} maxStufe={3} platz="max-w-[495px] mx-auto aspect-[165/198]" />;

const ladeLage = async (id: string): Promise<Schicht> => {
  const { lage } = fall(id);
  return { id, name: "Farbbild aus dem Körper, das gesuchte Teil ist pink umrandet", bild: markiert(await ladeOrt(lage.ort), lage) };
};

/** Hohe Körperbilder bleiben einfach groß, die kleinen Ausschnitte werden verdoppelt. */
export const Lage = ({ id }: { id: string }) => <Bild schluessel={id} lade={ladeLage} platz="min-h-96" maxStufe={/^(skelett|wirbel|rumpf)/.test(fall(id).lage.ort) ? 1.15 : 2} />;
