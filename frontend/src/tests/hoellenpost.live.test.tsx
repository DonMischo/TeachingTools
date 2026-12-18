import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Hoellenpost from "@/components/hoellenpost/Hoellenpost";
import type { Zustand } from "@/lib/hoellenpost/live";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const mock = vi.hoisted(() => ({
  zugang: undefined as undefined | { code: string; token: string | null },
  senden: vi.fn(),
  onMessage: null as null | ((n: unknown) => void),
}));
vi.mock("@/hooks/useLiveZugang", () => ({ useLiveZugang: () => mock.zugang }));
vi.mock("@/hooks/useLiveSocket", () => ({
  useLiveSocket: (_pfad: string | null, onMessage: (n: unknown) => void) => {
    mock.onMessage = onMessage;
    return { send: mock.senden, connected: true };
  },
}));

const basis: Zustand = { typ: "zustand", du: "g1", rolle: "teufel", phase: "lobby", teams: { teufel: 2, engel: 2 }, verlauf: [] };
const speise = (z: Partial<Zustand>) => act(() => { mock.onMessage!({ ...basis, ...z }); });
const live = () => {
  mock.zugang = { code: "ABCD", token: null };
  render(<Hoellenpost start="live" />);
};

const TRICKS = ["gesicht", "kuerzen", "zeit"];
const RETTUNGEN = ["nachfragen", "tonzeigen", "warten", "privat"];
const runde = { fall: "kommst-du", trick: "gesicht", rettung: "tonzeigen", stimmenTrick: { gesicht: 2, kuerzen: 1, zeit: 0 }, stimmenRettung: { nachfragen: 0, tonzeigen: 2, warten: 0, privat: 0 } };

beforeEach(() => {
  localStorage.clear();
  window.print = vi.fn();
  mock.zugang = undefined;
  mock.senden.mockClear();
  mock.onMessage = null;
});

describe("Höllenpost: Teufel gegen Engel", () => {
  it("hat vier Reiter, und ohne Sitzung erklärt das Blatt, wie man beitritt", () => {
    render(<Hoellenpost start="live" />);
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(["😈 Teufelslehre", "😇 Schutzengel", "⚖️ Himmelstor", "🔥 Teufel gegen Engel"]);
    expect(screen.getByText(/Hier brauchst du eine Sitzung/)).toBeInTheDocument();
    expect(screen.getByText(/mit dem Code bei/)).toBeInTheDocument();
    expect(screen.getByText(/spielst du allein/)).toBeInTheDocument();
  });

  it("Leitung in der Lobby: Fall starten sendet die Tricks und Rettungen des Falls", () => {
    live();
    speise({ rolle: "leitung", spieler: [
      { key: "g1", name: "Bo", team: "teufel", da: true, gestimmt: false },
      { key: "g2", name: "Ida", team: "engel", da: true, gestimmt: false },
    ] });
    expect(screen.getByText("Bo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Teams tauschen/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "tauschen" });
    fireEvent.click(screen.getByRole("button", { name: /Fall starten/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "start", fall: "kommst-du", stoerungen: TRICKS, rettungen: RETTUNGEN });
    fireEvent.click(screen.getByRole("button", { name: /Regeln abstimmen/ }));
    const regeln = mock.senden.mock.calls.find(c => c[0].typ === "regeln")![0];
    expect(regeln.optionen).toHaveLength(7);
  });

  it("Teufel in »stoeren« wählt einen Trick und darf wechseln", () => {
    live();
    speise({ phase: "stoeren", fall: "kommst-du", optionen: TRICKS, meineStimme: null, abgestimmt: { n: 0, von: 2 } });
    expect(screen.getByText(/Was Paul wirklich meint/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Abschneiden/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "stimme", wahl: "kuerzen" });
    speise({ phase: "stoeren", fall: "kommst-du", optionen: TRICKS, meineStimme: "kuerzen", abgestimmt: { n: 1, von: 2 } });
    expect(screen.getByRole("button", { name: /Abschneiden/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Du kannst noch wechseln/)).toBeInTheDocument();
    expect(screen.getByText(/1 von 2 haben gewählt/)).toBeInTheDocument();
  });

  it("Engel in »stoeren« hat keine Knöpfe zum Wählen", () => {
    live();
    speise({ rolle: "engel", phase: "stoeren", fall: "kommst-du", optionen: TRICKS, abgestimmt: { n: 0, von: 2 } });
    expect(screen.getByText(/Die Teufel beraten/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Abschneiden/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gesicht löschen/ })).not.toBeInTheDocument();
  });

  it("Leitung sieht laufende Zählung, wer fehlt, und kann weitergehen", () => {
    live();
    speise({ rolle: "leitung", phase: "stoeren", fall: "kommst-du", optionen: TRICKS, abgestimmt: { n: 1, von: 2 },
      zaehlung: { gesicht: 1, kuerzen: 0, zeit: 0 },
      spieler: [{ key: "g1", name: "Bo", team: "teufel", da: true, gestimmt: true }, { key: "g3", name: "Mia", team: "teufel", da: true, gestimmt: false }] });
    expect(screen.getByText(/1 von 2 haben gewählt/)).toBeInTheDocument();
    expect(screen.getByText(/Es fehlen: Mia/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "weiter" });
  });

  it("»ergebnis« zeigt den Spielstand aus dem Verlauf", () => {
    live();
    speise({ phase: "ergebnis", fall: "kommst-du", trick: "gesicht", rettung: "tonzeigen", verlauf: [runde] });
    expect(screen.getByLabelText("Spielstand")).toHaveTextContent("Teufel: 3");
    expect(screen.getByLabelText("Spielstand")).toHaveTextContent("Engel: 3");
    expect(screen.getByText(/Punkte in diesem Fall: 😈 3, 😇 3/)).toBeInTheDocument();
    expect(screen.getByText(/Im direkten Gespräch/)).toBeInTheDocument();
  });

  it("Regeln: höchstens drei Haken, jede Änderung geht an den Server", () => {
    live();
    const optionen = ["nachfragen", "tonzeigen", "anrufen", "warten"];
    speise({ phase: "regeln", regeln: { optionen, meine: [], gestimmt: 0, von: 4 } });
    const boxen = screen.getAllByRole("checkbox") as HTMLInputElement[];
    boxen.slice(0, 3).forEach(b => fireEvent.click(b));
    expect(boxen.filter(b => b.checked)).toHaveLength(3);
    expect(boxen[3]).toBeDisabled();
    expect(mock.senden).toHaveBeenLastCalledWith({ typ: "regelstimme", wahl: ["nachfragen", "tonzeigen", "anrufen"] });
  });

  it("Plakat: Regeln mit Stimmen, Druckknopf nur für die Leitung", () => {
    live();
    const regeln = { optionen: ["nachfragen", "warten"], meine: [], gestimmt: 3, von: 4, ergebnis: [{ id: "warten", n: 3 }, { id: "nachfragen", n: 0 }] };
    speise({ phase: "plakat", regeln });
    expect(screen.getAllByText(/Niemand muss sofort antworten/)).toHaveLength(2); // Liste und Druckplakat
    expect(screen.queryByRole("button", { name: /Plakat drucken/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Neues Spiel/ })).not.toBeInTheDocument();
    speise({ phase: "plakat", rolle: "leitung", regeln });
    fireEvent.click(screen.getByRole("button", { name: /Plakat drucken/ }));
    expect(window.print).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Neues Spiel/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "neu" });
  });
});
