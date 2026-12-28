/** »Säuren und Basen«, Blatt Teilchen: Anteile, Lampe, Ablauf beim Lösen und beide Teile zum Durchklicken. */
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import Teilchen from "@/components/saeuren/Teilchen";
import { loesen } from "@/components/saeuren/teilchen/stoffwelt";
import { SimMelden, type Melden } from "@/hooks/useSimStand";
import { anteil, anteilText, glut, helligkeit, leitwert, mengeVon, PAARE, type LoesId } from "@/lib/saeuren/protonen";
import { FORTSCHRITT } from "@/lib/saeuren/sitzung";

describe("Protonenanteile", () => {
  const x = (id: string) => anteil(PAARE.find(p => p.id === id)!);
  it("starke Partner: fast alle", () => {
    for (const id of ["salzsaeure", "rauch", "essig-nh3", "nachweis", "neutral"]) expect(mengeVon(x(id)), id).toBe("alle");
    expect(Math.round(x("salzsaeure") * 20)).toBe(20);
  });
  it("schwache Partner: kaum eines, Wasser mit Wasser praktisch keines", () => {
    for (const id of ["ammoniak", "essig", "wasser"]) expect(mengeVon(x(id)), id).toBe("kaum");
    expect(1 / x("essig")).toBeCloseTo(1779, -2);
    expect(x("wasser")).toBeLessThan(1e-8);
    expect(anteilText(x("essig"))).not.toBe(anteilText(x("wasser")));
  });
});

describe("Lampe", () => {
  it("hell, schwach oder gar nicht", () => {
    const erwartet: Record<LoesId, string> = { hcl: "hell", h2so4: "hell", naoh: "hell", caoh2: "hell", nacl: "hell", essig: "schwach", nh3: "schwach", zucker: "aus" };
    for (const [id, stufe] of Object.entries(erwartet)) expect(helligkeit(glut(leitwert(id as LoesId))), id).toBe(stufe);
  });
});

describe("Lösen", () => {
  const ladungen = (id: LoesId) => {
    const { welt, vor } = loesen(id);
    for (let i = 0; i < 300; i++) { vor(1 / 30); welt.schritt(1 / 30); }
    const zahl = (t: string) => welt.zaehle(o => o.text === t);
    return { zahl, summe: welt.teile.reduce((a, t) => a + t.ladung, 0) };
  };
  it("die Protonen kommen an und die Ladung stimmt", () => {
    expect([ladungen("hcl").zahl("H₃O⁺"), ladungen("hcl").zahl("Cl⁻"), ladungen("hcl").zahl("H⁺")]).toEqual([10, 10, 0]);
    expect([ladungen("h2so4").zahl("H₃O⁺"), ladungen("h2so4").zahl("SO₄²⁻")]).toEqual([12, 6]);
    expect([ladungen("essig").zahl("CH₃COOH"), ladungen("essig").zahl("CH₃COO⁻")]).toEqual([11, 1]);
    expect([ladungen("nh3").zahl("NH₄⁺"), ladungen("nh3").zahl("OH⁻")]).toEqual([1, 1]);
    for (const id of ["hcl", "h2so4", "essig", "nh3", "naoh", "caoh2", "nacl", "zucker"] as const) expect(ladungen(id).summe, id).toBe(0);
  });
});

function Blatt({ melden }: { melden: Melden }) {
  const [f, setF] = useState(FORTSCHRITT);
  return <SimMelden.Provider value={melden}><Teilchen fortschritt={f} aendere={setF} /></SimMelden.Provider>;
}
const spion = () => ({ geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() });
const knopf = (name: string | RegExp) => screen.getByRole("button", { name });

describe("In Wasser lösen", () => {
  it("erst vorhersagen, dann meldet die Spannung falsch und richtig", () => {
    const m = spion();
    render(<Blatt melden={m} />);
    fireEvent.click(knopf("In Wasser geben"));
    expect(knopf("Spannung anlegen")).toBeDisabled();
    fireEvent.click(knopf("gar nicht"));
    fireEvent.click(knopf("Spannung anlegen"));
    expect(m.geloest).toHaveBeenLastCalledWith("leitet", false, expect.stringContaining("Chlorwasserstoff"));
    expect(screen.getByText("HCl → H⁺ + Cl⁻")).toBeInTheDocument();

    fireEvent.click(knopf("Ethansäure"));
    // Der Merksatz verriete die Antwort: Er kommt erst mit dem Ergebnis.
    expect(screen.queryByText(/Säuren sind Molekülsubstanzen/)).not.toBeInTheDocument();
    fireEvent.click(knopf("leuchtet schwach"));
    fireEvent.click(knopf("In Wasser geben"));
    fireEvent.click(knopf("Spannung anlegen"));
    expect(m.geloest).toHaveBeenLastCalledWith("leitet", true, expect.stringContaining("Ethansäure"));
    expect(screen.getByText(/Säuren sind Molekülsubstanzen/)).toBeInTheDocument();
    expect(m.geloest).toHaveBeenCalledTimes(2);
  });
});

describe("Protonen verschieben", () => {
  const taste = (name: string | RegExp) => fireEvent.keyDown(knopf(name), { key: "Enter" });
  it("falsches Proton springt zurück, das richtige führt zur Frage", () => {
    const m = spion();
    render(<Blatt melden={m} />);
    fireEvent.click(knopf("Protonen verschieben"));
    taste("Proton von H₂O (rechts) hinüberschieben");
    expect(screen.getByText(/springt zurück/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "fast alle" })).not.toBeInTheDocument();

    taste("Proton von HCl (links) hinüberschieben");
    taste("Proton zu HCl zurückholen");
    taste("Proton von HCl (links) hinüberschieben");
    fireEvent.click(knopf("einige"));
    expect(m.geloest).toHaveBeenLastCalledWith("proton", false, "HCl + H₂O: einige");
    fireEvent.click(knopf("fast alle"));
    expect(m.geloest).toHaveBeenLastCalledWith("proton", true, "HCl + H₂O: fast alle");
    expect(screen.getByText("HCl + H₂O → Cl⁻ + H₃O⁺")).toBeInTheDocument();
    expect(screen.queryByText(/Ampholyt/)).not.toBeInTheDocument();

    fireEvent.click(knopf("NH₃ + H₂O"));
    taste("Proton von H₂O (rechts) hinüberschieben");
    fireEvent.click(knopf("kaum eines"));
    expect(screen.getByText("H₂O + NH₃ ⇌ OH⁻ + NH₄⁺")).toBeInTheDocument();
    expect(screen.getByText(/Ampholyt/)).toBeInTheDocument();
  });
});
