import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StundeFehler, type Stunde } from "@/lib/unterricht/api";
import { StundeLeiste } from "@/components/unterricht/StundeLeiste";
import { BindenDialog } from "@/components/unterricht/BindenDialog";

const zustand = vi.hoisted(() => ({ pfad: "/", rolle: "teacher" }));
const ruf = vi.hoisted(() => ({
  liste: vi.fn(), binden: vi.fn(), dazu: vi.fn(), weg: vi.fn(), alleHierher: vi.fn(),
  schwarz: vi.fn(), verlaengern: vi.fn(), beenden: vi.fn(), angebot: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => zustand.pfad }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ auth: { user_type: zustand.rolle === "student" ? "student" : "teacher", role: zustand.rolle }, ready: true }),
}));
vi.mock("@/lib/unterricht/api", async (echt) => ({ ...(await echt<object>()), stundeApi: ruf }));
vi.mock("@/components/ScopeSelect", () => ({
  ScopeSelect: ({ onChange }: { onChange: (s: unknown) => void }) => (
    <button onClick={() => onChange({ kind: "class", id: 5 })}>Klasse 9a wählen</button>
  ),
  scopeBody: (s: { kind: string; id: number } | null) => (s ? (s.kind === "class" ? { class_id: s.id } : { group_id: s.id }) : {}),
}));

const stunde = (extra: Partial<Stunde> = {}): Stunde => ({
  id: 3, class_id: 5, group_id: null, klasse: "9a", lehrkraft: "Anna Test", mein: true,
  werkzeuge: [
    { slug: "dla", label: "Fraktales Wachstum", icon: "🪸", bereich: "simulationen", code: null, join_url: null },
    { slug: "ki", label: "KI-Werkstatt", icon: "🤖", bereich: "simulationen", code: null, join_url: null },
  ],
  aktiv: "dla", bis: new Date(Date.now() + 5_000_000).toISOString(), rest_sekunden: 84 * 60,
  schwarz: false, schwarz_text: "", verbunden: 24, gesamt: 28, ...extra,
});

const zeige = (kind: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{kind}</QueryClientProvider>
);

beforeEach(() => {
  zustand.pfad = "/";
  zustand.rolle = "teacher";
  Object.values(ruf).forEach(f => f.mockReset().mockResolvedValue(stunde()));
  ruf.liste.mockResolvedValue([stunde()]);
  ruf.angebot.mockResolvedValue([{ slug: "pse", label: "Periodensystem", icon: "🧪", bereich: "simulationen", code: null, join_url: null }]);
});
afterEach(() => vi.restoreAllMocks());

describe("StundeLeiste", () => {
  it("zeigt Klasse, Werkzeuge, Restzeit und wer verbunden ist", async () => {
    zeige(<StundeLeiste />);
    expect(await screen.findByText("24 von 28 verbunden")).toBeInTheDocument();
    expect(screen.getByText("9a")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^🪸 Fraktales Wachstum$/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/noch 84 min/)).toBeInTheDocument();
  });

  it("merkt sich die Sitzung der Stunde, damit die Sim der Lehrkraft sie wählt", async () => {
    sessionStorage.clear();
    const mitCode = stunde();
    mitCode.werkzeuge[0] = { ...mitCode.werkzeuge[0], code: "DLA123", join_url: "/play/simulation/DLA123" };
    ruf.liste.mockResolvedValue([mitCode]);
    zeige(<StundeLeiste />);
    await screen.findByText("24 von 28 verbunden");
    expect(sessionStorage.getItem("hp_tool_sitzung_dla")).toBe("DLA123");
    expect(sessionStorage.getItem("hp_tool_sitzung_ki")).toBeNull();
  });

  it("ist für Lernende und für fremde Stunden unsichtbar", async () => {
    ruf.liste.mockResolvedValue([stunde({ mein: false })]);
    zeige(<StundeLeiste />);
    await waitFor(() => expect(ruf.liste).toHaveBeenCalled());
    expect(screen.queryByText("9a")).toBeNull();
    zustand.rolle = "student";
    ruf.liste.mockClear();
    zeige(<StundeLeiste />);
    expect(ruf.liste).not.toHaveBeenCalled();
  });

  it("»Alle hierher« nimmt die Werkzeugseite, auf der die Lehrkraft gerade ist", async () => {
    zustand.pfad = "/simulationen/pse";
    zeige(<StundeLeiste />);
    await userEvent.click(await screen.findByRole("button", { name: /alle hierher/i }));
    expect(ruf.alleHierher).toHaveBeenCalledWith(3, { slug: "pse" });
  });

  it("»Alle hierher« nimmt sonst das aktive Werkzeug; ein Klick aufs Werkzeug holt dorthin", async () => {
    zeige(<StundeLeiste />);
    await userEvent.click(await screen.findByRole("button", { name: /alle hierher/i }));
    expect(ruf.alleHierher).toHaveBeenLastCalledWith(3, { slug: "dla" });
    await userEvent.click(screen.getByRole("button", { name: /^🤖 KI-Werkstatt$/ }));
    expect(ruf.alleHierher).toHaveBeenLastCalledWith(3, { slug: "ki" });
  });

  it("nimmt Werkzeuge dazu und weg", async () => {
    zeige(<StundeLeiste />);
    await userEvent.click(await screen.findByRole("button", { name: /werkzeug$/i }));
    await userEvent.click(await screen.findByRole("button", { name: /periodensystem/i }));
    expect(ruf.angebot).toHaveBeenCalledWith(3);
    expect(ruf.dazu).toHaveBeenCalledWith(3, { slug: "pse" });
    await userEvent.click(screen.getByRole("button", { name: "KI-Werkstatt entfernen" }));
    expect(ruf.weg).toHaveBeenCalledWith(3, "ki");
  });

  it("schaltet den Bildschirm mit Text aus und wieder an", async () => {
    zeige(<StundeLeiste />);
    await userEvent.type(await screen.findByLabelText("Text auf dem Bildschirm"), "Ohren auf");
    await userEvent.click(screen.getByRole("button", { name: /bildschirm aus/i }));
    expect(ruf.schwarz).toHaveBeenCalledWith(3, true, "Ohren auf");

    ruf.liste.mockResolvedValue([stunde({ schwarz: true })]);
    zeige(<StundeLeiste />);
    await userEvent.click(await screen.findByRole("button", { name: /bildschirm an/i }));
    expect(ruf.schwarz).toHaveBeenLastCalledWith(3, false, "");
  });

  it("verlängert und beendet erst nach Rückfrage", async () => {
    const frage = vi.spyOn(window, "confirm").mockReturnValue(false);
    zeige(<StundeLeiste />);
    await userEvent.click(await screen.findByRole("button", { name: "+15" }));
    expect(ruf.verlaengern).toHaveBeenCalledWith(3);
    await userEvent.click(screen.getByRole("button", { name: "Beenden" }));
    expect(ruf.beenden).not.toHaveBeenCalled();
    frage.mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Beenden" }));
    expect(ruf.beenden).toHaveBeenCalledWith(3);
  });
});

describe("BindenDialog", () => {
  it("bindet die gewählte Klasse an die Sitzung", async () => {
    ruf.liste.mockResolvedValue([]);
    const zu = vi.fn();
    zeige(<BindenDialog code="ABC123" slug="dla" onClose={zu} />);
    await userEvent.click(screen.getByRole("button", { name: "Klasse 9a wählen" }));
    await userEvent.click(screen.getByRole("button", { name: /binden$/i }));
    expect(ruf.binden).toHaveBeenCalledWith({ class_id: 5, code: "ABC123" });
    await waitFor(() => expect(zu).toHaveBeenCalled());
  });

  it("hat die Klasse der Sitzung schon gewählt und bindet auch ohne Code", async () => {
    ruf.liste.mockResolvedValue([]);
    zeige(<BindenDialog slug="dla" vorwahl={{ class_id: 8, group_id: null }} onClose={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /binden$/i }));
    expect(ruf.binden).toHaveBeenCalledWith({ class_id: 8, slug: "dla" });
  });

  it("fragt, bevor es eine fremde Stunde übernimmt", async () => {
    ruf.liste.mockResolvedValue([]);
    ruf.binden.mockRejectedValueOnce(new StundeFehler(409, "9a ist schon von Bert Test gebunden."));
    const frage = vi.spyOn(window, "confirm").mockReturnValue(true);
    zeige(<BindenDialog code="ABC123" onClose={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Klasse 9a wählen" }));
    await userEvent.click(screen.getByRole("button", { name: /binden$/i }));
    await waitFor(() => expect(ruf.binden).toHaveBeenLastCalledWith({ class_id: 5, code: "ABC123", uebernehmen: true }));
    expect(frage.mock.calls[0][0]).toContain("Bert Test");
  });

  it("nimmt die Sitzung in eine laufende Stunde auf", async () => {
    zeige(<BindenDialog code="ABC123" slug="pse" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: /zur stunde 9a/i }));
    expect(ruf.dazu).toHaveBeenCalledWith(3, { code: "ABC123" });
  });

  it("lässt Admins fremde Stunden beenden", async () => {
    zustand.rolle = "admin";
    ruf.liste.mockResolvedValue([stunde({ mein: false, lehrkraft: "Bert Test" })]);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    zeige(<BindenDialog slug="dla" onClose={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: /stunde 9a beenden/i }));
    expect(ruf.beenden).toHaveBeenCalledWith(3);
  });
});
