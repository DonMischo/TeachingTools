/** Admin → Module: Module schulweit aus- und einschalten; auch Aktivitäten und Tools sind dann zu. */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const { overrides, setOverride, clearOverride, me, anmeldung, pfad } = vi.hoisted(() => ({
  overrides: vi.fn(), setOverride: vi.fn(), clearOverride: vi.fn(), me: vi.fn(),
  anmeldung: { auth: null as unknown, ready: true },
  pfad: { jetzt: "/" },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => anmeldung }));
vi.mock("next/navigation", () => ({ usePathname: () => pfad.jetzt, useParams: () => ({}), useRouter: () => ({ replace: () => {} }) }));
vi.mock("@/lib/api", async original => {
  const echt = await original<typeof import("@/lib/api")>();
  return { ...echt, api: { ...echt.api, availability: { ...echt.api.availability, me, overrides, setOverride, clearOverride } } };
});

import ModulSeite from "@/app/admin/module/page";
import AktivitaetenLayout from "@/app/aktivitaeten/layout";
import ToolsLayout from "@/app/tools/layout";

const zeigen = (kind: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{kind}</QueryClientProvider>);

const zeile = (tool_slug: string, audience: "teacher" | "student") =>
  ({ tool_slug, capability: "use", audience, class_id: null, group_id: null, allowed: false });

/** Die Zeile eines Moduls: sie trägt seinen Slug. */
const modul = (slug: string) => document.querySelector<HTMLElement>(`[data-modul="${slug}"]`)!;

beforeEach(() => {
  anmeldung.auth = { role: "admin", user_type: "teacher", teacher: { id: 1 } };
  overrides.mockReset().mockResolvedValue([zeile("nachbarzahlen", "teacher"), zeile("nachbarzahlen", "student"), zeile("dreiecke", "student")]);
  setOverride.mockReset().mockResolvedValue({});
  clearOverride.mockReset().mockResolvedValue(undefined);
  me.mockReset().mockResolvedValue({ karten: { use: false }, "ruhe-safari": { use: false }, zeitstrahl: { use: true } });
});

describe("Admin → Module", () => {
  it("zeigt je Modul, ob es an, aus oder nur für eine Gruppe aus ist", async () => {
    zeigen(<ModulSeite />);
    await waitFor(() => expect(within(modul("nachbarzahlen")).getByRole("switch")).not.toBeChecked(), { timeout: 5000 });
    expect(within(modul("abacus")).getByRole("switch")).toBeChecked();
    expect(within(modul("dreiecke")).getByRole("switch")).not.toBeChecked();
    expect(within(modul("dreiecke")).getByText(/nur für Lernende aus/)).toBeInTheDocument();
    expect(modul("karten")).toBeInTheDocument();
  });

  it("schaltet für Lehrkräfte und Lernende aus", async () => {
    zeigen(<ModulSeite />);
    await waitFor(() => expect(within(modul("abacus")).getByRole("switch")).toBeEnabled());
    fireEvent.click(within(modul("abacus")).getByRole("switch"));
    await waitFor(() => expect(setOverride).toHaveBeenCalledTimes(2));
    expect(setOverride.mock.calls.map(c => c[0].audience).sort()).toEqual(["student", "teacher"]);
    expect(setOverride.mock.calls[0][0]).toMatchObject({ tool_slug: "abacus", capability: "use", class_id: null, allowed: false });
  });

  it("einschalten geht zurück auf die Vorgabe", async () => {
    zeigen(<ModulSeite />);
    await waitFor(() => expect(within(modul("nachbarzahlen")).getByRole("switch")).not.toBeChecked());
    fireEvent.click(within(modul("nachbarzahlen")).getByRole("switch"));
    await waitFor(() => expect(clearOverride).toHaveBeenCalledTimes(2));
    expect(setOverride).not.toHaveBeenCalled();
  });

  it("zeigt Nicht-Admins nichts", () => {
    anmeldung.auth = { role: "teacher", user_type: "teacher", teacher: { id: 2 } };
    const { container } = zeigen(<ModulSeite />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("direkte Adresse von Aktivitäten und Tools", () => {
  it("ist zu, wenn das Modul aus ist", async () => {
    pfad.jetzt = "/aktivitaeten/karten";
    zeigen(<AktivitaetenLayout><p>Inhalt</p></AktivitaetenLayout>);
    expect(await screen.findByText(/ist ausgeschaltet/)).toBeInTheDocument();
    expect(screen.queryByText("Inhalt")).not.toBeInTheDocument();
  });

  it("gilt auch für Unterseiten eines Moduls", async () => {
    pfad.jetzt = "/aktivitaeten/karten/ueben/7";
    zeigen(<AktivitaetenLayout><p>Inhalt</p></AktivitaetenLayout>);
    expect(await screen.findByText(/ist ausgeschaltet/)).toBeInTheDocument();
  });

  it("gilt auch unter /tools", async () => {
    pfad.jetzt = "/tools/ruhe-safari";
    zeigen(<ToolsLayout><p>Inhalt</p></ToolsLayout>);
    expect(await screen.findByText(/ist ausgeschaltet/)).toBeInTheDocument();
  });

  it("lässt eingeschaltete und Seiten ohne Manifest durch", async () => {
    pfad.jetzt = "/aktivitaeten/caputh";
    zeigen(<AktivitaetenLayout><p>Inhalt</p></AktivitaetenLayout>);
    expect(screen.getByText("Inhalt")).toBeInTheDocument();
  });
});
