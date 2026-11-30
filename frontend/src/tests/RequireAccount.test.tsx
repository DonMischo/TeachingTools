import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RequireAccount } from "@/components/RequireAccount";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => {
  const wert = { auth: null, ready: true };
  return { useAuth: () => wert };
});

describe("RequireAccount", () => {
  it("fragt ohne Konto nach dem Beitritts-Code", () => {
    render(<RequireAccount title="Vulkane"><p>Inhalt</p></RequireAccount>);
    expect(screen.getByLabelText("Beitritts-Code")).toBeTruthy();
    expect(screen.queryByText("Inhalt")).toBeNull();
  });

  it("nurKonto: kein Code-Feld, nur der Hinweis aufs Anmelden", () => {
    render(<RequireAccount title="Tickets" nurKonto><p>Inhalt</p></RequireAccount>);
    expect(screen.getByText("Tickets — bitte anmelden")).toBeTruthy();
    expect(screen.queryByLabelText("Beitritts-Code")).toBeNull();
    expect(screen.queryByText("Inhalt")).toBeNull();
  });
});
