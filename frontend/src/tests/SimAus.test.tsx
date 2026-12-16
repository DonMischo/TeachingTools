/** Ausgeschaltete Simulationen verschwinden: direkte Adresse, TaskCrawler-Station, Erfolge. */
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const { gast, me, anmeldung, pfad } = vi.hoisted(() => ({
  gast: vi.fn(),
  me: vi.fn(),
  anmeldung: { auth: null as unknown, ready: true },
  pfad: { jetzt: "/simulationen/nachbarzahlen" },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => anmeldung }));
vi.mock("next/navigation", () => ({ usePathname: () => pfad.jetzt, useParams: () => ({}) }));
vi.mock("@/lib/api", async original => {
  const echt = await original<typeof import("@/lib/api")>();
  return { ...echt, api: { ...echt.api, availability: { ...echt.api.availability, me, gast } } };
});
vi.mock("@/hooks/useErfolge", () => ({
  useErfolge: () => ({
    werkzeuge: [
      { slug: "nachbarzahlen", name: "Nachbarzahlen", icon: "🔢", bereich: "Simulationen", erreicht: 1, gesamt: 3, erfolge: [] },
      // Erfolgs-Name ≠ Modul-Name: »bilder« gehört zum Modul »bildformate«
      { slug: "bilder", name: "Digitale Bilder", icon: "🖼️", bereich: "Simulationen", erreicht: 2, gesamt: 5, erfolge: [] },
    ],
    erreicht: 3, gesamt: 8, geladen: true, neuLesen: () => {},
  }),
}));

import SimLayout from "@/app/simulationen/layout";
import ErfolgeSeite from "@/app/erfolge/page";
import { SimKnopf } from "@/components/exitgame/SimStation";

const zeigen = (kind: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{kind}</QueryClientProvider>);

const angemeldet = { user_type: "student", student: { id: 1 } };

beforeEach(() => {
  anmeldung.auth = angemeldet;
  pfad.jetzt = "/simulationen/nachbarzahlen";
  me.mockReset().mockResolvedValue({ nachbarzahlen: { use: false }, bildformate: { use: false }, dreiecke: { use: true } });
  gast.mockReset().mockResolvedValue(["nachbarzahlen"]);
});

describe("direkte Adresse", () => {
  it("zeigt statt einer ausgeschalteten Sim einen Hinweis", async () => {
    zeigen(<SimLayout><p>Inhalt der Sim</p></SimLayout>);
    expect(await screen.findByText(/ist ausgeschaltet/)).toBeInTheDocument();
    expect(screen.queryByText("Inhalt der Sim")).not.toBeInTheDocument();
  });

  it("lässt eine eingeschaltete Sim durch", async () => {
    pfad.jetzt = "/simulationen/dreiecke";
    zeigen(<SimLayout><p>Inhalt der Sim</p></SimLayout>);
    expect(await screen.findByText("Inhalt der Sim")).toBeInTheDocument();
  });
});

describe("TaskCrawler-Station", () => {
  const knopf = (tool: string) => <SimKnopf sim={{ tool, config: {} }} />;

  it("verschwindet, wenn die Sim aus ist; der Binär-Rechner ohne Manifest bleibt", async () => {
    zeigen(<>{knopf("nachbarzahlen")}{knopf("binaerrechner")}</>);
    expect(await screen.findByRole("button", { name: /Binär-Rechner/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nachbarzahlen/ })).not.toBeInTheDocument();
  });

  it("gilt auch für Gäste, die eingeschaltete behalten sie", async () => {
    anmeldung.auth = null;
    zeigen(<>{knopf("nachbarzahlen")}{knopf("dreiecke")}</>);
    expect(await screen.findByRole("button", { name: /Dreiecke/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nachbarzahlen/ })).not.toBeInTheDocument();
    expect(me).not.toHaveBeenCalled();
  });
});

describe("Erfolge", () => {
  it("zählt und zeigt ausgeschaltete Sims nicht", async () => {
    zeigen(<ErfolgeSeite />);
    await waitFor(() => expect(screen.getByText("0 von 0 Erfolgen")).toBeInTheDocument());
    expect(screen.queryByText("Nachbarzahlen")).not.toBeInTheDocument();
    expect(screen.queryByText("Digitale Bilder")).not.toBeInTheDocument();
  });
});
