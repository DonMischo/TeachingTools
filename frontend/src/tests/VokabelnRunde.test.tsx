import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useState } from "react";
import Runde from "@/components/vokabeln/Runde";
import { aufbereiten } from "@/lib/vokabeln/spiel";
import { leererStand, type Lernstand } from "@/lib/vokabeln/stand";
import { STANDARD } from "@/components/vokabeln/SitzungOptionen";

vi.mock("@/contexts/BegleiterinContext", () => ({ useBegleiterin: () => ({ zeige: () => {} }) }));

const e = (id: string, fremd: string, de: string) => ({ id, fremd, deutsch: [de], art: "nomen" as const, artikel: "", formen: [], bsp: "", bspDeutsch: "", hilfe: "" });
const spiel = {
  lehrwerk: { id: 1, titel: "B", sprache: "en", jahrgang: 5 },
  baende: [{ id: 1, titel: "B", sprache: "en", kapitel: [{ nr: 1, titel: "Eins", grammatik: [], bekannt: [], saetze: [],
    eintraege: [e("a", "dog", "Hund"), e("b", "cat", "Katze"), e("c", "cow", "Kuh"), e("d", "pig", "Schwein"), e("f", "fox", "Fuchs")] }] }],
  einstellungen: STANDARD, stand: {}, geschlossen: false,
};

function Huelle({ speichern }: { speichern: () => void }) {
  const [st, setSt] = useState<Lernstand>(leererStand());
  return <Runde daten={aufbereiten(spiel)} einst={{ ...STANDARD, laenge: 5 }} stand={st} aendern={f => setSt(f)} speichern={speichern} />;
}

describe("Runde", () => {
  it("startet, zeigt neue Wörter, nimmt Antworten an und endet", () => {
    const speichern = vi.fn();
    render(<Huelle speichern={speichern} />);
    fireEvent.click(screen.getByText(/Runde starten/));
    // neue Wörter zeigen erst eine Lernkarte
    expect(screen.getByText(/Neues Wort/)).toBeTruthy();
    fireEvent.click(screen.getByText(/Verstanden/));
    expect(screen.getByLabelText("Aufgabe")).toBeTruthy();
  });
  it("spielt eine ganze Runde bis zum Ende und speichert", () => {
    const speichern = vi.fn();
    render(<Huelle speichern={speichern} />);
    fireEvent.click(screen.getByText(/Runde starten/));
    let zuege = 0;
    while (!screen.queryByLabelText("Runde zu Ende") && zuege++ < 60) {
      const verstanden = screen.queryByText(/Verstanden/);
      if (verstanden) { fireEvent.click(verstanden); continue; }
      const antwort = screen.queryByRole("group", { name: "Antworten" });
      if (antwort) fireEvent.click(antwort.querySelector("button")!);
      else fireEvent.click(screen.getByText(/Weiß ich nicht/));
      fireEvent.click(screen.getByText("Weiter"));
    }
    expect(screen.getByLabelText("Runde zu Ende")).toBeTruthy();
    expect(speichern).toHaveBeenCalled();
    expect(zuege).toBeLessThan(60);
  });
});
