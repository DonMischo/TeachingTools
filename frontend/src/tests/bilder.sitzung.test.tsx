/** Digitale Bilder meldet Aufgaben aus allen Blättern an die Sitzung (Werkzeug-Slug »bildformate«). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "BILD1", token: null }) }));

import DigitaleBilder from "@/components/bilder/DigitaleBilder";
import { bilderAnsicht } from "@/lib/bilder/sitzung";
import { AUFGABEN } from "@/lib/bilder/codieren";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Digitale Bilder in der Sitzung", () => {
  it("eigenes PBM-Bild zählt als Aufgabe und steht im Verlauf", () => {
    render(<DigitaleBilder start="pixel" />);
    fireEvent.change(screen.getByLabelText("Bilddatei als Text"), { target: { value: "P1\n2 2\n1 0\n0 1\n" } });
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "BILD1", token: null });
    expect(aktuell).toBe("Pixel & Bits");
    const a = bilderAnsicht();
    expect(a.geschafft!(daten, "netpbm-P1")).toBe(true);
    expect(a.geschafft!(daten, "netpbm-P2")).toBe(false);
    expect(a.log!(daten).at(-1)).toMatchObject({ text: "PBM: eigenes Bild 2 × 2 ✓", ok: true });
  });

  it("Bits → Bild: richtig gemaltes Herz wird gemeldet", () => {
    render(<DigitaleBilder />);
    fireEvent.click(screen.getByRole("button", { name: /Codieren/ }));
    const herz = AUFGABEN[0].pixel;
    herz.forEach((p, i) => { if (p) fireEvent.pointerDown(screen.getByRole("button", { name: `Pixel ${i + 1}: weiß` })); });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    expect(screen.getByText(/das Bild heißt/)).toBeTruthy();
    const [, daten, aktuell] = letzte();
    expect(aktuell).toBe("Codieren");
    expect(bilderAnsicht().geschafft!(daten, "decodieren")).toBe(true);
  });
});
