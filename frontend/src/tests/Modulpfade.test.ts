/** Die Sperre findet jedes Modul unter der Adresse aus seinem Manifest. */
import { describe, it, expect } from "vitest";
import { MODULE } from "@/module/register";
import { pfadZumSlug, slugZumPfad } from "@/lib/unterricht/pfade";

describe("Sperre und Modul-Manifeste", () => {
  it.each(MODULE.map(m => [m.slug, m] as const))("%s: Slug und Pfad passen zusammen", (slug, m) => {
    expect(pfadZumSlug(slug, m.bereich)).toBe(m.pfad);
    expect(slugZumPfad(m.pfad)).toBe(slug);
    expect(slugZumPfad(`${m.pfad}/unterseite`)).toBe(slug);
  });
});
