/**
 * Sitzungen mit Kolleg·innen teilen (Vertretung): eigene Sitzungen bekommen
 * »👥 Teilen«, mit mir geteilte stehen dabei, sind aber nicht meine —
 * »Zurückgeben« statt Teilen.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/AuthContext", () => {
  const wert = { auth: { role: "teacher", teacher: { id: 1 } } };
  return { useAuth: () => wert };
});
vi.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const sessions = vi.fn();
const teilen = vi.fn();
const entziehen = vi.fn();
const freigaben = vi.fn();
vi.mock("@/lib/api", () => ({
  api: {
    play: {
      sessions: (...a: unknown[]) => sessions(...a),
      close: vi.fn(), reopen: vi.fn(),
      freigaben: (...a: unknown[]) => freigaben(...a),
      teilen: (...a: unknown[]) => teilen(...a),
      entziehen: (...a: unknown[]) => entziehen(...a),
    },
    teachers: {
      list: async () => [
        { id: 1, first_name: "Anna", last_name: "Muster", active: true },
        { id: 2, first_name: "Vera", last_name: "Vertretung", active: true },
      ],
    },
    classes: { list: async () => [] },
    groups: { list: async () => [] },
  },
}));

import { ToolSessionList } from "@/components/ToolSessionList";

function row(over: Record<string, unknown> = {}) {
  return {
    tool: "simulation", label: "🧮 Simulation", code: "AAA111",
    join_url: "/play/simulation/AAA111", status: "open", closed: false,
    mine: true, created_at: null, tool_slug: "schriftlich", ref_id: null,
    ref_title: null, owner: "Anna Muster", geteilt: false, freigaben: 0, ...over,
  };
}

function mitQuery(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("Sitzung teilen", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("geteilte Sitzung: mit Besitzerin, Zurückgeben statt Teilen", async () => {
    sessions.mockResolvedValue([
      row(),
      row({ code: "BBB222", mine: false, geteilt: true, owner: "Olga Ohne" }),
    ]);
    entziehen.mockResolvedValue(undefined);
    mitQuery(<ToolSessionList slug="schriftlich" />);
    expect(await screen.findByText(/geteilt von Olga Ohne/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Teilen/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Zurückgeben" }));
    await waitFor(() => expect(entziehen).toHaveBeenCalledWith("simulation", "BBB222", 1));
  });

  it("eigene Sitzung teilen: Kollegin wählen, sich selbst nicht", async () => {
    sessions.mockResolvedValue([row()]);
    freigaben.mockResolvedValue([]);
    teilen.mockResolvedValue({ teacher_id: 2, name: "Vera Vertretung" });
    mitQuery(<ToolSessionList slug="schriftlich" />);
    await userEvent.click(await screen.findByRole("button", { name: /Teilen/ }));
    const wahl = await screen.findByLabelText("Lehrkraft wählen");
    await waitFor(() => expect(screen.getByRole("option", { name: "Vertretung, Vera" })).toBeInTheDocument());
    expect(screen.queryByRole("option", { name: "Muster, Anna" })).toBeNull();
    await userEvent.selectOptions(wahl, "2");
    await userEvent.click(screen.getByRole("button", { name: "Teilen" }));
    await waitFor(() => expect(teilen).toHaveBeenCalledWith("simulation", "AAA111", 2));
  });
});
