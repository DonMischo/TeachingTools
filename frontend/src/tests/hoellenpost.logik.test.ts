import { describe, expect, it } from "vitest";
import { APPS } from "@/lib/hoellenpost/apps";
import { FAELLE } from "@/lib/hoellenpost/faelle";
import { angeboteneTricks, besterTrick, drama, entdeckteKanaele, rang, regelBausteine, restDrama } from "@/lib/hoellenpost/regeln";
import { HOELLENPOST_AUFGABEN } from "@/lib/hoellenpost/sitzung";
import { KANAELE, RETTUNGEN, TRICKS } from "@/lib/hoellenpost/tricks";
import type { RettungId, TrickId } from "@/lib/hoellenpost/typen";

const doppelt = (l: string[]) => l.filter((x, i) => l.indexOf(x) !== i);

describe("Höllenpost: Fälle", () => {
  it("acht Fälle mit je drei Tricks und genau einem Drama 3", () => {
    expect(FAELLE).toHaveLength(8);
    for (const f of FAELLE) {
      const t = angeboteneTricks(f);
      expect(t, f.id).toHaveLength(3);
      expect(t.filter(x => drama(f, x) === 3), f.id).toHaveLength(1);
      expect(drama(f, besterTrick(f))).toBe(3);
    }
  });
  it("alle acht Tricks kommen vor", () => {
    const da = new Set(FAELLE.flatMap(f => angeboteneTricks(f)));
    for (const t of TRICKS) expect(da.has(t.id), t.id).toBe(true);
  });
  it("zu jedem angebotenen Trick gibt es eine Rettung, die ihn ganz heilt", () => {
    for (const f of FAELLE) for (const t of angeboteneTricks(f)) {
      const heilt = (Object.keys(f.rettungen) as RettungId[]).filter(r => restDrama(f, t, r) === 0);
      expect(heilt.length, `${f.id}/${t}`).toBeGreaterThan(0);
    }
  });
  it("heilt und halb nennen nur angebotene Tricks; 3 oder 4 Rettungen", () => {
    for (const f of FAELLE) {
      const t = angeboteneTricks(f);
      const r = Object.keys(f.rettungen);
      expect(r.length, f.id).toBeGreaterThanOrEqual(3);
      expect(r.length, f.id).toBeLessThanOrEqual(4);
      for (const w of Object.values(f.rettungen)) for (const x of [...w!.heilt, ...(w!.halb ?? [])]) expect(t, f.id).toContain(x);
    }
  });
  it("der schlimmste Trick lässt sich nicht von jeder Rettung heilen", () => {
    for (const f of FAELLE) {
      const b = besterTrick(f);
      const r = Object.keys(f.rettungen) as RettungId[];
      expect(r.filter(x => restDrama(f, b, x) === 0).length, f.id).toBeLessThan(r.length);
    }
  });
  it("Texte sind gefüllt, Kennungen eindeutig", () => {
    expect(doppelt(FAELLE.map(f => f.id))).toEqual([]);
    for (const f of FAELLE) {
      for (const s of [f.titel, f.ort, f.von, f.an, f.lage, f.nachricht, f.direkt]) expect(s.length, f.id).toBeGreaterThanOrEqual(3);
      expect(f.chat.length).toBeGreaterThanOrEqual(2);
      expect(f.chat.length).toBeLessThanOrEqual(4);
    }
  });
});

describe("Höllenpost: Tricks, Kanäle, Rettungen", () => {
  it("jede Rettung hat einen Regelsatz, jeder Trick einen Kanal", () => {
    expect(RETTUNGEN).toHaveLength(7);
    for (const r of RETTUNGEN) expect(r.regel.length).toBeGreaterThan(10);
    for (const t of TRICKS) expect(KANAELE.some(k => k.id === t.fehlt), t.id).toBe(true);
    expect(TRICKS).toHaveLength(8);
  });
  it("alle fünf Kanäle sind über die Fälle erreichbar", () => {
    const alle = entdeckteKanaele(FAELLE.map(f => f.id));
    expect(alle.sort()).toEqual(KANAELE.map(k => k.id).sort());
  });
  it("entdeckteKanaele ohne Fälle ist leer", () => {
    expect(entdeckteKanaele([])).toEqual([]);
  });
  it("jeder Kanal hat beide Sätze", () => {
    for (const k of KANAELE) { expect(k.imGespraech.length).toBeGreaterThan(10); expect(k.imChat.length).toBeGreaterThan(10); }
  });
});

describe("Höllenpost: restDrama, rang, Regeln", () => {
  const f = FAELLE[0];
  it("0 bei geheilt, aufgerundete Hälfte bei halb, sonst unverändert", () => {
    expect(restDrama(f, "gesicht", "nachfragen")).toBe(0);
    expect(restDrama(f, "zeit", "nachfragen")).toBe(1); // ceil(2/2)
    expect(restDrama(f, "gesicht", "privat")).toBe(3);
    expect(restDrama(f, "gesicht", "anrufen")).toBe(3); // nicht angeboten
    const g = FAELLE.find(x => x.id === "eigentor")!;
    expect(restDrama(g, "ton", "nachfragen")).toBe(2); // ceil(3/2)
  });
  it("Rang steigt mit gelösten Fällen", () => {
    expect(rang(0).titel).toBe("Lehrling");
    expect(rang(4).titel).toBe("Unterteufel");
    expect(rang(8).naechster).toBeUndefined();
    expect(rang(3).titel).toBe(rang(2).titel);
  });
  it("regelBausteine liefert nur geschaffte Rettungen", () => {
    expect(regelBausteine([]).length).toBe(0);
    expect(regelBausteine(["warten", "nachfragen"]).map(r => r.id)).toEqual(["nachfragen", "warten"]);
  });
});

describe("Höllenpost: Apps", () => {
  it("vier Apps mit 5 bis 6 Fakten, darunter zahlt, daten, alter", () => {
    expect(APPS).toHaveLength(4);
    for (const a of APPS) {
      expect(a.fakten.length, a.id).toBeGreaterThanOrEqual(5);
      expect(a.fakten.length, a.id).toBeLessThanOrEqual(6);
      const arten = a.fakten.map(x => x.art);
      for (const art of ["zahlt", "daten", "alter"]) expect(arten, a.id).toContain(art);
      expect(doppelt(arten), a.id).toEqual([]);
      for (const x of a.fakten) { expect(x.text.length).toBeGreaterThan(10); expect(x.warum.length).toBeGreaterThan(10); }
    }
  });
  it("jedes Alter-Fakt nennt eine Altersangabe des Anbieters", () => {
    for (const a of APPS) expect(a.fakten.find(x => x.art === "alter")!.text).toMatch(/Laut Anbieter ab \d+ Jahren/);
  });
  it("jede Antwort kommt bei mindestens zwei Arten vor (echte Auswahl)", () => {
    const arten = new Set(APPS.flatMap(a => a.fakten.map(f => f.nuetzt)));
    expect(arten.size).toBe(3);
  });
});

describe("Höllenpost: Aufgaben und Kennungen", () => {
  it("20 Aufgaben, eindeutig, passend zu den Daten", () => {
    const ids = HOELLENPOST_AUFGABEN.map(a => a.id);
    expect(ids).toHaveLength(20);
    expect(doppelt(ids)).toEqual([]);
    for (const f of FAELLE) { expect(ids).toContain(`stoeren-${f.id}`); expect(ids).toContain(`retten-${f.id}`); }
    for (const a of APPS) expect(ids).toContain(`tor-${a.id}`);
  });
  it("Fakt-Kennungen sind überall eindeutig", () => {
    const ids = APPS.flatMap(a => a.fakten.map(f => f.id));
    expect(doppelt(ids)).toEqual([]);
  });
  it("Trick- und Rettungs-Kennungen sind eindeutig", () => {
    expect(doppelt(TRICKS.map(t => t.id as TrickId))).toEqual([]);
    expect(doppelt(RETTUNGEN.map(r => r.id))).toEqual([]);
  });
});

describe("Höllenpost live: Punkte", () => {
  it("Teufel bekommt das Drama, Engel das, was er wegnimmt", async () => {
    const { punkte } = await import("@/lib/hoellenpost/live");
    expect(punkte([])).toEqual({ teufel: 0, engel: 0 });
    // gesicht = Drama 3, tonzeigen heilt es ganz
    expect(punkte([{ fall: "kommst-du", trick: "gesicht", rettung: "tonzeigen" }])).toEqual({ teufel: 3, engel: 3 });
    // zeit = Drama 2, nachfragen heilt halb: Rest 1
    expect(punkte([{ fall: "kommst-du", trick: "zeit", rettung: "nachfragen" }])).toEqual({ teufel: 2, engel: 1 });
    // eine Rettung, die nicht passt, nimmt nichts weg
    expect(punkte([{ fall: "kommst-du", trick: "gesicht", rettung: "privat" }])).toEqual({ teufel: 3, engel: 0 });
  });
  it("summiert und kommt mit unbekannten Kennungen zurecht", async () => {
    const { punkte } = await import("@/lib/hoellenpost/live");
    expect(punkte([
      { fall: "kommst-du", trick: "gesicht", rettung: "tonzeigen" },
      { fall: "kommst-du", trick: "zeit", rettung: "nachfragen" },
      { fall: "gibts-nicht", trick: "gesicht", rettung: "tonzeigen" },
      { fall: "kommst-du", trick: "unbekannt", rettung: "warten" },
      { fall: "kommst-du", trick: "gesicht", rettung: "unbekannt" },
    ])).toEqual({ teufel: 3 + 2 + 3, engel: 3 + 1 });
  });
});
