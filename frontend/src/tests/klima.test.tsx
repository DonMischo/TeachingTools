/** »Klima«: Reiter, Vorgabe der Station und Speicher je Konto. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Klima, { BLAETTER } from "@/components/klima/Klima";
import modul from "@/module/klima/modul.json";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => localStorage.clear());

describe("Klima", () => {
  it("zeigt neun Blätter und wechselt zwischen ihnen", async () => {
    render(<Klima />);
    for (const b of BLAETTER) expect(screen.getByRole("button", { name: b.name })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "🧪 Modellversuche" }));
    expect(await screen.findByRole("button", { name: /Zwei Becher mit Eis/ }, { timeout: 20000 })).toBeInTheDocument();
  });

  it("die Vorgabe einer Station legt das Blatt fest", async () => {
    render(<Klima vorgabe={{ reiter: "wache" }} />);
    expect(await screen.findByRole("button", { name: "Wache beginnen" }, { timeout: 20000 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "🧪 Modellversuche" })).not.toBeInTheDocument();
  });

  it("das Manifest kennt genau diese Blätter", () => {
    expect(modul.station.config["reiter?"].split("|")).toEqual(BLAETTER.map(b => b.id));
  });

  it("merkt sich einen Versuch über das Neuladen hinweg", async () => {
    const { unmount } = render(<Klima vorgabe={{ reiter: "kippen" }} />);
    fireEvent.click(await screen.findByRole("button", { name: /Kreisläufe/ }, { timeout: 20000 }));
    // Temperatur −, Eis +, Licht −
    for (const [von, mal] of [["Temperatur", 2], ["Eis und Schnee", 1], ["zurückgeworfenes Licht", 2]] as const)
      for (let i = 0; i < mal; i++) fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Pfeil von ${von}`) }));
    fireEvent.click(screen.getByRole("button", { name: /verstärkt sich/ }));
    fireEvent.click(screen.getByRole("button", { name: "Anstoßen" }));
    expect(screen.getByRole("button", { name: /Eis und Licht ✓/ })).toBeInTheDocument();
    unmount();
    render(<Klima vorgabe={{ reiter: "kippen" }} />);
    fireEvent.click(await screen.findByRole("button", { name: /Kreisläufe/ }));
    expect(await screen.findByRole("button", { name: /Eis und Licht ✓/ })).toBeInTheDocument();
  });
});
