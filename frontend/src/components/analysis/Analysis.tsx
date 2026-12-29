"use client";
/** Analysis für die Oberstufe: elf Lektionen vom Differenzenquotienten bis zum Rotationskörper, dazu drei Spiele. */
import type { ReactNode } from "react";
import Lernpfad from "@/components/bausteine/oberstufe/Lernpfad";
import { LEKTIONEN } from "@/lib/analysis/lektionen";
import { SPIELE } from "@/lib/analysis/spiele";
import { AbleitungBlatt, GraphBlatt, RateBlatt } from "./Grund";
import { EulerBlatt, RegelBlatt } from "./Regeln";
import { AnwendenBlatt, KurveBlatt } from "./Kurve";
import { FlaecheBlatt, HauptsatzBlatt, IntegralBlatt, RotationBlatt } from "./Integrale";
import Pilot from "./Pilot";
import Staudamm from "./Staudamm";
import Paare from "./Paare";

export default function Analysis({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  return <Lernpfad slug="analysis" titel="🎢 Analysis" action={action} reiter={vorgabe?.reiter} lektionen={LEKTIONEN} spiele={SPIELE}
    intro="Ableiten und Integrieren von Anfang an: erst sehen, dann rechnen, dann spielen. Für Klasse 11 und 12, grundlegendes (gA) und erhöhtes Niveau (eA)."
    vorwissen={<>Vorausgesetzt sind Funktionen aus Klasse 10. Wo es hakt, helfen »Quadratische Funktionen« und »Funktionen und Koordinatensystem«. Eine Quotientenregel verlangt der Thüringer Lehrplan nicht, deshalb kommt sie hier nicht vor.</>}
    blaetter={{
      rate: () => <RateBlatt />, ableitung: () => <AbleitungBlatt />, graph: () => <GraphBlatt />, regeln: () => <RegelBlatt />, euler: () => <EulerBlatt />, kurve: () => <KurveBlatt />,
      anwenden: () => <AnwendenBlatt />, integral: () => <IntegralBlatt />, hauptsatz: () => <HauptsatzBlatt />, flaeche: () => <FlaecheBlatt />, rotation: () => <RotationBlatt />,
    }}
    spielBlaetter={{ pilot: () => <Pilot />, staudamm: () => <Staudamm />, paare: () => <Paare /> }} />;
}
