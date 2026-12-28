/** »Klima«, Blatt »Kippen«: Schneeball-Aufgaben, ein Kreislauf mit falschen und richtigen Vorzeichen, Kippelemente. */
import { useState } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import Kippen from "@/components/klima/Kippen";
import { SimMelden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";

beforeAll(() => window.history.pushState({}, "", "?takt"));
afterAll(() => window.history.pushState({}, "", "/"));

function aufbau() {
  const geloest = vi.fn(), erkundet = vi.fn(), stand = { jetzt: FORTSCHRITT as Fortschritt };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    stand.jetzt = f;
    return (
      <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet }}>
        <Kippen fortschritt={f} aendere={setF} />
      </SimMelden.Provider>
    );
  }
  render(<Huelle />);
  return { geloest, erkundet, stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const bild = (ms: number) => act(() => { window.hpKlima?.bild(ms); });
/** Jahre vergehen lassen, bis Ruhe ist */
function warte() {
  for (let i = 0; i < 400 && screen.queryByText(/Die Zeit läuft/); i++) bild(1000);
  expect(screen.queryByText(/Die Zeit läuft/)).toBeNull();
}
const schiebe = (name: string, wert: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(wert) } });

describe("Kippen: Schneeball", () => {
  it("bleibt bei 100 % zugefroren und taut erst mit sehr viel CO₂", () => {
    const { geloest, stand } = aufbau();
    expect(screen.getByRole("slider", { name: "Sonne in Prozent" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Schleife zeigen" })).toBeNull();
    klick("Ja, sie taut auf");

    schiebe("Sonne in Prozent", 85);
    warte();
    expect(screen.getByText("Ruhe. Die Erde ist ganz weiß.")).toBeInTheDocument();
    expect(geloest).not.toHaveBeenCalled();

    schiebe("Sonne in Prozent", 100);
    warte();
    expect(screen.getByText("Überraschung: Sie bleibt weiß.")).toBeInTheDocument();
    expect(geloest).toHaveBeenCalledTimes(1);
    expect(geloest.mock.calls[0].slice(0, 2)).toEqual(["schwelle", true]);
    expect(stand.jetzt.geloest).toContain("schwelle:hysterese");

    klick("Schneeball herstellen");
    expect(screen.getByRole("slider", { name: "Sonne in Prozent" })).toBeDisabled();
    schiebe("CO₂ in der Luft", 895);
    warte();
    expect(screen.getByText(/rund ein Zehntel der Luft/)).toBeInTheDocument();
    expect(stand.jetzt.geloest).toContain("schwelle:auftauen");
    expect(geloest).toHaveBeenCalledTimes(2);
    // eingefroren und getaut: jetzt stehen die berechneten Äste da
    expect(screen.getByRole("img", { name: /Beide berechneten Äste/ })).toBeInTheDocument();
  }, 30000);
});

describe("Kippen: Kreisläufe", () => {
  const pfeil = (von: string, zu: string, mal: number) => {
    for (let i = 0; i < mal; i++) fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Pfeil von ${von} zu ${zu}:`) }));
  };
  it("markiert falsche Vorzeichen erst nach dem Anstoßen und lässt dann weiterprobieren", () => {
    const { geloest, stand } = aufbau();
    klick("🔁 Kreisläufe");
    const paare = [["Temperatur", "Eis und Schnee"], ["Eis und Schnee", "zurückgeworfenes Licht"], ["zurückgeworfenes Licht", "Temperatur"]];
    for (const [a, b] of paare) pfeil(a, b, 1);
    klick("… noch weiter treiben (verstärkt sich)");
    expect(screen.queryByText(/stimmt nicht|noch nicht/)).toBeNull();
    klick("Anstoßen");
    expect(screen.getByText("2 Pfeile stimmen noch nicht.")).toBeInTheDocument();
    expect(geloest).toHaveBeenLastCalledWith("kreis", false, "Eis und Licht");
    expect(stand.jetzt.geloest).toEqual([]);

    pfeil(paare[0][0], paare[0][1], 1);
    pfeil(paare[2][0], paare[2][1], 1);
    klick("Anstoßen");
    expect(screen.getByText("Der Anstoß läuft im Kreis herum …")).toBeInTheDocument();
    bild(20000);
    expect(screen.getByText("Richtig vermutet: Der Kreislauf verstärkt sich.")).toBeInTheDocument();
    expect(geloest).toHaveBeenLastCalledWith("kreis", true, "Eis und Licht");
    expect(stand.jetzt.geloest).toEqual(["kreis:eis"]);
    expect(screen.queryByText(/Minuszeichen/)).toBeNull();
    // Titel, die die Antwort verraten, stehen vorher nicht da
    expect(screen.queryByRole("button", { name: /Bremse|Thermostat/ })).toBeNull();
  });
});

describe("Kippen: Kippelemente", () => {
  it("vergleicht die Reihenfolge und zeigt Einzelheiten zu einer Marke", () => {
    const { geloest, erkundet, stand } = aufbau();
    klick("🗺️ Kippelemente");
    klick("Atlantikströmung (AMOC)");
    expect(screen.getByText(/siehst du nach deiner Reihenfolge/)).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Schwelle zwischen/ })).toBeNull();
    klick("Eisschild Grönland: Kippen möglich");
    expect(screen.getByRole("img", { name: /Schwelle zwischen 0,8 und 3 °C/ })).toBeInTheDocument();
    klick("Eisschild Grönland: Kippen möglich");
    expect(erkundet.mock.calls).toEqual([["Atlantikströmung (AMOC)", "kippelemente"], ["Eisschild Grönland", "kippelemente"]]);

    const wahl = within(screen.getByRole("group", { name: "Reihenfolge wählen" }));
    for (const n of [/Korallen/, /Amazonas/, /AMOC/, /Meereis/]) fireEvent.click(wahl.getByRole("button", { name: n }));
    klick("Vergleichen");
    expect(screen.getByText("Genau so schätzt es die Forschung.")).toBeInTheDocument();
    expect(geloest).toHaveBeenCalledWith("schwelle", true, "Reihenfolge");
    expect(stand.jetzt.geloest).toEqual(["schwelle:reihenfolge"]);
  });
});
