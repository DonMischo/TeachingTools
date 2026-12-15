import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Minenfeld } from "@/components/minenquiz/Minenfeld";
import type { Einstellungen } from "@/lib/minenquiz/fragen";

const EINSTELLUNGEN: Einstellungen = {
  breite: 5, hoehe: 5, modus: "minen",
  fragen: [
    { id: "a", stufe: 2, text: "Erste Frage?", richtig: ["eins"], falsch: [] },
    { id: "b", stufe: 2, text: "Zweite Frage?", richtig: ["zwei"], falsch: [] },
  ],
};

function spiel() {
  const onAntwort = vi.fn();
  render(<Minenfeld einstellungen={EINSTELLUNGEN} verlauf={[]} explosionen={0} onAntwort={onAntwort}
    onExplosion={vi.fn()} onSieg={vi.fn()} onZumQuiz={vi.fn()} />);
  const zelle = () => screen.getByRole("button", { name: /^Zeile 1, Spalte 1:/ });
  return { onAntwort, zelle };
}

describe("Minenfeld: Rechtsklick", () => {
  it("markiert beim ersten Rechtsklick und stellt beim zweiten die Frage", () => {
    const { zelle } = spiel();
    fireEvent.contextMenu(zelle());
    expect(zelle()).toHaveAccessibleName(/markiert$/);
    expect(screen.queryByRole("dialog", { name: "Frage" })).toBeNull();
    fireEvent.contextMenu(zelle());
    expect(screen.getByRole("dialog", { name: "Frage" })).toBeInTheDocument();
  });

  it("deckt eine markierte Zelle per Linksklick nicht auf", () => {
    const { zelle } = spiel();
    fireEvent.contextMenu(zelle());
    fireEvent.click(zelle());
    expect(zelle()).toHaveAccessibleName(/markiert$/);
  });

  it("»Markierung entfernen« schließt die Frage; dieselbe Frage kommt am Feld wieder", () => {
    const { zelle, onAntwort } = spiel();
    fireEvent.contextMenu(zelle());
    fireEvent.contextMenu(zelle());
    const text = screen.getByRole("dialog", { name: "Frage" }).querySelector("p")!.textContent;
    fireEvent.click(screen.getByRole("button", { name: "🚩 Markierung entfernen" }));
    expect(screen.queryByRole("dialog", { name: "Frage" })).toBeNull();
    expect(zelle()).toHaveAccessibleName(/verdeckt$/);
    fireEvent.contextMenu(zelle());
    fireEvent.contextMenu(zelle());
    expect(screen.getByRole("dialog", { name: "Frage" }).querySelector("p")!.textContent).toBe(text);
    expect(onAntwort).not.toHaveBeenCalled();
  });

  it("eine falsche Antwort lässt die Markierung stehen und meldet sie", () => {
    const { zelle, onAntwort } = spiel();
    fireEvent.contextMenu(zelle());
    fireEvent.contextMenu(zelle());
    fireEvent.change(screen.getByRole("textbox", { name: "Antwort" }), { target: { value: "falsch" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    expect(screen.getByText("❌ Entschärfen fehlgeschlagen")).toBeInTheDocument();
    expect(onAntwort).toHaveBeenCalledWith(expect.objectContaining({ id: expect.any(String) }), false, "falsch", expect.any(Number));
    fireEvent.click(screen.getByRole("button", { name: "Weiter" }));
    expect(zelle()).toHaveAccessibleName(/markiert$/);
  });

  it("im Werkzeug »Markieren / Entschärfen« macht ein Tippen dasselbe wie der Rechtsklick", () => {
    const { zelle } = spiel();
    fireEvent.click(screen.getByRole("radio", { name: /Markieren \/ Entschärfen/ }));
    fireEvent.click(zelle());
    expect(zelle()).toHaveAccessibleName(/markiert$/);
    fireEvent.click(zelle());
    expect(screen.getByRole("dialog", { name: "Frage" })).toBeInTheDocument();
  });
});
