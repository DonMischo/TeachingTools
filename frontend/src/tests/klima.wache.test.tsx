/** »Klima«, Spiel »Planetenwache«: ein ganzes Spiel mit festen Ereignissen. */
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Wache from "@/components/klima/Wache";
import { SimMelden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";
import * as w from "@/lib/klima/wache";

afterEach(() => vi.restoreAllMocks());

function aufbau() {
  const gespielt = vi.fn(), stand = { jetzt: FORTSCHRITT as Fortschritt };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    stand.jetzt = f;
    return (
      <SimMelden.Provider value={{ geloest: vi.fn(), gespielt, erkundet: vi.fn() }}>
        <Wache fortschritt={f} aendere={setF} />
      </SimMelden.Provider>
    );
  }
  render(<Huelle />);
  return { gespielt, stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Planetenwache", () => {
  it("spielt 24 Runden, Hebel kosten Kraft, gemeldet wird genau einmal", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const { gespielt, stand } = aufbau();
    klick("Wache beginnen");
    expect(screen.getByText("Kraft: 22 von 22")).toBeInTheDocument();

    klick(/etwas CO₂ freisetzen/);
    klick("10 Millionen Jahre weiter");
    expect(screen.getByText("Kraft: 21 von 22")).toBeInTheDocument();
    klick(/viel CO₂ binden/);
    klick(/Ruß auf das Eis/);
    // Enter auf dem schon gewählten Hebel springt weiter
    fireEvent.keyDown(screen.getByRole("button", { name: /viel CO₂ binden/ }), { key: "Enter" });
    expect(screen.getByText("Sprung 3 von 24")).toBeInTheDocument();
    expect(screen.getByText("Kraft: 19 von 22")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ruß auf das Eis/ })).toHaveTextContent("1 übrig");

    for (let i = 2; i < w.RUNDEN; i++) fireEvent.keyDown(document.body, { key: "Enter" });
    fireEvent.keyDown(document.body, { key: "Enter" });

    // dasselbe Spiel direkt gerechnet
    let s = w.neuesSpiel(w.wuerfel(500000000));
    s = w.ziehe(s, 1);
    s = w.ziehe(s, -2, true);
    while (!s.vorbei) s = w.ziehe(s, 0);
    const p = w.wertung(s);
    expect(screen.getByText("Ende der Wache")).toBeInTheDocument();
    expect(gespielt).toHaveBeenCalledTimes(1);
    expect(gespielt).toHaveBeenCalledWith("wache", p, `${p} von 100, ${w.sterne(p)} Sterne`);
    expect(stand.jetzt.wache).toBe(p);

    klick("Gleiche Ereignisse");
    expect(screen.getByText("Sprung 1 von 24")).toBeInTheDocument();
    expect(screen.getByText("Kraft: 22 von 22")).toBeInTheDocument();
  }, 30000);

  it("sperrt Hebel, für die die Kraft nicht reicht", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.2);
    aufbau();
    klick("Wache beginnen");
    for (let i = 0; i < 11; i++) { klick(/viel CO₂ freisetzen/); klick("10 Millionen Jahre weiter"); }
    expect(screen.getByText("Kraft: 0 von 22")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /viel CO₂ freisetzen/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /etwas CO₂ binden/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /abwarten/ })).toBeEnabled();
  });
});
