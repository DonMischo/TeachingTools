/** Der Formel-Editor aus Chips: Tastatur, Antippen und was nicht passt. */
import { describe, expect, it } from "vitest";
import {
  darf, dollar, doppelpunkt, formelText, loesche, neueEingabe, schliesseKlammern, setzeMarke, setzeTeil, taste, uebernimm,
  zeigeAuf, ziffer, type Eingabe,
} from "@/lib/tabelle/eingabe";

const tippe = (tasten: string | string[], e: Eingabe = neueEingabe()) =>
  [...tasten].reduce((stand, k) => taste(stand, k) ?? stand, e);
const text = (tasten: string, e?: Eingabe) => formelText(uebernimm(tippe(tasten, e)));
const zahlChip = { art: "zahl" as const, text: "1" };

describe("Tastatur", () => {
  it("baut eine Formel Taste für Taste", () => {
    const e = tippe("=summe(a1:a3)*0,5");
    expect(formelText(e)).toBe("=SUMME(A1:A3)*0,5");
    expect(e.meldung).toBeNull();
    expect(e.puffer).toBe("");
    expect(e.offen).toBe(false);
    expect(e.marke).toBe(e.teile.length);
  });

  it("behält getippte $ auch im Bereich", () => {
    expect(text("SUMME($A$1:A3)")).toBe("=SUMME($A$1:A3)");
    expect(text("SUMME(B$3:$A1)")).toBe("=SUMME($A1:B$3)");
  });

  it("setzt Vergleichszeichen zusammen", () => {
    expect(text("A1<=2")).toBe("=A1<=2");
    expect(text("A1<>2")).toBe("=A1<>2");
    expect(text("A1>=2")).toBe("=A1>=2");
    expect(text("A1=2")).toBe("=A1=2");
  });

  it("schluckt ein = am Anfang still", () => {
    const e = neueEingabe();
    expect(taste(e, "=")).toBe(e);
  });

  it("nimmt Punkt als Komma und Funktionsnamen ohne Klammer", () => {
    expect(text("1.5")).toBe("=1,5");
    expect(text(",5")).toBe("=0,5");
    expect(text("WENN ")).toBe("=WENN(");
  });

  it("lässt Unsinn draußen und sagt warum", () => {
    const unbekannt = tippe("xyz+");
    expect(unbekannt.teile).toEqual([]);
    expect(unbekannt.puffer).toBe("");
    expect(unbekannt.meldung).toBe("»XYZ« kenne ich nicht.");
    expect(tippe("xy(").meldung).toBe("»XY« kenne ich nicht.");

    const doppelt = tippe("A1 B1 ");
    expect(formelText(doppelt)).toBe("=A1");
    expect(doppelt.meldung).toBe("Zwischen zwei Werten fehlt ein Rechenzeichen.");

    const zu = tippe("1)");
    expect(formelText(zu)).toBe("=1");
    expect(zu.meldung).toBeTruthy();
    expect(tippe("+", zu).meldung).toBeNull();
  });

  it("verschiebt die Marke, löscht und antwortet nur auf Bekanntes", () => {
    const e = tippe("1+2");
    expect(tippe(["Home"], e).marke).toBe(0);
    expect(tippe(["Home", "End"], e).marke).toBe(3);
    expect(tippe(["ArrowLeft"], e).marke).toBe(2);
    expect(tippe(["ArrowLeft", "ArrowRight"], e).marke).toBe(3);
    expect(formelText(tippe(["Backspace"], e))).toBe("=1+");
    const mitPuffer = tippe(["A", "1", "ArrowLeft"]);
    expect(mitPuffer.marke).toBe(1);
    expect(mitPuffer.puffer).toBe("");
    for (const k of ["Enter", "Escape", "Shift", "Tab", "F2", "ä", "#"]) expect(taste(e, k)).toBeNull();
  });

  it("schaltet mit F4 die Anker", () => {
    expect(formelText(tippe(["A", "1", "F4"]))).toBe("=$A$1");
    expect(formelText(tippe(["A", "1", "F4", "F4"]))).toBe("=A$1");
    expect(dollar(neueEingabe("=1")).meldung).toBeTruthy();
  });
});

describe("Antippen und Chips", () => {
  it("baut dieselbe Formel ohne Tastatur", () => {
    let e = setzeTeil(neueEingabe(), { art: "funktion", text: "SUMME(" });
    e = zeigeAuf(e, "A1");
    e = doppelpunkt(e);
    expect(e.offen).toBe(true);
    e = zeigeAuf(e, "A3");
    expect(e.offen).toBe(false);
    e = setzeTeil(e, { art: "zu", text: ")" });
    e = setzeTeil(e, { art: "rechen", text: "*" });
    e = ziffer(ziffer(ziffer(e, "0"), ","), "5");
    expect(formelText(e)).toBe("=SUMME(A1:A3)*0,5");
  });

  it("ersetzt den Bezug links der Marke, auch beim Ziehen", () => {
    expect(formelText(zeigeAuf(zeigeAuf(neueEingabe(), "A1"), "B2"))).toBe("=B2");
    const inSumme = neueEingabe("=SUMME(A1");
    expect(formelText(zeigeAuf(inSumme, "B3", "A2"))).toBe("=SUMME(A2:B3");
    expect(formelText(zeigeAuf(zeigeAuf(inSumme, "B3", "A2"), "C1", "C1"))).toBe("=SUMME(C1");
  });

  it("ordnet den Bereich und lässt das $ des linken Bezugs weg", () => {
    expect(formelText(zeigeAuf(doppelpunkt(neueEingabe("=SUMME($B$1")), "A3"))).toBe("=SUMME(A1:B3");
  });

  it("erlaubt Bereiche nur in passenden Funktionen", () => {
    const meldung = "Ein Bereich passt nur in eine Funktion wie SUMME.";
    const offen = zeigeAuf(doppelpunkt(neueEingabe("=A1")), "A3");
    expect(formelText(offen)).toBe("=A1");
    expect(offen.meldung).toBe(meldung);
    expect(offen.offen).toBe(false);
    expect(zeigeAuf(neueEingabe("=WENN("), "A1", "A3").meldung).toBe(meldung);
    expect(doppelpunkt(neueEingabe("=1")).meldung).toBeTruthy();
  });

  it("zeigt nicht auf eine Zelle direkt hinter einer Zahl", () => {
    const e = zeigeAuf(neueEingabe("=1"), "A1");
    expect(formelText(e)).toBe("=1");
    expect(e.meldung).toBe("Zwischen zwei Werten fehlt ein Rechenzeichen.");
  });

  it("übernimmt Getipptes, bevor ein Chip dazukommt", () => {
    expect(formelText(setzeTeil(tippe("A1"), { art: "rechen", text: "+" }))).toBe("=A1+");
    expect(formelText(zeigeAuf(tippe("1+A1"), "B2"))).toBe("=1+B2");
    expect(setzeMarke(tippe("A1"), 0)).toMatchObject({ marke: 0, puffer: "" });
  });

  it("ergänzt Zahlen, das zweite Komma nicht", () => {
    const e = neueEingabe("=1,5");
    expect(ziffer(e, ",")).toBe(e);
    expect(formelText(ziffer(e, "2"))).toBe("=1,52");
    expect(formelText(ziffer(neueEingabe("=1+"), ","))).toBe("=1+0,");
    expect(ziffer(neueEingabe("=A1"), "2").meldung).toBeTruthy();
  });

  it("löscht erst Angefangenes, dann Ziffern, dann ganze Chips", () => {
    expect(loesche(tippe("SU")).puffer).toBe("S");
    const offen = loesche(doppelpunkt(neueEingabe("=A1")));
    expect(offen.offen).toBe(false);
    expect(formelText(offen)).toBe("=A1");
    expect(formelText(loesche(neueEingabe("=12")))).toBe("=1");
    expect(formelText(loesche(neueEingabe("=1+SUMME(")))).toBe("=1+");
    expect(formelText(loesche(neueEingabe("=A1")))).toBe("");
    expect(loesche(neueEingabe()).teile).toEqual([]);
  });

  it("fügt in der Mitte ein", () => {
    const e = setzeMarke(neueEingabe("=A1+B1"), 2);
    expect(formelText(zeigeAuf(tippe("*", zeigeAuf(e, "C1")), "D1"))).toBe("=A1+C1*D1B1");
    expect(setzeMarke(e, 99).marke).toBe(3);
    expect(setzeMarke(e, -1).marke).toBe(0);
  });

  it("verändert die Eingabe nicht", () => {
    const e = neueEingabe("=A1");
    const kopie = structuredClone(e);
    setzeTeil(e, { art: "rechen", text: "+" });
    zeigeAuf(e, "B1");
    loesche(e);
    dollar(e);
    expect(e).toEqual(kopie);
  });
});

describe("darf", () => {
  const passt = (formel: string, art: Parameters<typeof darf>[1]["art"], t: string) => darf(neueEingabe(formel), { art, text: t });

  it("erwartet am Anfang und nach Zeichen einen Wert", () => {
    for (const f of ["", "=1+", "=1<", "=(", "=SUMME(", "=SUMME(1;"]) {
      expect(darf(neueEingabe(f), zahlChip)).toBe(true);
      expect(passt(f, "bezug", "A1")).toBe(true);
      expect(passt(f, "funktion", "MIN(")).toBe(true);
      expect(passt(f, "auf", "(")).toBe(true);
      expect(passt(f, "rechen", "+")).toBe(false);
      expect(passt(f, "zu", ")")).toBe(false);
      expect(passt(f, "kaputt", "#BEZUG!")).toBe(false);
    }
    expect(passt("", "rechen", "-")).toBe(true);
    expect(passt("=1*", "rechen", "-")).toBe(true);
    expect(passt("=1-", "rechen", "-")).toBe(false);
  });

  it("lässt Bereiche nur als ganzes Argument zu", () => {
    expect(passt("=SUMME(", "bereich", "A1:A2")).toBe(true);
    expect(passt("=MAX(1;", "bereich", "A1:A2")).toBe(true);
    expect(passt("", "bereich", "A1:A2")).toBe(false);
    expect(passt("=WENN(", "bereich", "A1:A2")).toBe(false);
    expect(passt("=SUMME((", "bereich", "A1:A2")).toBe(false);
    expect(passt("=SUMME(1+", "bereich", "A1:A2")).toBe(false);
    expect(passt("=SUMME(A1:A2", "rechen", "+")).toBe(false);
    expect(passt("=SUMME(A1:A2", "vergleich", "<")).toBe(false);
    expect(passt("=SUMME(A1:A2", "trenner", ";")).toBe(true);
    expect(passt("=SUMME(A1:A2", "zu", ")")).toBe(true);
  });

  it("kennt Klammern und Vergleiche je Ebene", () => {
    expect(passt("=1", "zu", ")")).toBe(false);
    expect(passt("=(1", "zu", ")")).toBe(true);
    expect(passt("=(1", "trenner", ";")).toBe(false);
    expect(passt("=WENN(1", "trenner", ";")).toBe(true);
    expect(passt("=1", "zahl", "2")).toBe(false);
    expect(passt("=1<2", "vergleich", "<")).toBe(false);
    expect(passt("=(1<2)", "vergleich", "=")).toBe(true);
    expect(passt("=WENN(1<2;3", "vergleich", "=")).toBe(true);
    expect(passt("=1<(2", "vergleich", "=")).toBe(true);
    expect(passt("=WENN(1<(2)", "vergleich", "=")).toBe(false);
  });
});

describe("schliesseKlammern", () => {
  const zu = (tasten: string) => formelText(schliesseKlammern(uebernimm(tippe(tasten))));

  it("hängt fehlende Klammern an, wenn die Formel damit lesbar ist", () => {
    expect(zu("=summe(b2:b4")).toBe("=SUMME(B2:B4)");
    expect(zu("=(1+summe(a1")).toBe("=(1+SUMME(A1))");
  });

  it("lässt Unfertiges, wie es ist", () => {
    expect(zu("=summe(")).toBe("=SUMME(");
    expect(zu("=(1+")).toBe("=(1+");
  });
});
