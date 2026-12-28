import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Tippfehler from "@/components/tippfehler/Tippfehler";
import { GENE, PARTNER, TAKT_MAX, TAKT_MIN, auswerten, dauer, naechsterTakt, neuerLauf, partnerstrang, tippe, zaehle, zaehltNicht, type Abschrift, type Base } from "@/lib/tippfehler/abschrift";
import { mitAbschrift, tippfehlerAnsicht } from "@/lib/tippfehler/sitzung";
import { leererSimStand } from "@/lib/simStand";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

/** Tippt [Buchstabe, Zeitpunkt in Buchstabenlängen]. */
function schreibe(soll: string, tipps: [string, number][], takt = 1000) {
  const l = neuerLauf(soll, takt);
  for (const [b, p] of tipps) tippe(l, b as Base, p * takt);
  return auswerten(l, "farbe");
}
const mitte = (s: string): [string, number][] => [...s].map((b, i) => [b, i + 0.5]);
const arten = (a: Abschrift) => a.fehler.map(f => `${f.art}${f.i}`);

describe("Abschreiben", () => {
  it("der Partnerstrang ergibt abgeschrieben wieder das Gen", () => {
    expect(partnerstrang("ATGC")).toBe("TACG");
    for (const g of GENE) { expect(g.kopie).toHaveLength(27); expect(partnerstrang(partnerstrang(g.kopie))).toBe(g.kopie); }
  });
  it("sauber getippt gibt es keinen Fehler, in jedem Tempo", () => {
    for (const takt of [TAKT_MIN, 1000, TAKT_MAX]) for (const g of GENE) expect(schreibe(g.kopie, mitte(g.kopie), takt).fehler).toEqual([]);
  });
  it("wer immer etwas zu spät oder zu früh tippt, wird nicht bestraft", () => {
    for (const versatz of [-0.1, 0.05, 0.95, 1.1, 1.3]) for (const g of GENE)
      expect(schreibe(g.kopie, [...g.kopie].map((b, i) => [b, i + versatz])).fehler, `Versatz ${versatz}`).toEqual([]);
  });
  it("falsch, vergessen und doppelt werden als das gezählt, was sie sind", () => {
    const falsch = schreibe("ATGC", [["A", .5], ["C", 1.5], ["G", 2.5], ["C", 3.5]]);
    expect([arten(falsch), falsch.kopie]).toEqual([["vertauscht1"], "ACGC"]);
    const fehlt = schreibe("ATGC", [["A", .5], ["G", 2.5], ["C", 3.5]]);
    expect([arten(fehlt), fehlt.kopie]).toEqual([["fehlt1"], "AGC"]);
    const doppelt = schreibe("ATGC", [["A", .5], ["T", 1.4], ["T", 1.5], ["G", 2.5], ["C", 3.5]]);
    expect([arten(doppelt), doppelt.kopie, doppelt.fehler[0].platz]).toEqual([["doppelt1"], "ATTGC", 2]);
  });
  it("ein vergessener Buchstabe zieht den nächsten nicht mit hinein", () => {
    expect(arten(schreibe("ATGC", [["A", .5], ["G", 2.2], ["C", 3.5]]))).toEqual(["fehlt1"]);
  });
  it("ein prellender Finger verdoppelt, auch wenn danach derselbe Buchstabe kommt", () => {
    const a = schreibe("ATTC", [["A", .5], ["T", 1.9], ["T", 1.98], ["T", 2.5], ["C", 3.5]]);
    expect(a.kopie).toBe("ATTTC"); expect(arten(a)).toEqual(["doppelt1"]);
  });
  it("höchstens zwei Maschen je Buchstabe, und Tipps vor dem Start zählen nicht", () => {
    expect(schreibe("AT", [["C", -2], ["A", .3], ["A", .35], ["A", .4], ["A", .45], ["T", 1.5]]).kopie).toBe("AAT");
  });
  it("wildes Tippen zählt nicht mit, nichts tun auch nicht", () => {
    const g = GENE[0].kopie, wild = schreibe(g, [...g].map((b, i) => [PARTNER[b as Base], i + .5]));
    expect(zaehltNicht(wild)).toBe(true); expect(zaehltNicht(schreibe(g, []))).toBe(true);
    expect(zaehle([wild])).toMatchObject({ abschriften: 0, verrutscht: 1, vertauscht: 0 });
  });
  it("das Tempo folgt den Fehlern und bleibt in Grenzen", () => {
    const g = GENE[0].kopie, gut = schreibe(g, mitte(g)), einer = schreibe(g, mitte("C" + g.slice(1)));
    expect(naechsterTakt(gut)).toBeLessThan(1000); expect(naechsterTakt(einer)).toBeGreaterThan(1000);
    expect(naechsterTakt({ ...gut, takt: TAKT_MIN })).toBe(TAKT_MIN); expect(naechsterTakt({ ...einer, takt: TAKT_MAX })).toBe(TAKT_MAX);
  });
  it("die Lehrkraft sieht die Summen je Art", () => {
    const s = [schreibe("ATGC", [["A", .5], ["C", 1.5], ["C", 3.5]]), schreibe("AT", mitte("AT"))].reduce(mitAbschrift, leererSimStand());
    const wert = (id: string) => tippfehlerAnsicht().spalten.find(x => x.id === id)!.wert(s as never);
    expect(["abschriften", "vertauscht", "fehlt", "doppelt"].map(wert)).toEqual([2, 1, 1, 0]);
    expect(s.log[0].text).toContain("1 falsch, 1 fehlt, 0 doppelt");
  });
});

describe("Tippfehler auf dem Bildschirm", () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] }); });
  afterEach(() => vi.useRealTimers());
  const vor = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  const dauerMs = dauer(neuerLauf(GENE[0].kopie, 1000));

  it("ein Strang mit falschem Buchstaben endet beim Vergleich und nennt ihn erst dann", () => {
    render(<Tippfehler />);
    fireEvent.click(screen.getByRole("button", { name: "Los" }));
    vor(3500);
    [..."C" + GENE[0].kopie.slice(1)].forEach(b => { fireEvent.pointerDown(screen.getByRole("button", { name: b })); vor(1000); });
    expect(screen.queryByText(/statt/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ein Tippfehler" })).toBeInTheDocument();
    expect(screen.getByText("Buchstabe 1: C statt A.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aufhören" }));
    expect(screen.getByRole("heading", { name: "Ein Tippfehler in einem Strang" })).toBeInTheDocument();
  });
  it("während des Strangs steht nirgends, dass etwas falsch war", () => {
    render(<Tippfehler />);
    fireEvent.click(screen.getByRole("button", { name: "Los" }));
    vor(3500);
    fireEvent.pointerDown(screen.getByRole("button", { name: "C" }));
    expect(document.querySelector(".tf-voll")!.textContent).not.toMatch(/falsch|statt|Fehler/);
  });
  it("ohne einen Tipp geht es zurück zum Anfang", () => {
    render(<Tippfehler />);
    fireEvent.click(screen.getByRole("button", { name: "Los" }));
    vor(3001 + dauerMs);
    expect(screen.getByText(/Es kam kein Tipp an/)).toBeInTheDocument();
  });
});
