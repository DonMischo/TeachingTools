/**
 * Ein Stil der Ruhe-Safari ist nur ein Bildersatz plus Zeichner. Er bekommt
 * dieselben Daten (Szene, Sichtungen) wie jeder andere Stil und weiß nichts
 * vom Ablauf.
 */
import type { ComponentType } from "react";
import type { Sichtung, Stil, Szene } from "@/lib/ruhesafari/typen";

export interface BuehnenProps {
  szene: Szene;
  tiere: Sichtung[];
  /** gerade weggelaufene Tiere (laufen aus dem Bild) */
  geflohen: Sichtung[];
  /** zu laut: Wolken ziehen auf, die Farben verblassen */
  trueb: boolean;
  nacht: boolean;
  /** Lauf von Sonne bzw. Mond über den Himmel (0–1), null = nicht zeigen */
  himmel: number | null;
  /** prefers-reduced-motion: keine Bewegung außer dem Nötigsten */
  ruhig: boolean;
  /** Pixel-Stil: Bild 1-, 2- oder 4-fach per Scale2x (andere Stile ignorieren es) */
  aufloesung?: 1 | 2 | 4;
}

export interface StilDef {
  id: Stil;
  name: string;
  Buehne: ComponentType<BuehnenProps>;
  /** kleines Bild eines Tiers für die Tiersammlung */
  TierBild: ComponentType<{ szene: string; tier: string; groesse: number }>;
  /** hat dieser Stil für das Tier ein Bild? (Test: jedes Tier in jedem Stil) */
  hatTier: (szene: string, tier: string) => boolean;
}
