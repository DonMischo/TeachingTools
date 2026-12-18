/**
 * Kettenbörse: Was auf den Draht geht, passt zu den Regeln des Servers
 * (api/routers/physik_live.py), und das Panel zeigt, was die Klasse geteilt hat.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Kettenboerse, artenText } from "@/components/physik/baukasten/Kettenboerse";
import { BAUPLAENE } from "@/lib/physik/kern/bauplan";
import { alsKette, type Boerse } from "@/lib/physik/live";

const KENNUNG = /^[A-Za-z0-9_.:-]{1,48}$/;
function frei(x: unknown, tiefe = 0): boolean {
  if (tiefe > 8) return false;
  if (x === null || typeof x === "boolean") return true;
  if (typeof x === "number") return Number.isFinite(x) && Math.abs(x) < 1e9;
  if (typeof x === "string") return KENNUNG.test(x);
  if (Array.isArray(x)) return x.length <= 400 && x.every(v => frei(v, tiefe + 1));
  if (typeof x === "object") return Object.entries(x).every(([k, v]) => KENNUNG.test(k) && frei(v, tiefe + 1));
  return false;
}

describe("Was auf den Draht geht", () => {
  for (const p of BAUPLAENE) {
    it(`»${p.name}« besteht die Regeln des Servers (kein Text, klein genug)`, () => {
      const k = alsKette({ ...p.aufbau, titel: "Mein geheimer Titel!" });
      expect("titel" in k).toBe(false);
      expect(frei(k)).toBe(true);
      expect(JSON.stringify(k).length).toBeLessThan(40_000);
      expect(k.teile.length).toBeLessThanOrEqual(60);
      expect(k.verbinder.length).toBeLessThanOrEqual(120);
    });
  }
});

const boerse = (p: Partial<Boerse> = {}): Boerse => ({
  verbunden: true, leitung: false, fehler: null,
  ketten: [
    { id: 2, von: "Ben", meine: false, teile: 3, arten: { kugel: 2, brett: 1 }, t: 1 },
    { id: 1, von: "Anna", meine: true, teile: 1, arten: { magnet: 1 }, t: 0 },
  ],
  teilen: () => {}, zurueck: () => {}, holen: () => {}, entfernen: () => {}, leeren: () => {}, ...p,
});

describe("Kettenbörse als Oberfläche", () => {
  it("nennt die Arten mit Zahl und deutschem Namen", () => {
    expect(artenText({ kugel: 2, brett: 1 })).toBe("2 × Murmel, 1 × Brett");
  });

  it("zeigt Ketten, lädt eine fremde und teilt die eigene", () => {
    const holen = vi.fn(), teilen = vi.fn();
    render(<Kettenboerse boerse={boerse({ holen })} leer={false} onTeilen={teilen} onZu={() => {}} />);
    expect(screen.getByText("Von Ben")).toBeTruthy();
    expect(screen.getByText("Deine Kette")).toBeTruthy();
    // Die eigene Kette lädt man nicht von der Börse.
    expect(screen.getAllByText(/Kopie laden/).length).toBe(1);
    fireEvent.click(screen.getByText(/Kopie laden/));
    expect(holen).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByText(/Meine Kette neu teilen/));
    expect(teilen).toHaveBeenCalled();
  });

  it("nur die Leitung kann entfernen und leeren", () => {
    const { rerender } = render(<Kettenboerse boerse={boerse()} leer={false} onTeilen={() => {}} onZu={() => {}} />);
    expect(screen.queryByText("Börse leeren")).toBeNull();
    expect(screen.queryByLabelText("Kette von Ben entfernen")).toBeNull();
    const entfernen = vi.fn();
    rerender(<Kettenboerse boerse={boerse({ leitung: true, entfernen })} leer={false} onTeilen={() => {}} onZu={() => {}} />);
    expect(screen.getByText("Börse leeren")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Kette von Ben entfernen"));
    expect(entfernen).toHaveBeenCalledWith(2);
  });

  it("teilen geht nicht mit leerem Tisch oder ohne Verbindung und meldet Fehler", () => {
    render(<Kettenboerse boerse={boerse({ fehler: "zu_schnell" })} leer onTeilen={() => {}} onZu={() => {}} />);
    expect((screen.getByText(/Meine Kette neu teilen/) as HTMLButtonElement).closest("button")!.disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toMatch(/gerade erst/);
  });

  it("sagt, wenn noch nichts da ist", () => {
    render(<Kettenboerse boerse={boerse({ ketten: [] })} leer={false} onTeilen={() => {}} onZu={() => {}} />);
    expect(screen.getByText(/Noch hat niemand/)).toBeTruthy();
  });
});
