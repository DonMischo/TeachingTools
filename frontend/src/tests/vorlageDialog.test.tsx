import { describe, it, expect, vi } from "vitest";
// Ausgeschaltete Sims prüft SimAus.test; hier ist alles an.
vi.mock("@/hooks/useSimAus", () => ({ useSimAus: () => ({ aus: () => false, laedt: false }) }));
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/api", () => ({ api: { school: { toolFaecher: async () => ({ faecher: { pse: ["Physik"] } }) } } }));

import { VorlageDialog } from "@/components/vorlagen/VorlageDialog";
import { SIM_STATIONEN } from "@/components/exitgame/SimStation";
import { reparaturPrompt } from "@/lib/uploadError";

const OPTIONEN = async () => ({
  module: [
    { id: "timeline", name: "Zeit- und Zahlenstrahl", beschreibung: "Achse", standard: true },
    { id: "boss", name: "Boss-Kampf", beschreibung: "Kampf", standard: false },
  ],
});

function zeige(onDownload = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VorlageDialog titel="Vorlage" immer="Folien." optionen={OPTIONEN} onClose={() => {}} onDownload={onDownload} />
    </QueryClientProvider>,
  );
  return onDownload;
}

describe("Vorlage-Dialog", () => {
  it("vorgewählte Bausteine, keine Werkzeuge", async () => {
    const onDownload = zeige();
    await screen.findByText("Boss-Kampf");
    fireEvent.click(screen.getByRole("button", { name: /Herunterladen/ }));
    expect(onDownload).toHaveBeenCalledWith({ module: ["timeline"], werkzeuge: [] });
  });

  it("Bausteine umschalten", async () => {
    const onDownload = zeige();
    fireEvent.click(await screen.findByText("Boss-Kampf"));
    fireEvent.click(screen.getByText("Zeit- und Zahlenstrahl"));
    fireEvent.click(screen.getByRole("button", { name: /Herunterladen/ }));
    expect(onDownload.mock.calls[0][0].module).toEqual(["boss"]);
  });

  it("Fach filtert die Liste, »Alle gezeigten wählen« nimmt nur deren Werkzeuge, von Hand gesetzte Fächer gelten", async () => {
    const onDownload = zeige();
    await screen.findByText("Boss-Kampf");
    fireEvent.click(await screen.findByText("Chemie"));
    fireEvent.click(screen.getByRole("button", { name: "Alle gezeigten wählen" }));
    fireEvent.click(screen.getByRole("button", { name: /Herunterladen/ }));
    const liste: string[] = onDownload.mock.calls[0][0].werkzeuge;
    expect(liste).toContain("strukturformeln");
    expect(liste).not.toContain("vierecke");
    // Die Schule hat pse auf Physik umgestellt.
    expect(liste).not.toContain("pse");
    expect(liste.every(w => w in SIM_STATIONEN)).toBe(true);
  });

  it("einzelnes Werkzeug ankreuzen", async () => {
    const onDownload = zeige();
    await screen.findByText("Boss-Kampf");
    fireEvent.click(screen.getByText("Gleichungswaage"));
    fireEvent.click(screen.getByRole("button", { name: /Herunterladen/ }));
    expect(onDownload.mock.calls[0][0].werkzeuge).toEqual(["gleichungswaage"]);
  });
});

describe("Reparatur-Prompt für die KI", () => {
  it("enthält Auftrag und alle Fehler", () => {
    const text = reparaturPrompt({ message: "Ungültiges TaskCrawler-Format", errors: ["slides[2]: 'id' fehlt", "slides[4]: kind unbekannt"] });
    expect(text).toMatch(/^Meine Datei wurde beim Hochladen abgelehnt/);
    expect(text).toContain("- slides[2]: 'id' fehlt\n- slides[4]: kind unbekannt");
    expect(text).not.toContain("zu lang");
  });

  it("bei kaputtem JSON der Hinweis auf eine abgebrochene Antwort", () => {
    expect(reparaturPrompt({ message: "Ungültiges JSON: Expecting ',' delimiter", errors: [] })).toContain("Abschnitt für Abschnitt");
  });
});
