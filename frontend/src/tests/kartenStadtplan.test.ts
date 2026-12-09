import { readFileSync } from "fs";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { expect, it } from "vitest";
import { baueStil, region } from "@/lib/karten/stil";

// Stadtpläne Berlin/Paris/New York: Straßen mit Rand und Stärke je Klasse, Flüsse, Sehenswürdigkeiten
it("Stadtplan-Stil ist gültig", () => {
  const katalog = JSON.parse(readFileSync("../data/karten/ebenen.json", "utf8"));
  for (const id of ["berlin", "paris", "newyork"]) {
    const r = region(id);
    const stil = baueStil(katalog, { ebenen: ["welt-staaten", ...(r.extra ?? [])], beschriftung: true }, "politisch");
    const fehler = validateStyleMin(stil);
    expect(fehler).toEqual([]);
    expect(stil.layers.map((l) => l.id)).toEqual(expect.arrayContaining([`${id}-strassen:rand`, `${id}-strassen:linie`, `${id}-strassen:name`, `${id}-gewaesser:linie`, `${id}-sehenswuerdigkeiten:punkt`, `${id}-sehenswuerdigkeiten:name`]));
  }
});
