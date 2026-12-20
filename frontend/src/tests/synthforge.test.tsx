import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Synthforge from "@/components/synthforge/Synthforge";
import { BANK } from "@/lib/synthforge/core";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
// jsdom hat weder Worker noch Web Audio: Die Rechnung selbst prüft synthforge.kern.test.ts.
vi.mock("@/lib/synthforge/rpc", () => ({
  rechne: vi.fn(async () => { throw new Error("Rechner nicht verfügbar"); }),
  beendeRechner: vi.fn(),
  alsStereo: (r: unknown) => r,
}));

beforeEach(() => {
  localStorage.clear();
  // Canvas gibt es in jsdom nicht
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("synthforge", () => {
  it("zeigt die Klangbank und wechselt die Reiter", () => {
    render(<Synthforge />);
    expect(screen.getByText(`${BANK.length} von ${BANK.length}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Komponist/ }));
    expect(screen.getByRole("button", { name: /Komponieren/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Effekte/ }));
    expect(screen.getByText("Tongenerator")).toBeVisible();
  });

  it("die Suche schränkt die Klangbank ein", () => {
    render(<Synthforge />);
    fireEvent.change(screen.getByLabelText("Klänge suchen"), { target: { value: "kick" } });
    expect(screen.queryByText(`${BANK.length} von ${BANK.length}`)).not.toBeInTheDocument();
  });

  it("eine Vorgabe legt den Reiter fest", () => {
    render(<Synthforge vorgabe={{ reiter: "effekte" }} />);
    expect(screen.queryByRole("button", { name: /Instrumente/ })).not.toBeInTheDocument();
    expect(screen.getByText("Effekt-Generator")).toBeVisible();
  });

  it("ein Fehler beim Rechnen steht in der Sim statt eines Absturzes", async () => {
    render(<Synthforge vorgabe={{ reiter: "effekte" }} />);
    fireEvent.click(screen.getByRole("button", { name: /Erzeugen/ }));
    expect(await screen.findByText(/Rechner nicht verfügbar/)).toBeInTheDocument();
  });
});
