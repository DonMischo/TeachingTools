/** »Das blinde Becken« mit der Klasse: was jedes Gerät aus den Ereignissen ausrechnet und wer was sieht. */
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Becken from "@/components/saeuren/Becken";
import { SimMelden } from "@/hooks/useSimStand";
import { beckenPH, FAELLE, fallNach, imFenster } from "@/lib/saeuren/becken";
import { auswerten, fallAus, meineIndikatoren, verteilung, type Ereignis, type Zustand } from "@/lib/saeuren/klassenbecken";
import { FORTSCHRITT } from "@/lib/saeuren/sitzung";

const mock = vi.hoisted(() => ({
  zugang: undefined as undefined | { code: string; token: string | null },
  senden: vi.fn(), pfad: null as string | null, onMessage: null as null | ((n: unknown) => void),
}));
vi.mock("@/hooks/useLiveZugang", () => ({ useLiveZugang: () => mock.zugang }));
vi.mock("@/hooks/useLiveSocket", () => ({
  useLiveSocket: (pfad: string | null, onMessage: (n: unknown) => void) => {
    mock.pfad = pfad; mock.onMessage = onMessage;
    return { send: mock.senden, connected: !!pfad };
  },
}));

const basis: Zustand = { typ: "zustand", leitung: false, fall: "metall", runde: 1, spieler: 3, platz: 0, plaetze: 3, pumpe: "Anna", ichPumpe: false, ereignisse: [], stimmen: 0, meineStimme: false };
const speise = (n: Partial<Zustand>) => act(() => { mock.onMessage!({ ...basis, ...n }); });
function aufbau() {
  const gespielt = vi.fn();
  mock.zugang = { code: "ABCD", token: "t/1" };
  function Huelle() {
    const [f, setF] = useState(FORTSCHRITT);
    return <SimMelden.Provider value={{ geloest: vi.fn(), gespielt, erkundet: vi.fn() }}><Becken fortschritt={f} aendere={setF} /></SimMelden.Provider>;
  }
  render(<Huelle />);
  return gespielt;
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const lauge = (liter: number): Ereignis => ({ art: "dosis", stoff: "naoh", liter, von: "Anna" });
/** Zugaben, die den Fall »metall« ins Fenster bringen */
const LOESUNG = [lauge(5), lauge(1), lauge(1), lauge(1)];

beforeEach(() => { mock.zugang = undefined; mock.senden.mockClear(); mock.onMessage = null; });

describe("Rechnung aus den Ereignissen", () => {
  const metall = fallNach("metall");
  it("zählt Fehlversuche und hört auf, sobald der Schieber zu Recht aufgeht", () => {
    expect(imFenster(beckenPH(metall, LOESUNG.map(e => e as { stoff: "naoh"; liter: number })))).toBe(true);
    const a = auswerten(metall, [{ art: "schieber" }]);
    expect(a).toMatchObject({ fehl: 1, offen: false, abgewiesen: "sauer" });
    const b = auswerten(metall, [{ art: "schieber" }, ...LOESUNG, { art: "schieber" }, lauge(5)]);
    expect(b).toMatchObject({ fehl: 1, offen: true, abgewiesen: null });
    expect(b.dosen).toHaveLength(4); // die Zugabe danach zählt nicht mehr
  });

  it("jeder Indikator ist besetzt, egal wie viele dabei sind", () => {
    for (const f of FAELLE) for (const n of [1, 2, 3, 7, 26]) {
      expect(verteilung(f, n).every(v => v.n > 0), `${f.id} mit ${n}`).toBe(true);
      for (let p = 0; p < n; p++) if (n >= f.indikatoren.length) expect(meineIndikatoren(f, p, n)).toHaveLength(1);
    }
  });

  it("nimmt nur bekannte Kennungen an", () => {
    expect(fallAus("metall")?.id).toBe("metall");
    expect(fallAus("zufall-12")?.id).toBe("zufall-12");
    expect(fallAus("quatsch")).toBeNull();
  });
});

describe("Oberfläche", () => {
  it("ohne Sitzung erklärt das Blatt, wie es geht", () => {
    render(<Becken fortschritt={FORTSCHRITT} aendere={vi.fn()} />);
    expect(mock.pfad).toBeNull();
    klick(/Mit der Klasse/);
    expect(screen.getByText(/Hier braucht ihr eine Sitzung/)).toBeInTheDocument();
  });

  it("läuft in der Klasse ein Becken, ist man gleich dabei und sieht nur die eigene Farbe", () => {
    aufbau();
    expect(mock.pfad).toBe("/api/saeuren/ABCD/ws?guest_token=t%2F1");
    speise({});
    expect(screen.getByRole("img", { name: "Die Probe ist rot" })).toBeInTheDocument();
    expect(screen.getAllByText("Methylorange")).toHaveLength(1);
    expect(screen.queryByText("Bromthymolblau")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lauge zugeben" })).not.toBeInTheDocument();
    expect(screen.getByText(/steht an der Pumpe/)).toHaveTextContent("Anna steht an der Pumpe.");
    klick("Schieber öffnen!");
    expect(mock.senden).toHaveBeenLastCalledWith({ typ: "stimme", ja: true });
  });

  it("an der Pumpe gibt man Säure oder Lauge zu", () => {
    aufbau();
    speise({ ichPumpe: true });
    klick("1 L"); klick("Lauge zugeben");
    expect(mock.senden).toHaveBeenLastCalledWith({ typ: "dosis", stoff: "naoh", liter: 1 });
  });

  it("die Leitung sucht das Becken aus und sieht keine Farbe", () => {
    aufbau();
    speise({ leitung: true, fall: null, platz: null, plaetze: 0, spieler: 0 });
    klick(/Mit der Klasse/);
    expect(screen.getByRole("button", { name: /Gurkenfabrik/ })).toBeDisabled();
    speise({ leitung: true, fall: null, platz: null, plaetze: 0, spieler: 4 });
    klick(/Gurkenfabrik/);
    expect(mock.senden).toHaveBeenLastCalledWith({ typ: "start", fall: "gurken" });
    speise({ leitung: true, platz: null, spieler: 4, plaetze: 4 });
    expect(screen.queryByText(/Die Probe ist/)).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Die Probe ist/ })).not.toBeInTheDocument();
    expect(screen.getByText("Wer schaut womit?")).toBeInTheDocument();
  });

  it("meldet den Erfolg genau einmal, und nicht, wenn man erst danach dazukommt", () => {
    const gespielt = aufbau(), fertig: Ereignis[] = [...LOESUNG, { art: "schieber" }];
    speise({ ereignisse: fertig });
    expect(screen.getByText(/Der Schieber ist offen/)).toBeInTheDocument();
    expect(gespielt).not.toHaveBeenCalled();
    speise({ runde: 2 });
    speise({ runde: 2, ereignisse: fertig });
    speise({ runde: 2, ereignisse: fertig });
    expect(gespielt).toHaveBeenCalledTimes(1);
    expect(gespielt.mock.calls[0][0]).toBe("becken");
  });
});
