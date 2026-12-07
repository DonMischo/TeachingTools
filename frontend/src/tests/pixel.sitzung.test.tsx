/** Pixel-Studio meldet ein neu angelegtes Projekt an die Sitzung — Name und Größe, keine Bilddaten. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "PIX1", token: null }) }));
vi.mock("@/lib/api", async orig => {
  const echt = await orig<typeof import("@/lib/api")>();
  return { ...echt, api: { ...echt.api, pixel: {
    liste: () => Promise.resolve([]), vorlagen: () => Promise.resolve([]), meineVorschlaege: () => Promise.resolve([]),
    anlegen: (b: { name: string; daten: unknown }) => Promise.resolve({ id: 7, name: b.name, daten: b.daten }),
    speichern: () => Promise.resolve({}),
  } } };
});

// jsdom kann weder Canvas noch ImageData: Vorschau und Editor sind hier Attrappen.
vi.mock("@/components/pixel/leinwand", async orig => ({ ...(await orig<object>()), vorschauPng: () => "" }));
vi.mock("@/components/pixel/Editor", () => ({ default: () => null }));
vi.mock("@/components/pixel/Challenges", () => ({ Challenges: () => null }));

import PixelStudio from "@/components/pixel/PixelStudio";
import { pixelAnsicht } from "@/lib/pixel/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Pixel-Studio in der Sitzung", () => {
  it("loggt ein neues Projekt mit Name und Größe", async () => {
    render(<PixelStudio />);
    await act(async () => { fireEvent.click(screen.getByText("Anlegen")); });
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "PIX1", token: null });
    expect(aktuell).toBe("Zeichnen: Mein Sprite (16×16)");
    const a = pixelAnsicht();
    expect(a.spalten.find(s => s.id === "angelegt")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toBe("Neues Projekt: »Mein Sprite« (16×16)");
    expect(JSON.stringify(daten)).not.toContain("zellen");
  });
});
