import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Tiefblau from "@/components/tiefblau/Tiefblau";
import { rechne, type Lauf } from "@/lib/tiefblau/lauf";
import { STUNDE, TAG } from "@/lib/tiefblau/schritt";
import type { Befehl, Zustand } from "@/lib/tiefblau/typen";
import { SEE, spieleSee } from "./tiefblau.spieler";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const SCHLUESSEL = "hp_modul_tiefblau";
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const stand = () => JSON.parse(localStorage.getItem(SCHLUESSEL)!);
const akte = () => stand().akten.offen;
const lade = (lauf: Lauf, mehr = {}) => localStorage.setItem(SCHLUESSEL, JSON.stringify({ offen: "offen", akten: { offen: { lauf, vorhersage: null, erklaert: false, ...mehr } }, versuche: [], sterne: {}, rekorde: {} }));
/** Spielt, bis etwas der Fall ist. */
const bisWann = (wann: (z: Zustand) => boolean, name = "algen", tage = 40) => {
  let lauf: Lauf | null = null;
  const befehle: Befehl[] = [];
  spieleSee((z, tu) => { if (lauf) return; if (wann(z)) { lauf = { auftrag: "offen", befehle: [...befehle], t: z.t, saat: 3, stufe: "rau" }; return; } SEE[name](z, b => { befehle.push({ ...b, t: z.t } as Befehl); tu(b); }); }, tage, 3);
  return lauf!;
};

beforeEach(() => localStorage.clear());

describe("Offene See", () => {
  it("startet mit Seegang und Nummer, ohne Etappen", () => {
    render(<Tiefblau />);
    klick("Auf die Offene See");
    fireEvent.change(screen.getByLabelText("Seekarte Nummer"), { target: { value: "0" } });
    expect(screen.getByRole("button", { name: "Ablegen" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Seekarte Nummer"), { target: { value: "42" } });
    klick(/Wilde See/);
    klick("Ablegen");
    expect(akte().lauf).toMatchObject({ saat: 42, stufe: "wild" });
    expect(screen.getByRole("heading", { name: /0 Tage überstanden/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Etappe/ })).not.toBeInTheDocument();
  });
  it("die Bestellung füllt das Boot, und viele Klicks bleiben ein Befehl", () => {
    lade({ auftrag: "offen", befehle: [], t: 0, saat: 3, stufe: "rau" });
    render(<Tiefblau />);
    klick("Eine Kiste Metall weniger"); klick("Eine Kiste Löschkalk mehr");
    expect(screen.getByRole("button", { name: "Eine Kiste Essen mehr" })).toBeDisabled();
    expect(akte().lauf.befehle).toHaveLength(1);
    expect(akte().lauf.befehle[0].kisten).toMatchObject({ metall: 1, kalk: 2 });
  });
  it("ein Funkspruch wartet auf die Entscheidung", () => {
    const lauf = bisWann(z => !!z.see!.frage);
    lade(lauf);
    render(<Tiefblau />);
    const karte = screen.getByLabelText("Funkspruch");
    fireEvent.click(within(karte).getAllByRole("button").filter(b => !(b as HTMLButtonElement).disabled)[0]);
    expect(screen.queryByLabelText("Funkspruch")).not.toBeInTheDocument();
    expect(rechne(akte().lauf).see!.antworten).toHaveLength(rechne(lauf).see!.antworten.length + 1);
  });
  it("Forschung: falsch antworten kostet nichts, richtig antworten schaltet das Gerät frei", () => {
    lade(bisWann(z => (z.bau!.forschung.stunden.stromspeicher ?? 0) >= 50, "algen"));
    render(<Tiefblau />);
    klick("50 Stunden");
    expect(screen.getByText(/Achte auf die Einheit/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Akkubank/ })).not.toBeInTheDocument();
    klick("5 Stunden");
    expect(screen.getByText(/Stromspeicher erforscht/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Akkubank/ })).toBeInTheDocument();
  });
  it("eine Regel aus zwei Bedingungen lässt sich bauen", () => {
    // Ein Spieler, der nur Automatik erforscht und den Rechner aufstellt.
    const befehle: Befehl[] = [{ t: TAG / 2, art: "forschen", thema: "automatik" }];
    const bau = (geraet: "waescher" | "luefter" | "elektrolyseur" | "steuerrechner", raum: string, t: number): Befehl => ({ t, art: "bauen", geraet, raum });
    befehle.push(bau("waescher", "technik", TAG / 2), bau("luefter", "klasse", TAG / 2), bau("elektrolyseur", "klasse", TAG / 2), { t: 7.5 * TAG, art: "verstanden", thema: "automatik" }, bau("steuerrechner", "schlaf", 7.5 * TAG + 300));
    const lauf: Lauf = { auftrag: "offen", befehle, t: 11 * TAG, saat: 1, stufe: "ruhig" }, z = rechne(lauf);
    expect(z.ende).toBeNull();
    expect(z.geraete.some(g => g.art === "steuerrechner")).toBe(true);
    lade(lauf);
    render(<Tiefblau />);
    klick("＋ Neue Regel");
    const karte = within(screen.getByLabelText("Automatik"));
    fireEvent.change(karte.getByLabelText("Vergleich 1"), { target: { value: "unter" } });
    fireEvent.change(karte.getByLabelText("Wert 1"), { target: { value: "30" } });
    fireEvent.change(karte.getByLabelText("Verknüpfung"), { target: { value: "oder" } });
    fireEvent.change(karte.getByLabelText("Messgröße 2"), { target: { value: "CO2" } });
    klick("Regel speichern");
    const regel = akte().lauf.befehle.at(-1).regel;
    expect(regel).toMatchObject({ verbinden: "oder", a: { groesse: "akku", ueber: false, wert: 30 }, b: { groesse: "CO2", raum: "schlaf" } });
    expect(karte.getByText("ODER")).toBeInTheDocument();
  });
  it("am Ende steht, wie lange es ging, und der Rekord", async () => {
    const { z, lauf } = spieleSee(SEE["tut nichts"], 30, 3);
    lade(lauf);
    render(<Tiefblau />);
    const tage = Math.floor(z.t / TAG);
    expect(screen.getByRole("heading", { name: `🌊 ${tage} Tage auf offener See` })).toBeInTheDocument();
    expect(stand().rekorde).toEqual({ rau: tage });
    fireEvent.click(screen.getAllByRole("button", { name: /Zurückspulen/ })[0]);
    expect(akte().gespult).toBe(true);
    expect(screen.getByText(/zählt nicht für den Rekord/)).toBeInTheDocument();
  });
  it("dieselbe See noch einmal beginnt bei null mit derselben Nummer", () => {
    lade(spieleSee(SEE["tut nichts"], 30, 3).lauf);
    render(<Tiefblau />);
    klick("Dieselbe See noch einmal");
    expect(screen.getByLabelText("Tag 1, 12:00 Uhr")).toBeInTheDocument();
    expect(akte().lauf).toMatchObject({ saat: 3, stufe: "rau", befehle: [] });
  });
  it("ein langer Lauf lädt mit Balken", async () => {
    const { lauf } = spieleSee(SEE.sorglos, 25, 3);
    lade(lauf);
    render(<Tiefblau />);
    expect(screen.getByRole("progressbar", { name: "Laden" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /25 Tage überstanden/ }, { timeout: 15_000 })).toBeInTheDocument();
    // Gespeichert wird der Stern erst nach dem Zeichnen.
    await waitFor(() => expect(stand().sterne.offen).toEqual([true, false, false]));
  }, 20_000);
  it("ein kaputter Stand wird verworfen", () => {
    lade({ auftrag: "offen", befehle: [], t: STUNDE, saat: 1.5, stufe: "rau" });
    render(<Tiefblau />);
    expect(screen.getByRole("button", { name: "Ablegen" })).toBeInTheDocument();
  });
});
