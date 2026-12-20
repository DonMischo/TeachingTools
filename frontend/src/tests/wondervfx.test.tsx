import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Wondervfx from "@/components/wondervfx/Wondervfx";
import { TEMPLATES } from "@/lib/wondervfx/core/templates";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeEach(() => {
  localStorage.clear();
  // jsdom hat weder WebGL noch Canvas: Die Bühne meldet das, die Bedienung bleibt benutzbar.
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

describe("wondervfx", () => {
  it("startet mit einem spielenden Zauber und zeigt seine Dinge", () => {
    render(<Wondervfx />);
    expect(screen.getByLabelText("Zaubername")).toHaveValue("Funkelausbruch");
    expect(screen.getByText(/Die 3D-Bühne startet nicht/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ding hinzufügen/ })).toBeInTheDocument();
  });

  it("Rückgängig macht eine Änderung wieder weg", () => {
    render(<Wondervfx />);
    const name = screen.getByLabelText("Zaubername");
    fireEvent.change(name, { target: { value: "Blitz" } });
    expect(name).toHaveValue("Blitz");
    fireEvent.click(screen.getByRole("button", { name: /Rückgängig/ }));
    expect(name).toHaveValue("Funkelausbruch");
  });

  it("eine Vorlage aus der Vorgabe wird geladen", () => {
    const v = TEMPLATES[1];
    render(<Wondervfx vorgabe={{ vorlage: v.id }} />);
    expect((screen.getByLabelText("Zaubername") as HTMLInputElement).value.length).toBeGreaterThan(0);
  });

  it("die Vorgabe legt den Reiter fest", () => {
    render(<Wondervfx vorgabe={{ reiter: "buehne" }} />);
    expect(screen.queryByRole("button", { name: /Dinge/ })).not.toBeInTheDocument();
    expect(screen.getByText("🎬 Bühne")).toBeInTheDocument();
  });
});
