import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Nobody from "@/components/nobody/Nobody";
import { HALTEN_AB } from "@/components/nobody/Punkt";
import { wurmZahl, zellName, type Buehne, type Ich, type Leitung } from "@/lib/nobody/live";

const mock = vi.hoisted(() => ({
  zugang: undefined as undefined | { code: string; token: string | null },
  senden: vi.fn(), gespielt: vi.fn(),
  onMessage: null as null | ((n: unknown) => void),
}));
vi.mock("@/hooks/useLiveZugang", () => ({ useLiveZugang: () => mock.zugang }));
vi.mock("@/hooks/useSimStand", () => {
  const melden = { gespielt: mock.gespielt };
  return { useStandMelden: () => ({ melden }) };
});
vi.mock("@/hooks/useLiveSocket", () => ({
  useLiveSocket: (_p: string | null, onMessage: (n: unknown) => void) => { mock.onMessage = onMessage; return { send: mock.senden, connected: true }; },
}));

const faden = { an: false, still: false, hell: 2 as const };
const zelle = { faeden: [faden, { ...faden, an: true }], pause: false, gesperrt: false, funken: 5, haelt: false, n: 0 };
const ich: Ich = { typ: "ich", phase: "laeuft", rest: 299, spieler: 4, wurm: 0, zellen: [zelle, zelle], gold: 0, schmerz: 0, ueberlast: false, frage: false, lichter: 0 };
const buehne: Buehne = { typ: "buehne", phase: "laeuft", rest: 120, spieler: 8, ziel: 2, wuermer: [{ x: 0, y: 0, k: 0, lx: 5, ly: 5, zeiten: [41], schmerz: 0, ueberlast: false }] };
const leitung: Leitung = {
  typ: "leitung",
  leute: [{ key: "g1", name: "Anna", da: true, stumm: false, ersetzt: false, zellen: [{ wurm: 0, zelle: "links" }] }],
  netze: [{ spiegel: true, verbindungen: [{ von: "m1", nach: "links", still: false, staerke: 80 }, { von: "still", nach: "rechts", still: true, staerke: 30 }] }],
};
const speise = (...n: unknown[]) => act(() => { n.forEach(x => mock.onMessage!(x)); });

beforeEach(() => { vi.useFakeTimers(); mock.zugang = { code: "ABCD", token: null }; mock.senden.mockClear(); mock.gespielt.mockClear(); });
afterEach(() => vi.useRealTimers());

describe("Nobody", () => {
  it("erklärt ohne Sitzung, wie es losgeht", () => {
    mock.zugang = undefined;
    render(<Nobody />);
    expect(screen.getByText("Dafür braucht ihr eine Sitzung")).toBeInTheDocument();
  });

  it("kurz tippen feuert, lang drücken hält still, je Punkt für sich", () => {
    render(<Nobody />);
    speise(ich);
    const [a, b] = screen.getAllByRole("button", { name: /^Punkt/ });
    fireEvent.pointerDown(a); fireEvent.pointerUp(a);
    expect(mock.senden.mock.calls).toEqual([[{ typ: "tippen", i: 0 }]]);
    mock.senden.mockClear();
    fireEvent.pointerDown(b);
    act(() => { vi.advanceTimersByTime(HALTEN_AB + 10); });
    fireEvent.pointerUp(b);
    expect(mock.senden.mock.calls).toEqual([[{ typ: "halten", i: 1, an: true }], [{ typ: "halten", i: 1, an: false }]]);
  });

  it("geht auch mit der Tastatur", () => {
    render(<Nobody />);
    speise(ich);
    const [a] = screen.getAllByRole("button", { name: /^Punkt/ });
    fireEvent.keyDown(a, { key: " " }); fireEvent.keyDown(a, { key: " ", repeat: true }); fireEvent.keyUp(a, { key: " " });
    expect(mock.senden.mock.calls).toEqual([[{ typ: "tippen", i: 0 }]]);
  });

  it("sagt erst am Ende, was man war, und meldet die Runde einmal", () => {
    render(<Nobody />);
    speise(ich);
    expect(screen.queryByText(/Muskel/)).not.toBeInTheDocument();
    const ende = { ...ich, phase: "ende", lichter: 2, zellen: [{ ...zelle, war: "links", spiegel: true }] };
    speise(ende);
    speise({ ...ende, spieler: 3 });
    expect(screen.getByText("Muskel rechts")).toBeInTheDocument();
    expect(mock.gespielt).toHaveBeenCalledTimes(1);
    expect(mock.gespielt.mock.calls[0].slice(0, 2)).toEqual(["wurm", 2]);
  });

  it("zeigt der Leitung Namen erst nach einem Klick und schaltet dort stumm", () => {
    render(<Nobody />);
    speise(buehne, leitung);
    expect(screen.queryByText("Anna")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Nur für mich/ }));
    fireEvent.click(screen.getByRole("button", { name: "Stummschalten" }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "stumm", key: "g1", an: true });
  });

  it("zeigt am Ende das Netz, Namen nur auf Wunsch", () => {
    render(<Nobody />);
    speise({ ...buehne, phase: "ende" }, leitung);
    expect(screen.getByRole("img", { name: "Verdrahtung von Wurm 1" })).toBeInTheDocument();
    expect(screen.queryByText("Anna")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Namen zeigen" }));
    expect(screen.getByText("Anna")).toBeInTheDocument();
  });

  it("rechnet Würmer und Namen richtig", () => {
    expect([1, 8, 9, 24, 36, 60].map(wurmZahl)).toEqual([1, 1, 2, 3, 5, 6]);
    expect(zellName("links", false)).toBe("Muskel links");
    expect(zellName("links", true)).toBe("Muskel rechts");
  });
});
