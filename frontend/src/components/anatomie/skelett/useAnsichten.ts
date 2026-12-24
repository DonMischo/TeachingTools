"use client";
import { ladeAnsicht, type Ansicht } from "@/lib/anatomie/skelett/ansichten";
import { useAnsichten as useBilder } from "../useAnsichten";

const lade = async (a: Ansicht) => ({ id: a.id, name: a.name, ohne: a.ohne, bild: await ladeAnsicht(a.id) });

/** Lädt Ansichten des Skeletts; `null` solange sie fehlen. `ansichten` muss über Renderings gleich bleiben. */
export const useAnsichten = (ansichten: Ansicht[]) => useBilder(ansichten, lade);
