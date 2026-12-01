// Begleiterin: steht nur in Werkzeugen, übernimmt Tipps der Sims, Menü mit Hilfe + Wiki, an/aus gemerkt.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

let pfad = "/simulationen/vulkan";
vi.mock("next/navigation", () => ({ usePathname: () => pfad }));
vi.mock("@/contexts/AuthContext", () => {
  const wert = { auth: { user_type: "student", role: "student" }, ready: true };
  return { useAuth: () => wert };
});
const zumFeature = vi.fn(async (f: string) => {
  if (f !== "vulkan") throw new Error("404");
  return { slug: "vulkane", titel: "Vulkane verstehen", kategorie: "Sims", feature: "vulkan", inhalt: "# Vulkane", geaendert_am: "", autor: "", geaendert_von: "", darf_loeschen: false };
});
vi.mock("@/lib/api", () => ({ api: { wiki: { zumFeature: (f: string) => zumFeature(f), lesen: vi.fn() } } }));
vi.mock("@/lib/featureHelp", () => ({
  FEATURE_HELP: { vulkan: { title: "Vulkane", intro: "Schild oder Schicht?", sections: [{ label: "🌋 Ausbruch", text: "Gas und SiO₂ einstellen." }] } },
}));

import { begleiterinSichtbar, featureAusPfad } from "@/lib/begleiterin";
import { BegleiterinProvider, useBegleiterin } from "@/contexts/BegleiterinContext";
import { Begleiterin } from "@/components/begleiterin/Begleiterin";
import { Tipp } from "@/components/begleiterin/Tipp";
import HelpButton from "@/components/HelpButton";

function Schalter() {
  const { an, umschalten } = useBegleiterin();
  return <button onClick={umschalten}>{an ? "ist an" : "ist aus"}</button>;
}

function SimMitTipp() {
  const [hinweis, setHinweis] = useState<string | null>(null);
  return (
    <>
      <button onClick={() => setHinweis("Erst die Klammer rechnen.")}>falsch klicken</button>
      <button onClick={() => setHinweis(null)}>richtig klicken</button>
      <Tipp text={hinweis}><p>inline: {hinweis}</p></Tipp>
    </>
  );
}

function aufbauen() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <BegleiterinProvider><Schalter /><SimMitTipp /><Begleiterin /></BegleiterinProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  pfad = "/simulationen/vulkan";
  localStorage.clear();
  sessionStorage.clear();
});

describe("Pfade", () => {
  it("steht in Werkzeugen und /play, nicht auf Übersichten oder Beamer-Seiten", () => {
    expect(begleiterinSichtbar("/simulationen/vulkan")).toBe(true);
    expect(begleiterinSichtbar("/play/simulation/ABC")).toBe(true);
    expect(begleiterinSichtbar("/simulationen")).toBe(false);
    expect(begleiterinSichtbar("/admin/quellen")).toBe(false);
    expect(begleiterinSichtbar("/aktivitaeten/caputh/host/ABC")).toBe(false);
    expect(featureAusPfad("/tools/kompendium")).toBe("kompendium");
    expect(featureAusPfad("/play/simulation/ABC")).toBeNull();
  });
});

describe("Begleiterin", () => {
  it("sagt Tipps der Sim in der Sprechblase und nimmt sie wieder weg", async () => {
    aufbauen();
    fireEvent.click(screen.getByText("falsch klicken"));
    expect(screen.getByRole("status").textContent).toContain("Erst die Klammer rechnen.");
    expect(screen.queryByText(/inline:/)).toBeNull();
    fireEvent.click(screen.getByText("richtig klicken"));
    expect(screen.queryByText("Erst die Klammer rechnen.")).toBeNull();
  });

  it("ausgeschaltet: verschwindet, Tipps stehen wieder in der Sim, Stand bleibt gemerkt", async () => {
    aufbauen();
    fireEvent.click(screen.getByText("ist an"));
    expect(localStorage.getItem("hp_begleiterin")).toBe("0");
    expect(screen.queryByLabelText("Begleiterin: Hilfe öffnen")).toBeNull();
    fireEvent.click(screen.getByText("falsch klicken"));
    expect(screen.getByText("inline: Erst die Klammer rechnen.")).toBeTruthy();
  });

  it("bleibt nach dem Neuladen aus", async () => {
    localStorage.setItem("hp_begleiterin", "0");
    aufbauen();
    expect(await screen.findByText("ist aus")).toBeTruthy();
    expect(screen.queryByLabelText("Begleiterin: Hilfe öffnen")).toBeNull();
  });

  it("Menü: Kurzhilfe zum Werkzeug und Wiki-Eintrag in der Schublade", async () => {
    aufbauen();
    fireEvent.click(screen.getByLabelText("Begleiterin: Hilfe öffnen"));
    fireEvent.click(await screen.findByText("📖 Wiki: Vulkane verstehen"));
    expect(screen.getByRole("dialog", { name: "📖 Wiki" })).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Begleiterin: Hilfe öffnen"));
    fireEvent.click(screen.getByText("💡 Was kann ich hier machen?"));
    expect(screen.getByText("Schild oder Schicht?")).toBeTruthy();
    expect(screen.getByText("Gas und SiO₂ einstellen.")).toBeTruthy();
  });

  it("grüßt einmal je Tab und Werkzeug, und die Begrüßung geht von selbst", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { unmount } = aufbauen();
      expect(await screen.findByText("Hallo! 👋")).toBeTruthy();
      await act(async () => { vi.advanceTimersByTime(7100); });
      expect(screen.queryByText("Hallo! 👋")).toBeNull();
      unmount();
      aufbauen();
      await act(async () => { vi.advanceTimersByTime(50); });
      expect(screen.queryByText("Hallo! 👋")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("steht nicht auf Seiten außerhalb der Werkzeuge", () => {
    pfad = "/klassen";
    aufbauen();
    expect(screen.queryByLabelText("Begleiterin: Hilfe öffnen")).toBeNull();
    fireEvent.click(screen.getByText("falsch klicken"));
    expect(screen.getByText("inline: Erst die Klammer rechnen.")).toBeTruthy();
  });
});

describe("(?)-Hilfe auf den Übersichten", () => {
  function hilfe() {
    pfad = "/simulationen";
    return render(<BegleiterinProvider><Schalter /><HelpButton slug="vulkan" /></BegleiterinProvider>);
  }

  it("zeigt die Begleiterin oben rechts an der Hilfe", () => {
    hilfe();
    fireEvent.click(screen.getByLabelText("Hilfe zu Vulkane"));
    expect(screen.getByRole("dialog", { name: "Hilfe zu Vulkane" })).toBeTruthy();
    expect(screen.getByTestId("hilfe-begleiterin")).toBeTruthy();
  });

  it("ohne sie, wenn sie ausgeschaltet ist", () => {
    hilfe();
    fireEvent.click(screen.getByText("ist an"));
    fireEvent.click(screen.getByLabelText("Hilfe zu Vulkane"));
    expect(screen.getByText("Schild oder Schicht?")).toBeTruthy();
    expect(screen.queryByTestId("hilfe-begleiterin")).toBeNull();
  });
});
