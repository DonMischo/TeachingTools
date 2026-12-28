/** »Säuren und Basen«: Reiter, Vorgabe der Station und Speicher je Konto. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Saeuren, { BLAETTER } from "@/components/saeuren/Saeuren";
import modul from "@/module/saeuren/modul.json";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => localStorage.clear());

describe("Säuren und Basen", () => {
  it("zeigt sieben Blätter und wechselt zwischen ihnen", async () => {
    render(<Saeuren />);
    for (const b of BLAETTER) expect(screen.getByRole("button", { name: b.name })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "🧩 Formeln" }));
    expect(await screen.findByRole("button", { name: "Zusammengießen" }, { timeout: 20000 })).toBeInTheDocument();
  });

  it("die Vorgabe einer Station legt das Blatt fest", async () => {
    render(<Saeuren vorgabe={{ reiter: "becken" }} />);
    expect(await screen.findByText("Überraschungsbecken", {}, { timeout: 20000 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "🧩 Formeln" })).not.toBeInTheDocument();
  });

  it("das Manifest kennt genau diese Blätter", () => {
    expect(modul.station.config["reiter?"].split("|")).toEqual(BLAETTER.map(b => b.id));
  });

  it("merkt sich ein Salz über das Neuladen hinweg", async () => {
    const { unmount } = render(<Saeuren vorgabe={{ reiter: "formeln" }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Zusammengießen" }, { timeout: 20000 }));
    expect(screen.getByText(/Salze gesammelt: 1 von/)).toBeInTheDocument();
    unmount();
    render(<Saeuren vorgabe={{ reiter: "formeln" }} />);
    expect(await screen.findByText(/Salze gesammelt: 1 von/)).toBeInTheDocument();
  });
});
