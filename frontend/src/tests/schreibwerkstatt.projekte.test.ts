// »Meine Dokumente«: Dateiverwaltung im Browser, Dokumente als exakt derselbe Text wie in der .md-Datei.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alsDatei, leeresDokument, type Dokument } from "@/lib/schreibwerkstatt/datei";
import { dupliziere, kurz, lade, liste, loesche, neu, speichere, uebernimmAlt, umbenennen, vor, vorschauText } from "@/lib/schreibwerkstatt/projekte";
import { STANDARD_STILE } from "@/lib/schreibwerkstatt/vorlagen";

const dok = (titel: string, text = "# Idee\n\nEin **Spiel**."): Dokument => ({ ...leeresDokument(), titel, text });

beforeEach(() => localStorage.clear());

describe("Meine Dokumente", () => {
  it("speichert und lädt ein Dokument unverändert", () => {
    const d = { ...dok("Kletterkater"), inhaltsverzeichnis: true, stile: { ...STANDARD_STILE(), h1: { schrift: "georgia" as const, groesse: "gross" as const, farbe: "rot" as const } } };
    const id = neu(d)!;
    expect(lade(id)).toEqual(d);
    expect(localStorage.getItem(`hp_schreibwerkstatt_p_${id}`)).toBe(alsDatei(d));
  });

  it("die Liste zeigt das zuletzt geänderte zuerst, mit Kennzahlen", () => {
    const a = neu(dok("Erstes"))!;
    const b = neu(dok("Zweites", "# A\n\n# B\n\n![x](data:image/png;base64,AAAA)"))!;
    speichere(a, dok("Erstes", "# Neu"), new Date(Date.now() + 5000));
    const l = liste();
    expect(l.map(p => p.name)).toEqual(["Erstes", "Zweites"]);
    const zweites = l.find(p => p.id === b)!;
    expect(zweites.kapitel).toBe(2);
    expect(zweites.bilder).toBe(1);
  });

  it("umbenennen, duplizieren und löschen", () => {
    const id = neu(dok("Alt"))!;
    expect(umbenennen(id, " Neu ")).toBe(true);
    expect(lade(id)!.titel).toBe("Neu");
    const kopie = dupliziere(id)!;
    expect(lade(kopie)!.titel).toBe("Neu (Kopie)");
    expect(lade(kopie)!.text).toBe(lade(id)!.text);
    loesche(id);
    expect(lade(id)).toBeNull();
    expect(liste().map(p => p.id)).toEqual([kopie]);
  });

  it("ein Dokument ohne Titel heißt nach seiner ersten Überschrift, sonst »Ohne Titel«", () => {
    expect(kurz("x", dok("", "# Mein Plan")).name).toBe("Mein Plan");
    expect(kurz("x", dok("", "nur Text")).name).toBe("Ohne Titel");
  });

  it("voller Speicher wird gemeldet statt verschluckt", () => {
    const spion = vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new DOMException("voll", "QuotaExceededError"); });
    try { expect(neu(dok("x"))).toBeNull(); } finally { spion.mockRestore(); }
  });

  it("der frühere Einzel-Entwurf wird einmalig das erste Dokument", () => {
    localStorage.setItem("hp_schreibwerkstatt_konzept", JSON.stringify({ ...dok("", "# Alt"), stile: STANDARD_STILE() }));
    const id = uebernimmAlt()!;
    expect(lade(id)!.text).toBe("# Alt");
    expect(lade(id)!.titel).toBe("Mein Spielkonzept");
    expect(localStorage.getItem("hp_schreibwerkstatt_konzept")).toBeNull();
    expect(uebernimmAlt()).toBeNull();
  });

  it("Vorschau ohne Markdown-Zeichen und Bilder; »vor …« rechnet", () => {
    expect(vorschauText("# Idee\n\nEin **Spiel** ![b](data:image/png;base64,AA) mit\n- Liste")).toBe("Idee Ein Spiel mit Liste");
    const t = new Date("2026-12-18T12:00:00Z");
    expect(vor("2026-12-18T11:59:50Z", t)).toBe("gerade eben");
    expect(vor("2026-12-18T11:55:00Z", t)).toBe("vor 5 Min.");
    expect(vor("2026-12-18T09:00:00Z", t)).toBe("vor 3 Std.");
    expect(vor("2026-12-16T12:00:00Z", t)).toBe("vor 2 Tagen");
  });
});
