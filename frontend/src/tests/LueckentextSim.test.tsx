/**
 * Simulation an einer Lücke (wie an TaskCrawler-Aufgaben).
 *
 * Vertrag:
 *  - Nur Lücken mit `sim` bekommen ein Symbol daneben.
 *  - Das Symbol öffnet die Simulation im Vollbild, mit der Vorgabe und dem Satz
 *    um die Lücke als Kopfzeile (die eigene Lücke als »___«).
 *  - »Zurück zur Lücke« schließt und setzt den Fokus in die Lücke.
 *  - Ein halb getippter Freitext wird beim Griff zum Symbol nicht abgegeben.
 *  - satzUmLuecke schneidet den richtigen Satz heraus.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
// Ausgeschaltete Sims prüft SimAus.test; hier ist alles an.
vi.mock("@/hooks/useSimAus", () => ({ useSimAus: () => ({ aus: () => false, laedt: false }) }));
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { satzUmLuecke } from "@/lib/lueckentext/satz";

const CODE = "LT000002";

vi.mock("next/navigation", () => ({
  useParams: () => ({ code: CODE }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/contexts/AuthContext", () => {
  const wert = { auth: { user_type: "student" } };
  return { useAuth: () => wert };
});

vi.mock("@/components/simulationen/Abakus", () => ({
  default: ({ vorgabe }: { vorgabe?: Record<string, unknown> }) => <div data-testid="abakus">{JSON.stringify(vorgabe)}</div>,
}));

const { BOARD, submitAttempt } = vi.hoisted(() => ({
  BOARD: {
    text: "Am Anfang steht {{b}}. Auf dem Abakus sind es {{a}} Kugeln. Dann {{c}}.",
    gaps: [
      { id: "a", type: "free_type", difficulty: "medium", hint: null, choices: null, sim: { tool: "abacus", config: { zahl: 3.5 } } },
      { id: "b", type: "word_bank", difficulty: "easy", hint: null, choices: null },
      { id: "c", type: "multiple_choice", difficulty: "easy", hint: null, choices: ["ja", "nein"], sim: { tool: "gleichungswaage" } },
    ],
    word_bank: ["Wort"],
  },
  submitAttempt: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  api: {
    lueckentexte: {
      sessionState: vi.fn().mockResolvedValue({ status: "active", board: BOARD }),
      joinSession: vi.fn(),
      submitAttempt: (...args: unknown[]) => submitAttempt(...args),
    },
  },
}));

import LueckentextPlayPage from "@/app/aktivitaeten/lueckentext/play/[code]/page";

async function mountBoard() {
  localStorage.setItem(`lueckentext_${CODE}`, JSON.stringify({ name: "Lena", avatar: "cat", participantId: 7, token: "t7" }));
  render(<LueckentextPlayPage />);
  await screen.findByRole("textbox", { name: "Freitext-Lücke" });
}

beforeEach(() => {
  localStorage.clear();
  submitAttempt.mockReset();
  submitAttempt.mockResolvedValue({ match: "wrong", revealed: false, hint: null, attempts: 1, solved: false });
});

describe("Simulation an einer Lücke", () => {
  it("zeigt das Symbol nur an Lücken mit Simulation", async () => {
    await mountBoard();
    expect(screen.getByRole("button", { name: "Abakus öffnen" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gleichungswaage öffnen" })).toBeInTheDocument();
    expect(document.querySelectorAll("[data-sim-knopf]")).toHaveLength(2);
  });

  it("öffnet die Simulation mit Vorgabe und Satz, und kehrt zur Lücke zurück", async () => {
    await mountBoard();
    await userEvent.click(screen.getByRole("button", { name: "Abakus öffnen" }));

    expect(screen.getByRole("dialog", { name: "Abakus" })).toBeInTheDocument();
    expect(screen.getByText("Auf dem Abakus sind es ___ Kugeln.")).toBeInTheDocument();
    expect(await screen.findByTestId("abakus")).toHaveTextContent('{"zahl":3.5}');

    await userEvent.click(screen.getByRole("button", { name: "✓ Zurück zur Lücke" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Freitext-Lücke" })).toHaveFocus());
  });

  it("gibt einen halb getippten Freitext nicht ab, wenn man zum Symbol greift", async () => {
    await mountBoard();
    await userEvent.type(screen.getByRole("textbox", { name: "Freitext-Lücke" }), "dre");
    await userEvent.click(screen.getByRole("button", { name: "Abakus öffnen" }));

    expect(screen.getByRole("dialog", { name: "Abakus" })).toBeInTheDocument();
    expect(submitAttempt).not.toHaveBeenCalled();
  });
});

describe("satzUmLuecke", () => {
  it("nimmt den Satz der Lücke, andere Lücken als »…«", () => {
    const text = "Erst {{x}}. Dann {{y}} und {{z}}! Zuletzt {{w}}?";
    expect(satzUmLuecke(text, "y")).toBe("Dann ___ und …!");
    expect(satzUmLuecke(text, "x")).toBe("Erst ___.");
    expect(satzUmLuecke(text, "w")).toBe("Zuletzt ___?");
  });

  it("trennt nicht an Dezimalpunkten und endet am Zeilenumbruch", () => {
    expect(satzUmLuecke("Es sind 3.5 kg, also {{g}} Gramm\nNeue Zeile.", "g")).toBe("Es sind 3.5 kg, also ___ Gramm");
  });

  it("liefert nichts für eine unbekannte Lücke", () => {
    expect(satzUmLuecke("Text {{a}}.", "b")).toBe("");
  });
});
