/** Spiel »Finde es!«: die Oberfläche. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Finden } from "@/components/anatomie/Finden";
import type { Schicht } from "@/components/anatomie/PixelAnsicht";
import { SimMelden } from "@/hooks/useSimStand";
import { name, teil } from "@/lib/anatomie/teile";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

/** Zwei Teile nebeneinander (10 × 10 Punkte), darunter ist das Bild leer. */
const IDS = ["os-frontale", "os-zygomaticum"];
const ORT: Record<string, number> = { "os-frontale": 2, "os-zygomaticum": 25 };
const ids = new Uint16Array(40 * 30);
IDS.forEach((id, i) => {
  for (let y = 2; y < 12; y++) ids.fill(i + 1, y * 40 + ORT[id], y * 40 + ORT[id] + 10);
});
const SCHICHTEN: Schicht[] = [{
  id: "a", name: "Außen",
  bild: { breite: 40, hoehe: 30, ids, teile: IDS.map(t => ({ teil: t })), farben: new Uint8ClampedArray(40 * 30 * 4) },
}];

const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
const zeige = () => render(<SimMelden.Provider value={melden}><Finden schichten={SCHICHTEN} bereich="Probe" /></SimMelden.Provider>);

const wort = (id: string) => name(teil(id), "alltag");
const gesucht = () => IDS.find(id => screen.getByRole("heading").textContent === `Finde:${wort(id)}`)!;
const anderes = (id: string) => IDS.find(x => x !== id)!;

/** Die Zeichenfläche liegt zehnfach vergrößert oben links. */
function tippe(id: string | null) {
  const canvas = screen.getByRole("application").querySelector("canvas")!;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
  fireEvent.click(canvas, { clientX: id ? (ORT[id] + 5) * 10 : 200, clientY: id ? 70 : 250 });
}
const weiter = () => fireEvent.click(screen.getByRole("button", { name: "Weiter" }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("Finde es!", () => {
  it("verrät vor der Antwort nichts", () => {
    const { container } = zeige();
    const falsch = wort(anderes(gesucht()));
    const canvas = screen.getByRole("application").querySelector("canvas")!;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
    fireEvent.pointerMove(canvas, { clientX: (ORT[anderes(gesucht())] + 5) * 10, clientY: 70 });
    expect(screen.queryByTestId("schild")).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(container.innerHTML).not.toContain(falsch);
  });

  it("lobt den richtigen Treffer und geht weiter", () => {
    zeige();
    const id = gesucht();
    tippe(id);
    expect(screen.getByText(`✓ Richtig: ${wort(id)}.`)).toBeInTheDocument();
    expect(screen.getByText(teil(id).text)).toBeInTheDocument();
    expect(screen.queryByText(/Gewählt/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weiter" })).toHaveFocus();
    weiter();
    expect(screen.getByText("2 von 2")).toBeInTheDocument();
    expect(gesucht()).toBe(anderes(id));
  });

  it("zählt Leeres nicht, sagt beim Fehler das getroffene Teil und löst beim zweiten auf", () => {
    zeige();
    const id = gesucht();
    tippe(null);
    expect(screen.getByText("Dort liegt kein Teil.")).toBeInTheDocument();
    tippe(anderes(id));
    expect(screen.getByText(`✗ Du hast getroffen: ${wort(anderes(id))}. Gesucht ist: ${wort(id)}.`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Weiter" })).not.toBeInTheDocument();
    tippe(anderes(id));
    expect(screen.getByText(`✗ Noch nicht. Hier ist es markiert: ${wort(id)}.`)).toBeInTheDocument();
    expect(screen.getByText(teil(id).text)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weiter" })).toBeInTheDocument();
  });

  it("zeigt am Ende Punkte und Verfehltes, meldet einmal und beginnt neu", () => {
    zeige();
    const id = gesucht();
    tippe(anderes(id));
    tippe(anderes(id));
    weiter();
    tippe(gesucht());
    weiter();
    expect(screen.getByRole("heading", { name: "1 von 2 Punkten" })).toBeInTheDocument();
    expect(melden.geloest).toHaveBeenCalledTimes(1);
    expect(melden.geloest).toHaveBeenCalledWith("finden", false, `Probe: 1 von 2 gefunden, verfehlt: ${wort(id)}`);
    fireEvent.click(screen.getByRole("button", { name: wort(id) }));
    expect(screen.getByText(teil(id).text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Neue Runde" }));
    expect(screen.getByText("1 von 2")).toBeInTheDocument();
  });
});
