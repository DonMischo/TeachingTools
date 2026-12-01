// Lexi tanzt im Play-Along: Outfit je Groove, Bild im Takt, die Lexi unten rechts tritt zurück.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import musik from "@/lib/lexiMusik.json";

vi.mock("next/navigation", () => ({ usePathname: () => "/simulationen/playalong" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/lib/api", () => ({ api: { wiki: { zumFeature: vi.fn(async () => { throw new Error("404"); }) } } }));

import { LexiTanz, stilFuer, tanzBild } from "@/components/begleiterin/LexiTanz";
import { Begleiterin } from "@/components/begleiterin/Begleiterin";
import { BegleiterinProvider, useBegleiterin } from "@/contexts/BegleiterinContext";

const STILE = musik.stile as Record<string, { ruhe: number; tanz: number[]; schlaege: number }>;

describe("Stil je Groove", () => {
  it("jeder Groove aus klang.ts hat ein Outfit, unbekannte tragen Schuluniform", () => {
    for (const g of ["aus", "klick", "rock", "pop", "marsch", "walzer", "reggae", "latin", "hiphop"]) {
      expect(STILE[stilFuer(g)], g).toBeDefined();
    }
    expect(stilFuer("rock")).toBe("rock");
    expect(stilFuer("pop")).toBe("disco");
    expect(stilFuer(undefined)).toBe("schule");
    expect(stilFuer("polka")).toBe("schule");
  });
});

describe("Tanz im Takt", () => {
  const rock = STILE.rock;
  it("Headbangen: auf jedem Schlag ganz unten, dazwischen hoch", () => {
    expect(tanzBild(rock, true, 0)).toBe(rock.tanz[0]);
    expect(tanzBild(rock, true, 7)).toBe(rock.tanz[0]);
    expect(tanzBild(rock, true, 7.5)).toBe(rock.tanz[2]);
  });
  it("Walzer: eine Runde über drei Schläge", () => {
    const w = STILE.walzer;
    expect([0, 1, 2, 3].map(u => tanzBild(w, true, u))).toEqual([w.tanz[0], w.tanz[1], w.tanz[2], w.tanz[0]]);
  });
  it("beim Vorzählen und im Stillstand steht sie im Outfit da", () => {
    expect(tanzBild(rock, true, -2)).toBe(rock.ruhe);
    expect(tanzBild(rock, false, 5)).toBe(rock.ruhe);
  });
});

function Schalter() {
  const { umschalten } = useBegleiterin();
  return <button onClick={umschalten}>umschalten</button>;
}

describe("Auf der Bühne", () => {
  function aufbauen() {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BegleiterinProvider>
          <Schalter />
          <LexiTanz groove="rock" transport={{ laeuft: false }} uhr={() => 0} />
          <Begleiterin />
        </BegleiterinProvider>
      </QueryClientProvider>,
    );
  }

  it("tanzt im Rock-Outfit, und die Lexi unten rechts steht nicht doppelt da", () => {
    aufbauen();
    expect(screen.getByTestId("lexi-tanz").dataset.bild).toBe(String(STILE.rock.ruhe));
    expect(screen.queryByLabelText("Lexi: Hilfe öffnen")).toBeNull();
  });

  it("in der Seitenleiste aus: kein Tanz", () => {
    aufbauen();
    fireEvent.click(screen.getByText("umschalten"));
    expect(screen.queryByTestId("lexi-tanz")).toBeNull();
  });
});
