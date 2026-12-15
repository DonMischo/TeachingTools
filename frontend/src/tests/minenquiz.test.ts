import { describe, expect, it } from "vitest";
import {
  BEISPIEL_FRAGEN, STANDARD, alsJson, alsText, ausJson, ausText, auswahl, einstellungenAus, minenZahl, pruefe, type Frage,
} from "@/lib/minenquiz/fragen";
import { anpassen, kennzahlen, waehleFrage, type Antwort } from "@/lib/minenquiz/dda";
import { aufdecken, entschaerfen, gewonnen, legeMinen, markieren, nachbarn, neuesFeld } from "@/lib/minenquiz/feld";
import { beantwortet, explodiert, leererMinenStand, minenquizAnsicht } from "@/lib/minenquiz/sitzung";

/** Fester Zufall, damit die Felder gleich bleiben. */
function saat(n = 1) {
  let s = n;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const frage = (id: string, stufe: 1 | 2 | 3, extra: Partial<Frage> = {}): Frage =>
  ({ id, stufe, text: `Frage ${id}`, richtig: ["a"], falsch: [], ...extra });

describe("Fragen", () => {
  it("prüft Freitext ohne Rücksicht auf Groß-/Kleinschreibung, Leerzeichen und Dezimalkomma", () => {
    const f = frage("x", 1, { richtig: ["Kohlenstoffdioxid", "CO2", "0.5"] });
    expect(pruefe(f, "  co2 ")).toBe(true);
    expect(pruefe(f, "kohlenstoffdioxid")).toBe(true);
    expect(pruefe(f, "0,5")).toBe(true);
    expect(pruefe(f, "O2")).toBe(false);
    expect(pruefe(f, "")).toBe(false);
  });

  it("mischt die Auswahl und lässt als Hilfe falsche Antworten weg, nie alle", () => {
    const f = frage("x", 1, { richtig: ["r"], falsch: ["a", "b", "c"] });
    expect(auswahl(f, saat()).sort()).toEqual(["a", "b", "c", "r"]);
    const mitHilfe = auswahl(f, saat(), 1);
    expect(mitHilfe).toHaveLength(3);
    expect(mitHilfe).toContain("r");
    expect(auswahl(f, saat(), 9)).toHaveLength(2);
  });

  it("liest Fragen zeilenweise mit Stufe, Alternativen und Freitext und schreibt sie zurück", () => {
    const { fragen, fehler } = ausText("3: Wie viel ist 2+2? | 4; vier | 5 | 3\nHauptstadt von Frankreich? | Paris\n\n# Kommentar\nohne Antwort");
    expect(fehler).toEqual(["Zeile 5: Frage und richtige Antwort fehlen (Frage | Antwort)."]);
    expect(fragen).toHaveLength(2);
    expect(fragen[0]).toMatchObject({ stufe: 3, text: "Wie viel ist 2+2?", richtig: ["4", "vier"], falsch: ["5", "3"] });
    expect(fragen[1]).toMatchObject({ stufe: 2, richtig: ["Paris"], falsch: [] });
    const zurueck = ausText(alsText(fragen)).fragen;
    expect(zurueck.map(({ id: _id, ...r }) => r)).toEqual(fragen.map(({ id: _id, ...r }) => r));
  });

  it("Minen = Fragen, aber höchstens so viele, wie aufs Feld passen", () => {
    expect(minenZahl({ breite: 9, hoehe: 9, fragen: BEISPIEL_FRAGEN })).toBe(8);
    expect(minenZahl({ breite: 5, hoehe: 5, fragen: Array.from({ length: 30 }, (_, i) => frage(`${i}`, 1)) })).toBe(16);
  });

  it("liest Einstellungen tolerant: Maße begrenzt, kaputte Fragen raus, ohne Fragen die Beispiele", () => {
    const e = einstellungenAus({ breite: 99, hoehe: 2, modus: "quiz", fragen: [{ text: "Q", richtig: ["A"], stufe: 7 }, { text: "" }] });
    expect(e).toMatchObject({ breite: 30, hoehe: 5, modus: "quiz", eigene: true });
    expect(e.fragen).toEqual([{ id: "f0", text: "Q", richtig: ["A"], falsch: [], stufe: 2 }]);
    expect(einstellungenAus(undefined)).toMatchObject({ breite: 9, hoehe: 9, modus: "minen", eigene: false, fragen: BEISPIEL_FRAGEN });
  });
});

describe("JSON", () => {
  it("exportiert und importiert einen Fragensatz verlustfrei (bis auf die Ids)", () => {
    const e = { ...STANDARD, breite: 12, hoehe: 7, modus: "quiz" as const };
    const r = ausJson(alsJson(e), STANDARD);
    if (!("einstellungen" in r)) throw new Error(r.fehler);
    expect(r.einstellungen).toMatchObject({ breite: 12, hoehe: 7, modus: "quiz" });
    expect(r.einstellungen.fragen.map(({ id: _id, ...f }) => f)).toEqual(e.fragen.map(({ id: _id, ...f }) => f));
  });

  it("nimmt auch eine bloße Liste und behält dann die bisherigen Maße", () => {
    const r = ausJson(JSON.stringify([{ text: "Q", richtig: ["A"], falsch: ["B"], stufe: 1 }]), { ...STANDARD, breite: 6 });
    expect(r).toMatchObject({ einstellungen: { breite: 6, hoehe: 9, fragen: [{ text: "Q", stufe: 1 }] } });
  });

  it("nennt Fehler mit Fundstelle", () => {
    expect(ausJson("{kaputt", STANDARD)).toHaveProperty("fehler");
    expect(ausJson("{}", STANDARD)).toEqual({ fehler: "Es fehlt die Liste »fragen«." });
    expect(ausJson(JSON.stringify({ fragen: [{ text: "Q", richtig: ["A"] }, { text: "ohne" }] }), STANDARD))
      .toEqual({ fehler: "Frage 2: »text« und mindestens eine Antwort in »richtig« sind nötig." });
  });
});

describe("DDA", () => {
  const reihe = (ok: boolean, sekunden: number, n = 6): Antwort[] => Array.from({ length: n }, () => ({ ok, sekunden }));

  it("startet ohne Antworten bei »mittel« ohne Hilfe", () => {
    const a = anpassen([]);
    expect(a.stufe).toBe(2);
    expect(a.helfen).toBe(false);
  });

  it("wird schwerer bei sicheren, flotten Antworten", () => {
    const a = anpassen(reihe(true, 6));
    expect(a.ziel).toBeGreaterThan(2.5);
    expect(a.stufe).toBe(3);
    expect(a.helfen).toBe(false);
  });

  it("wird leichter und hilft bei vielen Fehlern", () => {
    const a = anpassen(reihe(false, 25));
    expect(a.stufe).toBe(1);
    expect(a.helfen).toBe(true);
  });

  it("zählt nur die neuesten Antworten", () => {
    const alt = reihe(false, 30, 20);
    expect(kennzahlen([...alt, ...reihe(true, 5)]).fehler).toBeLessThan(15);
  });

  it("wählt die Frage, deren Stufe am Ziel liegt, und meidet die eben verpatzte", () => {
    const pool = [frage("l", 1), frage("m", 2), frage("s", 3)];
    expect(waehleFrage(pool, 1, saat())?.id).toBe("l");
    expect(waehleFrage(pool, 2.9, saat())?.id).toBe("s");
    expect(waehleFrage(pool, 1, saat(), "l")?.id).toBe("m");
    expect(waehleFrage([frage("l", 1)], 3, saat(), "l")?.id).toBe("l");
    expect(waehleFrage([], 2)).toBeNull();
  });
});

describe("Minenfeld", () => {
  it("legt die Minen erst beim ersten Aufdecken und lässt das Startfeld samt Nachbarn frei", () => {
    const f = neuesFeld(9, 9, 10);
    expect(f.gelegt).toBe(false);
    const { feld, ergebnis } = aufdecken(f, 40, saat(3));
    expect(ergebnis).toBe("weiter");
    expect(feld.zellen.filter(z => z.mine)).toHaveLength(10);
    for (const i of [40, ...nachbarn(feld, 40)]) expect(feld.zellen[i].mine).toBe(false);
    expect(feld.zellen[40].zahl).toBe(0);
    expect(feld.zellen.filter(z => z.offen).length).toBeGreaterThan(9);
  });

  it("zählt die Minen ringsum richtig", () => {
    const f = legeMinen(neuesFeld(6, 5, 7), 0, saat(5));
    f.zellen.forEach((z, i) => expect(z.zahl).toBe(nachbarn(f, i).filter(n => f.zellen[n].mine).length));
  });

  it("explodiert beim Aufdecken einer Mine; markierte Felder bleiben zu", () => {
    const f = legeMinen(neuesFeld(5, 5, 5), 0, saat(2));
    const mine = f.zellen.findIndex(z => z.mine);
    expect(aufdecken(markieren(f, mine), mine).ergebnis).toBe("nichts");
    expect(aufdecken(f, mine).ergebnis).toBe("explodiert");
  });

  it("entschärft nur mit richtiger Antwort; Fehlalarm deckt auf, falsche Antwort markiert", () => {
    const f = legeMinen(neuesFeld(5, 5, 3), 0, saat(4));
    const mine = f.zellen.findIndex(z => z.mine);
    const frei = f.zellen.findIndex((z, i) => !z.mine && i > 0);
    expect(entschaerfen(f, mine, false)).toMatchObject({ ergebnis: "fehlgeschlagen" });
    expect(entschaerfen(f, mine, false).feld.zellen[mine]).toMatchObject({ markiert: true, entschaerft: false });
    expect(entschaerfen(f, mine, true).feld.zellen[mine]).toMatchObject({ entschaerft: true });
    const alarm = entschaerfen(f, frei, true);
    expect(alarm.ergebnis).toBe("fehlalarm");
    expect(alarm.feld.zellen[frei].offen).toBe(true);
  });

  it("ist gewonnen, wenn alle Minen entschärft sind", () => {
    let f = legeMinen(neuesFeld(5, 5, 3), 0, saat(6));
    f.zellen.forEach((z, i) => { if (z.mine) f = entschaerfen(f, i, true).feld; });
    expect(gewonnen(f)).toBe(true);
  });

  it("legt beim Entschärfen vor dem ersten Aufdecken die Minen", () => {
    const r = entschaerfen(neuesFeld(5, 5, 4), 0, true, saat(8));
    expect(r.feld.gelegt).toBe(true);
    expect(r.feld.zellen.filter(z => z.mine)).toHaveLength(4);
  });
});

describe("Sitzungsstand", () => {
  it("zählt Antworten je Frage, merkt sich die DDA-Antworten und zeigt sie im Dashboard", () => {
    let s = leererMinenStand();
    s = beantwortet(s, { id: "b1", text: "7 · 8", ok: false, sekunden: 12.4, antwort: "54", stufe: 2 });
    s = beantwortet(s, { id: "b1", text: "7 · 8", ok: true, sekunden: 5, antwort: "56", stufe: 1 });
    s = explodiert(s);
    expect(s.fragen.b1).toEqual({ richtig: 1, versuche: 2 });
    expect(s.dda).toEqual([{ ok: false, sekunden: 12 }, { ok: true, sekunden: 5 }]);
    expect(s.log).toHaveLength(3);
    const a = minenquizAnsicht();
    const wert = (id: string) => {
      const sp = a.spalten.find(x => x.id === id)!;
      return sp.wert(s as unknown as Record<string, unknown>);
    };
    expect(wert("quote")).toBe(50);
    expect(wert("explosionen")).toBe(1);
    expect(wert("stufe")).toBe("leicht");
  });
});
