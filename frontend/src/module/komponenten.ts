/**
 * Je Modul die Komponente, erst beim Öffnen geladen: sonst schleppt jede
 * Spielansicht und jeder TaskCrawler alle Simulationen mit.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { LADEN, STATION_LADEN, type Lade } from "./index.gen";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Komponente = LazyExoticComponent<ComponentType<any>>;

const faul = (laden: Record<string, Lade>): Record<string, Komponente> =>
  Object.fromEntries(Object.entries(laden).map(([slug, f]) => [slug, lazy(f)]));

export const KOMPONENTEN = faul(LADEN);

/** Was eine TaskCrawler-Station öffnet: eigene Komponente oder die der Seite. */
export const STATIONS_KOMPONENTEN: Record<string, Komponente> = { ...KOMPONENTEN, ...faul(STATION_LADEN) };
