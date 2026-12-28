/** »Klima«, Blatt »Thermostat Erde«: Regler, Aufträge mit Vermutung, Einpendeln. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Bilanz from "@/components/klima/Bilanz";
import { pfeile } from "@/components/klima/bilanz/pfeile";
import { SimMelden } from "@/hooks/useSimStand";
import { fluesse, gleichgewicht, HEUTE, type Regler } from "@/lib/klima/haushalt";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";
import { z } from "@/lib/bausteine/zahlen";

beforeEach(() => window.history.replaceState(null, "", "/?takt"));

function aufbau() {
  const geloest = vi.fn(), erkundet = vi.fn();
  let stand: Fortschritt = FORTSCHRITT;
  render(
    <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet }}>
      <Bilanz fortschritt={FORTSCHRITT} aendere={f => { stand = f(stand); }} />
    </SimMelden.Provider>,
  );
  return { geloest, erkundet, stand: () => stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const regler = (name: string) => screen.getByRole("slider", { name });
const stelle = (name: string, wert: number) => fireEvent.change(regler(name), { target: { value: String(wert) } });
const bilder = (n: number, ms = 100) => { for (let i = 0; i < n; i++) act(() => window.hpKlima?.bild(ms)); };
const temp = () => screen.getByTestId("temperatur").textContent;
const waage = () => screen.getByText(/^rein/).textContent;
const soll = (r: Partial<Regler>) => `${z(gleichgewicht({ ...HEUTE, ...r }), 1)} °C`;

describe("Ausprobieren", () => {
  it("jeder Regler ändert den Haushalt", () => {
    for (const [name, wert] of [["Sonne", 90], ["Wolken", 0], ["Treibhausgase", 50]] as const) {
      aufbau();
      const vorher = waage();
      stelle(name, wert);
      bilder(1);
      expect(waage()).not.toBe(vorher);
      document.body.innerHTML = "";
    }
    aufbau();
    const vorher = waage();
    klick(/Oberfläche der Erde/);
    stelle("Eis und Schnee", 40);
    expect(waage()).not.toBe(vorher);
  });

  it("die Temperatur pendelt sich ein und wird einmal gemeldet", () => {
    const { erkundet } = aufbau();
    expect(screen.getByRole("button", { name: "Vorspulen" })).toBeDisabled();
    stelle("Treibhausgase", 0);
    bilder(60);
    expect(temp()).toBe(soll({ gase: 0 }));
    expect(screen.getByRole("button", { name: "Vorspulen" })).toBeDisabled();
    expect(erkundet).toHaveBeenCalledTimes(1);
    expect(erkundet).toHaveBeenLastCalledWith(expect.any(String), "bilanz");
    klick("Zurück auf heute");
    expect(temp()).toBe(soll({}));
  });

  it("Vorspulen springt ins Gleichgewicht", () => {
    aufbau();
    stelle("Sonne", 110);
    klick("Vorspulen");
    expect(temp()).toBe(soll({ sonne: 110 }));
  });
});

describe("Aufträge", () => {
  it("erst vermuten, dann stellen, dann vergleichen", () => {
    const { geloest, stand } = aufbau();
    klick("Aufträge");
    expect(regler("Treibhausgase")).toBeDisabled();
    expect(screen.queryByText(/bewohnbar/)).toBeNull();
    stelle("Vermutete Temperatur", -5);
    klick("Meine Vermutung");
    expect(regler("Treibhausgase")).toBeEnabled();
    expect(screen.queryByRole("slider", { name: "Sonne" })).toBeNull();
    stelle("Treibhausgase", 0);
    bilder(60);
    expect(screen.getByRole("status")).toHaveTextContent(/Vermutet −5 °C.*bewohnbar/);
    expect(geloest).toHaveBeenCalledTimes(1);
    expect(geloest).toHaveBeenCalledWith("haushalt", true, expect.stringMatching(/Erde ohne Treibhausgase: vermutet −5 °C, gemessen/));
    expect(stand().geloest).toEqual(["haushalt:ohne"]);
  });

  it("ein Auftrag mit anderer Startstellung läuft erst nach der Vermutung", () => {
    aufbau();
    klick("Aufträge");
    klick("Auftrag 5");
    const vorher = temp();
    bilder(20);
    expect(temp()).toBe(vorher);
    klick("Meine Vermutung");
    stelle("Treibhausgase", 50);
    klick("Vorspulen");
    expect(screen.getByRole("status")).toHaveTextContent(/schwache Sonne/);
  });
});

describe("Pfeile", () => {
  const stellungen: Partial<Regler>[] = [{}, { gase: 0 }, { gase: 60, sonne: 130 }, { wolken: 200, sonne: 70 }, { wolken: 0 }];
  it.each([[756, 520], [700, 481], [358, 320]])("höchstens neun, Zahlen überdecken sich nicht (%i × %i)", (b, h) => {
    for (const s of stellungen) {
      const r = { ...HEUTE, ...s };
      const bild = pfeile(fluesse(r, gleichgewicht(r)), b, h);
      expect(bild.pfeile.length).toBeLessThanOrEqual(9);
      for (const [i, p] of bild.schilder.entries()) {
        expect(p.x - p.b / 2).toBeGreaterThanOrEqual(0);
        expect(p.x + p.b / 2).toBeLessThanOrEqual(b);
        for (const q of bild.schilder.slice(i + 1)) {
          const frei = Math.abs(p.x - q.x) >= (p.b + q.b) / 2 || Math.abs(p.y - q.y) >= (p.h + q.h) / 2;
          expect(frei, `${p.id} und ${q.id} bei ${JSON.stringify(s)}`).toBe(true);
        }
      }
    }
  });
});
