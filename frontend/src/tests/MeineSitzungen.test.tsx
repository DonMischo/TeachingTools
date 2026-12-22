import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MeineSitzungen, oeffnenPfad } from "@/components/sitzung/MeineSitzungen";
import * as apiModule from "@/lib/api";
import type { PlaySessionRow } from "@/lib/api";

function zeile(o: Partial<PlaySessionRow>): PlaySessionRow {
  return {
    tool: "simulation", label: "🧮 Simulation", code: "SIM111", join_url: "/play/simulation/SIM111",
    status: "open", closed: false, mine: true, created_at: "2026-12-01T10:00:00Z",
    tool_slug: "abacus", ref_id: null, ref_title: null, owner: null,
    beendet: false, schliessbar: true, werkzeug: "🧮 Abakus", bereich: "simulationen", ...o,
  };
}

const ZEILEN = [
  zeile({}),
  // gleicher Code in einem anderen Werkzeug: Codes sind nur je Werkzeug eindeutig
  zeile({ tool: "caputh", label: "🎲 Caputh", code: "SIM111", tool_slug: null, werkzeug: null, bereich: null, schliessbar: false }),
  zeile({ code: "GET222", mine: false, geteilt: true, owner: "Vera Vertretung" }),
];

function zeigen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MeineSitzungen /></QueryClientProvider>);
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(apiModule.api.play, "meine").mockResolvedValue(ZEILEN);
});

describe("Meine Sitzungen", () => {
  it("löscht erst, wenn »löschen« eingetippt ist — und nur eigene", async () => {
    const loeschen = vi.spyOn(apiModule.api.play, "loeschen").mockResolvedValue(undefined);
    const user = userEvent.setup();
    zeigen();
    await user.click(await screen.findByRole("checkbox", { name: "Alle auswählen" }));
    await user.click(screen.getByRole("button", { name: "Löschen (2)" }));
    const dialog = screen.getByRole("dialog");
    const knopf = within(dialog).getByRole("button", { name: "2 löschen" });
    expect(knopf).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "lösch");
    expect(knopf).toBeDisabled();
    await user.type(within(dialog).getByRole("textbox"), "en");
    expect(knopf).toBeEnabled();
    await user.click(knopf);
    await waitFor(() => expect(loeschen).toHaveBeenCalledTimes(2));
    expect(loeschen.mock.calls.map(c => c.join(":")).sort()).toEqual(["caputh:SIM111", "simulation:SIM111"]);
  });

  it("nimmt auch »delete« als Bestätigung", async () => {
    vi.spyOn(apiModule.api.play, "loeschen").mockResolvedValue(undefined);
    const user = userEvent.setup();
    zeigen();
    const zeilen = await screen.findAllByRole("button", { name: "Löschen" });
    await user.click(zeilen[0]);
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByRole("textbox"), "DELETE");
    expect(within(dialog).getByRole("button", { name: "Löschen" })).toBeEnabled();
  });

  it("schließt nur, was sich ohne Nebenwirkung schließen lässt", async () => {
    const schliessen = vi.spyOn(apiModule.api.play, "close").mockResolvedValue(ZEILEN[0]);
    const user = userEvent.setup();
    zeigen();
    await user.click(await screen.findByRole("checkbox", { name: "Alle auswählen" }));
    await user.click(screen.getByRole("button", { name: "Schließen (2)" }));
    await waitFor(() => expect(schliessen).toHaveBeenCalledTimes(2));
    expect(schliessen.mock.calls.map(c => c[1]).sort()).toEqual(["GET222", "SIM111"]);
    expect(schliessen.mock.calls.every(c => c[0] === "simulation")).toBe(true);
  });

  it("öffnet Host-Seite bzw. Werkzeug", () => {
    expect(oeffnenPfad(ZEILEN[1])).toBe("/aktivitaeten/caputh/host/SIM111");
    expect(oeffnenPfad(ZEILEN[0])).toBe("/simulationen/abacus");
    expect(oeffnenPfad(zeile({ tool_slug: "karteikarten" }))).toBe("/aktivitaeten/karteikarten/host/SIM111");
  });
});
