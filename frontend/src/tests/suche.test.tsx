import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import Suche from "@/components/suche/Suche";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeEach(() => localStorage.clear());

const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));
const suchen = (q: string) => {
  fireEvent.change(screen.getByLabelText("Suchanfrage"), { target: { value: q } });
  fireEvent.click(screen.getByRole("button", { name: /Suchen|Alle drei fragen/ }));
};

describe("Suchwerkstatt", () => {
  it("zeigt fünf Blätter und beginnt bei der Suchmaschine", () => {
    render(<Suche />);
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toHaveLength(5 + 4); // fünf Blätter + vier Schritte
    expect(screen.getByRole("button", { name: /Nächste Seite besuchen/ })).toBeInTheDocument();
  });

  it("eine Vorgabe legt das Blatt fest und blendet die Reiter aus", () => {
    render(<Suche vorgabe={{ reiter: "ki" }} />);
    expect(screen.queryByRole("tab", { name: /Gut suchen/ })).not.toBeInTheDocument();
    expect(screen.getByText(/So »schreibt« ein Sprachmodell/)).toBeInTheDocument();
  });

  it("Crawler: Zum Ende findet sofort alles außer den zwei Waisen", () => {
    render(<Suche />);
    fireEvent.click(screen.getByRole("button", { name: /Zum Ende/ }));
    expect(screen.getByText(/2 Seiten hat der Crawler nie entdeckt/)).toBeInTheDocument();
  });

  it("Crawler: Alles krabbeln läuft Seite für Seite, das Tempo macht es schneller", () => {
    vi.useFakeTimers();
    try {
      render(<Suche />);
      const besucht = () => Number(screen.getByText(/^Besucht:/).querySelector("b")!.textContent);
      fireEvent.click(screen.getByRole("button", { name: "4×" }));
      fireEvent.click(screen.getByRole("button", { name: /Alles krabbeln/ }));
      expect(besucht()).toBe(0);
      act(() => { vi.advanceTimersByTime(100); });
      expect(besucht()).toBe(1);
      expect(screen.getByLabelText(/Was der Crawler gefunden hat/)).toHaveTextContent("Startseite");
      act(() => { vi.advanceTimersByTime(450); });
      expect(besucht()).toBe(2);
      fireEvent.click(screen.getByRole("button", { name: /Anhalten/ }));
      act(() => { vi.advanceTimersByTime(5000); });
      expect(besucht()).toBe(2);
      fireEvent.click(screen.getByRole("button", { name: /Alles krabbeln/ }));
      for (let i = 0; i < 60; i++) act(() => { vi.advanceTimersByTime(400); });
      expect(screen.getByText(/2 Seiten hat der Crawler nie entdeckt/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Alles krabbeln/ })).toBeDisabled();
    } finally { vi.useRealTimers(); }
  });

  it("Index: Wort nachschlagen findet die Seiten", () => {
    render(<Suche />);
    tab(/Index/);
    fireEvent.click(screen.getByRole("button", { name: /Alle aufnehmen/ }));
    expect(screen.getByLabelText("Wort nachschlagen")).toHaveValue("igel");
    expect(screen.getAllByText(/× im Text/).length).toBeGreaterThan(3);
    // Das Register blättert zum Buchstaben des Wortes und zeigt auf den Eintrag
    expect(screen.getByRole("button", { name: "Buchstabe I" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/☞ igel/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Buchstabe M" }));
    expect(screen.queryByText(/☞ igel/)).not.toBeInTheDocument();
  });

  it("Ranking: Anzeigen sind markiert und stehen oben", () => {
    render(<Suche />);
    tab(/Ranking/);
    const erste = screen.getAllByRole("article")[0];
    expect(within(erste).getByText("Anzeige")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Aktualität"), { target: { value: "10" } });
    expect(screen.getAllByRole("article")[0]).toBe(erste);
    expect(screen.getByLabelText(/Siegertreppchen/)).toHaveTextContent("Platz gekauft");
    expect(screen.getByLabelText("So hat die Suchmaschine gesucht")).toHaveTextContent(/Register:.*Seiten/);
  });

  it("Weg & Daten: Werbeseite meldet ans Werbenetz, der Blocker stoppt das Paket", () => {
    render(<Suche />);
    tab(/Weg & Daten/);
    const weiter = () => fireEvent.click(screen.getByRole("button", { name: /Nächster Schritt/ }));
    const bisEnde = () => { while (!(screen.getByRole("button", { name: /Nächster Schritt/ }) as HTMLButtonElement).disabled) weiter(); };
    bisEnde();
    expect(screen.getByText(/Daten über dich gingen an/)).toBeInTheDocument();
    expect(screen.getByText(/Geld bekommen: AdKit, schnellwissen\.example/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Tracking-Blocker/));
    expect(screen.getByText(/Schritt/, { selector: "span" })).toHaveTextContent("Schritt 1 von");
    bisEnde();
    expect(screen.getByText(/Kein Paket mit Daten ging an Dritte/)).toBeInTheDocument();
    expect(screen.getByText(/Niemand hat an dieser Suche Geld verdient/)).toBeInTheDocument();
    // Vom letzten Schritt eines langen Weges auf einen kürzeren wechseln: beginnt von vorn
    fireEvent.click(screen.getByRole("button", { name: "Lexikon-Artikel" }));
    expect(screen.getByText(/Schritt/, { selector: "span" })).toHaveTextContent("Schritt 1 von 5");
    fireEvent.click(screen.getByRole("button", { name: /Spürnase/ }));
    bisEnde();
    expect(screen.getByText(/Niemand hat an dieser Suche Geld verdient/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Suchfuchs/ }));
    fireEvent.click(screen.getByRole("button", { name: "Anzeige ganz oben" }));
    bisEnde();
    // Der Blocker ist noch an: Der Klick auf die Anzeige kostet trotzdem, das Werbenetz geht leer aus
    expect(screen.getByText(/Geld bekommen: Suchfuchs\./)).toBeInTheDocument();
  });

  it("Gut suchen: Stichwörter gelingen, der ganze Satz nicht – und es wird gemerkt", () => {
    render(<Suche vorgabe={{ reiter: "suchen" }} />);
    suchen("Wie lange halten Igel Winterschlaf?");
    expect(screen.getByRole("status")).toHaveTextContent(/Noch nicht/);
    suchen("igel winterschlaf");
    expect(screen.getByRole("status")).toHaveTextContent(/Geschafft/);
    expect(JSON.parse(localStorage.getItem("hp_modul_suche")!).erledigt).toContain("suche-stichwort");
  });

  it("Treffer prüfen: Urteil über die Milch-Seite", () => {
    render(<Suche vorgabe={{ reiter: "pruefen" }} />);
    fireEvent.click(screen.getByRole("button", { name: /Zweite Quelle suchen/ }));
    expect(screen.getByText(/Widerspricht/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Nicht verwenden/ }));
    expect(screen.getByText(/Richtig!/)).toBeInTheDocument();
  });

  it("Vergleich: nur die allgemeine Suche zeigt Anzeigen", () => {
    render(<Suche vorgabe={{ reiter: "vergleich" }} />);
    suchen("helm");
    expect(screen.getAllByText("Anzeige").length).toBeGreaterThan(0);
    const frage = screen.getByText(/Welche Suchmaschine zeigt dir bezahlte Anzeigen/).parentElement!;
    fireEvent.click(within(frage).getByRole("button", { name: /Suchfuchs/ }));
    expect(screen.getByText(/Richtig: Suchfuchs/)).toBeInTheDocument();
  });

  it("Suche gegen KI: alle sechs Behauptungen richtig einordnen", () => {
    render(<Suche vorgabe={{ reiter: "ki" }} />);
    const sätze = screen.getAllByRole("listitem").filter(li => li.querySelector("button"));
    expect(sätze).toHaveLength(6);
    sätze.forEach((li, i) => {
      if (i < 2) {
        fireEvent.click(within(li).getByRole("button", { name: /belegt eine Seite/ }));
        fireEvent.change(within(li).getByLabelText("Welche Seite?"), { target: { value: "ig-lexikon" } });
      } else fireEvent.click(within(li).getByRole("button", { name: /Nicht beweisbar/ }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    expect(screen.getByText(/6 von 6 richtig/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("hp_modul_suche")!).erledigt).toContain("ki-igel");
  });

  it("Wortvorhersage: Wörter wählen bis zum Ende", () => {
    render(<Suche vorgabe={{ reiter: "ki" }} />);
    fireEvent.click(screen.getByRole("button", { name: /^ist/ }));
    fireEvent.click(screen.getByRole("button", { name: /^ein/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Nagetier/ }));
    fireEvent.click(screen.getByRole("button", { name: /^\(Ende\)/ }));
    expect(screen.getByText("Der Igel ist ein Nagetier.")).toBeInTheDocument();
  });
});
