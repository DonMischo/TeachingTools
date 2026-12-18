import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toHaveLength(5 + 3); // fünf Blätter + drei Schritte
    expect(screen.getByRole("button", { name: /Nächste Seite besuchen/ })).toBeInTheDocument();
  });

  it("eine Vorgabe legt das Blatt fest und blendet die Reiter aus", () => {
    render(<Suche vorgabe={{ reiter: "ki" }} />);
    expect(screen.queryByRole("tab", { name: /Gut suchen/ })).not.toBeInTheDocument();
    expect(screen.getByText(/So »schreibt« ein Sprachmodell/)).toBeInTheDocument();
  });

  it("Crawler: Alles krabbeln findet alles außer den zwei Waisen", () => {
    render(<Suche />);
    fireEvent.click(screen.getByRole("button", { name: /Alles krabbeln/ }));
    expect(screen.getByText(/2 Seiten hat der Crawler nie entdeckt/)).toBeInTheDocument();
  });

  it("Index: Wort nachschlagen findet die Seiten", () => {
    render(<Suche />);
    tab(/Index/);
    fireEvent.click(screen.getByRole("button", { name: /Alle aufnehmen/ }));
    expect(screen.getByLabelText("Wort nachschlagen")).toHaveValue("igel");
    expect(screen.getAllByText(/× im Text/).length).toBeGreaterThan(3);
  });

  it("Ranking: Anzeigen sind markiert und stehen oben", () => {
    render(<Suche />);
    tab(/Ranking/);
    const erste = screen.getAllByRole("article")[0];
    expect(within(erste).getByText("Anzeige")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Aktualität"), { target: { value: "10" } });
    expect(screen.getAllByRole("article")[0]).toBe(erste);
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
