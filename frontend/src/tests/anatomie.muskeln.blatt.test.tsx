/** Reiter »Muskeln« der Sim »Anatomie«: Schichten abnehmen, Linse, aus der Liste springen, Spiel je Region. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import Aufbau from "@/components/anatomie/muskeln/Aufbau";
import Finden from "@/components/anatomie/muskeln/Finden";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { SimMelden } from "@/hooks/useSimStand";
import { kandidaten } from "@/lib/anatomie/finden";
import { KNOCHEN } from "@/lib/anatomie/knochen";
import { ladeAnsicht, TEILE_MUSKELN } from "@/lib/anatomie/muskeln/ansichten";
import type { Klasse } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
const zeige = (blatt: React.ReactNode, klasse: Klasse = 6) => render(
  <SimMelden.Provider value={melden}>
    <Einstellungen.Provider value={{ namen: "alltag", klasse }}>{blatt}</Einstellungen.Provider>
  </SimMelden.Provider>,
);
const knopf = (name: string | RegExp) => screen.getByRole("button", { name });
const an = (name: string | RegExp) => knopf(name).getAttribute("aria-pressed") === "true";
const bildDa = () => screen.findByRole("application");
const regler = () => screen.getByRole("slider", { name: "Muskeln abnehmen" });
/** »Schicht 2 von 4« bzw. »nur Knochen« in der Zeile über dem Regler */
const stufe = () => screen.getByText(/^Muskeln abnehmen/).textContent!.replace("Muskeln abnehmen: ", "");
const knochenNamen = new Set(KNOCHEN.flatMap(k => [k.de, k.alltag ?? k.de]));
const legende = () => within(screen.getByRole("list", { name: "Legende" })).getAllByRole("button")
  .map(b => b.textContent!.replace(/^\d+ · /, ""));

/** Kopf von vorn, fertig geladen */
async function kopf() {
  await bildDa();
  fireEvent.click(knopf("Kopf"));
  await screen.findByRole("application");
}
const bisZuDenKnochen = () => {
  while (!knopf("Abnehmen").hasAttribute("disabled")) fireEvent.click(knopf("Abnehmen"));
};

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn(); // fehlt in jsdom
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("Muskeln", () => {
  it("beginnt mit dem ganzen Körper von vorn und nennt die Quelle", async () => {
    zeige(<Aufbau />);
    expect(screen.getByText("Die Muskeln werden geladen …")).toBeInTheDocument();
    await bildDa();
    expect(an("Ganzer Körper") && an("von vorn")).toBe(true);
    expect(screen.getByText(/BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4\.0 International/)).toBeInTheDocument();
    expect(screen.getByText(/Muskeln und Muskelgruppen/)).toBeInTheDocument();
  });

  it("nimmt Schicht für Schicht ab, bis nur noch die Knochen da sind", async () => {
    zeige(<Aufbau />);
    await kopf();
    expect(stufe()).toMatch(/^Schicht 1 von \d+$/);
    expect(knopf("Zurücklegen")).toBeDisabled();
    fireEvent.click(knopf(/Röntgenlinse/));
    fireEvent.click(knopf("Abnehmen"));
    expect(stufe()).toMatch(/^Schicht 2 von \d+$/);
    expect(regler()).toHaveAttribute("aria-valuetext", expect.stringMatching(/^Schicht 2 von/));
    expect(an(/Röntgenlinse/)).toBe(true);
    bisZuDenKnochen();
    expect(stufe()).toBe("nur Knochen");
    expect(an(/Röntgenlinse/)).toBe(false);
    fireEvent.click(knopf("Zurücklegen"));
    expect(stufe()).toMatch(/^Schicht \d+ von \d+$/);
  });

  it("springt nach außen, wenn man die Linse bei den Knochen einschaltet", async () => {
    zeige(<Aufbau />);
    await kopf();
    bisZuDenKnochen();
    fireEvent.click(knopf(/Röntgenlinse/));
    expect(an(/Röntgenlinse/)).toBe(true);
    expect(stufe()).toMatch(/^Schicht 1 von \d+$/);
  });

  it("springt aus der Liste zu Ansicht und Schicht, die den Muskel zeigen", async () => {
    zeige(<Aufbau />);
    await bildDa();
    // Am Fuß gibt es ihn nicht: Die Liste muss die Ansicht wechseln.
    fireEvent.click(knopf("Fuß"));
    await bildDa();
    fireEvent.change(screen.getByLabelText("Teil suchen"), { target: { value: "Großer Kaumuskel" } });
    fireEvent.click(knopf(/^Großer Kaumuskel/));
    await waitFor(() => expect(an("Kopf")).toBe(true));
    expect(await screen.findByText(/Gewählt: Großer Kaumuskel\./)).toBeInTheDocument();
    await bildDa();
    // In dieser Schicht ist er zu sehen.
    expect(screen.queryByText(/Zu sehen in der Schicht/)).toBeNull();
    expect(stufe()).not.toMatch(/^Schicht 1 von/);
    const karte = within(screen.getByRole("region", { name: "Gewähltes Teil" }));
    for (const wort of ["Ursprung", "Ansatz", "Bewegung", "Jochbogen"]) expect(karte.getByText(wort)).toBeInTheDocument();
    expect(karte.getByText(/vereinfacht nachgebaut/)).toBeInTheDocument();
    expect(melden.erkundet).toHaveBeenLastCalledWith("Angesehen: Großer Kaumuskel", "teile");
  });

  it("sagt nur bei nachgebauten Muskeln, dass sie nachgebaut sind", () => {
    zeige(<TeilKarte gewaehlt={{ teil: "musculus-biceps-brachii" }} />);
    expect(screen.getByText("Ursprung")).toBeInTheDocument();
    expect(screen.queryByText(/vereinfacht nachgebaut/)).toBeNull();
  });

  it("beschriftet in den Muskelschichten keine Knochen, ganz unten schon", async () => {
    zeige(<Aufbau />, 10);
    await kopf();
    while (!knopf("Abnehmen").hasAttribute("disabled")) {
      expect(legende().filter(n => knochenNamen.has(n))).toEqual([]);
      fireEvent.click(knopf("Abnehmen"));
    }
    expect(legende().filter(n => knochenNamen.has(n))).not.toEqual([]);
    expect(legende().filter(n => /zahn/.test(n))).toEqual([]);
  });

  it("nennt die Schichten von außen bis zu den Knochen", async () => {
    const namen = (await ladeAnsicht("kopf-vorn")).map(s => s.name);
    expect(namen).toEqual(["außen", ...namen.slice(1, -1).map((_, i) => String(i + 2)), "Knochen"]);
  });
});

describe("Finde es! an den Muskeln", () => {
  it("fragt nie nach Knochen", async () => {
    const schichten = (await ladeAnsicht("kopf-vorn")).slice(0, -1);
    const erlaubt = new Set(TEILE_MUSKELN.map(t => t.id));
    const gefragt = kandidaten(schichten, 10).map(f => f.teil);
    expect(gefragt.length).toBeGreaterThan(5);
    expect(gefragt.filter(id => !erlaubt.has(id))).toEqual([]);
  });

  it("verspricht nur unter Klasse 10 weitere Regionen", () => {
    zeige(<Finden />, 6);
    expect(screen.getByText(/höhere Klassen/)).toBeInTheDocument();
    cleanup();
    zeige(<Finden />, 10);
    expect(screen.queryByText(/höhere Klassen/)).toBeNull();
  });

  it("fragt nach Teilen der gewählten Region", async () => {
    zeige(<Finden />, 10);
    expect(within(screen.getByRole("group", { name: "Körperregion" })).getByRole("button", { name: "Kopf" })).toBeInTheDocument();
    fireEvent.click(knopf("Kopf"));
    await bildDa();
    const gefragt = screen.getByRole("heading").textContent!.replace("Finde:", "");
    expect(knochenNamen.has(gefragt)).toBe(false);
    expect(TEILE_MUSKELN.some(t => (t.alltag ?? t.de) === gefragt)).toBe(true);
  });
});
