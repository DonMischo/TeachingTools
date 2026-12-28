/** Die Tafeln rund um den Mond: Horizont, Karte, Vergleich, Zimmer und Protokoll. */
import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Himmelsblick } from "@/components/sonnensystem/himmel/Himmelsblick";
import { Mondkarte } from "@/components/sonnensystem/himmel/Mondkarte";
import { Vergleich } from "@/components/sonnensystem/himmel/Vergleich";
import { Zimmer } from "@/components/sonnensystem/himmel/Zimmer";
import { mondprotokoll } from "@/components/sonnensystem/himmel/mondprotokollPdf";
import { ERFURT } from "@/lib/sonnensystem/himmel";
import { MONDZIELE, aufDerScheibe } from "@/lib/sonnensystem/mondkunde";

afterEach(() => vi.unstubAllGlobals());

describe("Himmelsblick", () => {
  it("zeigt den Mond und springt einen Tag weiter", () => {
    const onJd = vi.fn(), jd = 2_461_400.25;
    render(<Himmelsblick jd={jd} onJd={onJd} ort={ERFURT} />);
    expect(screen.getByText("Mondaufgang")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ 1 Tag" }));
    expect(onJd.mock.calls[0][0]).toBeCloseTo(jd + 1, 1);
  });
});

describe("Mondkarte", () => {
  it("meldet fünf gefundene Ziele genau einmal", () => {
    const onGeloest = vi.fn();
    render(<Mondkarte geloest={[]} onGeloest={onGeloest} />);
    fireEvent.click(screen.getByRole("button", { name: "Suchen" }));
    const karte = screen.getByRole("group", { name: "Karte des Mondes" });
    karte.getBoundingClientRect = () => ({ left: 0, top: 0, width: 216, height: 216 }) as DOMRect;

    fireEvent.click(karte, { clientX: 40, clientY: 108 });
    expect(screen.getByRole("status")).toHaveTextContent("zu weit links");

    for (const id of ["tycho", "ruhe", "kopernikus", "krisen", "apollo11"]) {
      const z = MONDZIELE.find(m => m.id === id)!, p = aufDerScheibe(z.breite, z.laenge);
      fireEvent.click(karte, { clientX: 108 + p.x * 100, clientY: 108 - p.y * 100 });
    }
    fireEvent.click(karte, { clientX: 108, clientY: 108 });
    expect(onGeloest).toHaveBeenCalledTimes(1);
    expect(onGeloest).toHaveBeenCalledWith("mond-karte");
  });
});

describe("Vergleich", () => {
  it("rechnet die Gewichtskraft für 55 kg", () => {
    render(<Vergleich />);
    expect(screen.getByText("540 N")).toBeInTheDocument();
    expect(screen.getByText("89 N")).toBeInTheDocument();
  });
});

describe("Zimmer", () => {
  it("lässt sich ohne https von Hand drehen", () => {
    vi.stubGlobal("isSecureContext", false);
    render(<Zimmer />);
    fireEvent.click(screen.getByRole("button", { name: /Mein Mond/ }));
    expect(screen.getByText(/Der Lagesensor geht hier nicht/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Rücken zur Lampe" }));
    expect(screen.getByRole("status")).toHaveTextContent("Vollmond");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("mondprotokoll", () => {
  it.each(["bogen", "vergleich"] as const)("passt als %s auf eine Seite", async art => {
    const doc = await mondprotokoll(new Date(2026, 11, 24), art);
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
