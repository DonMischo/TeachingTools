/** EVAS: Signalwege, fehlende Teile, Speichern und Vergessen, Fälle und Geräte. */
import { describe, expect, it } from "vitest";
import {
  ALLTAGSGERAETE, ALLE_STATIONEN, FAELLE, START, bildDa, gleicheGruppen, karteAlsText, karteAusText, schalter, tue, umstecken, type Stand,
} from "@/lib/pcbau/evas";

const tippe = (s: Stand, wort: string) => [...wort].reduce((x, zeichen) => tue(x, { art: "taste", zeichen }).stand, s);
const an = schalter(START);

describe("EVAS am PC", () => {
  it("ausgeschaltet passiert nichts", () => {
    expect(tue(START, { art: "taste", zeichen: "A" })).toEqual({ stand: START, weg: [], halt: null });
  });

  it("eine Taste läuft von der Eingabe über die Verarbeitung zur Ausgabe", () => {
    const r = tue(an, { art: "taste", zeichen: "A" });
    expect(r.weg).toEqual(["tastatur", "cpu", "ram", "gpu", "monitor"]);
    expect(r.stand.text).toBe("A");
  });

  it("ohne Speichern ist der Text nach dem Ausschalten weg, mit Speichern nicht", () => {
    const weg = schalter(schalter(tippe(an, "HALLO")));
    expect(tue(weg, { art: "oeffnen" }).stand.text).toBe("");
    const s = schalter(schalter(tue(tippe(an, "HALLO"), { art: "speichern" }).stand));
    expect(s.text).toBe("");
    expect(tue(s, { art: "oeffnen" }).stand.text).toBe("HALLO");
  });

  it("ohne Monitor landet der Buchstabe trotzdem im Arbeitsspeicher", () => {
    const r = tue(umstecken(an, "monitor"), { art: "taste", zeichen: "X" });
    expect(r.halt).toBe("monitor");
    expect(r.stand.text).toBe("X");
    expect(bildDa(r.stand)).toBe(false);
    expect(bildDa(umstecken(r.stand, "monitor"))).toBe(true);
    expect(umstecken(r.stand, "monitor").text).toBe("X");
  });

  it("ohne Tastatur kommt nichts an", () => {
    const r = tue(umstecken(an, "tastatur"), { art: "taste", zeichen: "X" });
    expect(r).toMatchObject({ weg: [], halt: "tastatur" });
    expect(r.stand.text).toBe("");
  });

  it("innen schrauben schaltet den PC aus, und ohne das Teil startet er nicht richtig", () => {
    expect(umstecken(tippe(an, "AB"), "ram")).toMatchObject({ lage: "aus", text: "" });
    expect(schalter(umstecken(an, "ram")).lage).toBe("piept");
    expect(schalter(umstecken(an, "cpu")).lage).toBe("dunkel");
    expect(schalter(umstecken(an, "m2")).lage).toBe("kein-system");
    expect(schalter(umstecken(an, "gpu")).lage).toBe("an");
  });

  it("jeder Fall hat ein anderes kaputtes Teil und nennt es in der Klage nicht", () => {
    expect(new Set(FAELLE.map(f => f.defekt)).size).toBe(FAELLE.length);
    for (const f of FAELLE) expect(ALLE_STATIONEN).toContain(f.defekt);
  });

  it("jedes Gerät hat alle vier Gruppen", () => {
    for (const g of ALLTAGSGERAETE) expect(new Set(g.teile.flatMap(t => t.gruppen)), g.id).toEqual(new Set(["E", "V", "A", "S"]));
    expect(gleicheGruppen(["E", "A"], ["A", "E"])).toBe(true);
    expect(gleicheGruppen(["E"], ["A", "E"])).toBe(false);
  });

  it("die EVAS-Karte übersteht Speichern und Öffnen", () => {
    const k = { titel: "Höhlenlauf", E: "Pfeiltasten", V: "Wenn Berührung,\ndann Leben − 1", A: "Figur, Ton", S: "Punkte" };
    expect(karteAusText(karteAlsText(k))).toEqual(k);
    expect(karteAusText(karteAlsText(k).replace(/\n/g, "\r\n"))).toEqual(k);
    expect(karteAusText("# Einkaufszettel")).toBeNull();
  });
});
