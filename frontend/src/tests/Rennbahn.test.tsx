/**
 * Die mitspielende Lehrkraft steht auf ihrer eigenen Rennbahn — ohne Platz.
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Rennbahn, type Laeufer } from "@/components/tippen/Rennbahn";

const kind: Laeufer = { id: 1, name: "Bo", pos: 10, anschlaege: 10, fehler: 0, dauer_ms: 9000, wertung: 66 };
const lehrkraft: Laeufer = { ...kind, id: 2, name: "Frau Probe", wertung: null, lehrkraft: true };

describe.each([false, true])("Rennbahn (punkte=%s)", punkte => {
  it("gibt der Lehrkraft keine Platznummer", () => {
    render(<Rennbahn laeufer={[kind, lehrkraft]} laenge={10} punkte={punkte} ich={2} />);
    expect(screen.getByText("Frau Probe")).toBeInTheDocument();
    expect(screen.getByText("1.")).toBeInTheDocument();
    expect(screen.queryByText("2.")).not.toBeInTheDocument();
  });
});
