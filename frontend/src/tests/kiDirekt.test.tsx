/**
 * »Direkt mit KI«: nur für Lehrkräfte und nur bei eingeschalteter KI; vor der ersten Anfrage
 * muss der Hinweis bestätigt werden; danach geht die Anfrage mit dem Text raus.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const auth = vi.hoisted(() => ({ wert: { user_type: "teacher" } as { user_type: string } | null }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: auth.wert, ready: true }) }));

const ki = vi.hoisted(() => ({ status: vi.fn(), bestaetigen: vi.fn(), anfrage: vi.fn() }));
vi.mock("@/lib/api", () => ({ api: { ki } }));

import { KiDirekt } from "@/components/kidirekt/KiDirekt";

const HINWEIS = {
  version: "v1", titel: "Bevor du eine KI nutzt", bestaetigung: "Ich habe den Hinweis gelesen.",
  punkte: [{ titel: "Keine personenbezogenen Daten", text: "Keine Namen." }],
};
const status = (over = {}) => ({ aktiv: true, bestaetigt: false, bilder: true, pdf_direkt: false, hinweis: HINWEIS, max_bilder: 8, ...over });

function zeige(onErgebnis = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><KiDirekt titel="Test" anweisung="Format" werkzeug="t" onErgebnis={onErgebnis} /></QueryClientProvider> as ReactNode as never);
  return onErgebnis;
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.wert = { user_type: "teacher" };
});

describe("KiDirekt", () => {
  it("zeigt nichts für Schüler und Abgemeldete und fragt den Server nicht", async () => {
    auth.wert = { user_type: "student" };
    zeige();
    expect(screen.queryByText(/Direkt mit KI/)).toBeNull();
    auth.wert = null;
    zeige();
    expect(ki.status).not.toHaveBeenCalled();
  });

  it("zeigt nichts, solange die KI aus ist", async () => {
    ki.status.mockResolvedValue(status({ aktiv: false }));
    zeige();
    await waitFor(() => expect(ki.status).toHaveBeenCalled());
    expect(screen.queryByText(/Direkt mit KI/)).toBeNull();
  });

  it("verlangt erst die Bestätigung, dann geht die Anfrage raus", async () => {
    ki.status.mockResolvedValue(status());
    ki.bestaetigen.mockResolvedValue({ bestaetigt: true });
    ki.anfrage.mockResolvedValue({ text: "{}", json: { karten: [] }, modell: "a:free", versuche: [{ modell: "a:free", ergebnis: "ok" }] });
    const ergebnis = zeige();

    fireEvent.click(await screen.findByText(/Direkt mit KI/));
    expect(await screen.findByText(/Keine personenbezogenen Daten/)).toBeTruthy();
    // Ohne Haken kein Weiter, kein Eingabefeld
    const weiter = screen.getByText("Bestätigen und weiter") as HTMLButtonElement;
    expect(weiter.disabled).toBe(true);
    expect(screen.queryByText("Was soll die KI erstellen?")).toBeNull();

    ki.status.mockResolvedValue(status({ bestaetigt: true }));
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(weiter);
    await waitFor(() => expect(ki.bestaetigen).toHaveBeenCalledWith("v1"));

    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "Vulkane, 6 Karten" } });
    fireEvent.click(screen.getByText("An die KI senden"));
    await waitFor(() => expect(ki.anfrage).toHaveBeenCalled());
    expect(ki.anfrage.mock.calls[0][0]).toMatchObject({ anweisung: "Format", text: "Vulkane, 6 Karten", bilder: [], json_erwartet: true, werkzeug: "t" });

    fireEvent.click(await screen.findByText("Übernehmen"));
    expect(ergebnis).toHaveBeenCalledWith({ karten: [] }, "{}");
  });

  it("schickt eine PDF unverändert, wenn die ganze Kette PDFs liest (kein Umwandeln in Bilder)", async () => {
    ki.status.mockResolvedValue(status({ bestaetigt: true, pdf_direkt: true }));
    ki.anfrage.mockResolvedValue({ text: "{}", json: {}, modell: "p", versuche: [] });
    zeige();
    fireEvent.click(await screen.findByText(/Direkt mit KI/));
    const eingabe = (await screen.findByText(/Fotos, Scans oder PDF/)).parentElement!.querySelector("input[type=file]")!;
    const pdf = new File(["%PDF-1.4 test"], "arbeitsblatt.pdf", { type: "application/pdf" });
    fireEvent.change(eingabe, { target: { files: [pdf] } });
    expect(await screen.findByText(/arbeitsblatt\.pdf/)).toBeTruthy();
    fireEvent.click(screen.getByText("An die KI senden"));
    await waitFor(() => expect(ki.anfrage).toHaveBeenCalled());
    const arg = ki.anfrage.mock.calls[0][0];
    expect(arg.bilder).toEqual([]);
    expect(arg.pdfs).toHaveLength(1);
    expect(arg.pdfs[0]).toMatch(/^data:application\/pdf;base64,/);
  });

  it("zeigt die Meldung des Servers, wenn alle Modelle ausfallen", async () => {
    ki.status.mockResolvedValue(status({ bestaetigt: true }));
    ki.anfrage.mockRejectedValue(new Error(JSON.stringify({ detail: { meldung: "Alle Modelle gerade gedrosselt.", versuche: [] } })));
    zeige();
    fireEvent.click(await screen.findByText(/Direkt mit KI/));
    fireEvent.change(await screen.findByRole("textbox"), { target: { value: "x" } });
    fireEvent.click(screen.getByText("An die KI senden"));
    expect(await screen.findByText("Alle Modelle gerade gedrosselt.")).toBeTruthy();
  });
});
