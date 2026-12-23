import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Auslese from "@/components/auslese/Auslese";
import { Kurve } from "@/components/auslese/Kurve";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/components/auslese/useRinde", () => {
  const rinde = { bild: { width: 960, height: 1500 }, buehne: { breite: 960, hoehe: 600 }, einheit: 759 };
  return { useRinde: () => rinde };
});
// Die Jagd selbst braucht ein Canvas; hier zählt nur, was sie zurückgibt
vi.mock("@/components/auslese/Jagd", () => ({
  Jagd: ({ titel, onEnde }: { titel: string; onEnde: (funde: number[]) => void }) => (
    <button type="button" onClick={() => onEnde(Array.from({ length: 12 }, (_, i) => i % 5))}>{titel}: jagen</button>
  ),
}));

const klicke = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const waehle = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const text = () => document.body.textContent ?? "";

function jage(anzahl: number) {
  for (let nr = 1; nr <= anzahl; nr++) {
    klicke(`Jagd ${nr} von ${anzahl}: jagen`);
    expect(screen.getByRole("heading", { name: `Jagd ${nr} von ${anzahl} ist vorbei` })).toBeInTheDocument();
    expect(text()).not.toMatch(/am seltensten|bekamen Nachwuchs/);
    klicke(nr < anzahl ? `Weiter zu Jagd ${nr + 1}` : "Zur Auflösung");
  }
}

beforeEach(() => {
  localStorage.clear();
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
});

describe("auslese", () => {
  it("führt durch beide Runden und verrät die Regel erst in der Auflösung", () => {
    render(<Auslese />);
    const los = () => screen.getByRole("button", { name: "Festlegen und losfliegen" });
    expect(los()).toBeDisabled();
    waehle("Der Rinde ähnlicher");
    expect(los()).toBeDisabled();
    waehle("Das ist reiner Zufall");
    expect(text()).not.toMatch(/am seltensten|bekamen Nachwuchs/);
    fireEvent.click(los());
    jage(8);

    expect(text()).toMatch(/am seltensten/);
    expect(text()).toMatch(/bekamen Nachwuchs/);
    expect(screen.getByText("Du hast gesagt: »Der Rinde ähnlicher«")).toBeInTheDocument();
    expect(screen.getByText(/^(Das ist eingetroffen\.|Es kam anders\.)$/)).toBeInTheDocument();
    for (const titel of ["Am Anfang", "Nach 8 Generationen, von dir gejagt", "Nach 8 Generationen, ausgelost"]) {
      expect(screen.getByText(titel)).toBeInTheDocument();
    }

    klicke("Zweite Runde: Alle gleich");
    waehle("Sie bleiben, wie sie sind");
    fireEvent.click(los());
    jage(4);
    expect(screen.getByRole("heading", { name: /nichts ist passiert/ })).toBeInTheDocument();
    expect(screen.getByText("Das ist eingetroffen.")).toBeInTheDocument();

    klicke("Noch einmal spielen");
    expect(screen.getByRole("heading", { name: "Erst vorhersagen, dann jagen" })).toBeInTheDocument();
    expect(los()).toBeDisabled();
  });

  it("die Kurve nennt Reihen und letzten Wert", () => {
    render(<Kurve xAnzahl={8} xVon={1} xTitel="Jagd" yTitel="erwischt" reihen={[
      { name: "Runde 1", werte: [0.25, 0.5], farbe: "muted" },
      { name: "Alle gleich", werte: [0.44], farbe: "accent" },
    ]} />);
    expect(screen.getByText("Runde 1")).toBeInTheDocument();
    expect(screen.getByText("Alle gleich")).toBeInTheDocument();
    expect(screen.getByText("50 %", { selector: "text[font-weight]" })).toBeInTheDocument();
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("Runde 1: 25 %, 50 %");
  });
});

describe("auslese: Jagd", () => {
  it("läuft ohne Tipps durch und meldet genau einmal zwölf Funde", async () => {
    // Zeichenfläche, die alles schluckt
    const verlauf = { addColorStop: () => {} };
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (ziel, name: string) => name in ziel ? ziel[name]
        : name === "createRadialGradient" ? () => verlauf
        : name === "createImageData" ? (b: number, h: number) => ({ data: new Uint8ClampedArray(b * h * 4) })
        : () => {},
    });
    HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    const { Jagd } = await vi.importActual<typeof import("@/components/auslese/Jagd")>("@/components/auslese/Jagd");
    const { neuesSpiel } = await vi.importActual<typeof import("@/lib/auslese/spiel")>("@/lib/auslese/spiel");
    const onEnde = vi.fn();
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setInterval", "clearInterval"] });
    const rinde = { bild: { width: 960, height: 1500 } as HTMLCanvasElement, buehne: { breite: 960, hoehe: 600 }, einheit: 759 };
    render(<Jagd rinde={rinde} pop={neuesSpiel(1).runde1.gejagt[0]} titel="Jagd 1 von 8" seed={3} onEnde={onEnde} />);
    act(() => { vi.advanceTimersByTime(60_000); });
    vi.useRealTimers();
    expect(onEnde).toHaveBeenCalledTimes(1);
    expect(onEnde.mock.calls[0][0]).toEqual(Array(12).fill(0));
  }, 60_000);
});
