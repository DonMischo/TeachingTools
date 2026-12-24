/** Die Blätter »Herzschlag« und »Blutkreislauf«: Bedienung, Klappenanzeige, Ton erst nach dem Tippen, Spiel. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import Herzschlag from "@/components/anatomie/organe/Herzschlag";
import Kreislauf from "@/components/anatomie/organe/Kreislauf";
import { SimMelden } from "@/hooks/useSimStand";
import { STATIONEN } from "@/lib/anatomie/herz/kreislauf";
import { PEGEL } from "@/lib/anatomie/herz/ton";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

let kontexte: Attrappe[] = [];
let toene = 0;
const param = (werte: number[]) => ({
  set value(v: number) { werte.push(v); },
  setValueAtTime: (v: number) => { werte.push(v); },
  linearRampToValueAtTime: (v: number) => { werte.push(v); },
});
class Attrappe {
  currentTime = 0; destination = {}; laut: number[] = []; zu = false;
  constructor() { kontexte.push(this); }
  createGain() { return { gain: param(this.laut), connect() {} }; }
  createOscillator() { return { frequency: param([]), connect() {}, start() { toene++; }, stop() {} }; }
  resume() { return Promise.resolve(); }
  close() { this.zu = true; return Promise.resolve(); }
}

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("AudioContext", Attrappe);
});
beforeEach(() => { vi.useFakeTimers(); kontexte = []; toene = 0; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

function oeffne(kind: React.ReactNode) {
  const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
  const aussen = render(
    <SimMelden.Provider value={melden}><Einstellungen.Provider value={{ namen: "alltag", klasse: 8 }}>{kind}</Einstellungen.Provider></SimMelden.Provider>);
  return { ...aussen, melden };
}
const knopf = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
const laufe = (s: number) => act(async () => { await vi.advanceTimersByTimeAsync(s * 1000); });
const text = () => document.body.textContent!;

describe("Herzschlag", () => {
  it("die Abschnitte halten an und zeigen die Klappen", async () => {
    oeffne(<Herzschlag />);
    await knopf("3 Kammern pumpen");
    expect(text()).toContain("Segelklappen zu, Taschenklappen offen");
    await knopf("2 Segelklappen schließen");
    expect(text()).toContain("Segelklappen zu, Taschenklappen zu");
    await knopf("4 Kammern füllen sich");
    expect(text()).toContain("Segelklappen offen, Taschenklappen zu");
    await laufe(5);
    expect(text()).toContain("Segelklappen offen, Taschenklappen zu");
  });

  it("Puls ändert die Litermenge", async () => {
    oeffne(<Herzschlag />);
    expect(text()).toContain("etwa 4,9 Liter");
    await knopf("Sprint 180");
    expect(text()).toContain("etwa 19,8 Liter");
    fireEvent.change(screen.getByRole("slider", { name: "Schläge je Minute" }), { target: { value: "55" } });
    expect(text()).toContain("etwa 3,9 Liter");
  });

  it("kein Ton ohne Tippen, leise, beim Ausschalten zu", async () => {
    oeffne(<Herzschlag />);
    await laufe(3);
    expect(kontexte).toHaveLength(0);
    await knopf("🔊 Herztöne anhören");
    await laufe(8);
    expect(toene).toBeGreaterThanOrEqual(2);
    expect(Math.max(...kontexte[0].laut)).toBeLessThanOrEqual(1);
    expect(kontexte[0].laut[0]).toBe(PEGEL);
    await knopf("🔇 Herztöne aus");
    expect(kontexte[0].zu).toBe(true);
  });
});

describe("Blutkreislauf", () => {
  it("Sport verschiebt die Anteile", async () => {
    oeffne(<Kreislauf />);
    expect(text()).toContain("5 Liter");
    await knopf("Sport");
    expect(text()).toContain("80 %");
    expect(text()).toContain("20 Liter");
  });

  it("dem Blutkörperchen Station für Station folgen, einmal melden", async () => {
    const { melden } = oeffne(<Kreislauf />);
    await knopf("Los geht's");
    for (let n = 1; n < STATIONEN.length; n++) { await knopf("Weiter"); await laufe(2); }
    expect(text()).toContain("10. Organe:");
    expect(melden.erkundet).toHaveBeenCalledTimes(1);
  });

  it("das Spiel meldet den richtigen Weg", async () => {
    const { melden } = oeffne(<Kreislauf />);
    for (const s of STATIONEN) await knopf(s.kurz);
    expect(melden.geloest).toHaveBeenCalledWith("blutweg", true, "Weg des Blutes richtig geordnet");
  });
});
