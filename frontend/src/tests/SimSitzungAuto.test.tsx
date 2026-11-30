import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SimSitzungAuto, useSimZugang } from "@/contexts/SimSitzungContext";

const auth = { auth: { user_type: "student", role: "student" } as { user_type: string; role: string } | null };
vi.mock("next/navigation", () => ({ usePathname: () => "/simulationen/schriftlich" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
const fuerMich = vi.fn();
vi.mock("@/lib/api", () => ({ api: { toolSessions: { fuerMich: (t: string) => fuerMich(t) } } }));

function Zeige() {
  const z = useSimZugang();
  return <p>zugang:{z?.code ?? "keiner"}</p>;
}

function rendern() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><SimSitzungAuto><Zeige /></SimSitzungAuto></QueryClientProvider>);
}

describe("SimSitzungAuto", () => {
  beforeEach(() => { fuerMich.mockReset(); sessionStorage.clear(); auth.auth = { user_type: "student", role: "student" }; });

  it("tritt der neuesten Sitzung der Klasse bei", async () => {
    fuerMich.mockResolvedValue([{ code: "NEU1", scope_label: "7a", lehrkraft: "Frau Test" }, { code: "ALT1", scope_label: "7a", lehrkraft: "" }]);
    rendern();
    expect(await screen.findByText("zugang:NEU1")).toBeTruthy();
    expect(fuerMich).toHaveBeenCalledWith("schriftlich");
    expect(screen.getByRole("status").textContent).toContain("7a");
  });

  it("lässt wählen, auch »ohne Sitzung«", async () => {
    fuerMich.mockResolvedValue([{ code: "NEU1", scope_label: "7a", lehrkraft: "" }, { code: "KURS", scope_label: "7 NaT", lehrkraft: "" }]);
    rendern();
    await screen.findByText("zugang:NEU1");
    fireEvent.change(screen.getByLabelText("Sitzung wählen"), { target: { value: "KURS" } });
    expect(screen.getByText("zugang:KURS")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Sitzung wählen"), { target: { value: "ohne" } });
    expect(screen.getByText("zugang:keiner")).toBeTruthy();
    expect(sessionStorage.getItem("hp_sim_sitzung_schriftlich")).toBe("ohne");
  });

  it("ohne offene Sitzung: keine Leiste, kein Zugang", async () => {
    fuerMich.mockResolvedValue([]);
    rendern();
    expect(await screen.findByText("zugang:keiner")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("Lehrkräfte fragen nicht", () => {
    auth.auth = { user_type: "teacher", role: "teacher" };
    rendern();
    expect(fuerMich).not.toHaveBeenCalled();
    expect(screen.getByText("zugang:keiner")).toBeTruthy();
  });
});
