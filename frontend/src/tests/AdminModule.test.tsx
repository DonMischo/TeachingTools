/** Admin → Module: Module schulweit aus- und einschalten; auch Aktivitäten und Tools sind dann zu. */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const { overrides, catalog, modul: schaltung, setOverride, me, anmeldung, pfad, aktListe, aktEntfernen, aktEinrichten } = vi.hoisted(() => ({
  overrides: vi.fn(), catalog: vi.fn(), modul: vi.fn(), setOverride: vi.fn(), me: vi.fn(),
  aktListe: vi.fn(), aktEntfernen: vi.fn(), aktEinrichten: vi.fn(),
  anmeldung: { auth: null as unknown, ready: true },
  pfad: { jetzt: "/" },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => anmeldung }));
vi.mock("next/navigation", () => ({ usePathname: () => pfad.jetzt, useParams: () => ({}), useRouter: () => ({ replace: () => {} }) }));
vi.mock("@/lib/api", async original => {
  const echt = await original<typeof import("@/lib/api")>();
  return { ...echt, api: { ...echt.api, availability: { ...echt.api.availability, me, overrides, catalog, modul: schaltung, setOverride },
    aktivitaeten: { liste: aktListe, entfernen: aktEntfernen, einrichten: aktEinrichten } } };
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
  overrides.mockReset().mockResolvedValue([zeile("dreiecke", "student")]);
  catalog.mockReset().mockResolvedValue([{ slug: "nachbarzahlen", abgeschaltet: true }, { slug: "dreiecke", abgeschaltet: false }]);
  schaltung.mockReset().mockResolvedValue(undefined);
  setOverride.mockReset();
  aktListe.mockReset().mockResolvedValue([]);
  aktEntfernen.mockReset().mockResolvedValue({ slug: "karteikarten", geloescht: { karteikarten_saetze: 3 }, sitzungen: 1, neustart: true });
  aktEinrichten.mockReset().mockResolvedValue({ slug: "karteikarten", neustart: true });
  me.mockReset().mockResolvedValue({ karten: { use: false }, "ruhe-safari": { use: false }, zeitstrahl: { use: true } });
});

describe("Admin → Module", () => {
  it("zeigt je Modul, ob es abgeschaltet ist, und was das Gitter zusätzlich sperrt", async () => {
    zeigen(<ModulSeite />);
    await waitFor(() => expect(within(modul("nachbarzahlen")).getByRole("switch")).not.toBeChecked(), { timeout: 5000 });
    expect(within(modul("abacus")).getByRole("switch")).toBeChecked();
    // Eine Regel im Gitter ist keine Abschaltung: Schalter an, aber genannt.
    expect(within(modul("dreiecke")).getByRole("switch")).toBeChecked();
    expect(await within(modul("dreiecke")).findByText(/für Lernende gesperrt/)).toBeInTheDocument();
    expect(modul("karten")).toBeInTheDocument();
  });

  it("schaltet ab und wieder an, ohne Regeln im Gitter anzufassen", async () => {
    zeigen(<ModulSeite />);
    await waitFor(() => expect(within(modul("nachbarzahlen")).getByRole("switch")).not.toBeChecked(), { timeout: 5000 });
    fireEvent.click(within(modul("abacus")).getByRole("switch"));
    await waitFor(() => expect(schaltung).toHaveBeenCalledWith("abacus", false));
    await waitFor(() => expect(within(modul("nachbarzahlen")).getByRole("switch")).toBeEnabled());
    fireEvent.click(within(modul("nachbarzahlen")).getByRole("switch"));
    await waitFor(() => expect(schaltung).toHaveBeenCalledWith("nachbarzahlen", true));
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

describe("Admin → Module: Aktivitäten mit eigenen Tabellen", () => {
  const eintrag = (slug: string) => document.querySelector<HTMLElement>(`[data-aktivitaet="${slug}"]`)!;
  const karteikarten = { slug: "karteikarten", titel: "Karteikarten-Builder", entfernt: false, sitzungen: 2, tabellen: [{ name: "karteikarten_saetze", zeilen: 3 }] };

  it("zeigt Tabellen und Zeilen, nur bei Modulen mit Paket", async () => {
    aktListe.mockResolvedValue([karteikarten]);
    zeigen(<ModulSeite />);
    expect(await screen.findByText(/karteikarten_saetze: 3/)).toBeInTheDocument();
    expect(eintrag("karteikarten")).toBeInTheDocument();
    expect(document.querySelector('[data-aktivitaet="abacus"]')).toBeNull();
  });

  it("entfernt erst, wenn der Name eingetippt wurde", async () => {
    aktListe.mockResolvedValue([karteikarten]);
    const prompt = vi.spyOn(window, "prompt");
    zeigen(<ModulSeite />);
    await screen.findByText(/karteikarten_saetze: 3/);

    prompt.mockReturnValueOnce("ja");
    fireEvent.click(within(eintrag("karteikarten")).getByText(/Entfernen/));
    await new Promise(r => setTimeout(r, 20));
    expect(aktEntfernen).not.toHaveBeenCalled();
    expect(prompt.mock.calls[0][0]).toContain("3 Einträge");

    prompt.mockReturnValueOnce("karteikarten");
    fireEvent.click(within(eintrag("karteikarten")).getByText(/Entfernen/));
    await waitFor(() => expect(aktEntfernen).toHaveBeenCalledWith("karteikarten", "karteikarten"));
  });

  it("ein entferntes Modul lässt sich wieder einrichten", async () => {
    aktListe.mockResolvedValue([{ ...karteikarten, entfernt: true, tabellen: [] }]);
    zeigen(<ModulSeite />);
    fireEvent.click(await screen.findByText("Wieder einrichten"));
    await waitFor(() => expect(aktEinrichten).toHaveBeenCalledWith("karteikarten"));
  });
});
