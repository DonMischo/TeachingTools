/** Zettelbomben-Bibliothek: Liste, Import mit Fehlerliste, Übernahme alter Browser-Vorlagen. Die Namen sind erfunden. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const api = vi.hoisted(() => ({
  liste: vi.fn(), lies: vi.fn(), anlegen: vi.fn(), aendern: vi.fn(), loeschen: vi.fn(), satz: vi.fn(), template: vi.fn(),
}));
vi.mock("@/lib/api", () => ({ api: { zettelbombe: api } }));

import Bibliothek from "@/components/zettelbombe/Bibliothek";

const kurz = (over: Record<string, unknown> = {}) => ({
  id: 3, titel: "Zellbiologie", fach: "Biologie", geteilt: false, eigen: true, autor: "Anna Muster", paare: 2,
  aktualisiert_am: "2026-12-17T10:00:00Z", ...over,
});

function mitClient(ui: ReactNode) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);
}

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe("Zettelbombe: Bibliothek", () => {
  it("zeigt eigene und geteilte Vorlagen", async () => {
    api.liste.mockResolvedValue([kurz(), kurz({ id: 4, titel: "Hauptstädte", eigen: false, geteilt: true, autor: "Berta Beispiel" })]);
    mitClient(<Bibliothek />);
    expect(await screen.findByText("Zellbiologie")).toBeTruthy();
    expect(screen.getByText("von Berta Beispiel")).toBeTruthy();
    expect(screen.getAllByText("Löschen")).toHaveLength(1);
  });

  it("importiert eingefügtes JSON in die Bibliothek und zeigt bei Fehlern alles auf einmal", async () => {
    api.liste.mockResolvedValue([]);
    api.anlegen.mockResolvedValue(kurz());
    mitClient(<Bibliothek />);
    await screen.findByText(/Noch keine Vorlage/);
    fireEvent.click(screen.getByText(/JSON einfügen/));

    fireEvent.change(screen.getByLabelText("JSON einfügen"), { target: { value: '{"titel":"","paare":[{"frage":"","antwort":""}]}' } });
    fireEvent.click(screen.getByText("Importieren"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(api.anlegen).not.toHaveBeenCalled();

    const gut = { version: 1, titel: "Zellbiologie", paare: [{ id: "p1", frage: "Wo liegt die DNA?", antwort: "Im Zellkern" }] };
    fireEvent.change(screen.getByLabelText("JSON einfügen"), { target: { value: JSON.stringify(gut) } });
    fireEvent.click(screen.getByText("Importieren"));
    await waitFor(() => expect(api.anlegen).toHaveBeenCalled());
    expect(api.anlegen.mock.calls[0][0]).toMatchObject({ titel: "Zellbiologie", geteilt: false, inhalt: { paare: gut.paare } });
  });

  it("übernimmt Vorlagen aus dem Browser und räumt sie danach weg", async () => {
    localStorage.setItem("hp_zettelbombe_saetze", JSON.stringify([
      { id: "s1", geaendert: "", satz: { version: 1, titel: "Alt", paare: [{ id: "p1", frage: "F?", antwort: "A" }] } },
    ]));
    api.liste.mockResolvedValue([]);
    api.anlegen.mockResolvedValue(kurz({ titel: "Alt" }));
    mitClient(<Bibliothek />);
    fireEvent.click(await screen.findByText("In die Bibliothek übernehmen"));
    await waitFor(() => expect(api.anlegen).toHaveBeenCalled());
    expect(api.anlegen.mock.calls[0][0].titel).toBe("Alt");
    await waitFor(() => expect(localStorage.getItem("hp_zettelbombe_saetze")).toBe("[]"));
  });
});
