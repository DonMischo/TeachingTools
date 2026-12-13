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
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { Textfeld, HILFE_AB_FEHLERN, HILFE_AB_SEKUNDEN } from "@/components/markieren/Textfeld";
import { wuerfle, zufall } from "@/lib/markieren/aufgaben";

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
    // Umfragen: weder beim Erstellen noch beim Antworten oder in den Ergebnissen.
    expect(begleiterinSichtbar("/tools/barometer")).toBe(false);
    expect(begleiterinSichtbar("/play/barometer/ABC")).toBe(false);
    expect(begleiterinSichtbar("/play/barometer/ABC/ergebnisse")).toBe(false);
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
    expect(screen.queryByLabelText("Lexi: Hilfe öffnen")).toBeNull();
    fireEvent.click(screen.getByText("falsch klicken"));
    expect(screen.getByText("inline: Erst die Klammer rechnen.")).toBeTruthy();
  });

  it("bleibt nach dem Neuladen aus", async () => {
    localStorage.setItem("hp_begleiterin", "0");
    aufbauen();
    expect(await screen.findByText("ist aus")).toBeTruthy();
    expect(screen.queryByLabelText("Lexi: Hilfe öffnen")).toBeNull();
  });

  it("Tooltip: »Lexi«, darunter, was sie gerade sagt; Menü fragt als Lexi", () => {
    sessionStorage.setItem("hp_begleiterin_gruss", JSON.stringify(["vulkan"]));
    aufbauen();
    const knopf = screen.getByLabelText("Lexi: Hilfe öffnen");
    expect(knopf.getAttribute("title")).toBe("Lexi");
    fireEvent.click(screen.getByText("falsch klicken"));
    expect(knopf.getAttribute("title")).toBe("Lexi\nErst die Klammer rechnen.");
    fireEvent.click(knopf);
    expect(screen.getByText("Lexi: Wobei kann ich helfen?")).toBeTruthy();
    expect(knopf.getAttribute("title")).toBe("Lexi\nWobei kann ich helfen?");
  });

  it("Menü: Kurzhilfe zum Werkzeug und Wiki-Eintrag in der Schublade", async () => {
    aufbauen();
    fireEvent.click(screen.getByLabelText("Lexi: Hilfe öffnen"));
    fireEvent.click(await screen.findByText("📖 Wiki: Vulkane verstehen"));
    expect(screen.getByRole("dialog", { name: "📖 Wiki" })).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Lexi: Hilfe öffnen"));
    fireEvent.click(screen.getByText("💡 Was kann ich hier machen?"));
    expect(screen.getByText("Schild oder Schicht?")).toBeTruthy();
    expect(screen.getByText("Gas und SiO₂ einstellen.")).toBeTruthy();
  });

  it("grüßt einmal je Tab und Werkzeug, und die Begrüßung geht von selbst", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { unmount } = aufbauen();
      expect(await screen.findByText("Hallo, ich bin Lexi! 👋")).toBeTruthy();
      await act(async () => { vi.advanceTimersByTime(7100); });
      expect(screen.queryByText("Hallo, ich bin Lexi! 👋")).toBeNull();
      unmount();
      aufbauen();
      await act(async () => { vi.advanceTimersByTime(50); });
      expect(screen.queryByText("Hallo, ich bin Lexi! 👋")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("steht nicht auf Seiten außerhalb der Werkzeuge", () => {
    pfad = "/klassen";
    aufbauen();
    expect(screen.queryByLabelText("Lexi: Hilfe öffnen")).toBeNull();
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

describe("Hilfe anbieten, wenn jemand festhängt", () => {
  function Aufgabe({ onVorfuehren }: { onVorfuehren: () => void }) {
    const [fehler, setFehler] = useState(0);
    const [nr, setNr] = useState(1);
    useHilfeAngebot({
      wann: fehler >= 3, schluessel: `aufgabe-${nr}`,
      text: "Soll ich es dir vorführen?", ja: "Ja, zeig's mir", onJa: onVorfuehren,
    });
    return (
      <>
        <button onClick={() => setFehler(f => f + 1)}>daneben</button>
        <button onClick={() => { setNr(n => n + 1); setFehler(0); }}>nächste Aufgabe</button>
      </>
    );
  }
  function aufbauen2(onVorfuehren = vi.fn()) {
    render(<BegleiterinProvider><Schalter /><Aufgabe onVorfuehren={onVorfuehren} /><Begleiterin /></BegleiterinProvider>, {
      wrapper: ({ children }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>,
    });
    return onVorfuehren;
  }
  const daneben = (n: number) => { for (let i = 0; i < n; i++) fireEvent.click(screen.getByText("daneben")); };

  it("fragt erst nach dem Festhängen, »Ja« führt vor", () => {
    sessionStorage.setItem("hp_begleiterin_gruss", JSON.stringify(["vulkan"]));
    const vorfuehren = aufbauen2();
    daneben(2);
    expect(screen.queryByText("Soll ich es dir vorführen?")).toBeNull();
    daneben(1);
    expect(screen.getByText("Soll ich es dir vorführen?")).toBeTruthy();
    fireEvent.click(screen.getByText("Ja, zeig's mir"));
    expect(vorfuehren).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Soll ich es dir vorführen?")).toBeNull();
  });

  it("nach »Nein« fragt sie bei derselben Aufgabe nicht wieder, bei der nächsten schon", () => {
    sessionStorage.setItem("hp_begleiterin_gruss", JSON.stringify(["vulkan"]));
    const vorfuehren = aufbauen2();
    daneben(3);
    fireEvent.click(screen.getByText("Nein, ich schaff das"));
    daneben(2);
    expect(screen.queryByText("Soll ich es dir vorführen?")).toBeNull();
    fireEvent.click(screen.getByText("nächste Aufgabe"));
    daneben(3);
    expect(screen.getByText("Soll ich es dir vorführen?")).toBeTruthy();
    expect(vorfuehren).not.toHaveBeenCalled();
  });

  it("ausgeschaltet fragt sie nicht", () => {
    aufbauen2();
    fireEvent.click(screen.getByText("ist an"));
    daneben(4);
    expect(screen.queryByText("Soll ich es dir vorführen?")).toBeNull();
  });
});

describe("Markieren: Hilfe nach Fehlversuchen oder Zeit, je Teilaufgabe neu", () => {
  const FRAGE = /Soll ich dir den schnellen Weg vorführen/;
  function Lektion() {
    const [nr, setNr] = useState(0);
    const aufgabe = wuerfle("wortMarkieren", zufall(3 + nr));
    return (
      <>
        <button onClick={() => setNr(n => n + 1)}>nächste Teilaufgabe</button>
        <Textfeld key={nr} aufgabe={aufgabe} verlangt={["doppelklick"]} onGeloest={() => {}} vorfuehren />
      </>
    );
  }
  function aufbauen3() {
    sessionStorage.setItem("hp_begleiterin_gruss", JSON.stringify(["vulkan"]));
    render(<QueryClientProvider client={new QueryClient()}><BegleiterinProvider><Lektion /><Begleiterin /></BegleiterinProvider></QueryClientProvider>);
  }
  const vonVorn = (n: number) => { for (let i = 0; i < n; i++) fireEvent.click(screen.getByText("↺ Von vorn")); };

  it("nach genug Fehlversuchen: Angebot und Vorführen als Hauptknopf", () => {
    aufbauen3();
    vonVorn(HILFE_AB_FEHLERN - 1);
    expect(screen.queryByText(FRAGE)).toBeNull();
    expect(screen.getByText("▶ Vorführen").className).toContain("btn-secondary");
    vonVorn(1);
    expect(screen.getByText(FRAGE)).toBeTruthy();
    expect(screen.getByText("▶ Vorführen").className).toContain("btn-primary");
  });

  it("falsche Technik zählt als Fehlversuch, derselbe Fehler erst nach neuem Mausdruck wieder", () => {
    aufbauen3();
    const feld = screen.getByLabelText("Übungstext") as HTMLTextAreaElement;
    const a = wuerfle("wortMarkieren", zufall(3));
    const ziel = a.pruefung.art === "auswahl" ? a.pruefung.ziel : { von: 0, bis: 0 };
    const ziehen = () => act(() => {
      fireEvent.mouseDown(feld, { button: 0, detail: 1 });
      feld.setSelectionRange(ziel.von, ziel.bis);
      fireEvent.mouseUp(window);
      fireEvent.keyUp(feld, { key: "Shift" });   // pruefen ein zweites Mal: zählt nicht doppelt
    });
    ziehen(); ziehen();
    expect(screen.queryByText(FRAGE)).toBeNull();
    ziehen();
    expect(screen.getByText(FRAGE)).toBeTruthy();
  });

  it("nach der Zeit ohne Lösung, und die nächste Teilaufgabe fängt bei null an", () => {
    vi.useFakeTimers();
    try {
      aufbauen3();
      act(() => { vi.advanceTimersByTime((HILFE_AB_SEKUNDEN - 1) * 1000); });
      expect(screen.queryByText(FRAGE)).toBeNull();
      act(() => { vi.advanceTimersByTime(1500); });
      expect(screen.getByText(FRAGE)).toBeTruthy();
      fireEvent.click(screen.getByText("nächste Teilaufgabe"));
      expect(screen.queryByText(FRAGE)).toBeNull();
      vonVorn(HILFE_AB_FEHLERN - 1);
      expect(screen.queryByText(FRAGE)).toBeNull();
      expect(screen.getByText("▶ Vorführen").className).toContain("btn-secondary");
    } finally {
      vi.useRealTimers();
    }
  });
});
