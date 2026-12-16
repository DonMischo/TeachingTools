/**
 * Alle Module (Werkzeuge mit Beitritts-Sitzung) als Daten. Lädt keine
 * Komponenten — die stehen in ./komponenten.ts.
 */
import type { Werkzeug } from "@/components/WerkzeugKarte";
import { MANIFESTE } from "./daten.gen";
import type { Bereich, Modul } from "./typen";

export type { Bereich, Modul } from "./typen";

const platz = (m: Modul) => m.reihenfolge ?? 10_000;

export const MODULE: Modul[] = [...MANIFESTE].sort((a, b) => platz(a) - platz(b) || a.titel.localeCompare(b.titel, "de"));

export const MODUL: Record<string, Modul> = Object.fromEntries(MODULE.map(m => [m.slug, m]));

export const modulZuPfad = (pfad: string): Modul | undefined => MODULE.find(m => m.pfad === pfad);

/** Karte einer Übersicht, mit ihrem Platz darin. */
export type Karte = Werkzeug & { reihenfolge: number };

const alsKarte = (m: Modul): Karte => ({
  slug: m.slug, href: m.pfad, icon: m.icon, title: m.titel,
  description: m.beschreibung!, color: m.farbe!, reihenfolge: platz(m),
});

/** Die Karten eines Bereichs. Ohne beschreibung und farbe gibt es keine Karte. */
export const kartenFuer = (bereich: Bereich): Karte[] =>
  MODULE.filter(m => m.bereich === bereich && m.beschreibung && m.farbe).map(alsKarte);

/** Karte eines Moduls, das (auch) auf einer anderen Übersicht steht. */
export const karteVon = (slug: string, reihenfolge: number): Karte => ({ ...alsKarte(MODUL[slug]), reihenfolge });

export const nachPlatz = (karten: Karte[]): Karte[] => [...karten].sort((a, b) => a.reihenfolge - b.reihenfolge);
