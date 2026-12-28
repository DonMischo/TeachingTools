/** »Klima«, Blatt »Klimadiagramme«: lesen, vergleichen, zeichnen, eigene Werte. */
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import Diagramme from "@/components/klima/Diagramme";
import { SimMelden } from "@/hooks/useSimStand";
import { aride, MONATE, regenzeit, REGEN, waermster, kaeltester } from "@/lib/klima/diagramm";
import { aehnliche, bereiche, istWaermster, regenOk, trockenZahlOk } from "@/lib/klima/lesen";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";
import { STATIONEN, station } from "@/lib/klima/stationen";

function aufbau() {
  const geloest = vi.fn(), erkundet = vi.fn(), stand = { jetzt: FORTSCHRITT as Fortschritt };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    stand.jetzt = f;
    return (
      <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet }}>
        <Diagramme fortschritt={f} aendere={setF} />
      </SimMelden.Provider>
    );
  }
  render(<Huelle />);
  return { geloest, erkundet, stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const monat = (m: number) => klick(new RegExp(`^${MONATE[m]}:`));

describe("Lesen", () => {
  it("führt für Erfurt durch fünf Schritte und erklärt falsche Antworten", () => {
    const e = station("erfurt");
    const { geloest, erkundet, stand } = aufbau();
    expect(erkundet).not.toHaveBeenCalled();
    monat(0);
    expect(screen.getByText(/Die rote Linie geht noch höher/)).toBeInTheDocument();
    expect(geloest).toHaveBeenLastCalledWith("lesen", false, "Erfurt: Wärmster Monat");
    monat(waermster(e));
    monat(kaeltester(e));
    const b = bereiche(e, STATIONEN.indexOf(e)).find(x => x.ok)!;
    klick(`${b.von} bis ${b.bis} °C`);
    klick(REGEN[regenzeit(e)]);
    expect(screen.queryByText(/Steckbrief/)).not.toBeInTheDocument();
    for (let i = 0; i < aride(e).length; i++) klick("Ein Monat mehr");
    klick("Antworten");
    expect(screen.getByText("Steckbrief Erfurt")).toBeInTheDocument();
    expect(screen.getByText(e.warum, { exact: false })).toBeInTheDocument();
    expect(stand.jetzt.geloest).toEqual(["lesen:erfurt"]);
  });

  it("legt trockene Monate erst nach der Antwort gelb unter", () => {
    const a = station("athen");
    const { erkundet } = aufbau();
    fireEvent.change(screen.getByRole("combobox", { name: "Ort" }), { target: { value: "athen" } });
    expect(erkundet).toHaveBeenCalledWith("Athen", "diagramme");
    monat(waermster(a));
    monat(kaeltester(a));
    const b = bereiche(a, STATIONEN.indexOf(a)).find(x => x.ok)!;
    klick(`${b.von} bis ${b.bis} °C`);
    klick(REGEN[regenzeit(a)]);
    expect(screen.queryByTestId("trocken-6")).not.toBeInTheDocument();
    for (let i = 0; i < aride(a).length; i++) klick("Ein Monat mehr");
    klick("Antworten");
    expect(screen.getByTestId("trocken-6")).toBeInTheDocument();
  });

  it("lässt in Bamako beide Lesarten der Regenzeit gelten, in Erfurt nur eine", () => {
    const b = station("bamako");
    expect(regenOk(b, "sommer")).toBe(true);
    expect(regenOk(b, "winter") || regenOk(b, "ganzjaehrig")).toBe(true);
    expect(regenOk(station("erfurt"), "sommer")).toBe(false);
  });

  it("lässt fast gleiche Werte gelten und hat immer genau einen richtigen Bereich", () => {
    const q = station("quito");
    expect(istWaermster(q, q.t.indexOf(14.2))).toBe(true);
    expect(trockenZahlOk(q, aride(q).length)).toBe(true);
    for (const [i, s] of STATIONEN.entries()) expect(bereiche(s, i).filter(x => x.ok)).toHaveLength(1);
  });
});

describe("Vergleichen", () => {
  it("fragt nach dem Landklima", () => {
    const { geloest } = aufbau();
    klick(/Vergleichen/);
    klick("Dublin");
    expect(screen.getByRole("status")).toHaveTextContent("Noch nicht");
    klick("Moskau");
    expect(screen.getByRole("status")).toHaveTextContent("Kontinentalität");
    expect(geloest).toHaveBeenLastCalledWith("lesen", true, expect.stringContaining("Dublin und Moskau"));
  });
});

describe("Zeichnen", () => {
  it("prüft ein mit den Pfeiltasten gezeichnetes Diagramm", () => {
    const e = station("erfurt");
    const { geloest, stand } = aufbau();
    klick(/Zeichnen/);
    klick("Prüfen");
    expect(screen.getByRole("status")).toHaveTextContent("passen nicht");
    expect(geloest).toHaveBeenLastCalledWith("zeichnen", false, "Erfurt");
    const stelle = (name: string, schritte: number) => {
      const regler = screen.getByRole("slider", { name });
      for (let i = 0; i < Math.abs(schritte); i++) fireEvent.keyDown(regler, { key: schritte > 0 ? "ArrowUp" : "ArrowDown" });
    };
    MONATE.forEach((m, i) => stelle(`${m}, Niederschlag`, Math.round(e.p[i] / 2)));
    klick("Punkte: Temperatur");
    MONATE.forEach((m, i) => stelle(`${m}, Temperatur`, Math.round(e.t[i])));
    klick("Prüfen");
    expect(screen.getByRole("status")).toHaveTextContent("Alle Monate passen");
    expect(stand.jetzt.geloest).toEqual(["zeichnen:erfurt"]);
  });
});

describe("Unser Klima", () => {
  it("zeichnet eigene Werte und nennt ähnliche Orte", () => {
    const a = station("athen");
    expect(aehnliche(a)[0].id).toBe("athen");
    aufbau();
    klick(/Unser Klima/);
    MONATE.forEach((m, i) => {
      fireEvent.change(screen.getByLabelText(`${m}, Temperatur`), { target: { value: String(a.t[i]).replace(".", ",") } });
      fireEvent.change(screen.getByLabelText(`${m}, Niederschlag`), { target: { value: String(a.p[i]).replace(".", ",") } });
    });
    const liste = screen.getByRole("heading", { name: "Diese Orte sind ähnlich:" }).nextElementSibling as HTMLElement;
    expect(within(liste).getByText("Athen")).toBeInTheDocument();
    expect(screen.getByText(/Regen fällt vor allem in der kalten Zeit/)).toBeInTheDocument();
  });
});
