import { describe, expect, it } from "vitest";
import { bewege, blockiertAus, laufe } from "@/lib/knallduell/bewegung";
import { antwortWeg, EINGEBAUT, pruefe, umschalten } from "@/lib/knallduell/fragen";
import { knallduellAnsicht, trefferquote } from "@/lib/knallduell/sitzung";
import type { DuellStand } from "@/lib/knallduell/typen";

// 13 × 11 ohne Kisten: Rand und Säulen auf geraden Feldern (wie leeres_feld auf dem Server)
const FELD = Array.from({ length: 11 }, (_, y) =>
  Array.from({ length: 13 }, (_, x) => (x === 0 || x === 12 || y === 0 || y === 10 || (x % 2 === 0 && y % 2 === 0) ? "#" : ".")).join(""));
const stand = (knaller: DuellStand["knaller"] = []) => ({ feld: FELD, knaller });
const r = (p: [number, number]) => p.map(v => Math.round(v * 1000) / 1000);

describe("Knall-Duell: Bewegung (Spiegel von bewege in api/knallduell_spiel.py)", () => {
  const b = blockiertAus(stand());

  it("läuft in Spuren und hält an Mauern", () => {
    expect(bewege(1, 1, "l", 0.5, b)).toEqual([1, 1]);
    expect(bewege(1, 1, "r", 0.7, b)).toEqual([1.7, 1]);
    expect(bewege(1, 1, "u", 3, b)).toEqual([1, 4]);
  });

  it("rutscht an Ecken in die freie Spur und läuft mit dem Rest weiter", () => {
    expect(r(bewege(1.3, 1, "u", 0.2, b))).toEqual([1.1, 1]);
    expect(r(bewege(1.3, 1, "u", 0.5, b))).toEqual([1, 1.2]);
    expect(r(bewege(1.7, 1, "u", 0.5, b))).toEqual([1.2, 1]);
    expect(r(bewege(1.7, 1, "u", 0.9, b))).toEqual([1, 1.2]);
  });

  it("Knaller sperrt, nur wer darauf steht, kommt herunter", () => {
    const mit = blockiertAus(stand([[3, 1, 2000, "b"]]));
    expect(bewege(2, 1, "r", 0.5, mit)).toEqual([2, 1]);
    expect(bewege(3, 1, "r", 0.5, mit)).toEqual([3.5, 1]);
    expect(r(bewege(3.5, 1, "l", 0.3, mit))).toEqual([3.2, 1]);
  });

  it("zwei Richtungen: die neueste, wenn sie geht, sonst die davor — Abbiegen an der Lücke", () => {
    // In Zeile 1 nach rechts, »unten« zuletzt gedrückt: unter x = 2 steht eine Säule, also weiter rechts …
    expect(r(laufe(2, 1, ["r", "u"], 0.4, b))).toEqual([2.4, 1]);
    // … und ab Spalte 3 (frei nach unten) geht es nach unten.
    expect(r(laufe(3, 1, ["r", "u"], 0.4, b))).toEqual([3, 1.4]);
    expect(laufe(1, 1, ["l", "o"], 0.4, b)).toEqual([1, 1]);
  });
});

describe("Knall-Duell: Fragen und Dashboard", () => {
  it("richtig umschalten lässt immer eine richtige übrig, Antwort entfernen zieht Indizes nach", () => {
    const f = { frage: "?", antworten: ["a", "b", "c"], richtig: 0 as number | number[] };
    expect(umschalten(f, 0)).toBe(f);
    expect(umschalten(f, 2).richtig).toEqual([0, 2]);
    expect(antwortWeg({ ...f, richtig: [0, 2] }, 0)).toEqual({ frage: "?", antworten: ["b", "c"], richtig: 1 });
  });

  it("eingebaute Sätze sind gültig", () => {
    for (const e of EINGEBAUT) {
      const p = pruefe(e.satz);
      expect(p.satz, e.id).toBeNull();
      expect(Object.keys(p.fragen), e.id).toEqual([]);
    }
  });

  it("Ansicht rechnet den Anteil richtiger Antworten", () => {
    expect(trefferquote({ richtig: 3, falsch: 1 })).toBe(75);
    expect(trefferquote({})).toBeNull();
    const schnellste = knallduellAnsicht().spalten.find(s => s.id === "schnellste")!;
    expect(schnellste.art === "zeit" && schnellste.wert({ schnellste: 2.3 })).toBe(2300);
  });
});
