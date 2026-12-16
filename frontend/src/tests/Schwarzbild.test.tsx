import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StundeProvider } from "@/components/unterricht/Stunde";
import type { MeineStunde } from "@/lib/unterricht/api";

const mein = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => "/simulationen/dla", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: { user_type: "student", role: "student", student: { id: 7 } }, ready: true }) }));
vi.mock("@/lib/unterricht/api", () => ({ stundeApi: { mein } }));

const stunde = (extra: Partial<MeineStunde> = {}): MeineStunde => ({
  lehrkraft: "Anna Test", bis: new Date(Date.now() + 600_000).toISOString(), rest_sekunden: 600,
  werkzeuge: [{ slug: "dla", label: "Fraktales Wachstum", icon: "🪸", bereich: "simulationen", code: null, join_url: null }],
  aktiv: "dla", gerufen: "2026-01-01T10:00:00+00:00", schwarz: true, schwarz_text: "Ohren auf", ...extra,
});
const warte = (ms = 10) => act(() => vi.advanceTimersByTimeAsync(ms));
const zeige = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <StundeProvider><button>Spielknopf</button></StundeProvider>
  </QueryClientProvider>
);

beforeEach(() => { vi.useFakeTimers(); sessionStorage.clear(); mein.mockReset(); });
afterEach(() => { vi.useRealTimers(); });

describe("Schwarzbild", () => {
  it("legt sich mit Text über alles und sperrt die Seite darunter", async () => {
    mein.mockResolvedValue(stunde());
    zeige();
    await warte();
    const schirm = screen.getByRole("alertdialog", { name: "Bildschirm aus" });
    expect(schirm).toHaveTextContent("Ohren auf");
    expect(schirm.parentElement).toBe(document.body);
    expect(screen.getByText("Spielknopf").closest("[inert]")).not.toBeNull();
    expect(schirm.closest("[inert]")).toBeNull();
  });

  it("lässt keine Tasten zum Spiel durch", async () => {
    mein.mockResolvedValue(stunde());
    const spiel = vi.fn();
    window.addEventListener("keydown", spiel);
    zeige();
    await warte();
    fireEvent.keyDown(document.body, { key: "ArrowUp" });
    expect(spiel).not.toHaveBeenCalled();
    mein.mockResolvedValue(stunde({ schwarz: false }));
    await warte(3100);
    fireEvent.keyDown(document.body, { key: "ArrowUp" });
    expect(spiel).toHaveBeenCalled();
    window.removeEventListener("keydown", spiel);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText("Spielknopf").closest("[inert]")).toBeNull();
  });

  it("holt die Seite aus dem Vollbild, sonst läge sie über dem Schwarz", async () => {
    const raus = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => document.body });
    Object.defineProperty(document, "exitFullscreen", { configurable: true, value: raus });
    mein.mockResolvedValue(stunde());
    zeige();
    await warte();
    expect(raus).toHaveBeenCalled();
    delete (document as unknown as Record<string, unknown>).fullscreenElement;
    delete (document as unknown as Record<string, unknown>).exitFullscreen;
  });
});
