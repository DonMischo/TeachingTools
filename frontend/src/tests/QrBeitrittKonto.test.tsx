/**
 * QR-Beitritt mit eigenem Zugang: Anmelden direkt im Beitrittsformular (auch
 * wenn Gäste nicht freigeschaltet sind), Abmelden auf geteilten Geräten, und
 * der Stand einer Sim hängt am Konto und kommt vom Server zurück.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KontoAnmelden } from "@/components/KontoAnmelden";

const login = vi.fn();
const logout = vi.fn();
const authWert: { auth: unknown; ready: boolean; login: typeof login; logout: typeof logout } = {
  auth: null, ready: true, login, logout,
};
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => authWert }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => undefined }));

const meinStand = vi.fn();
const standMelden = vi.fn();
vi.mock("@/lib/api", () => ({
  api: {
    sitzungen: {
      meinStand: (...a: unknown[]) => meinStand(...a),
      stand: (...a: unknown[]) => standMelden(...a),
    },
  },
}));

import { PlayerIdentityForm } from "@/components/PlayerIdentityForm";
import { useSimStand, passtZu } from "@/hooks/useSimStand";

const schueler = { user_type: "student", role: "student", student: { id: 5, username: "5bgt", display_name: "5bgt" } };

beforeEach(() => {
  vi.clearAllMocks();
  authWert.auth = null;
  localStorage.clear();
  standMelden.mockResolvedValue({ ok: true });
});

describe("Beitrittsformular", () => {
  it("bietet neben dem Gastnamen »Mit Zugang anmelden« an", async () => {
    login.mockResolvedValue(undefined);
    render(<PlayerIdentityForm gameCode="ABC123" onJoin={vi.fn()} />);
    expect(await screen.findByPlaceholderText("Dein Name")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Mit Zugang anmelden/ }));
    expect(screen.queryByPlaceholderText("Dein Name")).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Benutzername"), " 5bgt ");
    await userEvent.type(screen.getByLabelText("Passwort"), "BlaueTiger042");
    await userEvent.click(screen.getByRole("button", { name: "Anmelden" }));
    expect(login).toHaveBeenCalledWith("5bgt", "BlaueTiger042");

    // zurück zum Gastnamen
    await userEvent.click(screen.getByRole("button", { name: /Ohne Zugang mit Namen/ }));
    expect(screen.getByPlaceholderText("Dein Name")).toBeInTheDocument();
  });

  it("ohne Gast-Opt-in nur das Anmelden, ohne Weg zum Gastnamen", async () => {
    render(<PlayerIdentityForm gameCode="ABC123" nurKonto onJoin={vi.fn()} />);
    expect(await screen.findByText(/brauchst du deinen eigenen Zugang/)).toBeInTheDocument();
    expect(screen.getByLabelText("Benutzername")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Dein Name")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ohne Zugang/ })).not.toBeInTheDocument();
  });

  it("falsches Passwort: verständliche Meldung, Zu-viele-Versuche durchgereicht", async () => {
    login.mockRejectedValueOnce(new Error('{"detail":"Invalid credentials"}'));
    render(<PlayerIdentityForm gameCode="ABC123" nurKonto onJoin={vi.fn()} />);
    await userEvent.type(await screen.findByLabelText("Benutzername"), "5bgt");
    await userEvent.type(screen.getByLabelText("Passwort"), "falsch");
    await userEvent.click(screen.getByRole("button", { name: "Anmelden" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Benutzername oder Passwort stimmt nicht.");

    login.mockRejectedValueOnce(new Error('{"detail":"Zu viele falsche Versuche. Bitte in ein paar Minuten noch einmal."}'));
    await userEvent.click(screen.getByRole("button", { name: "Anmelden" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/Zu viele falsche Versuche/));
  });

  it("Zwei-Faktor: fragt nach dem Code und merkt den Rechner", async () => {
    login.mockRejectedValueOnce(new Error('{"detail":"totp_required"}'));
    login.mockResolvedValue(undefined);
    render(<KontoAnmelden />);
    await userEvent.type(screen.getByLabelText("Benutzername"), "t.zwei");
    await userEvent.type(screen.getByLabelText("Passwort"), "geheim123");
    await userEvent.click(screen.getByRole("button", { name: "Anmelden" }));
    const code = await screen.findByLabelText("Code aus der App");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Diesen Rechner 4 Wochen merken")).toBeChecked();
    await userEvent.type(code, "123456");
    await userEvent.click(screen.getByRole("button", { name: "Anmelden" }));
    expect(login).toHaveBeenLastCalledWith("t.zwei", "geheim123", { code: "123456", remember: true });
  });

  it("angemeldet: Name steht fest, »Nicht du? Abmelden« für geteilte Geräte", async () => {
    authWert.auth = schueler;
    render(<PlayerIdentityForm gameCode="ABC123" onJoin={vi.fn()} />);
    expect(await screen.findByText("5bgt")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Mit Zugang anmelden/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Nicht du? Abmelden" }));
    expect(logout).toHaveBeenCalled();
  });
});

type T = { log: { zeit: string; text: string; ok: boolean }[]; punkte: number };
const leer = (): T => ({ log: [], punkte: 0 });
const zugang = { code: "ABC123", token: null };

describe("Stand am Konto", () => {
  it("passtZu prüft die Felder des Anfangsstands", () => {
    expect(passtZu(leer(), { log: [], punkte: 3, extra: 1 })).toBe(true);
    expect(passtZu(leer(), { stufe: 2 })).toBe(false);
  });

  it("speichert je Konto und holt den gemeldeten Stand vom Server", async () => {
    authWert.auth = schueler;
    meinStand.mockResolvedValue({ daten: { log: [], punkte: 7 }, aktualisiert_am: "2026-12-13T08:00:00Z" });
    const { result } = renderHook(() => useSimStand<T>("test", leer, null, zugang));
    await waitFor(() => expect(result.current.stand.punkte).toBe(7));
    expect(meinStand).toHaveBeenCalledWith(zugang);
    expect(JSON.parse(localStorage.getItem("hp_sim_stand_test_ABC123_s5")!).punkte).toBe(7);
    // Der alte, kontolose Schlüssel bleibt unberührt
    expect(localStorage.getItem("hp_sim_stand_test_ABC123")).toBeNull();
  });

  it("überschreibt nichts, was seit dem Laden geändert wurde", async () => {
    authWert.auth = schueler;
    let antworten: (v: unknown) => void = () => {};
    meinStand.mockReturnValue(new Promise(r => { antworten = r; }));
    const { result } = renderHook(() => useSimStand<T>("test", leer, null, zugang));
    await waitFor(() => expect(meinStand).toHaveBeenCalled());
    act(() => result.current.aendern(s => ({ ...s, punkte: 1 })));
    await act(async () => { antworten({ daten: { log: [], punkte: 9 }, aktualisiert_am: null }); });
    expect(result.current.stand.punkte).toBe(1);
  });

  it("meldet nichts, bevor der Server geantwortet hat (kein Überschreiben mit dem leeren Anfang)", async () => {
    authWert.auth = schueler;
    meinStand.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useSimStand<T>("test", leer, null, zugang));
    await new Promise(r => setTimeout(r, 1000));
    expect(standMelden).not.toHaveBeenCalled();
    // Eine eigene Änderung ist echte Arbeit: die wird gemeldet
    act(() => result.current.aendern(s => ({ ...s, punkte: 1 })));
    await waitFor(() => expect(standMelden).toHaveBeenCalled(), { timeout: 2000 });
    expect(standMelden.mock.calls[0][1].daten.punkte).toBe(1);
  });

  it("Server nicht erreichbar: Stand aus dem Browser, gemeldet erst nach einer Änderung", async () => {
    authWert.auth = schueler;
    localStorage.setItem("hp_sim_stand_test_ABC123_s5", JSON.stringify({ log: [], punkte: 4 }));
    meinStand.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useSimStand<T>("test", leer, null, zugang));
    await waitFor(() => expect(result.current.stand.punkte).toBe(4));
    await new Promise(r => setTimeout(r, 1000));
    expect(standMelden).not.toHaveBeenCalled();
  });

  it("nach der Antwort ohne gespeicherten Stand wird normal gemeldet", async () => {
    authWert.auth = schueler;
    meinStand.mockResolvedValue({ daten: null, aktualisiert_am: null });
    renderHook(() => useSimStand<T>("test", leer, null, zugang));
    await waitFor(() => expect(standMelden).toHaveBeenCalled(), { timeout: 2000 });
  });

  it("Stand eines anderen Werkzeugs bleibt draußen", async () => {
    authWert.auth = schueler;
    meinStand.mockResolvedValue({ daten: { stufe: 4 }, aktualisiert_am: null });
    const { result } = renderHook(() => useSimStand<T>("test", leer, null, zugang));
    await waitFor(() => expect(meinStand).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); });
    expect(result.current.stand).toEqual(leer());
  });

  it("Gäste: kein Serverabruf, Schlüssel wie bisher", async () => {
    const gast = { code: "ABC123", token: "gast-token" };
    localStorage.setItem("hp_sim_stand_test_ABC123", JSON.stringify({ log: [], punkte: 2 }));
    const { result } = renderHook(() => useSimStand<T>("test", leer, null, gast));
    await waitFor(() => expect(result.current.stand.punkte).toBe(2));
    expect(meinStand).not.toHaveBeenCalled();
  });
});
