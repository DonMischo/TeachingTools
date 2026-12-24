/** Das Blatt »Haut«: drei Stufen, Melden beim Wärmehaushalt, Spiel und Zweipunkt-Test. */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Haut from "@/components/anatomie/organe/Haut";
import { SimMelden } from "@/hooks/useSimStand";
import { FRAGEN } from "@/lib/anatomie/haut/fragen";
import { RAETSEL } from "@/lib/anatomie/haut/fuehlen";
import { teil } from "@/lib/anatomie/teile";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const melden = () => {
  const m = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
  render(<SimMelden.Provider value={m}><Haut /></SimMelden.Provider>);
  return m;
};
const klick = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("Haut", () => {
  it("Fingerkuppe hat keine Haarteile", () => {
    melden();
    expect(screen.getByRole("button", { name: "Talgdrüse" })).toBeTruthy();
    klick("Fingerkuppe");
    expect(screen.queryByRole("button", { name: "Talgdrüse" })).toBeNull();
    expect(screen.getByRole("img", { name: "Haut der Fingerkuppe" })).toBeTruthy();
  });

  it("meldet erst einmal, wenn Schwitzen und Frieren gesehen sind", () => {
    const m = melden();
    const gemeldet = () => m.erkundet.mock.calls.filter(c => c[1] === "haut").length;
    klick("2 Warm und kalt");
    const regler = screen.getByRole("slider", { name: "Außentemperatur" });
    fireEvent.change(regler, { target: { value: "40" } });
    expect(gemeldet()).toBe(0);
    fireEvent.change(regler, { target: { value: "0" } });
    expect(screen.getByText(/Gänsehaut/)).toBeTruthy();
    fireEvent.change(regler, { target: { value: "45" } });
    expect(gemeldet()).toBe(1);
    klick("schwüle Luft");
    expect(screen.getByText(/Der Körper wird wärmer/)).toBeTruthy();
  });

  it("Spiel: mit einem Fehler geschafft, mit zweien nicht; Neustart geht", () => {
    const m = melden();
    klick("3 Fühlen");
    klick("Spiel starten");
    const spiel = within(screen.getByRole("region", { name: "Spiel" }));
    const tippe = (id: string) => fireEvent.click(spiel.getByRole("button", { name: teil(id).de }));
    const spiele = (fehler: number) => {
      for (let i = 0; i < fehler; i++) tippe(RAETSEL[0].fuehler === "cellula-tactus" ? "corpusculum-ruffini" : "cellula-tactus");
      for (const r of RAETSEL) tippe(r.fuehler);
    };
    spiele(1);
    expect(m.geloest).toHaveBeenLastCalledWith("haut-fuehler", true, expect.any(String));
    klick("Noch einmal");
    spiele(2);
    expect(m.geloest).toHaveBeenLastCalledWith("haut-fuehler", false, expect.any(String));
  });

  it("Zweipunkt-Test füllt die Tabelle, wenn beides erlebt ist", () => {
    melden();
    klick("3 Fühlen");
    const test = within(screen.getByRole("region", { name: "Zweipunkt-Test" }));
    fireEvent.click(test.getByRole("button", { name: "Rücken" }));
    expect(test.getByText("Du spürst nur eine Spitze.")).toBeTruthy();
    expect(test.queryByText("etwa 40 mm")).toBeNull();
    fireEvent.change(test.getByRole("slider"), { target: { value: "45" } });
    expect(test.getByText("Du spürst zwei Spitzen.")).toBeTruthy();
    expect(test.getByText("etwa 40 mm")).toBeTruthy();
  });

  it("ein Reiz sagt, welcher Fühler sich meldet; die Fragen begründen", () => {
    melden();
    klick("3 Fühlen");
    klick("Handy brummt");
    expect(screen.getByText(/Vater-Pacini-Körperchen tief in der Haut/)).toBeTruthy();
    klick(FRAGEN[3].antworten[0]);
    expect(screen.getByText(`Richtig. ${FRAGEN[3].grund}`)).toBeTruthy();
  });
});
