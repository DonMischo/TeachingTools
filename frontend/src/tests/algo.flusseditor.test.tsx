/** Flussdiagramm-Zeichenfläche: Pfeilführung und Pfeil-Modus. */
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import FlussEditor, { weg } from "@/components/algo/FlussEditor";
import { BREITE, HOEHE, type Diagramm, type Knoten } from "@/lib/algo/fluss";

const W = BREITE / 2, H = HOEHE / 2;
const kasten = (id: string, x: number, y: number, typ: Knoten["typ"] = "io"): Knoten => ({ id, typ, text: id, x, y });

describe("weg: Pfeile verlassen den Kasten auf der Seite, auf der das Ziel liegt", () => {
  it("Ziel rechts daneben und etwas höher: rechts hinaus, links hinein", () => {
    // Die Lage aus der Fehlermeldung: »Eingabe Monat« steht rechts neben »Eingabe Tag«, 20 höher
    const s = kasten("tag", 110, 140), t = kasten("monat", 470, 120);
    const p = weg(s, t, [s, t], 0);
    expect(p[0]).toEqual([s.x + W, s.y]);
    expect(p[p.length - 1]).toEqual([t.x - W, t.y]);
    expect(Math.min(...p.map(q => q[0]))).toBeGreaterThanOrEqual(s.x + W);
  });

  it("Ziel rechts daneben auf gleicher Höhe: ein gerader Strich", () => {
    const s = kasten("a", 110, 140), t = kasten("b", 470, 140);
    expect(weg(s, t, [s, t], 0)).toEqual([[s.x + W, 140], [t.x - W, 140]]);
  });

  it("Ziel rechts daneben und nur wenig tiefer: seitlich hinein statt von oben durch den Kasten", () => {
    const s = kasten("a", 110, 140), t = kasten("b", 470, 160);
    const p = weg(s, t, [s, t], 0);
    expect(p[0]).toEqual([s.x + W, s.y]);
    expect(p[p.length - 1]).toEqual([t.x - W, t.y]);
  });

  it("Ziel links daneben auf gleicher Höhe: links hinaus, rechts hinein", () => {
    const s = kasten("a", 470, 140), t = kasten("b", 110, 150);
    const p = weg(s, t, [s, t], 0);
    expect(p[0]).toEqual([s.x - W, s.y]);
    expect(p[p.length - 1]).toEqual([t.x + W, t.y]);
  });

  it("waagerechte Ansicht: dieselbe Regel in Flussrichtung", () => {
    // gekippt läuft der Ablauf nach rechts; »daneben« heißt dann darunter
    const s = kasten("a", 140, 110), t = kasten("b", 120, 300);
    const p = weg(s, t, [s, t], 0, true);
    expect(p[0]).toEqual([s.x, s.y + H]);
    expect(p[p.length - 1]).toEqual([t.x, t.y - H]);
  });

  it("unverändert: geradeaus nach unten, Abzweig nach rechts, Rücksprung außen links", () => {
    const a = kasten("a", 110, 40), b = kasten("b", 110, 132), c = kasten("c", 330, 224);
    expect(weg(a, b, [a, b, c], 0)).toEqual([[110, 40 + H], [110, 132 - H]]);
    expect(weg(b, c, [a, b, c], 0)).toEqual([[110 + W, 132], [330, 132], [330, 224 - H]]);
    const zurueck = weg(b, a, [a, b, c], 0);
    expect(zurueck[0]).toEqual([110 - W, 132]);
    expect(zurueck[1][0]).toBeLessThan(110 - W);
    // Rücksprung aus dem Seitenast zur Raute oben links: weiter außen herum
    const schleife = weg(c, a, [a, b, c], 0);
    expect(schleife[schleife.length - 1]).toEqual([110 - W, 40]);
  });
});

describe("FlussEditor: Pfeil-Modus", () => {
  // jsdom kennt getScreenCTM nicht; die Mausposition spielt in diesen Tests keine Rolle
  beforeAll(() => { (SVGElement.prototype as unknown as { getScreenCTM: () => null }).getScreenCTM = () => null; });
  const d: Diagramm = { knoten: [kasten("s", 110, 40, "start"), kasten("a", 110, 132, "aktion"), kasten("e", 110, 224, "ende")], kanten: [] };
  const klick = (id: string) => { const g = screen.getByTestId(`knoten-${id}`); fireEvent.pointerDown(g); fireEvent.pointerUp(g); };

  it("ist beim Bauen von Anfang an eingeschaltet: zwei Klicks ziehen einen Pfeil", () => {
    const onChange = vi.fn();
    render(<FlussEditor d={d} onChange={onChange} modus="bearbeiten" />);
    expect(screen.getByRole("button", { name: /Pfeil-Modus an/ })).toBeTruthy();
    klick("s"); klick("a");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].kanten).toEqual([{ von: "s", nach: "a" }]);
  });

  it("der alte Weg ist weg: kein Knopf »Pfeil von hier«, auch bei ausgeschaltetem Pfeil-Modus", () => {
    render(<FlussEditor d={d} onChange={() => {}} modus="bearbeiten" />);
    klick("a");
    expect(screen.queryByText(/Pfeil von hier/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Pfeil-Modus an/ }));
    klick("a");
    expect(screen.queryByText(/Pfeil von hier/)).toBeNull();
    expect(screen.getByTestId("knoten-a").querySelector("circle")).toBeNull();
  });

  it("im Pfeil-Modus lässt sich der Kasten trotzdem beschriften, und Tippen bricht den Pfeil ab", () => {
    const onChange = vi.fn();
    render(<FlussEditor d={d} onChange={onChange} modus="bearbeiten" />);
    klick("a");
    const feld = screen.getByDisplayValue("a");
    fireEvent.change(feld, { target: { value: "Wasser kochen" } });
    expect(onChange.mock.calls[0][0].knoten[1].text).toBe("Wasser kochen");
    // nach dem Tippen wählt der nächste Klick nur aus und zieht keinen Pfeil
    klick("e");
    expect(onChange.mock.calls.every(c => c[0].kanten.length === 0)).toBe(true);
  });

  it("ein gelöschter Kasten bleibt nicht als Pfeilanfang stehen", () => {
    const onChange = vi.fn();
    render(<FlussEditor d={d} onChange={onChange} modus="bearbeiten" />);
    klick("a");
    fireEvent.click(screen.getByRole("button", { name: /Kasten löschen/ }));
    expect(() => klick("e")).not.toThrow();
    expect(onChange.mock.calls.every(c => c[0].kanten.length === 0)).toBe(true);
  });
});
