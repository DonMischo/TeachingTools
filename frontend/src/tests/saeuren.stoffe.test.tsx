import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import Stoffe from "@/components/saeuren/Stoffe";
import Zehnmal from "@/components/saeuren/Zehnmal";
import { hinweis, lies, zahlwort } from "@/components/saeuren/zehnmal/rechnen";
import { SimMelden, type Melden } from "@/hooks/useSimStand";
import { besteDrei, falschesPaar, probePH, schaetzungGut } from "@/lib/saeuren/probe";
import { FORTSCHRITT } from "@/lib/saeuren/sitzung";
import { ALLTAG } from "@/lib/saeuren/stoffe";

function zeige(Blatt: typeof Stoffe) {
  const melden: Melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
  render(<SimMelden.Provider value={melden}><Blatt fortschritt={FORTSCHRITT} aendere={() => {}} /></SimMelden.Provider>);
  return melden;
}
const knopf = (name: string | RegExp) => screen.getByRole("button", { name });
const klick = (name: string | RegExp) => fireEvent.click(knopf(name));

const stoff = (name: string) => ALLTAG.find(a => a.name === name)!;
const reihenfolge = () => within(screen.getByRole("list", { name: "Deine Reihenfolge" })).getAllByRole("listitem")
  .map(li => stoff(li.querySelector(".name")!.textContent!));
/** Mit den Pfeilknöpfen in die gewünschte Reihenfolge schieben */
function ordne(ziel: typeof ALLTAG) {
  ziel.forEach((a, platz) => {
    while (reihenfolge().indexOf(a) > platz) klick(`${a.name} nach links`);
  });
}

describe("Was ist sauer?", () => {
  it("färbt die Lösung und steckt nur nach Universal oder pH-Meter eine Nadel", () => {
    zeige(Stoffe);
    klick("Lackmus eintropfen");
    expect(screen.getByText("Lackmus: rot")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Auf der Skala" })).not.toBeInTheDocument();
    klick("Universalindikator eintropfen");
    expect(screen.getByRole("list", { name: "Auf der Skala" })).toHaveTextContent("Zitronensaft 2,3");
    klick(/Cola/);
    expect(screen.getByText(/verdünnen oder das pH-Meter/)).toBeInTheDocument();
    klick(/Mit dem pH-Meter messen/);
    expect(screen.getByRole("list", { name: "Auf der Skala" })).toHaveTextContent("Cola 2,5");
  });

  it("Einordnen: falsch und richtig", () => {
    const melden = zeige(Stoffe);
    klick("Einordnen");
    const richtig = () => [...reihenfolge()].sort((a, b) => a.pH - b.pH);
    ordne(richtig().reverse());
    klick("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("einordnen", false, expect.any(String));
    klick("Neue Runde");
    ordne(richtig());
    klick("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("einordnen", true, expect.any(String));
  });

  it("Unbekannte Probe: drei Blicke, falsch und richtig", () => {
    const melden = zeige(Stoffe);
    klick("Unbekannte Probe");
    expect(knopf("Universalindikator eintropfen")).toBeDisabled();
    const runde = (waehle: (von: number, bis: number) => number) => {
      for (const n of ["Methylorange", "Bromthymolblau", "Phenolphthalein"]) klick(`${n} eintropfen`);
      expect(knopf("Lackmus eintropfen")).toBeDisabled();
      const [, von, bis] = /Noch möglich: pH ([\d,]+) bis ([\d,]+)/.exec(screen.getByText(/Noch möglich/).textContent!)!
        .map(s => Number(s.replace(",", ".")));
      fireEvent.change(screen.getByLabelText("Geschätzter pH der Probe"), { target: { value: String(waehle(von, bis)) } });
      klick("Prüfen");
    };
    // weit weg vom Möglichen
    runde((von, bis) => (von > 14 - bis ? Math.max(0, von - 5) : Math.min(14, bis + 5)));
    expect(melden.geloest).toHaveBeenLastCalledWith("probe", false, expect.any(String));
    klick("Neue Probe");
    // Liegt ein Umschlag von Lackmus noch im Balken, passt er zu beiden Seiten, sonst die Mitte.
    for (const n of ["Methylorange", "Bromthymolblau", "Phenolphthalein"]) klick(`${n} eintropfen`);
    const [, von, bis] = /Noch möglich: pH ([\d,]+) bis ([\d,]+)/.exec(screen.getByText(/Noch möglich/).textContent!)!
      .map(x => Number(x.replace(",", ".")));
    const s = [5.4, 7.6].find(c => von < c && c < bis) ?? Math.round((von + bis) * 5) / 10;
    fireEvent.change(screen.getByLabelText("Geschätzter pH der Probe"), { target: { value: String(s) } });
    klick("Prüfen");
    expect(melden.geloest).toHaveBeenLastCalledWith("probe", true, expect.any(String));
    expect(screen.getByText(/Getroffen/)).toBeInTheDocument();
  });

  it("die Rechnung hinter Probe und Einordnen", () => {
    for (let saat = 0; saat < 500; saat++) {
      const ph = probePH(saat);
      expect(ph).toBeGreaterThanOrEqual(0.5);
      expect(ph).toBeLessThanOrEqual(13.5);
      expect(Math.round(ph * 10) / 10).toBe(ph);
      expect(besteDrei(ph)).toHaveLength(3);
    }
    expect(schaetzungGut(7, 6.3)).toBe(true);
    expect(schaetzungGut(12, 13)).toBe(true);
    expect(schaetzungGut(3, 12)).toBe(false);
    const [zitrone, essig, cola] = ["Zitronensaft", "Essig", "Cola"].map(stoff);
    expect(falschesPaar([essig, zitrone, cola])).toBeNull();
    expect(falschesPaar([cola, essig, zitrone])).toEqual([cola, zitrone]);
  });
});

describe("Zehnmal mehr", () => {
  it("nennt Kante und Wasser je Ion für H⁺ und OH⁻", () => {
    zeige(Zehnmal);
    expect(screen.getByText("Kante 255 nm · auf ein H⁺ kommen 553 Millionen Wasser-Moleküle")).toBeInTheDocument();
    expect(screen.getByText(/gleich häufig/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("pH-Wert im Würfel"), { target: { value: "0" } });
    expect(screen.getByText(/Kante 1,2 nm .* 55,3 Wasser/)).toBeInTheDocument();
    klick("OH⁻");
    expect(screen.getByText(/ein OH⁻ kommen 5,53 Billiarden/)).toBeInTheDocument();
  });

  it.each([["Salzsäure", "unter 7", true], ["Salzsäure", "über 7", false], ["Natronlauge", "über 7", true]])(
    "Verdünnen mit %s, Vorhersage %s", (loesung, vorhersage, ok) => {
      const melden = zeige(Zehnmal);
      klick(loesung);
      const weiter = () => klick(/1 mL weitergeben/);
      for (let i = 0; i < 5; i++) weiter();
      expect(knopf(/1 mL weitergeben/)).toBeDisabled();
      klick(vorhersage);
      weiter();
      weiter();
      expect(melden.geloest).toHaveBeenCalledWith("zehn", ok, expect.any(String));
      const glaeser = () => screen.getByRole("list", { name: "Gläser" });
      expect(glaeser()).not.toHaveTextContent("pH");
      klick("pH messen");
      expect(glaeser()).toHaveTextContent(loesung === "Salzsäure" ? "pH 6,98" : "pH 7,02");
    });

  it("Quiz: Differenz ist falsch, Zehnerpotenz richtig", () => {
    const melden = zeige(Zehnmal);
    const [, a, b] = /hat pH (\d+), eine andere pH (\d+)/.exec(screen.getByText(/eine andere pH/).textContent!)!.map(Number);
    const antworte = (s: string) => {
      fireEvent.change(screen.getByLabelText("Wievielmal mehr H⁺"), { target: { value: s } });
      klick("Prüfen");
    };
    antworte(String(b - a));
    expect(melden.geloest).toHaveBeenLastCalledWith("zehn", false, expect.any(String));
    expect(screen.getByText(/Unterschied der pH-Werte/)).toBeInTheDocument();
    antworte(`10^${b - a}`);
    expect(melden.geloest).toHaveBeenLastCalledWith("zehn", true, expect.any(String));
  });

  it("liest Zahlen und sagt Zahlwörter", () => {
    for (const s of ["1000", "1 000", "1.000", "10^3"]) expect(lies(s)).toBe(1000);
    expect(lies("1,5")).toBeNull();
    expect(zahlwort(1e6)).toBe("1 Million");
    expect(zahlwort(5.53e12)).toBe("5,53 Billionen");
    expect(hinweis(20, { a: 1, b: 3 })).toMatch(/2 mal 10/);
  });
});
