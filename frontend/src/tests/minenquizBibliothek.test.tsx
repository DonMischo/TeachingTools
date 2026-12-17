/**
 * Minen-Quiz: Bibliothek der Fragensätze, Satzseite (speichern, Kopie) und der Satz der Sitzung im Spiel.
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
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "ABC123", token: "gasttoken" }) }));
vi.mock("@/components/aktivitaet/SatzSitzungen", () => ({
  SatzSitzungen: ({ refId }: { refId: number }) => <p>Sitzungen zu Satz {refId}</p>,
}));
vi.mock("@/hooks/useSimStand", () => ({
  useSimStand: () => ({ stand: { dda: [], explosionen: 0, fragen: {}, siege: 0, bestzeit: null, quizRunden: 0, stufe: 2, log: [] }, aendern: vi.fn() }),
}));
vi.mock("@/components/begleiterin/useHilfeAngebot", () => ({ useHilfeAngebot: () => {} }));

const frage = { id: "f1", text: "Wie viel ist 7 · 8?", richtig: ["56"], falsch: ["54", "64"], stufe: 1 };
const satz = (over: Record<string, unknown> = {}) => ({
  id: 7, titel: "Kopfrechnen", fach: "Mathematik", geteilt: false, eigen: true, autor: "Anna Muster", fragen: 1,
  aktualisiert_am: "2026-12-17T10:00:00Z", inhalt: { fragen: [frage] }, ...over,
});

const api = vi.hoisted(() => ({
  liste: vi.fn(), lies: vi.fn(), anlegen: vi.fn(), aendern: vi.fn(), loeschen: vi.fn(), satz: vi.fn(),
}));
const sitzungGet = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ api: { minenquiz: api, toolSessions: { get: sitzungGet, einstellungen: vi.fn() }, play: {} } }));

import Bibliothek from "@/components/minenquiz/Bibliothek";
import { SatzSeite } from "@/components/minenquiz/SatzSeite";
import Minenquiz from "@/components/minenquiz/Minenquiz";

function mitClient(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => { vi.clearAllMocks(); vi.spyOn(window, "confirm").mockReturnValue(true); });

describe("Minen-Quiz: Bibliothek", () => {
  it("zeigt eigene und geteilte Sätze; Löschen nur beim eigenen", async () => {
    api.liste.mockResolvedValue([satz(), satz({ id: 8, titel: "Hauptstädte", eigen: false, geteilt: true, autor: "Berta Beispiel" })]);
    api.loeschen.mockResolvedValue(undefined);
    mitClient(<Bibliothek />);
    expect(await screen.findByText("Kopfrechnen")).toBeTruthy();
    expect(screen.getByText("von Berta Beispiel")).toBeTruthy();
    expect(screen.getAllByText("Löschen")).toHaveLength(1);
    fireEvent.click(screen.getByText("Löschen"));
    await waitFor(() => expect(api.loeschen.mock.calls[0][0]).toBe(7));
  });
});

describe("Minen-Quiz: Satzseite", () => {
  it("ändert den eigenen Satz und zeigt die Sitzungen", async () => {
    api.lies.mockResolvedValue(satz());
    api.aendern.mockResolvedValue(satz({ titel: "Neu" }));
    mitClient(<SatzSeite id={7} />);
    expect(await screen.findByText("Sitzungen zu Satz 7")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Titel des Satzes/), { target: { value: "Neu" } });
    fireEvent.click(screen.getByText(/💾 Speichern/));
    await waitFor(() => expect(api.aendern).toHaveBeenCalled());
    const [id, body] = api.aendern.mock.calls[0];
    expect(id).toBe(7);
    expect(body.titel).toBe("Neu");
    expect(body.inhalt.fragen[0]).toEqual(frage);
  });

  it("legt von einem fremden Satz eine Kopie an", async () => {
    api.lies.mockResolvedValue(satz({ eigen: false, geteilt: true, autor: "Berta Beispiel" }));
    api.anlegen.mockResolvedValue(satz({ id: 9, titel: "Kopfrechnen (Kopie)" }));
    mitClient(<SatzSeite id={7} />);
    fireEvent.click(await screen.findByText(/Als Kopie in meine Bibliothek/));
    await waitFor(() => expect(api.anlegen).toHaveBeenCalled());
    expect(api.anlegen.mock.calls[0][0]).toMatchObject({ titel: "Kopfrechnen (Kopie)", geteilt: false });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/simulationen/minenquiz/9"));
  });
});

describe("Minen-Quiz: Spiel", () => {
  it("holt die Fragen aus dem Satz der Sitzung, mit dem Gast-Token", async () => {
    sitzungGet.mockResolvedValue({ code: "ABC123", tool_slug: "minenquiz", ref_id: 7, settings: { modus: "quiz" } });
    api.satz.mockResolvedValue({ id: 7, titel: "Kopfrechnen", fach: "", fragen: [frage] });
    mitClient(<Minenquiz code="ABC123" />);
    expect(await screen.findByText(/Wie viel ist 7 · 8\?/)).toBeTruthy();
    expect(api.satz).toHaveBeenCalledWith("ABC123", "gasttoken");
  });

  it("liest bei älteren Sitzungen ohne Satz die Fragen aus den Einstellungen", async () => {
    sitzungGet.mockResolvedValue({ code: "ABC123", tool_slug: "minenquiz", ref_id: null, settings: { modus: "quiz", fragen: [{ ...frage, text: "Alte Frage?" }] } });
    mitClient(<Minenquiz code="ABC123" />);
    expect(await screen.findByText(/Alte Frage\?/)).toBeTruthy();
    expect(api.satz).not.toHaveBeenCalled();
  });
});
