"use client";
/** Stochastik für die Oberstufe: neun Lektionen von der Bernoulli-Kette bis zur Glockenkurve und drei Spiele. */
import type { ReactNode } from "react";
import Lernpfad from "@/components/bausteine/oberstufe/Lernpfad";
import { LEKTIONEN } from "@/lib/stochastik-sek2/lektionen";
import { SPIELE } from "@/lib/stochastik-sek2/spiele";
import { BernoulliBlatt, FormelBlatt, KennBlatt, VerteilungBlatt, WegeBlatt } from "./Binomial";
import { KonfidenzBlatt, NormalBlatt, PrognoseBlatt, TrichterBlatt } from "./Schluss";
import Galton from "./Galton";
import Angler from "./Angler";
import Detektiv from "./Detektiv";

export default function StochastikSek2({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  return <Lernpfad slug="stochastik-sek2" titel="🔔 Stochastik Oberstufe" action={action} reiter={vorgabe?.reiter} lektionen={LEKTIONEN} spiele={SPIELE}
    intro="Vom einzelnen Treffer bis zur Glockenkurve: Was kann man über den Zufall vorhersagen? Für Klasse 11 und 12, grundlegendes (gA) und erhöhtes Niveau (eA)."
    vorwissen={<>Baumdiagramm, Pfadregeln, Vierfeldertafel und bedingte Wahrscheinlichkeit gehören in Klasse 9 und 10. Wo es hakt, hilft »Daten und Stochastik«. Hypothesentests verlangt der Thüringer Lehrplan nicht, stattdessen geht es um Prognose- und Konfidenzintervalle.</>}
    blaetter={{
      bernoulli: () => <BernoulliBlatt />, wege: () => <WegeBlatt />, formel: () => <FormelBlatt />, verteilung: () => <VerteilungBlatt />, kenn: () => <KennBlatt />,
      prognose: () => <PrognoseBlatt />, trichter: () => <TrichterBlatt />, konfidenz: () => <KonfidenzBlatt />, normal: () => <NormalBlatt />,
    }}
    spielBlaetter={{ galton: () => <Galton />, angler: () => <Angler />, detektiv: () => <Detektiv /> }} />;
}
