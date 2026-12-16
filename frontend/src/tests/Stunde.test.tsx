import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { erlaubtInStunde, zielDer } from "@/lib/unterricht/tor";
import type { MeineStunde, StundeWerkzeug } from "@/lib/unterricht/api";
import { StundeProvider, StundeTor, useMeineStunde } from "@/components/unterricht/Stunde";
import { useAvailability } from "@/hooks/useAvailability";

const zustand = vi.hoisted(() => ({
  pfad: "/", auth: null as { user_type: string; role: string; student?: { id: number } } | null,
}));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const mein = vi.hoisted(() => vi.fn());
const verfuegbar = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => zustand.pfad, useRouter: () => router }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: zustand.auth, ready: true }) }));
vi.mock("@/lib/unterricht/api", () => ({ stundeApi: { mein } }));
vi.mock("@/lib/api", () => ({ api: { availability: { me: verfuegbar } } }));

const dla: StundeWerkzeug = { slug: "dla", label: "Fraktales Wachstum", icon: "🪸", bereich: "simulationen", code: null, join_url: null };
const pixel: StundeWerkzeug = { slug: "pixel", label: "Pixel-Studio", icon: "👾", bereich: "simulationen", code: "PIX123", join_url: "/play/simulation/PIX123" };
const stunde = (extra: Partial<MeineStunde> = {}): MeineStunde => ({
  lehrkraft: "Anna Test", bis: new Date(Date.now() + 600_000).toISOString(), rest_sekunden: 600,
  werkzeuge: [dla, pixel], aktiv: "dla", gerufen: "2026-01-01T10:00:00+00:00", schwarz: false, schwarz_text: "", ...extra,
});

function Zeige() {
  const { stunde: s, schwarz } = useMeineStunde();
  return <p>stunde:{s ? s.aktiv : "keine"} schwarz:{schwarz ? "an" : "aus"}</p>;
}
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const baum = (qc: QueryClient) => (
  <QueryClientProvider client={qc}>
    <StundeProvider><Zeige /><StundeTor><p>Inhalt</p></StundeTor></StundeProvider>
  </QueryClientProvider>
);
const warte = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const schueler = { user_type: "student", role: "student", student: { id: 7 } };

beforeEach(() => {
  vi.useFakeTimers();
  zustand.pfad = "/simulationen/dla";
  zustand.auth = schueler;
  router.push.mockReset();
  router.replace.mockReset();
  mein.mockReset();
  verfuegbar.mockReset();
  sessionStorage.clear();
});
afterEach(() => { vi.useRealTimers(); });

describe("erlaubtInStunde", () => {
  it("erlaubt die Werkzeuge der Stunde und die Spielerseiten ihrer Codes", () => {
    const w = [dla, pixel];
    for (const p of ["/simulationen/dla", "/simulationen/pixel", "/play/simulation/PIX123", "/play/simulation/pix123"]) {
      expect(erlaubtInStunde(p, w), p).toBe(true);
    }
  });

  it("verbietet alles andere", () => {
    for (const p of ["/", "/play", "/play/simulation/ANDERS", "/play/simulation/PIX1234", "/play/ABC", "/simulationen", "/simulationen/ki", "/wiki", "/erfolge"]) {
      expect(erlaubtInStunde(p, [dla, pixel]), p).toBe(false);
    }
  });

  it("führt nur auf erlaubte Seiten, auch mit Fragezeichen in der Adresse", () => {
    const pinnwand: StundeWerkzeug = { slug: "fragmente", label: "Fragmente", icon: "🗂️", bereich: "tools", code: "AB", join_url: "/fragmente/join?code=AB" };
    for (const w of [dla, pixel, pinnwand]) {
      expect(erlaubtInStunde(zielDer(w).split("?")[0], [w]), w.slug).toBe(true);
    }
  });
});

describe("StundeProvider", () => {
  it("zeigt nichts, bevor der Stand da ist", async () => {
    let antworte: (s: MeineStunde | null) => void = () => {};
    mein.mockReturnValue(new Promise(r => { antworte = r; }));
    render(baum(client()));
    expect(screen.queryByText("Inhalt")).toBeNull();
    antworte(null);
    await warte(10);
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
  });

  it("fragt für Lehrkräfte nicht", async () => {
    zustand.auth = { user_type: "teacher", role: "teacher" };
    render(baum(client()));
    await warte(5000);
    expect(mein).not.toHaveBeenCalled();
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
  });

  it("holt von einer fremden Seite zum aktiven Werkzeug", async () => {
    zustand.pfad = "/wiki";
    sessionStorage.setItem("hp_stunde_ruf", "2026-01-01T10:00:00+00:00");
    mein.mockResolvedValue(stunde());
    render(baum(client()));
    await warte(10);
    expect(router.replace).toHaveBeenCalledWith("/simulationen/dla");
    expect(screen.queryByText("Inhalt")).toBeNull();
  });

  it("lässt nach dem Neuladen auf einer erlaubten Seite bleiben", async () => {
    zustand.pfad = "/simulationen/pixel";
    sessionStorage.setItem("hp_stunde_ruf", "2026-01-01T10:00:00+00:00");
    mein.mockResolvedValue(stunde());
    render(baum(client()));
    await warte(10);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("folgt »alle hierher« binnen Sekunden, auch zu einer Sitzung", async () => {
    mein.mockResolvedValue(stunde());
    render(baum(client()));
    await warte(10);
    expect(router.push).not.toHaveBeenCalled();
    mein.mockResolvedValue(stunde({ aktiv: "pixel", gerufen: "2026-01-01T10:05:00+00:00" }));
    await warte(3100);
    expect(router.push).toHaveBeenCalledWith("/play/simulation/PIX123");
    expect(sessionStorage.getItem("hp_sim_sitzung_pixel")).toBe("PIX123");
  });

  it("lädt die Verfügbarkeit neu, wenn sich die Werkzeuge ändern", async () => {
    mein.mockResolvedValue(stunde({ werkzeuge: [dla] }));
    const qc = client();
    const neu = vi.spyOn(qc, "invalidateQueries");
    render(baum(qc));
    await warte(10);
    neu.mockClear();
    await warte(3100);
    expect(neu).not.toHaveBeenCalled();
    mein.mockResolvedValue(stunde());
    await warte(3100);
    expect(neu).toHaveBeenCalledWith({ queryKey: ["availability-me"] });
  });

  it("behält ohne Server den Stand bis zum Ende, das Schwarzbild nur zwei Minuten", async () => {
    mein.mockResolvedValue(stunde({ schwarz: true, rest_sekunden: 300 }));
    render(baum(client()));
    await warte(10);
    expect(screen.getByText("stunde:dla schwarz:an")).toBeInTheDocument();
    mein.mockRejectedValue(new Error("weg"));
    await warte(115_000);
    expect(screen.getByText("stunde:dla schwarz:an")).toBeInTheDocument();
    await warte(10_000);
    expect(screen.getByText("stunde:dla schwarz:aus")).toBeInTheDocument();
    await warte(180_000);
    expect(screen.getByText("stunde:keine schwarz:aus")).toBeInTheDocument();
  });

  it("zeigt die Seite, wenn schon die erste Frage scheitert, und bleibt dabei", async () => {
    mein.mockRejectedValue(new Error("weg"));
    render(baum(client()));
    await warte(10);
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
    mein.mockReturnValue(new Promise(() => {}));
    await warte(3100);
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
  });

  it("nennt Lehrkraft und Ende", async () => {
    mein.mockResolvedValue(stunde({ bis: new Date(2026, 0, 1, 10, 45).toISOString() }));
    render(baum(client()));
    await warte(10);
    expect(screen.getByText(/Gesperrt von Anna Test bis 10:45/)).toBeInTheDocument();
  });
});

describe("useAvailability", () => {
  it("merkt sich die Antwort je Konto", async () => {
    verfuegbar.mockResolvedValueOnce({ dla: { use: false } }).mockResolvedValueOnce({ dla: { use: true } });
    const qc = client();
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    const { result, rerender } = renderHook(() => useAvailability(), { wrapper });
    await warte(10);
    expect(result.current.map?.dla.use).toBe(false);
    zustand.auth = { user_type: "teacher", role: "teacher" };
    rerender();
    expect(result.current.map).toBeUndefined();
    await warte(10);
    expect(result.current.map?.dla.use).toBe(true);
  });
});
