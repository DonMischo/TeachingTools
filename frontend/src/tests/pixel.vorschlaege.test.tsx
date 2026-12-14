/**
 * Pixel-Studio: Lernende schlagen in einer Sitzung ein Bild für die Bibliothek vor, die Lehrkraft
 * sieht jedes Einzelbild und entscheidet. Dazu die Bibliothekarin als eingebautes Beispiel.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const rolle = { wert: "student" };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: { user_type: rolle.wert, role: rolle.wert }, ready: true }) }));
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: () => undefined }));
const zugang = { wert: { code: "PIX1", token: null } as { code: string; token: null } | undefined };
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => zugang.wert }));

const pixel = vi.hoisted(() => ({
  liste: vi.fn(), vorlagen: vi.fn(), meineVorschlaege: vi.fn(), vorschlagen: vi.fn(),
  vorschlaege: vi.fn(), vorschlag: vi.fn(), entscheiden: vi.fn(), anlegen: vi.fn(), speichern: vi.fn(), loeschen: vi.fn(), laden: vi.fn(),
}));
vi.mock("@/lib/api", async orig => {
  const echt = await orig<typeof import("@/lib/api")>();
  return { ...echt, api: { ...echt.api, pixel } };
});
// jsdom kann kein Canvas: Bilder sind Attrappen, die verraten, welches Einzelbild gerechnet wurde
vi.mock("@/components/pixel/leinwand", async orig => ({
  ...(await orig<object>()), vorschauPng: () => "data:image/png;base64,NEU", pngVon: (_p: unknown, i: number) => `bild-${i}`,
}));
vi.mock("@/components/pixel/Editor", () => ({ default: () => null }));
vi.mock("@/components/pixel/Challenges", () => ({ Challenges: () => null }));

import PixelStudio from "@/components/pixel/PixelStudio";
import { BEISPIELE } from "@/lib/pixel/beispiele";
import { MAX_BILDER, neuesProjekt, zuDaten } from "@/lib/pixel/dokument";

const PROJEKT = { id: 7, name: "Drache", breite: 16, hoehe: 16, bilder: 1, vorschau: null, geteilt: false, aktualisiert_am: null, besitzer: null };

afterEach(() => {
  cleanup(); vi.clearAllMocks(); vi.restoreAllMocks();
  rolle.wert = "student"; zugang.wert = { code: "PIX1", token: null };
});

function standard() {
  pixel.liste.mockResolvedValue([PROJEKT]);
  pixel.vorlagen.mockResolvedValue([]);
  pixel.meineVorschlaege.mockResolvedValue([]);
  pixel.vorschlaege.mockResolvedValue([]);
}

describe("Lernende schlagen vor", () => {
  it("📤 fragt nach und schickt den Vorschlag in die Sitzung", async () => {
    standard();
    pixel.vorschlagen.mockResolvedValue({ id: 1, projekt_id: 7, name: "Drache", status: "offen", erstellt_am: null });
    render(<PixelStudio />);
    await act(async () => {});
    expect(screen.getByText(/Deine Lehrkraft prüft es/)).toBeTruthy();
    pixel.meineVorschlaege.mockResolvedValue([{ id: 1, projekt_id: 7, name: "Drache", status: "offen", erstellt_am: null }]);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /»Drache« für die Bibliothek vorschlagen/ })); });
    // Rückfrage im Dialog, erst »Vorschlagen« schickt ab
    expect(screen.getByRole("dialog").textContent).toContain("mit deinem Namen");
    expect(pixel.vorschlagen).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Vorschlagen" })); });
    expect(pixel.vorschlagen).toHaveBeenCalledWith(7, { code: "PIX1", token: null });
    expect(screen.getByText("⏳ wartet auf die Lehrkraft")).toBeTruthy();
    // wartet schon: kein zweites Mal
    expect((screen.getByRole("button", { name: /»Drache« für die Bibliothek vorschlagen/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("ohne Sitzung gibt es keinen Knopf, nur den Hinweis", async () => {
    standard();
    zugang.wert = undefined;
    render(<PixelStudio />);
    await act(async () => {});
    expect(screen.queryByRole("button", { name: /für die Bibliothek vorschlagen/ })).toBeNull();
    expect(screen.getByText(/geht in einer Sitzung deiner Lehrkraft/)).toBeTruthy();
    expect(pixel.meineVorschlaege).not.toHaveBeenCalled();
  });
});

describe("Lehrkraft entscheidet", () => {
  const VORSCHLAG = { id: 3, projekt_id: 7, name: "Drache", status: "offen", erstellt_am: null, autor: "Mia", klasse: "6a",
    code: "PIX1", breite: 8, hoehe: 8, bilder: 3, vorschau: "data:image/png;base64,HARMLOS" };

  it("sieht jedes Einzelbild aus den echten Daten und nimmt mit neu gerechneter Vorschau an", async () => {
    standard();
    rolle.wert = "teacher";
    const p = neuesProjekt(8, 8);
    p.bilder = [{ dauer: 100 }, { dauer: 100 }, { dauer: 100 }];
    p.zellen[p.ebenen[0].id] = [new Uint8Array(64), new Uint8Array(64), new Uint8Array(64)];
    pixel.vorschlaege.mockResolvedValue([VORSCHLAG]);
    pixel.vorschlag.mockResolvedValue({ ...VORSCHLAG, daten: zuDaten(p) });
    pixel.entscheiden.mockResolvedValue({ ...VORSCHLAG, status: "angenommen" });
    render(<PixelStudio />);
    await act(async () => {});
    expect(screen.getByText(/Vorschläge für die Bibliothek \(1\)/)).toBeTruthy();
    expect(screen.getByText(/von Mia \(6a\)/)).toBeTruthy();
    const bilder = screen.getAllByRole("img", { name: /^Bild \d$/ }).map(i => i.getAttribute("src"));
    expect(bilder).toEqual(["bild-0", "bild-1", "bild-2"]); // nicht die mitgeschickte Vorschau
    pixel.vorschlaege.mockResolvedValue([]);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /In die Bibliothek/ })); });
    expect(pixel.entscheiden).toHaveBeenCalledWith(3, { annehmen: true, vorschau: "data:image/png;base64,NEU" });
    expect(pixel.vorlagen).toHaveBeenCalledTimes(2); // Bibliothek neu geladen
  });

  it("Ablehnen fragt nach", async () => {
    standard();
    rolle.wert = "teacher";
    pixel.vorschlaege.mockResolvedValue([VORSCHLAG]);
    pixel.vorschlag.mockResolvedValue({ ...VORSCHLAG, daten: zuDaten(neuesProjekt(8, 8)) });
    pixel.entscheiden.mockResolvedValue({ ...VORSCHLAG, status: "abgelehnt" });
    render(<PixelStudio />);
    await act(async () => {});
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Ablehnen/ })); });
    expect(screen.getByRole("dialog").textContent).toContain("gelöscht");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Abbrechen" })); });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(pixel.entscheiden).not.toHaveBeenCalled();
  });
});

describe("Beispiel Bibliothekarin", () => {
  it("hat ihre Animationen als Tags, 64 × 64, und passt ins Studio", () => {
    const p = BEISPIELE.find(b => b.id === "bibliothekarin")!.bauen();
    expect([p.breite, p.hoehe]).toEqual([64, 64]);
    expect(p.tags.map(t => t.name)).toEqual(["idle", "reden", "blaettern", "hallo", "freuen", "umschauen", "schlafen"]);
    expect(p.bilder.length).toBe(p.tags.at(-1)!.bis + 1);
    expect(p.bilder.length).toBeLessThanOrEqual(MAX_BILDER);
    const zelle = p.zellen[p.ebenen[0].id][0];
    expect(zelle.some(v => v > 0)).toBe(true);
    expect(Math.max(...zelle)).toBeLessThanOrEqual(p.palette.length);
  });
});
