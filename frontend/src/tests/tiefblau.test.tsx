import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import Tiefblau from "@/components/tiefblau/Tiefblau";
import { AUFTRAEGE, zielZeit } from "@/lib/tiefblau/auftraege";
import { TAG } from "@/lib/tiefblau/schritt";
import type { Befehl } from "@/lib/tiefblau/typen";
import { spieleStation, STATION } from "./tiefblau.spieler";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const a = AUFTRAEGE[0], SCHLUESSEL = "hp_modul_tiefblau";
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const gespeichert = () => JSON.parse(localStorage.getItem(SCHLUESSEL)!);
const lade = (t: number, befehle: Befehl[] = [], mehr = {}) => localStorage.setItem(SCHLUESSEL, JSON.stringify({ offen: a.id, akten: { [a.id]: { lauf: { auftrag: a.id, befehle, t }, vorhersage: "o2", erklaert: false } }, versuche: [], sterne: {}, ...mehr }));
const LOESUNG: Befehl[] = [{ t: TAG, art: "bauen", geraet: "waescher", raum: "technik" }, { t: TAG, art: "bauen", geraet: "luefter", raum: "klasse" }];

/** Die Vorausschau rechnet im Hintergrund; auf einem beschäftigten Rechner dauert das. */
const LANGE = { timeout: 4500 };

beforeEach(() => localStorage.clear());

describe("Tiefblau", () => {
  it("startet erst nach einer Vorhersage", () => {
    render(<Tiefblau />);
    klick(/Auftrag 1/);
    expect(screen.getByRole("button", { name: "Station übernehmen" })).toBeDisabled();
    klick(/zu wenig Sauerstoff/);
    klick("Station übernehmen");
    expect(screen.getByLabelText("Tag 1 von 6, 00:00 Uhr")).toBeInTheDocument();
    expect(gespeichert().akten[a.id].vorhersage).toBe("o2");
  });

  it("ohne Sensor keine Messwerte, mit Sensor schon", () => {
    lade(TAG / 2);
    render(<Tiefblau />);
    expect(screen.queryByText(/CO₂ \d/)).not.toBeInTheDocument();
    klick(/Luftsensor/);
    expect(screen.getAllByText(/CO₂ \d/).length).toBeGreaterThan(0);
    expect(gespeichert().akten[a.id].lauf.befehle).toHaveLength(1);
  });

  it("der Kalkwäscher ist erst nach der richtigen Erklärung baubar", () => {
    lade(TAG);
    render(<Tiefblau />);
    klick(/Kalkwäscher.*Erst verstehen/);
    klick("Es bleibt klar");
    klick(/Staub aus dem Schlafraum/);
    expect(screen.getByRole("status")).toHaveTextContent("Staub ist es also nicht");
    expect(gespeichert()?.versuche ?? []).toEqual([]);
    klick(/festem Kalkstein/);
    klick("Weiter");
    klick(/Kalkwäscher.*Bläst Luft/);
    expect(screen.getByRole("button", { name: "Kalkwäscher ausschalten" })).toBeInTheDocument();
  });

  it("Störfall: Bericht erklärt, und Zurückspulen führt in die Station zurück", () => {
    lade(zielZeit(a));
    render(<Tiefblau />);
    expect(screen.getByRole("heading", { name: /Störfallbericht/ })).toBeInTheDocument();
    expect(screen.getByText(/auf Sauerstoffmangel getippt/)).toBeInTheDocument();
    klick(/schwerer und verdrängt/);
    expect(gespeichert().akten[a.id].erklaert).toBe(false);
    fireEvent.click(within(screen.getByText(/Die Crew wird müde/).closest("li")!).getByRole("button"));
    expect(screen.getByLabelText(/^Tag 2 von 6/)).toBeInTheDocument();
  });

  it("geschafft und richtig erklärt: drei Sterne, die nach einem Neustart bleiben", () => {
    lade(zielZeit(a), LOESUNG);
    render(<Tiefblau />);
    klick(/viel Vorrat in der Luft/);
    expect(screen.getByText(/^Merke:/)).toBeInTheDocument();
    expect(gespeichert().sterne[a.id]).toEqual([true, true, true]);
    klick("Von vorn beginnen");
    expect(screen.getByRole("button", { name: "Station übernehmen" })).toBeInTheDocument();
    expect(gespeichert().sterne[a.id]).toEqual([true, true, true]);
  });

  it("die Zeit läuft und hält bei einem wichtigen Ereignis von selbst an", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    try {
      lade(0);
      render(<Tiefblau />);
      klick("Sehr schnell");
      act(() => { vi.advanceTimersByTime(20_000); });
      expect(screen.getByRole("status")).toHaveTextContent("Die Crew wird müde");
      expect(screen.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-pressed", "true");
      expect(gespeichert().akten[a.id].lauf.t).toBeGreaterThan(TAG / 2);
    } finally { vi.useRealTimers(); }
  });

  it("ein kaputter Speicherstand führt zum Anfang statt zu einem Absturz", () => {
    localStorage.setItem(SCHLUESSEL, JSON.stringify({ offen: "gibt-es-nicht", akten: { x: { lauf: { t: "y" } }, [a.id]: 7 }, versuche: 1, sterne: 3 }));
    render(<Tiefblau />);
    expect(screen.getByRole("button", { name: /Auftrag 1/ })).toBeEnabled();
  });

  it("die Übersicht öffnet den nächsten Auftrag erst, wenn der vorige geschafft ist", () => {
    render(<Tiefblau />);
    expect(screen.getByRole("button", { name: /Auftrag 2/ })).toBeDisabled();
    act(() => { lade(0, [], { offen: null, akten: {}, sterne: { [a.id]: [true, false, false] } }); });
    cleanup();
    render(<Tiefblau />);
    expect(screen.getByRole("button", { name: /Auftrag 2/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Auftrag 3/ })).toBeDisabled();
  });

  it("die Übersicht sagt »läuft« nur bei angefangenen Aufträgen", () => {
    lade(TAG);
    render(<Tiefblau />);
    klick("Zur Übersicht");
    expect(screen.getByRole("button", { name: /Auftrag 1/ })).toHaveTextContent("läuft");
    cleanup();
    lade(6 * TAG);
    render(<Tiefblau />);
    klick("Zur Übersicht");
    expect(screen.getByRole("button", { name: /Auftrag 1/ })).not.toHaveTextContent("läuft");
  });

  it("eine Vorgabe öffnet genau einen Auftrag, ohne Weg zur Übersicht", () => {
    render(<Tiefblau vorgabe={{ auftrag: "heiss" }} />);
    expect(screen.getByRole("heading", { name: /Heiß im kalten Meer/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Zur Übersicht" })).not.toBeInTheDocument();
  });

  it("Schwellen: erst der Versuch, dann verstellen, und viele Schritte bleiben ein Befehl", () => {
    localStorage.setItem(SCHLUESSEL, JSON.stringify({ offen: "regler", akten: { regler: { lauf: { auftrag: "regler", befehle: [], t: 0 }, vorhersage: null, erklaert: false } }, versuche: [], sterne: {} }));
    render(<Tiefblau />);
    klick(/^Technikraum/);
    expect(screen.getByRole("button", { name: "Elektrolyseur, Ausschaltpunkt höher" })).toBeDisabled();
    fireEvent.click(screen.getAllByRole("button", { name: /Erst zum Versuch/ })[0]);
    klick("Die mit Regel A");
    klick("Die Temperatur schwankt stärker.");
    klick("Weiter");
    for (let i = 0; i < 5; i++) klick("Elektrolyseur, Ausschaltpunkt höher");
    const { befehle } = gespeichert().akten.regler.lauf;
    expect(befehle).toHaveLength(1);
    expect(befehle[0].aus).toBeCloseTo(0.209, 6);
  });

  const beginne = () => { render(<Tiefblau />); klick("Station bauen"); klick(/zu viel Kohlenstoffdioxid/); klick("Station übernehmen"); };
  it("die Station beginnt mit Etappe 1 und einer leeren Arbeitsliste", () => {
    beginne();
    expect(screen.getByRole("heading", { name: /Etappe 1 von 8/ })).toBeInTheDocument();
    expect(screen.getByLabelText("Tag 1, 12:00 Uhr")).toBeInTheDocument();
    expect(screen.getByText(/Noch nichts geplant/)).toBeInTheDocument();
    expect(gespeichert().akten.station.vermutet).toEqual({ luft: "co2" });
  });
  it("Bauen setzt ein Vorhaben auf die Liste, das sich vorziehen und absagen lässt", async () => {
    beginne();
    klick(/^Technikraum/);
    klick(/turbine/); klick(/Luftsensor/);
    const liste = () => within(screen.getByLabelText("Werkstatt")).getAllByRole("listitem").map(x => x.textContent);
    expect(liste()[0]).toMatch(/turbine/);
    klick("Luftsensor zuerst");
    expect(liste()[0]).toMatch(/Luftsensor/);
    expect(await screen.findAllByText(/fertig Tag/, {}, LANGE)).toHaveLength(2);
    klick("Luftsensor absagen");
    expect(liste()[0]).toMatch(/turbine/);
    expect(gespeichert().akten.station.lauf.befehle.map((x: Befehl) => x.art)).toEqual(["bauen", "bauen", "vorziehen", "absagen"]);
  });
  it("die Vorausschau sagt, was kommt", async () => {
    beginne();
    expect(await screen.findByText(/Die Crew wird müde/, {}, LANGE)).toBeInTheDocument();
  });
  it("ein Raum wird geplant und erscheint als Baustelle", () => {
    const { z, befehle } = spieleStation(STATION.vorausschauend, 3);
    localStorage.setItem(SCHLUESSEL, JSON.stringify({ offen: "station", akten: { station: { lauf: { auftrag: "station", befehle, t: z.t }, vorhersage: null, erklaert: false, gesehen: 2 } }, versuche: [], sterne: {} }));
    render(<Tiefblau />);
    klick("Raum anbauen: oben, Platz 4");
    klick(/^Garten/);
    expect(screen.getAllByText(/Garten/).length).toBeGreaterThan(1);
    expect(screen.queryByRole("button", { name: "Raum anbauen: oben, Platz 4" })).not.toBeInTheDocument();
  });
  it("nach einer Etappe kommt die Erklärung, dann geht dieselbe Station weiter", () => {
    const { z, befehle } = spieleStation((x, tu) => { STATION.vorausschauend(x, tu); }, 2.8);
    expect(z.bau!.etappe).toBe(1);
    localStorage.setItem(SCHLUESSEL, JSON.stringify({ offen: "station", akten: { station: { lauf: { auftrag: "station", befehle, t: z.t }, vorhersage: null, erklaert: false, gesehen: 1, erklaerte: [], vermutet: { luft: "o2" } } }, versuche: [], sterne: {} }));
    render(<Tiefblau />);
    expect(screen.getByRole("heading", { name: /Geschafft: Frische Luft/ })).toBeInTheDocument();
    klick(/viel Vorrat in der Luft/);
    klick(/Aus dem Wasser im Tank/);
    klick("Weiterbauen");
    expect(screen.getByRole("heading", { name: /Etappe 2 von 8/ })).toBeInTheDocument();
    expect(gespeichert().sterne.station).toEqual([true, true]);
    expect(screen.getByRole("button", { name: /^Technikraum.*Kalkwäscher/ })).toBeInTheDocument();
  });

  it("eine Vorgabe legt die Ansicht fest", () => {
    lade(TAG);
    render(<Tiefblau vorgabe={{ ansicht: "bild" }} />);
    expect(screen.queryByRole("group", { name: "Ansicht" })).not.toBeInTheDocument();
  });
});

describe("Im Rahmen von TeachingTools", () => {
  it("springt beim Wechsel der Ansicht in der Scrollfläche nach oben und hält versteckte Texte in der Seite", async () => {
    const { container } = render(<div className="app-scroll"><Tiefblau /></div>);
    const flaeche = container.firstElementChild as HTMLElement;
    const knopf = await screen.findByRole("button", { name: "Station bauen" });
    flaeche.scrollTop = 400;
    fireEvent.click(knopf);
    await screen.findByText(/Etappe 1/);
    expect(flaeche.scrollTop).toBe(0);
    expect(flaeche.firstElementChild).toHaveClass("relative");
  });
});
