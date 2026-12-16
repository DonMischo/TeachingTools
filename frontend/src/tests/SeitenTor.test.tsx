import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { pfadZumSlug, slugZumPfad } from "@/lib/unterricht/pfade";
import { pruefeSeite } from "@/lib/unterricht/tor";
import { SeitenTor } from "@/components/unterricht/SeitenTor";

const zustand = vi.hoisted(() => ({
  pfad: "/simulationen/dla",
  auth: null as { user_type: string; role: string } | null,
  authReady: true,
  map: undefined as Record<string, Record<string, boolean>> | undefined,
  fehler: false,
}));
vi.mock("next/navigation", () => ({ usePathname: () => zustand.pfad }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: zustand.auth, ready: zustand.authReady }) }));
vi.mock("@/hooks/useAvailability", () => ({
  useAvailability: () => ({ map: zustand.map, ready: !!zustand.map, fehler: zustand.fehler, can: () => false }),
}));

const zeige = () => render(<SeitenTor><p>Inhalt</p></SeitenTor>);
const schueler = { user_type: "student", role: "student" };

beforeEach(() => {
  Object.assign(zustand, {
    pfad: "/simulationen/dla", auth: schueler, authReady: true, fehler: false,
    map: { dla: { use: false }, ki: { use: true } },
  });
});

describe("slugZumPfad", () => {
  it("kennt die Sonderfälle und Unterseiten", () => {
    expect(slugZumPfad("/simulationen/bilder")).toBe("bildformate");
    expect(slugZumPfad("/aktivitaeten/taskcrawler/host/ABC")).toBe("exitgame");
    expect(slugZumPfad("/aktivitaeten/lueckentexte/3")).toBe("lueckentext");
    expect(slugZumPfad("/tools/auction/4/host")).toBe("auktion");
    expect(slugZumPfad("/classroom")).toBe("classroom");
    expect(slugZumPfad("/simulationen/kikompass")).toBe("kikompass");
  });

  it("lässt Übersichten und Spielerseiten aus", () => {
    for (const p of ["/", "/simulationen", "/play/ABC", "/play/simulation/ABC", "/aktivitaeten/lueckentext/play/ABC",
      "/tools/curriculum/join", "/fragmente/join", "/schreibraum/ABCD", "/wiki"]) {
      expect(slugZumPfad(p), p).toBeNull();
    }
  });

  it("führt zu jedem Slug eine Seite, die wieder zum Slug führt", () => {
    const beispiele: [string, string][] = [["dla", "simulationen"], ["bildformate", "simulationen"], ["minenquiz", "aktivitaeten"],
      ["uebung", "aktivitaeten"], ["exitgame", "aktivitaeten"], ["lueckentext", "aktivitaeten"], ["auktion", "tools"],
      ["schreibraum", "tools"], ["classroom", "tools"], ["stundenplaner", "tools"], ["fragmente", "tools"], ["karten", "aktivitaeten"]];
    for (const [slug, bereich] of beispiele) expect(slugZumPfad(pfadZumSlug(slug, bereich)), slug).toBe(slug);
  });
});

describe("pruefeSeite", () => {
  it("sperrt nur, was die Verfügbarkeit verneint", () => {
    const map = { dla: { use: false } };
    expect(pruefeSeite("/simulationen/dla", map)).toBe("gesperrt");
    expect(pruefeSeite("/simulationen/unbekannt", map)).toBe("ok");
    expect(pruefeSeite("/play/simulation/ABC", map)).toBe("ok");
  });
});

describe("SeitenTor", () => {
  it("zeigt Lernenden eine gesperrte Sim nicht, auch nicht per Adresse", () => {
    zeige();
    expect(screen.queryByText("Inhalt")).toBeNull();
    expect(screen.getByRole("heading", { name: /nicht freigeschaltet/i })).toBeInTheDocument();
  });

  it("lässt freie Sims durch", () => {
    zustand.pfad = "/simulationen/ki";
    zeige();
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
  });

  it("zeigt nichts, solange die Verfügbarkeit fehlt", () => {
    zustand.map = undefined;
    zeige();
    expect(screen.queryByText("Inhalt")).toBeNull();
  });

  it("lässt durch, wenn die Abfrage scheitert", () => {
    zustand.map = undefined;
    zustand.fehler = true;
    zeige();
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
  });

  it("betrifft Admins und Abgemeldete nicht", () => {
    zustand.auth = { user_type: "teacher", role: "admin" };
    zeige();
    zustand.auth = null;
    zeige();
    expect(screen.getAllByText("Inhalt")).toHaveLength(2);
  });
});
