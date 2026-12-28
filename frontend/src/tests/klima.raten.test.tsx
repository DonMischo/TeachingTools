import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Raten from "@/components/klima/Raten";
import { SimMelden } from "@/hooks/useSimStand";
import { B, feld, H } from "@/lib/klima/raster";
import { FRAGEN, richtig, RUNDEN } from "@/lib/klima/raten";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";
import { STATIONEN } from "@/lib/klima/stationen";

vi.mock("@/lib/klima/raster", async original => {
  const echt = await original<typeof import("@/lib/klima/raster")>();
  return { ...echt, ladeRaster: vi.fn(async () => ({ typ: new Uint8Array(echt.B * echt.H).fill(15), meer: new Float32Array(echt.B * echt.H).fill(300) })) };
});
const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
let stand: Fortschritt;
const zeige = () => render(<SimMelden.Provider value={melden}><Raten fortschritt={FORTSCHRITT} aendere={f => { stand = f(stand); }} /></SimMelden.Provider>);
/** Der Ort steht nur im Diagramm: über die Januarwerte wiederfinden */
const ort = () => { const t = screen.getByRole("button", { name: /^Januar: / }).getAttribute("aria-label")!; return STATIONEN.find(s => t === `Januar: ${String(s.t[0]).replace(".", ",").replace("-", "−")} °C, ${String(s.p[0]).replace(".", ",")} mm`)!; };
const tippe = (breite: number, laenge: number) => {
  const k = screen.getByTestId("karte-flach");
  k.getBoundingClientRect = () => ({ left: 0, top: 0, width: 720, height: 360, right: 720, bottom: 360, x: 0, y: 0, toJSON: () => ({}) });
  fireEvent.click(k, { clientX: (laenge + 180) * 2, clientY: (90 - breite) * 2 });
};
const antworte = (ok: boolean) => {
  const s = ort();
  for (const f of FRAGEN) { const r = richtig(s, f.id), a = f.antworten.find(x => (x.id === r) === ok)!; fireEvent.click(screen.getByRole("button", { name: a.text })); }
};
beforeEach(() => { stand = FORTSCHRITT; Object.values(melden).forEach(f => f.mockClear()); });

describe("Wo bin ich?", () => {
  it("verrät den Namen erst nach dem Tipp und meldet das Spiel einmal", async () => {
    zeige();
    fireEvent.click(await screen.findByRole("button", { name: `Los, ${RUNDEN} Orte` }));
    for (let i = 0; i < RUNDEN; i++) {
      const s = ort();
      expect(screen.queryByText(new RegExp(s.name))).toBeNull();
      expect(screen.queryByRole("button", { name: "Hier bin ich!" })).toBeNull();
      tippe(s.breite, s.laenge); // vor den Fragen zählt kein Tipp
      expect(screen.queryByRole("button", { name: "Hier bin ich!" })).toBeNull();
      antworte(true);
      tippe(s.breite, s.laenge);
      fireEvent.click(screen.getByRole("button", { name: "Hier bin ich!" }));
      expect(screen.getByRole("heading", { name: new RegExp(`100 Punkte. Es ist ${s.name}`) })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: i < RUNDEN - 1 ? "Nächster Ort" : "Auswertung" }));
    }
    expect(screen.getByRole("heading", { name: /100 von 100 Punkten/ })).toBeTruthy();
    expect(melden.gespielt).toHaveBeenCalledTimes(1);
    expect(melden.gespielt.mock.calls[0].slice(0, 2)).toEqual(["raten", 100]);
    expect(stand.raten).toBe(100);
  });
  it("erklärt falsche Antworten und gibt dafür keine Punkte", async () => {
    zeige();
    fireEvent.click(await screen.findByRole("button", { name: /^Los/ }));
    const s = ort();
    antworte(false);
    expect(screen.getByRole("status").textContent).toContain("Nein.");
    tippe(-s.breite, s.laenge > 0 ? s.laenge - 180 : s.laenge + 180);
    fireEvent.click(screen.getByRole("button", { name: "Hier bin ich!" }));
    expect(within(screen.getByRole("status")).getByText(/Fragen:/).textContent).toContain("0");
  });
  it("Gitter passt zu Orten", () => { expect(feld(89.9, -179.9)).toBe(0); expect(feld(-89.9, 179.9)).toBe(B * H - 1); });
});
