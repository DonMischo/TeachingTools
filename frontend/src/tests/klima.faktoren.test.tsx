/** »Klima«, Blatt »Klimafaktoren«: Station schieben, Zonen sammeln, suchen. */
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Faktoren from "@/components/klima/Faktoren";
import { BILD_B, BILD_H, maleKarte, winde } from "@/components/klima/faktoren/malen";
import { anLand, fehlt } from "@/components/klima/faktoren/ort";
import { SimMelden } from "@/hooks/useSimStand";
import { lage, SUCHEN, vegetation, werteBei, ZONEN } from "@/lib/klima/kontinent";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";

function aufbau() {
  const geloest = vi.fn(), erkundet = vi.fn(), stand = { jetzt: FORTSCHRITT as Fortschritt };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    stand.jetzt = f;
    return (
      <SimMelden.Provider value={{ geloest, gespielt: vi.fn(), erkundet }}>
        <Faktoren fortschritt={f} aendere={setF} />
      </SimMelden.Provider>
    );
  }
  render(<Huelle />);
  return { geloest, erkundet, stand };
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const huette = () => screen.getByRole("button", { name: /^Wetterstation/ });
const schiebe = (key: string, mal: number) => { for (let i = 0; i < mal; i++) fireEvent.keyDown(huette(), { key }); };
const diagramm = () => screen.getByRole("img", { name: /^Deine Wetterstation/ }).getAttribute("aria-label");

describe("Station", () => {
  it("ändert mit den Pfeiltasten das Diagramm und sammelt jede Zone einmal", () => {
    const { erkundet } = aufbau();
    const vorher = diagramm();
    expect(screen.getByText("0 von 11 Zonen gefunden")).toBeInTheDocument();
    schiebe("ArrowDown", 1);
    expect(huette()).toHaveAccessibleName(/49° Nord/);
    expect(diagramm()).not.toBe(vorher);
    const erste = ZONEN[vegetation(werteBei({ breite: 49, km: 4500 }, "keins")!, 49)].name;
    expect(screen.getByTestId("zone")).toHaveTextContent(erste);
    expect(screen.getByText("1 von 11 Zonen gefunden")).toBeInTheDocument();
    schiebe("ArrowUp", 1); schiebe("ArrowDown", 1);
    expect(erkundet.mock.calls.filter(c => c[0] === erste)).toHaveLength(1);
    expect(erkundet).toHaveBeenCalledWith(erste, "zonen");
  });

  it("bleibt an Land", () => {
    for (const p of [{ breite: 90, km: -50 }, { breite: -90, km: 20000 }, { breite: 0, km: 0 }]) expect(lage(anLand(p))).not.toBeNull();
  });

  it("vergleicht den gemerkten Ort", () => {
    aufbau();
    expect(screen.getByRole("button", { name: /Verpflanzen/ })).toBeDisabled();
    klick(/Ort merken/);
    schiebe("ArrowDown", 3);
    klick(/Verpflanzen/);
    expect(screen.getByText(/dein gemerkter Ort \(50° Nord/)).toBeInTheDocument();
  });
});

describe("Suchen", () => {
  it("erklärt Fehlversuche, hilft nach zweien und erkennt den richtigen Ort", () => {
    const { geloest, stand } = aufbau();
    klick(/Suchen/);
    klick(/^Suche 4:/);
    expect(screen.queryByTestId("zone")).not.toBeInTheDocument();
    klick("Hier!");
    expect(screen.getByRole("status")).toHaveTextContent("Noch nicht");
    expect(screen.queryByText(SUCHEN[3].hilfe)).not.toBeInTheDocument();
    klick("Hier!");
    expect(screen.getByText(SUCHEN[3].hilfe, { exact: false })).toBeInTheDocument();
    expect(geloest).toHaveBeenLastCalledWith("suche", false, SUCHEN[3].titel);
    schiebe("ArrowDown", 13); schiebe("ArrowLeft", 5);
    klick("Hier!");
    expect(screen.getByRole("status")).toHaveTextContent(SUCHEN[3].merke);
    expect(screen.getByTestId("zone")).toBeInTheDocument();
    expect(screen.getByTestId("echt")).toHaveTextContent("Auf der Erde: Athen, Griechenland");
    expect(geloest).toHaveBeenLastCalledWith("suche", true, SUCHEN[3].titel);
    expect(stand.jetzt.geloest).toEqual(["suche:winterregen"]);
  });

  it("nennt das fehlende Gebirge", () => {
    aufbau();
    klick(/Suchen/);
    klick(/^Suche 7:/);
    klick("Hier!");
    expect(screen.getByRole("status")).toHaveTextContent("Gebirge an der Westküste");
  });

  it("hat für jeden Fehlversuch eine Rückmeldung", () => {
    const p = { breite: 50, km: 4500 };
    for (const s of SUCHEN) {
      const w = werteBei(p, "west")!;
      if (!s.passt(w, p, lage(p)!, "west")) expect(fehlt(s, w, p, lage(p)!, "west"), s.id).not.toBe("");
    }
  });
});

describe("Malen", () => {
  it("füllt jeden Bildpunkt und dreht den Monsun", () => {
    const arbeit = maleKarte("west");
    let schritt = arbeit.next();
    while (!schritt.done) schritt = arbeit.next();
    expect(schritt.value).toHaveLength(BILD_B * BILD_H * 4);
    expect(schritt.value.filter((v, i) => i % 4 === 3 && v !== 255)).toHaveLength(0);
    const monsun = (m: number) => winde(m).filter(w => w.farbe === "#f0abfc");
    expect(monsun(6)[0].dkm).toBeLessThan(0);
    expect(monsun(0)[0].dkm).toBeGreaterThan(0);
  });
});
