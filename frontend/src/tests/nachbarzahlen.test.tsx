import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Nachbarzahlen, { aufgabe } from "@/components/nachbarzahlen/Nachbarzahlen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const antworte = (zahl: number) => {
  fireEvent.change(screen.getByLabelText(/Welche Zahl kommt nach/), { target: { value: String(zahl) } });
  fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
};

beforeEach(() => localStorage.clear());

describe("nachbarzahlen", () => {
  it("zählt eine richtige Antwort und merkt sie sich", () => {
    render(<Nachbarzahlen />);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    antworte(aufgabe(0));
    expect(screen.getByText("Schon gelöst: 0")).toBeInTheDocument();
    antworte(aufgabe(0) + 1);
    expect(screen.getByText("Schon gelöst: 1")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("hp_modul_nachbarzahlen")!)).toEqual({ geloest: 1 });
  });

  it("eine Vorgabe legt den Reiter fest", () => {
    render(<Nachbarzahlen vorgabe={{ reiter: "ueben" }} />);
    expect(screen.queryByRole("button", { name: /Ausprobieren/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Welche Zahl kommt nach/)).toBeInTheDocument();
  });
});
