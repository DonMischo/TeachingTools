/** »Säuren und Basen«, Blatt »Formeln«: ausgleichen und Namen zuordnen. */
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Formeln from "@/components/saeuren/Formeln";
import { SimMelden } from "@/hooks/useSimStand";
import { karten, pruefeDrei } from "@/lib/saeuren/namen";
import { FORTSCHRITT, type Fortschritt } from "@/lib/saeuren/sitzung";

function aufbau() {
  const geloest = vi.fn(), stand = { jetzt: FORTSCHRITT as Fortschritt };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    stand.jetzt = f;
    return (
      <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet: vi.fn() }}>
        <Formeln fortschritt={f} aendere={setF} />
      </SimMelden.Provider>
    );
  }
  render(<Huelle />);
  return { geloest, stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Ausgleichen", () => {
  it("zeigt erst nach dem Zusammengießen, was übrig bleibt, und meldet beides", () => {
    const { geloest, stand } = aufbau();
    klick(/^Schwefelsäure H₂SO₄$/);
    expect(screen.queryByText(/übrig: noch/)).not.toBeInTheDocument();
    klick("Zusammengießen");
    expect(screen.getByText("1 H⁺ bleibt übrig: noch sauer")).toHaveAttribute("role", "status");
    expect(geloest).toHaveBeenLastCalledWith("salz", false, expect.stringContaining("noch sauer"));
    expect(stand.jetzt.salze).toEqual([]);

    klick("Mehr Natriumhydroxid");
    expect(screen.queryByText(/Na₂SO₄ \+/)).not.toBeInTheDocument();
    klick("Zusammengießen");
    expect(screen.getByText("H₂SO₄ + 2 NaOH → Na₂SO₄ + 2 H₂O")).toBeInTheDocument();
    expect(geloest).toHaveBeenCalledTimes(2);
    expect(geloest).toHaveBeenLastCalledWith("salz", true, "H₂SO₄ + 2 NaOH → Na₂SO₄ + 2 H₂O");
    expect(stand.jetzt.salze).toEqual(["naoh+h2so4"]);
    expect(screen.getByRole("button", { name: "Natriumhydroxid und Schwefelsäure: Na₂SO₄, gelöst" })).toBeInTheDocument();
  });

  it("sperrt Salze, die es nicht gibt, und nennt das Kürzen", () => {
    aufbau();
    klick(/^Aluminiumhydroxid Al/);
    expect(screen.getByRole("button", { name: /^Kohlensäure H₂CO₃$/ })).toBeDisabled();
    klick(/^Natriumhydroxid Na/);
    klick("Mehr Salzsäure"); klick("Mehr Natriumhydroxid"); klick("Zusammengießen");
    expect(screen.getByText(/durch 2 kürzen/)).toBeInTheDocument();
  });
});

describe("Namen", () => {
  it("rastet richtige Tripel ein und erklärt Sulfat gegen Sulfit", () => {
    const { geloest } = aufbau();
    klick(/Namen/);
    klick("Säure: Schwefelsäure");
    klick("Formel: H₂SO₄");
    klick("Säurerest: SO₃²⁻ Sulfit");
    expect(geloest).toHaveBeenLastCalledWith("namen", false, expect.any(String));
    expect(screen.getByText(/Sulfat und Sulfit verwechselt/)).toBeInTheDocument();

    klick("Säure: Schwefelsäure");
    klick("Formel: H₂SO₄");
    klick("Säurerest: SO₄²⁻ Sulfat");
    expect(geloest).toHaveBeenCalledTimes(2);
    expect(geloest).toHaveBeenLastCalledWith("namen", true, expect.stringContaining("Sulfat"));
    expect(screen.getByRole("button", { name: "Säure: Schwefelsäure" })).toBeDisabled();
  });

  it("erklärt die Ladung", () => {
    const alle = karten(1), k = (key: string) => alle.find(c => c.key === key)!;
    expect(pruefeDrei([k("name-h3po4"), k("formel-h3po4"), k("rest-hcl")])).toContain("3 H⁺");
    expect(pruefeDrei([k("name-hcl"), k("formel-hcl"), k("rest-hcl")])).toBeNull();
  });
});
