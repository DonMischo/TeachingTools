// Markieren »Schreiben«: abtippen heißt tippen — Vorlage nicht kopierbar, Feld ohne Einfügen.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Schreiben from "@/components/markieren/Schreiben";
import { SCHREIB_LEKTIONEN } from "@/lib/markieren/schreiben";

const SOLL = SCHREIB_LEKTIONEN[0].saetze[0];

function aufbauen() {
  render(<Schreiben stand={null} aendern={vi.fn()} />);
  return { vorlage: screen.getByTestId("schreib-vorlage"), feld: screen.getByLabelText("Eingabe") as HTMLTextAreaElement };
}

describe("Schreiben: kein Abschreiben per Kopieren", () => {
  it("die Vorlage lässt sich nicht markieren, kopieren oder ziehen", () => {
    const { vorlage } = aufbauen();
    expect(vorlage.className).toContain("select-none");
    expect(fireEvent.copy(vorlage)).toBe(false);
    expect(fireEvent.cut(vorlage)).toBe(false);
    expect(fireEvent.contextMenu(vorlage)).toBe(false);
    expect(fireEvent.dragStart(vorlage)).toBe(false);
  });

  it("Einfügen und Hineinziehen wirken nicht und sagen, warum", () => {
    const { feld } = aufbauen();
    expect(fireEvent.paste(feld, { clipboardData: { getData: () => SOLL } })).toBe(false);
    expect(fireEvent.drop(feld)).toBe(false);
    expect(feld.value).toBe("");
    expect(screen.getByText("Einfügen gilt hier nicht — selbst tippen!")).toBeTruthy();
  });

  it("Tippen geht weiter wie gewohnt, der Hinweis verschwindet", () => {
    const { feld } = aufbauen();
    fireEvent.paste(feld);
    fireEvent.change(feld, { target: { value: SOLL[0] } });
    expect(feld.value).toBe(SOLL[0]);
    expect(screen.queryByText("Einfügen gilt hier nicht — selbst tippen!")).toBeNull();
  });
});
