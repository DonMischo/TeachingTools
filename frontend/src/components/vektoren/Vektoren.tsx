"use client";
/** Analytische Geometrie für die Oberstufe: zehn Lektionen im 3D-Raum und drei Spiele. */
import type { ReactNode } from "react";
import Lernpfad from "@/components/bausteine/oberstufe/Lernpfad";
import { LEKTIONEN } from "@/lib/vektoren/lektionen";
import { SPIELE } from "@/lib/vektoren/spiele";
import { AbhaengigBlatt, KreuzBlatt, RaumBlatt, SkalarBlatt, VektorBlatt } from "./Grund";
import { AbstandBlatt, EbeneBlatt, GeradeBlatt, LageBlatt, SchnittBlatt } from "./Lagen";
import Drohne from "./Drohne";
import Laser from "./Laser";
import Lotse from "./Lotse";

export default function Vektoren({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  return <Lernpfad slug="vektoren" titel="🧭 Vektoren im Raum" action={action} reiter={vorgabe?.reiter} lektionen={LEKTIONEN} spiele={SPIELE}
    intro="Analytische Geometrie zum Drehen und Anfassen, vom ersten Punkt bis zum Abstand von einer Ebene. Für Klasse 11 und 12, grundlegendes (gA) und erhöhtes Niveau (eA)."
    vorwissen={<>Vorausgesetzt sind der Satz des Pythagoras, Sinus und Kosinus sowie Gleichungssysteme. Wo es hakt, helfen »Trigonometrie« und »Lineare Gleichungssysteme«. Der Abstand windschiefer Geraden gehört in Thüringen nicht zum Stoff.</>}
    blaetter={{
      raum: () => <RaumBlatt />, vektor: () => <VektorBlatt />, abhaengig: () => <AbhaengigBlatt />, skalar: () => <SkalarBlatt />, kreuz: () => <KreuzBlatt />,
      gerade: () => <GeradeBlatt />, lage: () => <LageBlatt />, ebene: () => <EbeneBlatt />, schnitt: () => <SchnittBlatt />, abstand: () => <AbstandBlatt />,
    }}
    spielBlaetter={{ drohne: () => <Drohne />, laser: () => <Laser />, lotse: () => <Lotse /> }} />;
}
