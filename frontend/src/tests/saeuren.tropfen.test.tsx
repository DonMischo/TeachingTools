/** »Säuren und Basen«, Blatt »Tropfen für Tropfen«: Rückmeldungen zur Titration. */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Tropfen from "@/components/saeuren/Tropfen";
import { beurteile, zieheProbe } from "@/components/saeuren/tropfen/Gehalt";
import { SimMelden } from "@/hooks/useSimStand";
import { FORTSCHRITT } from "@/lib/saeuren/sitzung";
import { aequivalenz, PAARUNGEN, passt, type Paarung } from "@/lib/saeuren/titration";

const probe = (id: string, c: number): Paarung => {
  const p = PAARUNGEN.find(x => x.id === id)!;
  return { ...p, vorlage: { ...p.vorlage, c } };
};
function aufbau() {
  const geloest = vi.fn();
  render(
    <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet: vi.fn() }}>
      <Tropfen fortschritt={FORTSCHRITT} aendere={vi.fn()} />
    </SimMelden.Provider>,
  );
  return geloest;
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Gehalt bestimmen: die Rückmeldung nennt den Fehler", () => {
  const x = probe("stark", 0.084), genau = aequivalenz(x)[0];
  it("genau titriert und richtig gerechnet", () => {
    expect(genau).toBeCloseTo(16.8, 5);
    expect(beurteile(x, genau + 0.05, 0.084).ok).toBe(true);
  });
  it("zu viel zugegeben, aber richtig gerechnet", () => {
    const u = beurteile(x, 20, 0.1);
    expect(u.ok).toBe(false);
    expect(u.titel).toMatch(/ungenau titriert/);
    expect(u.text).toContain("3,2 mL zu viel");
  });
  it("Teilen vergessen, umgekehrt geteilt, geraten", () => {
    expect(beurteile(x, genau, 1.68).titel).toBe("Fast");
    expect(beurteile(x, genau, 0.119).titel).toBe("Umgekehrt geteilt");
    expect(beurteile(x, genau, 5).titel).toBe("Noch nicht");
  });
});

describe("Tropfen für Tropfen", () => {
  it("zieht jedes Mal eine gültige, andere Probe", () => {
    let vorher: string | undefined;
    for (let i = 0; i < 200; i++) {
      const p = zieheProbe(vorher);
      expect(["stark", "lauge", "essig"]).toContain(p.id);
      expect(p.id).not.toBe(vorher);
      expect(aequivalenz(p)[0]).toBeGreaterThan(5);
      expect(aequivalenz(p)[0]).toBeLessThan(45);
      vorher = p.id;
    }
  });

  it("Welcher Indikator: Methylorange passt nicht zu Essigsäure, Phenolphthalein schon", () => {
    const essig = PAARUNGEN.find(p => p.id === "essig")!;
    expect(passt(essig, "methyl")).toBe(false);
    expect(passt(essig, "phenol")).toBe(true);
    const geloest = aufbau();
    klick("Welcher Indikator?");
    klick(/^Methylorange/);
    expect(screen.getByRole("status")).toHaveTextContent(/Passt nicht.*viel zu früh/);
    expect(geloest).toHaveBeenLastCalledWith("umschlag", false, expect.stringContaining("Methylorange"));
    klick(/^Phenolphthalein/);
    expect(screen.getByRole("status")).toHaveTextContent(/Passt\./);
    expect(geloest).toHaveBeenCalledTimes(1); // nur der erste Versuch zählt
  });

  it("Gehalt bestimmen: Ablesen geht erst, wenn etwas zugegeben wurde", () => {
    aufbau();
    klick("Gehalt bestimmen");
    klick("Probe holen");
    expect(screen.getByRole("button", { name: /Verbrauch ablesen/ })).toBeDisabled();
    klick(/^\+ ?1 mL|1 mL/);
    fireEvent.click(screen.getByRole("button", { name: /Verbrauch ablesen/ }));
    expect(screen.getByLabelText(/Gehalt der Probe/)).toBeInTheDocument();
  });
});
