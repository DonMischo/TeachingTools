/** Blatt »Reaktionsrennen«: Feld mit Maus und Tasten, Meldung ohne Zahlen, Zeitlupe, Bilder. */
import { act, cleanup, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Reaktion from "@/components/anatomie/adern/Reaktion";
import { fahrtbild, ladeBilder } from "@/components/anatomie/adern/ReaktionFahrt";
import { etappen } from "@/lib/anatomie/reaktion/strecke";
import { TEILE } from "@/lib/anatomie/teile";

const erkundet = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/hooks/useSimStand", () => ({ useSimMelden: () => ({ erkundet, geloest: vi.fn(), gespielt: vi.fn() }) }));

const wenig = (matches: boolean) => vi.stubGlobal("matchMedia", () => ({ matches, addEventListener() {}, removeEventListener() {} }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
beforeEach(() => {
  wenig(false);
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
  // Das Licht-Signal ist immer bei 10 000 ms gemalt.
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { cb(10_000); return 0; });
  erkundet.mockClear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const feld = () => within(screen.getByRole("region", { name: "Messung" })).getAllByRole("button")[2];
function druecke(art: "pointerDown" | "keyDown", zeit: number, init?: object) {
  const e = createEvent[art](feld(), init);
  Object.defineProperty(e, "timeStamp", { value: zeit });
  fireEvent(feld(), e);
}
const starte = () => { druecke("pointerDown", 0); fireEvent.click(feld()); };
const warte = () => act(() => { vi.advanceTimersByTime(1200); });

describe("Messfeld", () => {
  it("fünf Versuche ergeben den Median; gemeldet wird einmal und ohne Zahlen", () => {
    render(<Reaktion />);
    for (const ms of [300, 250, 270, 290, 260, 200]) {
      starte();
      warte();
      expect(feld().textContent).toContain("Jetzt!");
      druecke("pointerDown", 10_000 + ms);
      fireEvent.click(feld()); // der Klick zum selben Druck startet nichts
      expect(feld().textContent).toContain(`${ms} ms`);
    }
    expect(erkundet.mock.calls).toEqual([["Reaktionsrennen gespielt", "reaktion"]]);
    // der sechste Versuch hat eine neue Runde begonnen
    expect(screen.getByText("Versuch 1 von 5 geschafft")).toBeTruthy();
  });

  it("Tasten zählen, gehaltene Tasten nicht", () => {
    render(<Reaktion />);
    druecke("keyDown", 0, { key: "Enter" });
    fireEvent.click(feld());
    expect(feld().textContent).toContain("Warte");
    druecke("keyDown", 500, { key: "Enter", repeat: true });
    expect(feld().textContent).toContain("Warte");
    warte();
    druecke("keyDown", 10_200, { key: " ", repeat: true });
    expect(feld().textContent).toContain("Jetzt!");
    druecke("keyDown", 10_222, { key: " " });
    expect(feld().textContent).toContain("222 ms");
    expect(screen.getByRole("list", { name: "Deine Zeiten" }).children).toHaveLength(1);
  });

  it("zu früh und verpasst werden wiederholt", () => {
    render(<Reaktion />);
    starte();
    druecke("pointerDown", 100);
    fireEvent.click(feld());
    expect(feld().textContent).toContain("Zu früh");
    warte();
    expect(feld().textContent).not.toContain("Jetzt!");
    starte();
    warte();
    act(() => { vi.advanceTimersByTime(1700); });
    expect(feld().textContent).toContain("Verpasst");
    expect(screen.getByText("Versuch 0 von 5 geschafft")).toBeTruthy();
  });

  it("die Reihenfolge ist gemischt, ohne dass etwas an seinem Platz steht", () => {
    render(<Reaktion />);
    const knoepfe = within(screen.getByRole("region", { name: "Reihenfolge" })).getAllByRole("button").map(b => b.textContent);
    const richtig = ["Reiz", "Sinneszelle", "Nerv zum Gehirn", "Gehirn", "Rückenmark", "Nerv zum Muskel", "Muskel"];
    expect([...knoepfe].sort()).toEqual([...richtig].sort());
    knoepfe.forEach((k, i) => expect(k).not.toBe(richtig[i]));
  });

  it("ohne AudioContext ist »Hören« gesperrt und sagt warum", () => {
    render(<Reaktion />);
    expect(screen.getByRole("button", { name: "Hören" })).toHaveProperty("disabled", true);
    expect(screen.getByText(/keinen Ton erzeugen/)).toBeTruthy();
  });
});

describe("Hören", () => {
  it("plant den Ton beim Start und misst ab seinem hörbaren Beginn", async () => {
    const getrennt = vi.fn(), geplant = vi.fn();
    const regler = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {} });
    vi.stubGlobal("AudioContext", class {
      currentTime = 3; outputLatency = 0.04; destination = {};
      resume = () => Promise.resolve();
      close = () => Promise.resolve();
      createGain = () => ({ gain: regler(), connect: (ziel: unknown) => ziel });
      createOscillator = () => ({ frequency: {}, connect: (ziel: unknown) => ziel, start: geplant, stop() {}, disconnect: getrennt });
    });
    vi.spyOn(performance, "now").mockReturnValue(20_000);
    render(<Reaktion />);
    fireEvent.click(screen.getByRole("button", { name: "Hören" }));
    const starteTon = async () => { druecke("pointerDown", 0); await act(async () => { fireEvent.click(feld()); }); };

    await starteTon();
    expect(geplant).toHaveBeenLastCalledWith(3 + 1.2);
    warte();
    expect(feld().textContent).toContain("Warte");
    druecke("pointerDown", 20_000 + 1200 + 40 + 187);
    expect(feld().textContent).toContain("187 ms");
    fireEvent.click(feld());

    await starteTon();
    getrennt.mockClear();
    druecke("pointerDown", 20_500);
    expect(feld().textContent).toContain("Zu früh");
    expect(getrennt).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

describe("Zeitlupe", () => {
  it("läuft vor der Messung mit einem Beispiel und lässt sich Station für Station gehen", () => {
    render(<Reaktion />);
    const bereich = within(screen.getByRole("region", { name: "Zeitlupe" }));
    expect(bereich.getByText("Beispiel")).toBeTruthy();
    const stationen = within(bereich.getByRole("list", { name: "Stationen" })).getAllByRole("button");
    expect(stationen).toHaveLength(6);
    expect(stationen[0].getAttribute("aria-current")).toBe("step");
    fireEvent.click(bereich.getByRole("button", { name: "⏭ Schritt" }));
    expect(stationen[1].getAttribute("aria-current")).toBe("step");
    fireEvent.click(stationen[5]);
    expect(bereich.getByRole("status").textContent).toContain("Sehne");
    expect(bereich.getByRole("button", { name: "▶ Abspielen" })).toBeTruthy();
  });

  it("bei wenig Bewegung gibt es nur Schritte", () => {
    wenig(true);
    render(<Reaktion />);
    expect(screen.queryByRole("button", { name: "▶ Abspielen" })).toBeNull();
    expect(screen.getByRole("button", { name: "⏭ Schritt" })).toBeTruthy();
  });

  it("die Linien liegen auf den Teilen des Kopfbildes, die sie meinen", async () => {
    vi.useRealTimers();
    const { kopf } = await ladeBilder();
    const nahe = ([x, y]: number[], teil: string) => {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const id = kopf.ids[(Math.round(y) + dy) * kopf.breite + Math.round(x) + dx];
          if (id && kopf.teile[id - 1].teil === teil) return true;
        }
      }
      return false;
    };
    const ende = (p: number[][]) => p[p.length - 1];
    const [sehen, hoeren] = [etappen("sehen", 250), etappen("hoeren", 210)];
    expect(nahe(sehen[1].stuecke[0].punkte[2], "nervus-opticus")).toBe(true);
    expect(nahe(ende(sehen[1].stuecke[1].punkte), "lobus-occipitalis")).toBe(true);
    expect(nahe(ende(hoeren[0].stuecke[0].punkte), "nervus-vestibulocochlearis")).toBe(true);
    expect(nahe(ende(hoeren[1].stuecke[1].punkte), "lobus-temporalis")).toBe(true);
    expect(nahe(ende(sehen[2].stuecke[0].punkte), "gyrus-praecentralis")).toBe(true);
    expect(nahe(sehen[3].stuecke[1].punkte[1], "pons")).toBe(true);
    expect(nahe(sehen[3].stuecke[1].punkte[2], "medulla-oblongata")).toBe(true);
  });

  it("jede Station gibt ein Fenster gleicher Größe mit bekannten Teilen", async () => {
    vi.useRealTimers();
    const bilder = await ladeBilder();
    const bekannt = new Set(TEILE.map(t => t.id));
    for (const sinn of ["sehen", "hoeren"] as const) {
      for (const e of etappen(sinn, 250)) {
        for (const u of [0, 0.5, 1]) {
          const b = fahrtbild(bilder, sinn, e, u);
          expect([b.breite, b.hoehe]).toEqual([240, 240]);
          expect(b.teile.filter(t => !bekannt.has(t.teil))).toEqual([]);
        }
      }
    }
  });
});
