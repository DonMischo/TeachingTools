/**
 * Je Modul die Komponente, erst beim Öffnen geladen: sonst schleppt jede
 * Spielansicht und jeder TaskCrawler alle Simulationen mit.
 */
import { createElement, lazy, type ComponentType, type LazyExoticComponent } from "react";
import SpeicherAbgleich from "@/components/SpeicherAbgleich";
import { LADEN, STATION_LADEN, type Lade } from "./index.gen";
import { MODUL } from "./register";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Komponente = LazyExoticComponent<ComponentType<any>>;

/** Module mit "speicher" kommen erst nach dem Abgleich mit dem Konto zum Vorschein. */
export function mitSpeicher(slug: string, laden: Lade): Lade {
  const speicher = MODUL[slug]?.speicher;
  if (!speicher) return laden;
  return async () => {
    const { default: Sim } = await laden();
    return {
      default: function MitSpeicher(props: object) {
        return createElement(SpeicherAbgleich, { slug, basis: speicher.basis, children: createElement(Sim, props) });
      },
    };
  };
}

const faul = (laden: Record<string, Lade>): Record<string, Komponente> =>
  Object.fromEntries(Object.entries(laden).map(([slug, f]) => [slug, lazy(mitSpeicher(slug, f))]));

export const KOMPONENTEN = faul(LADEN);

/** Was eine TaskCrawler-Station öffnet: eigene Komponente oder die der Seite. */
export const STATIONS_KOMPONENTEN: Record<string, Komponente> = { ...KOMPONENTEN, ...faul(STATION_LADEN) };
