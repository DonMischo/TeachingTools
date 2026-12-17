import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DEMO_LISTE, demoBauen } from "@/lib/pixel/demos";
import { WieGehtDas } from "@/components/pixel/WieGehtDas";

describe("Demos", () => {
  it("jede Demo hat stimmige Bilder und nutzt alle ihre Schritte", () => {
    for (const { id } of DEMO_LISTE) {
      const d = demoBauen(id)!;
      expect(d, id).toBeTruthy();
      expect(d.bilder.length).toBeGreaterThan(4);
      for (const b of d.bilder) {
        expect(b.zelle.length).toBe(d.w * d.h);
        expect(b.ms).toBeGreaterThan(0);
        expect(b.schritt).toBeLessThan(d.schritte.length);
        expect(Math.max(...b.zelle)).toBeLessThanOrEqual(d.palette.length);
      }
      const benutzt = new Set(d.bilder.map(b => b.schritt));
      d.schritte.forEach((_, s) => expect(benutzt.has(s), `${id}: Schritt ${s + 1} kommt vor`).toBe(true));
      // es bewegt sich wirklich etwas
      expect(d.bilder.some(b => b.zelle.some((v, k) => v !== d.bilder[0].zelle[k]))).toBe(true);
    }
  });

  it("unbekannte Demo gibt null", () => { expect(demoBauen("gibtsnicht")).toBeNull(); });

  it("der Player zeigt die Schritte, springt auf Klick und wechselt die Demo", () => {
    render(<WieGehtDas start="auswahl" schliessen={() => {}} />);
    const aktiv = () => screen.getByRole("button", { current: "step" }).textContent ?? "";
    expect(aktiv()).toMatch(/Krone/);
    fireEvent.click(screen.getByRole("button", { name: /Öffne »Bewegung/ }));
    expect(aktiv()).toMatch(/Öffne »Bewegung/);
    fireEvent.click(screen.getByRole("tab", { name: /Gelenke: eine Figur/ }));
    expect(screen.getByRole("tab", { name: /Gelenke: eine Figur/ }).getAttribute("aria-selected")).toBe("true");
    expect(aktiv()).toMatch(/Zeichne die Figur/);
  });
});
