/** Rahmen und Schichten-Betrachter der Sim »Anatomie«. */
import { useState, type ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import Anatomie from "@/components/anatomie/Anatomie";
import { PixelAnsicht, type Schicht } from "@/components/anatomie/PixelAnsicht";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { usePixelMass } from "@/components/anatomie/usePixelMass";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

/** 40 × 30 Punkte; jedes Rechteck [x, y, breit, hoch] bekommt ein Teil. */
function probe(...rechtecke: [string, number, number, number, number][]): PixelBild {
  const breite = 40, hoehe = 30;
  const ids = new Uint16Array(breite * hoehe);
  rechtecke.forEach(([, x0, y0, b, h], i) => {
    for (let y = y0; y < y0 + h; y++) ids.fill(i + 1, y * breite + x0, y * breite + x0 + b);
  });
  return { breite, hoehe, ids, teile: rechtecke.map(([teil]) => ({ teil })), farben: new Uint8ClampedArray(breite * hoehe * 4) };
}

const EBENEN: Schicht[] = [
  { id: "aussen", name: "Außen", bild: probe(["os-frontale", 2, 2, 10, 10], ["os-sphenoidale", 25, 15, 10, 10]) },
  { id: "innen", name: "Innen", bild: probe(["os-zygomaticum", 2, 2, 10, 10]) },
];

function Betrachter(p: Partial<ComponentProps<typeof PixelAnsicht>>) {
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  return (
    <PixelAnsicht ebenen={EBENEN} ebene={0} namen="alltag" klasse={6} linse={false} linsenRadius={5} beschriftet={false}
      gewaehlt={gewaehlt} onWahl={setGewaehlt} {...p} />
  );
}

/** Die Zeichenfläche liegt zehnfach vergrößert oben links. */
function tippe(clientX: number, clientY: number) {
  const canvas = screen.getByRole("application").querySelector("canvas")!;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
  fireEvent.click(canvas, { clientX, clientY });
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("Schichten-Betrachter", () => {
  it("wählt beim Klick das Teil darunter", () => {
    render(<Betrachter />);
    tippe(55, 55);
    expect(screen.getByText("Gewählt: Stirnbein.")).toBeInTheDocument();
  });

  it("trifft durch die Linse das Teil der inneren Schicht und bietet den Wechsel an", () => {
    const onEbene = vi.fn();
    render(<Betrachter linse onEbene={onEbene} />);
    tippe(55, 55);
    expect(screen.getByText(/Gewählt: Wangenknochen\. Zu sehen in der Schicht »Innen«/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Zur Schicht »Innen«" }));
    expect(onEbene).toHaveBeenCalledWith(1);
  });

  it("wählt mit Pfeiltasten und Eingabetaste", () => {
    render(<Betrachter />);
    const flaeche = screen.getByRole("application");
    for (const key of ["ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowUp", "ArrowUp"]) fireEvent.keyDown(flaeche, { key });
    fireEvent.keyDown(flaeche, { key: "Enter" });
    expect(screen.getByText("Gewählt: Stirnbein.")).toBeInTheDocument();
  });

  it("beschriftet nach Klasse, in der Fachsprache lateinisch", () => {
    const { rerender } = render(<Betrachter beschriftet />);
    const legende = () => within(screen.getByRole("list", { name: "Legende" })).getAllByRole("button").map(b => b.textContent);
    expect(legende()).toEqual(["1 · Stirnbein"]);
    rerender(<Betrachter beschriftet klasse={10} namen="fach" />);
    expect(legende()).toEqual(["1 · Os frontale", "2 · Os sphenoidale"]);
  });
});

describe("Darstellung", () => {
  it("setzt das Namensschild über die Linse, ohne Platz darunter", () => {
    render(<Betrachter linse />);
    const canvas = screen.getByRole("application").querySelector("canvas")!;
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 40, height: 30 }) as DOMRect;
    const schild = () => screen.getByTestId("schild").style.transform;
    fireEvent.pointerMove(canvas, { clientX: 5, clientY: 5 });
    // Oben am Bildrand ist über dem Ring kein Platz.
    expect(schild()).toMatch(/, 0(px)?\)$/);
  });

  it("kommt versteckt (Breite 0) zurecht und misst beim Sichtbarwerden neu", () => {
    let messen = () => {};
    vi.stubGlobal("ResizeObserver", class {
      constructor(f: () => void) { messen = f; }
      observe() {}
      disconnect() {}
    });
    let breite = 0;
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => breite);
    render(<Leinwand bild={EBENEN[0].bild} name="Probe" />);
    const flaeche = screen.getByRole("img", { name: "Probe" });
    expect(flaeche.style.width).toBe("40px");
    breite = 130;
    act(() => messen());
    expect(flaeche.style.width).toBe("120px");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});

describe("usePixelMass", () => {
  it.each([
    ["füllt den Platz, wenn Abrunden zu viel verschenkt", 327, 1.75, 4, 327],
    ["bleibt sonst ganzzahlig", 700, 1, 4, 640],
    ["hält die Höchststufe ein", 1000, 1, 2, 640],
  ])("%s", (_, platz, dpr, maxStufe, breite) => {
    vi.stubGlobal("devicePixelRatio", dpr);
    const element = document.createElement("div");
    Object.defineProperty(element, "clientWidth", { value: platz });
    const { result } = renderHook(() => usePixelMass(320, maxStufe));
    act(() => result.current.ref(element));
    expect(result.current.cssBreite).toBeCloseTo(breite);
    vi.unstubAllGlobals();
  });
});

describe("Sim", () => {
  it("eine Station legt Klasse und Namen fest, ohne den eigenen Stand zu ändern", () => {
    localStorage.setItem("hp_modul_anatomie", JSON.stringify({ namen: "alltag", klasse: 6 }));
    render(<Anatomie vorgabe={{ reiter: "knochen", klasse: "10", namen: "fach" }} />);
    expect(screen.queryByRole("group", { name: "Namen" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Beschriftung für Klasse" })).not.toBeInTheDocument();
    expect(screen.getByText(/Klasse 10,/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Os frontale/ })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("hp_modul_anatomie")!)).toEqual({ namen: "alltag", klasse: 6 });
  });

  it("eine Vorgabe legt Reiter und Blatt fest", () => {
    render(<Anatomie vorgabe={{ reiter: "knochen" }} />);
    expect(screen.queryByRole("button", { name: /Auge/ })).not.toBeInTheDocument();
    expect(screen.getByText(/206 Knochen/)).toBeInTheDocument();
  });

  it("zeigt zum gewählten Teil der Liste die Karte", () => {
    render(<Anatomie />);
    fireEvent.click(screen.getByRole("button", { name: /Skelett/ }));
    expect(screen.getByText("Tippe ein Teil an oder wähle es in der Liste.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Jochbein|Wangenknochen/ }));
    const karte = screen.getByRole("region", { name: "Gewähltes Teil" });
    expect(within(karte).getByRole("heading", { name: "Wangenknochen" })).toBeInTheDocument();
    expect(within(karte).getByText("2 × im Körper (links und rechts)")).toBeInTheDocument();
  });

  it("sucht in der Liste", () => {
    render(<Anatomie vorgabe={{ reiter: "knochen" }} />);
    fireEvent.change(screen.getByLabelText("Teil suchen"), { target: { value: "schluesselbein" } });
    expect(screen.getByRole("button", { name: /Schlüsselbein/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Stirnbein/ })).not.toBeInTheDocument();
  });

  it("merkt sich Namen und Klasse", () => {
    render(<Anatomie vorgabe={{ reiter: "knochen" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Fachsprache" }));
    fireEvent.click(screen.getByRole("button", { name: "8" }));
    expect(JSON.parse(localStorage.getItem("hp_modul_anatomie")!)).toEqual({ namen: "fach", klasse: 8 });
    expect(screen.getByRole("button", { name: /Os frontale/ })).toBeInTheDocument();
  });

  it("zeigt beim Auge den Aufbau mit Schichten und Linse", () => {
    render(<Anatomie vorgabe={{ blatt: "aufbau" }} />);
    expect(screen.getByRole("button", { name: /Schnitt: Blick hinein/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /Röntgenlinse/ }));
    expect(screen.getByRole("button", { name: /Außen/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("slider", { name: "Größe der Linse" })).toBeInTheDocument();
  });
});
