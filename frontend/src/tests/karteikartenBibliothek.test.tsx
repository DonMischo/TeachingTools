/**
 * Karteikarten: Bibliothek (Satz wählen), Satzseite (speichern, teilen, Sitzung) und Spielansicht.
 * Die Namen in den Daten sind erfunden.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ auth: { role: "teacher", user_type: "teacher", teacher: { id: 1 } }, ready: true }),
}));
vi.mock("@/components/aktivitaet/SatzSitzungen", () => ({
  SatzSitzungen: ({ refId }: { refId: number }) => <p>Sitzungen zu Satz {refId}</p>,
}));

const satz = (over: Record<string, unknown> = {}) => ({
  id: 7, titel: "Vulkane", fach: "Geografie", geteilt: false, eigen: true, autor: "Anna Muster", karten: 1,
  aktualisiert_am: "2026-12-17T10:00:00Z",
  inhalt: { karten: [{ id: "k1", thema: "Vulkane", titel: "Schild", icon: "🌋", fakten: ["Flach."] }] },
  ...over,
});

const api = vi.hoisted(() => ({
  liste: vi.fn(), lies: vi.fn(), anlegen: vi.fn(), aendern: vi.fn(), loeschen: vi.fn(), satz: vi.fn(),
}));
vi.mock("@/lib/api", () => ({ api: { karteikarten: api, toolSessions: { get: vi.fn() }, play: {} } }));

import Bibliothek from "@/components/karteikarten/Bibliothek";
import { SatzSeite } from "@/components/karteikarten/SatzSeite";
import KartenSpieler from "@/components/karteikarten/KartenSpieler";

function mitClient(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("Bibliothek", () => {
  it("zeigt eigene und geteilte Sätze; Löschen nur beim eigenen", async () => {
    api.liste.mockResolvedValue([satz(), satz({ id: 8, titel: "Erdbeben", eigen: false, geteilt: true, autor: "Berta Beispiel" })]);
    api.loeschen.mockResolvedValue(undefined);
    mitClient(<Bibliothek />);
    expect(await screen.findByText("Vulkane")).toBeTruthy();
    expect(screen.getByText("Erdbeben")).toBeTruthy();
    expect(screen.getByText("von Berta Beispiel")).toBeTruthy();
    expect(screen.getAllByText("Löschen")).toHaveLength(1);

    fireEvent.click(screen.getByText("Löschen"));
    await waitFor(() => expect(api.loeschen.mock.calls[0][0]).toBe(7));
  });

  it("bietet den alten Browser-Entwurf zur Übernahme an", async () => {
    localStorage.setItem("tt-karteikarten-satz", JSON.stringify({ titel: "Mein Entwurf", karten: [{ thema: "A", fakten: ["x"] }] }));
    api.liste.mockResolvedValue([]);
    mitClient(<Bibliothek />);
    expect(await screen.findByText("Mein Entwurf")).toBeTruthy();
    expect(screen.getByText(/In die Bibliothek übernehmen/).getAttribute("href")).toContain("entwurf=1");
  });
});

describe("Satzseite", () => {
  it("speichert einen neuen Satz erst, wenn er vollständig ist, und öffnet ihn danach", async () => {
    api.anlegen.mockResolvedValue(satz({ id: 21 }));
    mitClient(<SatzSeite id={null} />);
    const speichern = await screen.findByText(/Speichern/);
    expect(screen.getByText(/Speichere den Satz, dann kannst du eine Sitzung/)).toBeTruthy();

    fireEvent.click(speichern);
    await new Promise(r => setTimeout(r, 20));
    expect(api.anlegen).not.toHaveBeenCalled(); // Titel, Thema und Fakt fehlen

    fireEvent.change(screen.getByLabelText("Titel des Satzes"), { target: { value: "Neuer Satz" } });
    fireEvent.change(screen.getByLabelText("Thema"), { target: { value: "Thema A" } });
    fireEvent.change(screen.getByLabelText("Fakten"), { target: { value: "Ein Fakt" } });
    fireEvent.click(screen.getByText(/💾 Speichern/));
    await waitFor(() => expect(api.anlegen).toHaveBeenCalled());
    const b = api.anlegen.mock.calls[0][0];
    expect(b.titel).toBe("Neuer Satz");
    expect(b.inhalt.karten[0].fakten).toEqual(["Ein Fakt"]);
    expect(b.geteilt).toBe(false);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/aktivitaeten/karteikarten/21"));
  });

  it("ein geladener Satz zeigt die Sitzungen und speichert Änderungen samt Teilen", async () => {
    api.lies.mockResolvedValue(satz());
    api.aendern.mockResolvedValue(satz({ geteilt: true }));
    mitClient(<SatzSeite id={7} />);
    expect(await screen.findByText("Sitzungen zu Satz 7")).toBeTruthy();
    const speichern = screen.getByText(/💾 Speichern/) as HTMLButtonElement;
    expect(speichern.disabled).toBe(true); // nichts geändert

    fireEvent.click(screen.getByLabelText(/Mit allen Lehrkräften teilen/));
    expect(speichern.disabled).toBe(false);
    expect(screen.getByText(/Ungespeicherte Änderungen/)).toBeTruthy();
    fireEvent.click(speichern);
    await waitFor(() => expect(api.aendern).toHaveBeenCalled());
    expect(api.aendern.mock.calls[0][0]).toBe(7);
    expect(api.aendern.mock.calls[0][1].geteilt).toBe(true);
    await waitFor(() => expect(screen.queryByText(/Ungespeicherte Änderungen/)).toBeNull());
  });

  it("ein fremder geteilter Satz lässt sich nur als Kopie sichern", async () => {
    api.lies.mockResolvedValue(satz({ id: 9, eigen: false, geteilt: true, autor: "Berta Beispiel" }));
    api.anlegen.mockResolvedValue(satz({ id: 30 }));
    mitClient(<SatzSeite id={9} />);
    fireEvent.click(await screen.findByText(/Kopie in meine Bibliothek/));
    await waitFor(() => expect(api.anlegen).toHaveBeenCalled());
    expect(api.anlegen.mock.calls[0][0].titel).toBe("Vulkane (Kopie)");
    expect(api.anlegen.mock.calls[0][0].geteilt).toBe(false);
    expect(api.aendern).not.toHaveBeenCalled();
    expect(screen.queryByLabelText(/Mit allen Lehrkräften teilen/)).toBeNull();
  });
});

describe("Spielansicht", () => {
  it("lädt den Satz über Code und Gast-Token", async () => {
    api.satz.mockResolvedValue({ id: 7, titel: "Vulkane", fach: "", karten: [{ id: "k1", thema: "V", titel: "S", icon: "", fakten: ["x"] }] });
    mitClient(<KartenSpieler code="ABC123" token="gast-token" />);
    expect(await screen.findByText(/🗂️ Vulkane/)).toBeTruthy();
    expect(api.satz).toHaveBeenCalledWith("ABC123", "gast-token");
  });

  it("sagt, wenn die Sitzung geschlossen ist", async () => {
    api.satz.mockRejectedValue(new Error('{"detail":"Diese Sitzung ist geschlossen"}'));
    mitClient(<KartenSpieler code="ABC123" token={null} />);
    expect((await screen.findByRole("alert")).textContent).toContain("geschlossen");
  });
});
