// Lexis Rundgang: Menü, Schritte, »Weiter, wenn ich etwas tue«, Vorlesen, Vorrang der Tipps.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

vi.mock("next/navigation", () => ({ usePathname: () => "/simulationen/vulkan" }));
vi.mock("@/contexts/AuthContext", () => {
  const wert = { auth: { user_type: "student", role: "student" }, ready: true };
  return { useAuth: () => wert };
});
vi.mock("@/lib/api", () => ({ api: { wiki: { zumFeature: vi.fn(async () => { throw new Error("404"); }), lesen: vi.fn() } } }));
vi.mock("@/lib/featureHelp", () => ({ hilfeZu: () => undefined }));
vi.mock("@/module/lexi.gen", () => ({
  LEXI_LADEN: {
    vulkan: async () => ({
      default: {
        rundgaenge: [
          {
            id: "farben", titel: "Farben-Rundgang", ort: "farben",
            schritte: [
              { id: "eins", titel: "Erstens", text: "Das ist 8 × 8.", achte: "Schau auf den Regler." },
              { id: "zwei", text: "Jetzt rechnen.", bei: "geloest:speicher" },
              { id: "drei", text: "Fertig gerechnet." },
            ],
          },
          { id: "pixel", titel: "Pixel-Rundgang", ort: "pixel", schritte: [{ id: "p", text: "Pixel." }] },
          { id: "allg", titel: "Überblick", schritte: [{ id: "a", text: "Alles." }] },
        ],
      },
    }),
  },
}));

import { BegleiterinProvider } from "@/contexts/BegleiterinContext";
import { Begleiterin } from "@/components/begleiterin/Begleiterin";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";

function Sim() {
  const [ort, setOrt] = useState("farben");
  const [tipp, setTipp] = useState<string | null>(null);
  useLexiOrt(ort);
  const lexi = useLexiEreignis();
  return (
    <>
      <button onClick={() => lexi("geloest:speicher")}>gelöst</button>
      <button onClick={() => lexi("geloest:anderes")}>anderes</button>
      <button onClick={() => setOrt("pixel")}>zum Blatt Pixel</button>
      <button onClick={() => setTipp("Erst die Klammer.")}>Tipp an</button>
      <button onClick={() => setTipp(null)}>Tipp aus</button>
      <Tipp text={tipp} />
    </>
  );
}

function aufbauen() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <BegleiterinProvider><Sim /><Begleiterin /></BegleiterinProvider>
    </QueryClientProvider>,
  );
}

async function rundgangStarten(name = /Farben-Rundgang/) {
  fireEvent.click(await screen.findByRole("button", { name: /Lexi: Hilfe öffnen/ }));
  fireEvent.click(await screen.findByRole("button", { name }));
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("Rundgang", () => {
  it("bietet im Menü die Rundgänge des Blatts und die ohne Ort an, nicht die anderer Blätter", async () => {
    aufbauen();
    fireEvent.click(await screen.findByRole("button", { name: /Lexi: Hilfe öffnen/ }));
    expect(await screen.findByRole("button", { name: /Farben-Rundgang/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Überblick/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pixel-Rundgang/ })).toBeNull();
  });

  it("führt Schritt für Schritt: Text, Achte-auf, Zurück, Weiter, Fertig", async () => {
    aufbauen();
    await rundgangStarten();
    expect(screen.getByText("Schritt 1 von 3", { exact: false })).toBeTruthy();
    expect(screen.getByText("Das ist 8 × 8.")).toBeTruthy();
    expect(screen.getByText("Schau auf den Regler.", { exact: false })).toBeTruthy();
    expect((screen.getByRole("button", { name: "← Zurück" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    expect(screen.getByText("Jetzt rechnen.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "← Zurück" }));
    expect(screen.getByText("Das ist 8 × 8.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    fireEvent.click(screen.getByRole("button", { name: "✓ Fertig" }));
    expect(screen.queryByText("Fertig gerechnet.")).toBeNull();
  });

  it("geht standardmäßig nur mit »Weiter« weiter, auch wenn die Sim das Ereignis meldet", async () => {
    aufbauen();
    await rundgangStarten();
    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    fireEvent.click(screen.getByRole("button", { name: "gelöst" }));
    expect(screen.getByText("Jetzt rechnen.")).toBeTruthy();
  });

  it("geht mit »Weiter, wenn ich etwas tue« bei genau dem Ereignis von selbst weiter, und merkt sich die Wahl", async () => {
    const { unmount } = aufbauen();
    await rundgangStarten();
    fireEvent.click(screen.getByRole("button", { name: /Weiter, wenn ich etwas tue/ }));
    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    expect(screen.getByText("Jetzt rechnen.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "anderes" }));
    expect(screen.getByText("Jetzt rechnen.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "gelöst" }));
    expect(screen.getByText("Fertig gerechnet.")).toBeTruthy();

    unmount();
    aufbauen();
    await rundgangStarten();
    expect(screen.getByRole("button", { name: /Weiter, wenn ich etwas tue/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("ein altes Ereignis vor dem Start schaltet nichts weiter", async () => {
    aufbauen();
    fireEvent.click(screen.getByRole("button", { name: "gelöst" }));
    await rundgangStarten();
    fireEvent.click(screen.getByRole("button", { name: /Weiter, wenn ich etwas tue/ }));
    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    expect(screen.getByText("Jetzt rechnen.")).toBeTruthy();
  });

  it("endet beim Wechsel des Blatts", async () => {
    aufbauen();
    await rundgangStarten();
    expect(screen.getByText("Das ist 8 × 8.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "zum Blatt Pixel" }));
    await waitFor(() => expect(screen.queryByText("Das ist 8 × 8.")).toBeNull());
  });

  it("ein Rundgang ohne Blatt (Überblick) läuft weiter, wenn man das Blatt wechselt, auf demselben Schritt", async () => {
    aufbauen();
    await rundgangStarten(/Überblick/);
    expect(screen.getByText("Alles.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "zum Blatt Pixel" }));
    await act(async () => {});
    expect(screen.getByText("Alles.")).toBeTruthy();
  });

  it("begrüßt mit dem Hinweis auf den Rundgang, auch wenn es sonst keine Hilfe gibt und die Datei erst später da ist", async () => {
    aufbauen();
    expect(await screen.findByText(/führe ich dich Schritt für Schritt/)).toBeTruthy();
  });

  it("ein Tipp der Sim geht vor, danach ist der Rundgang wieder da, auf demselben Schritt", async () => {
    aufbauen();
    await rundgangStarten();
    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    fireEvent.click(screen.getByRole("button", { name: "Tipp an" }));
    expect(screen.getByText("Erst die Klammer.")).toBeTruthy();
    expect(screen.getByText("Jetzt rechnen.").closest(".hidden")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tipp aus" }));
    expect(screen.getByText("Jetzt rechnen.").closest(".hidden")).toBeNull();
  });

  it("lässt die Blase auf die andere Seite schieben und merkt sich das", async () => {
    const { unmount } = aufbauen();
    await rundgangStarten();
    const blase = () => screen.getByRole("status");
    expect(blase().className).not.toContain("sm:fixed");
    fireEvent.click(screen.getByRole("button", { name: /Nach links/ }));
    expect(blase().className).toContain("sm:left-16");
    unmount();
    aufbauen();
    await rundgangStarten();
    expect(blase().className).toContain("sm:left-16");
    expect(screen.getByRole("button", { name: /Nach rechts/ })).toBeTruthy();
  });

  it("bietet das Vorlesen nur an, wenn der Browser es kann, und liest dann bereinigt vor", async () => {
    aufbauen();
    await rundgangStarten();
    expect(screen.queryByRole("button", { name: /Vorlesen/ })).toBeNull();
  });

  it("liest mit der Stimme des Browsers vor, wenn man es einschaltet, und hört beim Beenden auf", async () => {
    const gesagt: string[] = [];
    const cancel = vi.fn();
    vi.stubGlobal("SpeechSynthesisUtterance", function (this: { text: string }, t: string) { this.text = t; });
    vi.stubGlobal("speechSynthesis", { cancel, getVoices: () => [], speak: (u: { text: string }) => gesagt.push(u.text) });
    aufbauen();
    await rundgangStarten();
    expect(gesagt).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /Vorlesen/ }));
    await waitFor(() => expect(gesagt).toEqual(["Erstens. Das ist 8 mal 8. Achte darauf: Schau auf den Regler."]));
    fireEvent.click(screen.getByRole("button", { name: "Weiter →" }));
    await waitFor(() => expect(gesagt[1]).toBe("Jetzt rechnen."));
    cancel.mockClear();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Beenden" })); });
    expect(cancel).toHaveBeenCalled();
  });
});
