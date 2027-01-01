// @vitest-environment node
import { describe, expect, it } from "vitest";
import { auftragNach, sterne } from "@/lib/tiefblau/auftraege";
import { geraetAufstellen, istLauf, nachrechner, rechne, weiter, zurueck } from "@/lib/tiefblau/lauf";
import { alleAtome, gespeichert, STUNDE, TAG } from "@/lib/tiefblau/schritt";
import { MARKEN, SEE_TAGE, seekarte } from "@/lib/tiefblau/see";
import type { Atom } from "@/lib/tiefblau/stoffe";
import type { GeraetArt, Seegang, Zustand } from "@/lib/tiefblau/typen";
import { vorausschau } from "@/lib/tiefblau/vorausschau";
import { materialbuch, ROH } from "@/lib/tiefblau/werkstatt";
import { SEE, spieleSee } from "./tiefblau.spieler";

const neu = (saat = 1, stufe: Seegang = "rau") => auftragNach("offen").start({ saat, stufe });
const bis = (z: Zustand, t: number) => { while (z.t < t && !z.ende) weiter(z); return z; };
/** Genug Luft für die erste Woche */
const versorgt = (z: Zustand) => { z.lager.CaOH2 *= 3; geraetAufstellen(z, "waescher", "klasse"); geraetAufstellen(z, "elektrolyseur", "schlaf"); geraetAufstellen(z, "luefter", "klasse"); return z; };
const energieStimmt = (z: Zustand, start: Zustand) => {
  const e = z.energie, ein = e.geliefert + e.nahrung + e.reaktion + z.zufuhr.waerme;
  expect(Math.abs(ein - e.meer - e.chemisch - (gespeichert(z) - gespeichert(start)))).toBeLessThan(1e-6 * Math.abs(ein));
};

describe("Überleben", () => {
  it("wer nichts tut, hält etwa eine Woche durch, und dann ist wirklich Schluss", () => {
    const { z } = spieleSee(SEE["tut nichts"], 30);
    expect(z.ende).toBe("kapsel");
    expect(z.t / TAG).toBeGreaterThan(5); expect(z.t / TAG).toBeLessThan(11);
  });
  // Kalk und Algen oder Wasserstoff und Sabatier: Beide Wege tragen.
  it.each(["algen", "wasserstoff"])("%s: wer plant, kommt über den zweiten Stern, und alle Bücher stimmen", name => {
    const { z, lauf, fehler } = spieleSee(SEE[name], 60, 3), start = neu(3);
    expect(fehler).toEqual([]);
    expect(z.ende).toBeNull();
    expect(sterne(auftragNach("offen"), z, false)).toEqual(MARKEN.map(m => m <= 60));
    for (const a of name === "algen" ? ["akkubank", "becken"] : ["sabatier", "brennstoffzelle"]) expect(z.geraete.some(g => g.art === a as GeraetArt)).toBe(true);
    const a = alleAtome(start), b = alleAtome(z);
    for (const k of Object.keys(a) as Atom[]) expect(Math.abs(a[k] - b[k])).toBeLessThan(1e-6 * Math.max(1, a[k]));
    energieStimmt(z, start);
    const m = materialbuch(z, z.raeume.length - 3), m0 = materialbuch(start, 0);
    for (const r of ROH) expect(m[r] - z.bau!.geborgen[r]).toBeCloseTo(m0[r] - start.bau!.geborgen[r], 5);
    expect(istLauf(lauf)).toBe(true);
    expect(rechne(lauf)).toEqual(z);
    const r = nachrechner(lauf); let n = 0; while (!r.rechne(700)) n++;
    expect(n).toBeGreaterThan(10); expect(r.z).toEqual(z);
    expect(zurueck(lauf, 5 * TAG)).toMatchObject({ saat: 3, stufe: "rau", t: 5 * TAG });
  }, 40_000);
  it("die Vorausschau verrät kein Wetter, das noch nicht angesagt ist", () => {
    const erste = seekarte(1, "rau")[0], z = bis(versorgt(neu()), erste.warnung - STUNDE), vorher = structuredClone(z);
    expect(vorausschau(z).ereignisse.some(e => e.schluessel === "stoerung" || e.schluessel.startsWith("wetter"))).toBe(false);
    expect(z).toEqual(vorher);
    expect(vorausschau(bis(z, erste.warnung)).ereignisse.some(e => e.schluessel === "stoerung")).toBe(true);
  });
  it("nach 200 Tagen ist es geschafft", () => {
    const z = neu(); z.t = SEE_TAGE * TAG - 300;
    weiter(z);
    expect(z.ende).toBe("geschafft");
  });
});
