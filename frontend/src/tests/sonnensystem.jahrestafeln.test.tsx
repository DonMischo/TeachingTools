import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Finsternisblick } from "@/components/sonnensystem/himmel/Finsternisblick";
import { Jahresband, naechsteUeberErfurt } from "@/components/sonnensystem/himmel/Jahresband";
import { Sonnenlauf } from "@/components/sonnensystem/himmel/Sonnenlauf";
import { Tagesdiagramm } from "@/components/sonnensystem/himmel/Tagesdiagramm";
import { Lichtbuendel } from "@/components/sonnensystem/himmel/Lichtbuendel";
import { Sonnenpost } from "@/components/sonnensystem/himmel/Sonnenpost";

afterEach(() => vi.restoreAllMocks());

describe("Finsternisblick", () => {
  it.each([
    [{ mond: 0, knoten: 0, neigung: 5.1, fern: 0 }, "Totale Sonnenfinsternis"],
    [{ mond: 0, knoten: 0, neigung: 5.1, fern: 1 }, "Ringförmige Sonnenfinsternis"],
    [{ mond: 0, knoten: 90, neigung: 5.1, fern: 0.3 }, "Neumond, keine Finsternis: der Schatten geht unter der Erde vorbei"],
    [{ mond: 180, knoten: 0, neigung: 5.1, fern: 0.3 }, "Totale Mondfinsternis"],
  ])("%o → %s", (regie, titel) => {
    const { container } = render(<Finsternisblick regie={regie} />);
    expect(screen.getByRole("status")).toHaveTextContent(titel);
    expect(container.innerHTML).not.toContain("NaN");
  });
});

describe("Jahresband", () => {
  it("zeigt die Sonnenfinsternis vom 2. August 2027, in Erfurt partiell", () => {
    render(<Jahresband />);
    fireEvent.click(screen.getByRole("button", { name: /Neumond am 2\. August 2027, totale Sonnenfinsternis/ }));
    expect(screen.getByText(/totale Sonnenfinsternis\. in Erfurt: \d+ % der Sonne bedeckt/)).toBeInTheDocument();
  });

  it("findet fünf Finsternisse über Erfurt", () => {
    for (const jahr of [2027, 2030, 2035]) expect(naechsteUeberErfurt(jahr)).toHaveLength(5);
  });
});

it("Sonnenlauf: in Tromsø geht die Sonne im Juni nicht unter", () => {
  render(<Sonnenlauf breite={69.65} dekl={23.44} stunde={0} name="Tromsø" />);
  expect(screen.getByText("Die Sonne geht heute nicht unter.")).toBeInTheDocument();
});

it("Tagesdiagramm: Pfeiltaste stellt den Tag weiter", () => {
  const onTag = vi.fn();
  render(<Tagesdiagramm breite={51} neigung={23.44} tag={100} onTag={onTag} name="Erfurt" />);
  fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowRight" });
  expect(onTag).toHaveBeenCalledWith(101);
});

it("Lichtbuendel: bei 30° verteilt sich das Licht auf 2 m²", () => {
  render(<Lichtbuendel hoehe={30} />);
  expect(screen.getByText(/verteilt sich auf 2 m² Boden/)).toBeInTheDocument();
});

it("Sonnenpost: die richtige Breite löst Stufe 1", () => {
  // Karte: 52° Nord, Tag 136
  vi.spyOn(Math, "random").mockReturnValueOnce(0.9).mockReturnValueOnce(0.37);
  const onGeloest = vi.fn();
  render(<Sonnenpost geloest={[]} onGeloest={onGeloest} />);
  fireEvent.click(screen.getByRole("button", { name: "Antwort abschicken" }));
  expect(onGeloest).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("slider", { name: "Geografische Breite" }), { target: { value: "52" } });
  fireEvent.click(screen.getByRole("button", { name: "Antwort abschicken" }));
  expect(onGeloest).toHaveBeenCalledWith("post-1");
});
