/** »Säuren und Basen«, »Das blinde Becken«: ein Fall bis zum Erfolg und ein zu früh geöffneter Schieber. */
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Becken from "@/components/saeuren/Becken";
import { SimMelden } from "@/hooks/useSimStand";
import { beckenPH, fallNach, FENSTER, imFenster, type Dosis } from "@/lib/saeuren/becken";
import { FORTSCHRITT, type Fortschritt } from "@/lib/saeuren/sitzung";

function aufbau() {
  const gespielt = vi.fn(), stand = { jetzt: FORTSCHRITT as Fortschritt };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    stand.jetzt = f;
    return (
      <SimMelden.Provider value={{ geloest: vi.fn(), gespielt, erkundet: vi.fn() }}>
        <Becken fortschritt={f} aendere={setF} />
      </SimMelden.Provider>
    );
  }
  render(<Huelle />);
  return { gespielt, stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

/** Größte Portion, die nicht über das Fenster hinausschießt */
function loesung(id: string): Dosis[] {
  const fall = fallNach(id), dosen: Dosis[] = [];
  while (!imFenster(beckenPH(fall, dosen)) && dosen.length < 60) {
    const stoff = beckenPH(fall, dosen) < FENSTER[0] ? "naoh" : "hcl";
    const passt = (l: number) => { const ph = beckenPH(fall, [...dosen, { stoff, liter: l }]); return stoff === "naoh" ? ph <= FENSTER[1] : ph >= FENSTER[0]; };
    dosen.push({ stoff, liter: fall.mengen.find(passt) ?? fall.mengen[fall.mengen.length - 1] });
  }
  return dosen;
}

describe("Das blinde Becken", () => {
  it("zu früh geöffnet bleibt der Schieber zu, danach klappt der Fall", () => {
    const { gespielt, stand } = aufbau();
    klick(/Unfall in der Metallwerkstatt/);
    klick("Schieber öffnen");
    expect(screen.getByText(/Noch zu sauer!/)).toBeInTheDocument();
    expect(gespielt).not.toHaveBeenCalled();

    klick("Mit Methylorange hineinschauen");
    expect(screen.getByText("Blick 1: Methylorange rot")).toBeInTheDocument();

    for (const d of loesung("metall")) {
      klick(`${d.liter.toLocaleString("de-DE")} L`);
      klick(d.stoff === "naoh" ? "Lauge zugeben" : "Säure zugeben");
    }
    expect(screen.getByText("Noch kein Blick")).toBeInTheDocument();
    klick("Schieber öffnen");

    expect(screen.getByText(/Der Schieber ist offen/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /pH-Verlauf/ })).toBeInTheDocument();
    expect(gespielt).toHaveBeenCalledTimes(1);
    const [id, p] = gespielt.mock.calls[0];
    expect(id).toBe("becken");
    expect(stand.jetzt.becken).toEqual({ metall: p });

    klick("Noch einmal");
    expect(screen.getByText("Blicke: 0 · Zugaben: 0 · Fehlversuche: 0")).toBeInTheDocument();
  });
});
