import { describe, expect, it, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { KARTEN } from "@/lib/bestiarium/daten";
import KartenZiehen from "@/components/bestiarium/KartenZiehen";

const ids = KARTEN.slice(0, 3).map(k => k.id);

function Probe({ onFertig, onLos = () => {}, onGelandet = () => {} }: { onFertig(): void; onLos?(id: string): void; onGelandet?(id: string): void }) {
  const brett = useRef<HTMLDivElement>(null);
  return (
    <div ref={brett}>
      <div data-brett style={{ height: 300 }} />
      <span data-stapel="0">📚</span>
      {ids.map(id => <button key={id} data-hand={id}>{id}</button>)}
      <KartenZiehen karten={ids} brett={brett} sprache="de" gesicht={id => <span>{id}</span>} onLos={onLos} onGelandet={onGelandet} onFertig={onFertig} />
    </div>
  );
}

describe("KartenZiehen: überspringbar", () => {
  afterEach(() => { vi.restoreAllMocks(); Reflect.deleteProperty(window, "matchMedia"); });

  it("der Knopf überspringt den Rest, genau einmal", () => {
    const fertig = vi.fn();
    render(<Probe onFertig={fertig} />);
    expect(screen.getByRole("status").textContent).toMatch(/3 Karten nach/);
    const knopf = screen.getByRole("button", { name: /Überspringen/ });
    fireEvent.click(knopf);
    fireEvent.click(knopf);
    expect(fertig).toHaveBeenCalledTimes(1);
  });

  it("Esc überspringt", () => {
    const fertig = vi.fn();
    render(<Probe onFertig={fertig} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(fertig).toHaveBeenCalledTimes(1);
  });

  it("bei »weniger Bewegung« entfällt die Szene", () => {
    Object.defineProperty(window, "matchMedia", { configurable: true, value: (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }) });
    const fertig = vi.fn();
    render(<Probe onFertig={fertig} />);
    expect(fertig).toHaveBeenCalledTimes(1);
  });

  it("ohne Eingriff verlassen alle Karten den Stapel, landen und die Szene endet von selbst", async () => {
    let jetzt = 0;
    const warte: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockImplementation(() => jetzt);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(cb => { warte.push(cb); return warte.length; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const fertig = vi.fn(), los = vi.fn(), da = vi.fn();
    render(<Probe onFertig={fertig} onLos={los} onGelandet={da} />);
    await act(async () => {
      for (let i = 0; i < 900 && !fertig.mock.calls.length; i++) { jetzt += 1000 / 60; warte.splice(0).forEach(cb => cb(jetzt)); }
    });
    expect(los.mock.calls.map(c => c[0])).toEqual(ids);
    expect(da.mock.calls.map(c => c[0])).toEqual(ids);
    expect(fertig).toHaveBeenCalledTimes(1);
    expect(jetzt / 1000).toBeLessThan(8);
  });
});
