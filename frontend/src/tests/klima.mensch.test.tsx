/** »Klima«, Blatt »Mensch und CO₂«: Schätzen und Aufdecken, Badewanne, Fragen mit Vermutung. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Mensch from "@/components/klima/Mensch";
import { SimMelden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";
import { FRAGEN, hoechste, verlauf } from "@/lib/klima/zukunft";

beforeEach(() => window.history.replaceState(null, "", "/?takt"));

function aufbau() {
  const geloest = vi.fn();
  let stand: Fortschritt = FORTSCHRITT;
  render(
    <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet: vi.fn() }}>
      <Mensch fortschritt={FORTSCHRITT} aendere={f => { stand = f(stand); }} />
    </SimMelden.Provider>,
  );
  return { geloest, stand: () => stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const stelle = (name: string, wert: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(wert) } });

/** Zieljahre, mit denen die Erwärmung knapp unter 2 °C bleibt */
const fenster = Array.from({ length: 121 }, (_, i) => 2030 + i).filter(bis => FRAGEN[2].erfuellt({ bis, ziel: 0 }, verlauf({ bis, ziel: 0 })));

describe("Natürlich oder menschengemacht?", () => {
  it("verrät nichts vorher, deckt auf und fragt dann nach den Stoffen", () => {
    const { geloest, stand } = aufbau();
    expect(document.body.textContent).not.toMatch(/33|−18|1,4|Schmidt/);
    stelle("Schätzung natürlich", 33);
    stelle("Schätzung Mensch", 1.4);
    klick("Aufdecken");
    expect(screen.getByRole("status")).toHaveTextContent(/33 °C.*1,4 °C.*bewohnbar/);
    expect(geloest).toHaveBeenCalledWith("zukunft", true, expect.stringContaining("33 °C"));
    expect(stand().geloest).toEqual(["zukunft:anteil"]);
    expect(screen.queryByText(/Schmidt/)).toBeNull();
    klick("CO₂");
    expect(screen.getByText(/Wasserdampf 50 %/)).toBeInTheDocument();
    expect(screen.getByText(/Schmidt/)).toBeInTheDocument();
  });
});

describe("Badewanne", () => {
  it("die Zeit läuft mit Abspielen und endet 2200", () => {
    aufbau();
    klick("Badewanne");
    klick(/Abspielen/);
    act(() => window.hpKlima?.bild(1000));
    expect(screen.getByRole("slider", { name: "Jahr" })).toHaveValue("2055");
    act(() => window.hpKlima?.bild(10_000));
    expect(screen.getByRole("slider", { name: "Jahr" })).toHaveValue("2200");
    expect(screen.getByRole("button", { name: /Abspielen/ })).toBeInTheDocument();
  });

  it("erst vermuten, dann planen: gleich viel wie heute", () => {
    const { geloest, stand } = aufbau();
    klick("Badewanne");
    stelle("Ziel des Ausstoßes", 100);
    expect(screen.queryByRole("status")).toBeNull();
    stelle("Ziel des Ausstoßes", 130);
    klick("Das CO₂ bleibt, wie es ist");
    expect(screen.queryByRole("status")).toBeNull();
    stelle("Ziel des Ausstoßes", 100);
    expect(screen.getByRole("status")).toHaveTextContent(/Anders als vermutet.*Badewanne/);
    expect(geloest).toHaveBeenCalledTimes(1);
    expect(geloest).toHaveBeenCalledWith("zukunft", false, "Gleich viel wie heute: Das CO₂ bleibt, wie es ist");
    expect(stand().geloest).toEqual(["zukunft:halten"]);
  });

  it("unter zwei Grad: sagt, ob zu früh oder zu spät", () => {
    expect(fenster.length).toBeGreaterThan(0);
    const spaet = fenster[fenster.length - 1];
    expect(hoechste(verlauf({ bis: spaet + 1, ziel: 0 })).temperatur).toBeGreaterThanOrEqual(2);
    const { geloest } = aufbau();
    klick("Badewanne");
    klick("Unter zwei Grad");
    klick("Null um 2080 reicht noch");
    stelle("Ziel des Ausstoßes", 0);
    expect(screen.getByText(/zu früh, es geht noch später/)).toBeInTheDocument();
    stelle("Zieljahr", 2140);
    expect(screen.getByText(/zu spät/)).toBeInTheDocument();
    stelle("Zieljahr", spaet);
    expect(screen.getByRole("status")).toHaveTextContent(/Vermutung stimmt/);
    expect(geloest).toHaveBeenLastCalledWith("zukunft", true, expect.stringContaining("Unter zwei Grad"));
  });
});
