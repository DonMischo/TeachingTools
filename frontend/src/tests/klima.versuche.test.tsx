import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import Versuche from "@/components/klima/Versuche";
import { SimMelden, type Melden } from "@/hooks/useSimStand";
import { FORTSCHRITT } from "@/lib/klima/sitzung";
import {
  DOSEN, FELDER_NOETIG, QUELLEN, SCHWARZ_ENDE, STOFFE, VERSUCHE, dosenTemperatur, kaestchen, leistungAnteil, mehrMl, steighoeheCm,
} from "@/lib/klima/versuche";

describe("Modellversuche: Daten", () => {
  it("sechs Versuche, je drei verschiedene Antworten und genau eine richtige", () => {
    expect(VERSUCHE.map(v => v.id)).toEqual(["dosen", "kerze", "eis", "dehnung", "scheiben", "schraeg"]);
    for (const f of VERSUCHE.flatMap(v => [v.vorhersage, v.beobachtung])) {
      expect(new Set(f.optionen).size, f.text).toBe(3);
      expect([0, 1, 2], f.text).toContain(f.richtig);
    }
    for (const v of VERSUCHE) {
      expect(v.stimmt.length, v.id).toBeGreaterThan(0);
      expect(v.anders.length, v.id).toBeGreaterThan(0);
    }
  });

  it("Titel und Aufbau verraten nichts", () => {
    for (const v of VERSUCHE) {
      const vorab = `${v.titel} ${v.aufbau} ${v.vorhersage.text}`;
      expect(vorab, v.id).not.toContain(v.beobachtung.optionen[v.beobachtung.richtig]);
      expect(vorab, v.id).not.toMatch(/wärmer als|verschwind|verblasst|steigt um|bleibt gleich|größer, jedes/);
    }
  });

  it("die Messwerte stimmen", () => {
    expect(dosenTemperatur(SCHWARZ_ENDE, 0)).toBe(21);
    expect(dosenTemperatur(SCHWARZ_ENDE, 10)).toBeCloseTo(34);
    expect(DOSEN.map(d => dosenTemperatur(d.ende, 10))).toEqual([27, 26, 31].map(x => expect.closeTo(x)));
    expect(mehrMl(40)).toBeCloseTo(3);
    expect(steighoeheCm(40)).toBeCloseTo(15);
    expect(leistungAnteil(30)).toBeCloseTo(0.5);
    expect(kaestchen(30) / kaestchen(90)).toBeGreaterThan(1.8);
    expect(kaestchen(30) / kaestchen(90)).toBeLessThan(2.2);
    expect(STOFFE.length * QUELLEN.length).toBe(15);
    expect(STOFFE[0].durch).toEqual({ uv: "teils", licht: "ja", waerme: "nein" });
  });
});

const melden: Melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
let stand = FORTSCHRITT;

function Huelle() {
  const [f, setF] = useState(FORTSCHRITT);
  return (
    <SimMelden.Provider value={melden}>
      <Versuche fortschritt={f} aendere={a => setF(alt => (stand = a(alt)))} />
    </SimMelden.Provider>
  );
}

const knopf = (name: string | RegExp) => screen.getByRole("button", { name });
const bild = (ms = 20000) => act(() => window.hpKlima!.bild(ms));

describe("Modellversuche: Ablauf", () => {
  beforeAll(() => window.history.pushState({}, "", "/?takt"));
  afterAll(() => window.history.pushState({}, "", "/"));

  it("alle sechs Versuche laufen bis zu den Grenzen des Modells", () => {
    render(<Huelle />);
    for (const v of VERSUCHE) {
      fireEvent.click(within(screen.getByRole("group", { name: "Versuch wählen" })).getByRole("button", { name: new RegExp(v.titel.replace("?", "\\?")) }));
      expect(knopf("▶ Versuch starten")).toBeDisabled();
      fireEvent.click(knopf(v.vorhersage.optionen[0]));
      fireEvent.click(knopf("▶ Versuch starten"));
      expect(screen.queryByRole("region", { name: "Beobachtung" })).toBeNull();

      if (v.id === "kerze") {
        fireEvent.click(knopf("Stickstoff-Ventil öffnen"));
        bild();
        expect(screen.queryByRole("region", { name: "Beobachtung" })).toBeNull();
        fireEvent.click(knopf("CO₂-Ventil öffnen"));
        bild();
        expect(screen.getByText(/CO₂ im Rohr: 100 %/)).toBeInTheDocument();
      } else if (v.id === "scheiben") {
        const felder = ["Fensterglas, UV", "Fensterglas, Licht", "klare Folie, UV", "klare Folie, Licht", "Alufolie, UV", "Fensterglas, Wärmestrahlung"];
        expect(felder).toHaveLength(FELDER_NOETIG);
        for (const feld of felder) {
          expect(screen.queryByRole("region", { name: "Beobachtung" })).toBeNull();
          fireEvent.click(knopf(feld));
          fireEvent.click(within(screen.getByRole("group", { name: "Vermutung zum Feld" })).getByRole("button", { name: "durch" }));
          fireEvent.click(knopf("Prüfen"));
          bild();
        }
      } else {
        bild();
      }
      expect(melden.erkundet).toHaveBeenLastCalledWith(`Versuch: ${v.titel}`, "versuche");

      const richtig = v.beobachtung.richtig;
      fireEvent.click(knopf(v.beobachtung.optionen[(richtig + 1) % 3]));
      expect(melden.geloest).toHaveBeenLastCalledWith("versuch", false, expect.any(String));
      expect(screen.queryByRole("region", { name: "Grenzen des Modells" })).toBeNull();
      expect(stand.versuche).not.toContain(v.id);
      fireEvent.click(knopf(v.beobachtung.optionen[richtig]));
      expect(melden.geloest).toHaveBeenLastCalledWith("versuch", true, expect.any(String));
      expect(screen.getByRole("region", { name: "Grenzen des Modells" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Erklärung" })).toHaveTextContent(`Vermutet: »${v.vorhersage.optionen[0]}«`);
      expect(stand.versuche).toContain(v.id);
      expect(stand.geloest).toContain(`versuch:${v.id}`);
    }
    expect(screen.getAllByText("✓ erledigt")).toHaveLength(6);
  });

  it("nach dem Ende lassen sich Dose, Temperatur und Winkel verstellen", () => {
    render(<Huelle />);
    const start = (titel: RegExp) => {
      fireEvent.click(knopf(titel));
      const v = VERSUCHE.find(x => titel.test(x.titel))!;
      fireEvent.click(knopf(v.vorhersage.optionen[0]));
      fireEvent.click(knopf("▶ Versuch starten"));
      bild();
    };
    start(/Zwei Dosen/);
    fireEvent.click(knopf("Alufolie"));
    bild();
    expect(screen.getByRole("img", { name: /Alufolie 26 °C/ })).toBeInTheDocument();
    start(/Steigrohr/);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "30" } });
    expect(screen.getByRole("img", { name: /30 °C/ })).toBeInTheDocument();
    start(/schräge/);
    fireEvent.click(knopf("Nordkap 19°"));
    expect(screen.getByRole("img", { name: /bei 19°/ })).toBeInTheDocument();
  });
});
