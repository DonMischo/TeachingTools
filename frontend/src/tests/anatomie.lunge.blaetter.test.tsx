/** Die Lungen-Blätter: Bilder mit antippbaren Teilen, Bedienung, Aufgaben. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Atmen from "@/components/anatomie/organe/Atmen";
import Gasaustausch from "@/components/anatomie/organe/Gasaustausch";
import { brustbild } from "@/components/anatomie/organe/Atmen";
import { mitLuft, zeichneBrustkorb } from "@/lib/anatomie/lunge/bildBrustkorb";
import { mitTeilchen, zeichneBlaeschen, zeichneLungenbaum, zeichneTraube } from "@/lib/anatomie/lunge/bildGas";
import { zeichneBallons, zeichneSeite } from "@/lib/anatomie/lunge/bildModelle";
import { anfang } from "@/lib/anatomie/lunge/diffusion";
import { FRAGEN } from "@/lib/anatomie/lunge/fragen";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));

describe("Lungenbilder", () => {
  const bilder = [
    zeichneBrustkorb({ z: 0, r: 0 }), zeichneBrustkorb({ z: 1, r: 1 }), zeichneSeite({ z: 0, r: 1 }), zeichneBallons({ v: 0.5 }),
    zeichneLungenbaum(), zeichneTraube(), mitTeilchen(zeichneBlaeschen(), anfang()),
  ];

  it("haben nur bekannte Teile und passende Maße", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    for (const b of bilder) {
      expect(b.breite).toBeGreaterThanOrEqual(160); // Seitenansicht und Modell sind absichtlich klein
      expect(b.breite).toBeLessThanOrEqual(320);
      expect(b.hoehe).toBeLessThanOrEqual(320);
      expect([...namen(b)].filter(n => !bekannt.has(n))).toEqual([]);
    }
  });

  it("rechts drei Lappen, links zwei; Zwerchfell tiefer und Lunge größer beim Einatmen", () => {
    const [aus, ein] = bilder;
    expect(namen(aus)).toContain("lobus-medius-pulmonis");
    const seite = (b: PixelBild, teil: string, links: boolean) =>
      b.ids.some((id, i) => id > 0 && b.teile[id - 1].teil === teil && (i % b.breite < b.breite / 2) === links);
    expect(seite(aus, "lobus-medius-pulmonis", false)).toBe(false);
    for (const t of ["lobus-superior-pulmonis", "lobus-inferior-pulmonis"]) {
      expect(seite(aus, t, true) && seite(aus, t, false)).toBe(true);
    }
    const punkte = (b: PixelBild) => b.ids.reduce((n, id) => n + (id && /lobus/.test(b.teile[id - 1].teil) ? 1 : 0), 0);
    expect(punkte(ein)).toBeGreaterThan(punkte(aus) * 1.05);
  });

  it("ein Bild je Takt ist schnell genug, wenn die Stellung gemerkt ist", () => {
    const bild = brustbild(0.5, "beide");
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) mitLuft(brustbild(0.5, "beide"), 2 + i / 20, 0.5, 0.5);
    expect((performance.now() - t0) / 20).toBeLessThan(60);
    expect(brustbild(0.5, "beide")).toBe(bild);
  });
});

describe("Atmen", () => {
  it("der Regler hält die Automatik an und zeigt die Strömung", () => {
    render(<Atmen />);
    const regler = screen.getByRole("slider", { name: "Selbst atmen" });
    fireEvent.change(regler, { target: { value: "100" } });
    expect(screen.getByText("innen niedriger → Luft strömt ein")).toBeTruthy();
    expect(screen.getByRole("button", { name: "▶ Von selbst atmen" })).toBeTruthy();
    fireEvent.change(regler, { target: { value: "0" } });
    expect(screen.getByText("innen höher → Luft strömt aus")).toBeTruthy();
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toBe("1,2 Liter");
  });

  it("zeigt das Ballonmodell mit den Entsprechungen", () => {
    render(<Atmen />);
    const teil = within(screen.getByRole("region", { name: "Modell mit Luftballons" }));
    expect(teil.getByText(/die Rippenbewegung/)).toBeTruthy();
    expect(teil.getByRole("img")).toBeTruthy();
  });

  it("bei wenig Bewegung steht es und lässt sich schrittweise weiterschalten", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    render(<Atmen />);
    const vorher = screen.getByRole("meter").getAttribute("aria-valuetext");
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Ein Schritt weiter" })); });
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Ein Schritt weiter" })); });
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).not.toBe(vorher);
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  });
});

describe("Gasaustausch", () => {
  it("drei Stufen; in der letzten Regler, Luft anhalten und Legende", () => {
    render(<Gasaustausch />);
    expect(screen.queryByRole("slider")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "3 Ein Bläschen" }));
    expect(screen.getByRole("slider", { name: "Wie schnell strömt das Blut?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Luft anhalten" }));
    expect(screen.getByText(/Keine frische Luft/)).toBeTruthy();
    expect(screen.getByRole("list", { name: "Legende" })).toBeTruthy();
  });

  it("die Fragen melden sofort mit Begründung zurück", () => {
    render(<Gasaustausch />);
    fireEvent.click(screen.getByRole("button", { name: FRAGEN[0].antworten[1] }));
    expect(screen.getByText(/Noch nicht/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: FRAGEN[0].antworten[0] }));
    expect(screen.getByText(`Richtig. ${FRAGEN[0].grund}`)).toBeTruthy();
  });
});
