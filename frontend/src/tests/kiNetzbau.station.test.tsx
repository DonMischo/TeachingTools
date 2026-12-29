/** Die Station »Dein Netz«: üben, malen, Zeitlupe, Neustart — und was sie meldet. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NetzBauen } from "@/components/ki/netzbau/NetzBauen";
import { SimMelden } from "@/hooks/useSimStand";

const geloest = vi.fn();
const melden = { geloest, gespielt: vi.fn(), erkundet: vi.fn() };
const zeige = () => render(<SimMelden.Provider value={melden}><NetzBauen /></SimMelden.Provider>);

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); geloest.mockClear(); });

async function warte(takte: number, ms = 60) {
  for (let i = 0; i < takte; i++) await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}
/** Mit der Tastatur malen: das Kästchen in der Mitte. */
function male() {
  const feld = screen.getByRole("application");
  fireEvent.click(screen.getByText("🧽 Leeren"));
  fireEvent.keyDown(feld, { key: " " });
}

describe("Dein Netz", () => {
  it("übt, hakt den ersten Schritt ab und lässt sich anhalten", async () => {
    const { container } = zeige();
    fireEvent.click(screen.getByText("▶︎ Üben lassen"));
    await warte(25);
    expect(container.textContent).toMatch(/nach \d\d Durchgängen/);
    expect(screen.getAllByLabelText("geschafft").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("⏸ Anhalten"));
    const stand = container.textContent!.match(/nach (\d+) Durchgängen/)![1];
    await warte(5);
    expect(container.textContent!.match(/nach (\d+) Durchgängen/)![1]).toBe(stand);
  });

  it("hört auf, sobald die Station verdeckt ist", async () => {
    const { container } = zeige();
    fireEvent.click(screen.getByText("▶︎ Üben lassen"));
    container.setAttribute("hidden", "");
    await warte(5);
    expect(screen.getByText("▶︎ Üben lassen")).toBeTruthy();
  });

  it("merkt eigene Zeichnungen im Browser und stellt sie ins Übungsheft", () => {
    zeige();
    expect(screen.getByText("📓 Übungsheft: 72 Zeichnungen")).toBeTruthy();
    male();
    fireEvent.click(screen.getByText("froh", { selector: "button" }));
    expect(screen.getByText("📓 Übungsheft: 73 Zeichnungen")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("ki.netzbau.eigene")!)).toHaveLength(1);
    // Und in die Prüfung statt ins Übungsheft:
    male();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByText("froh", { selector: "button" }));
    expect(screen.getByText("📓 Übungsheft: 73 Zeichnungen")).toBeTruthy();
    cleanup();
    zeige();
    expect(screen.getByText("📓 Übungsheft: 73 Zeichnungen")).toBeTruthy();
  });

  it("überlebt kaputten Speicher", () => {
    localStorage.setItem("ki.netzbau.eigene", JSON.stringify([{ b: "1", m: 0 }, null, 3]));
    zeige();
    expect(screen.getByText("📓 Übungsheft: 72 Zeichnungen")).toBeTruthy();
  });

  it("führt in der Zeitlupe hin und zurück und stellt am Ende wirklich nach", () => {
    zeige();
    fireEvent.click(screen.getByText("🔍 Zeitlupe"));
    const titel: string[] = [];
    for (let i = 0; i < 7; i++) {
      titel.push(screen.getByText(/^🔍 /, { selector: "b" }).textContent!);
      if (i < 6) fireEvent.click(screen.getByText("Weiter ▸"));
    }
    expect(titel).toEqual(["🔍 Eingang", "🔍 Vorwärts in Schicht 1", "🔍 Vorwärts zur Antwort", "🔍 Vergleichen",
      "🔍 Rückwärts von der Antwort", "🔍 Rückwärts durch Schicht 1", "🔍 Nachstellen"]);
    expect(screen.getByText(/steigt von \d+ % auf \d+ %/)).toBeTruthy();
  });

  it("fängt mit neuem Bauplan von vorn an, mit anderen Daten nicht", async () => {
    const { container } = zeige();
    fireEvent.click(screen.getByText("▶︎ Üben lassen"));
    await warte(5);
    fireEvent.click(screen.getByText("⏸ Anhalten"));
    fireEvent.click(screen.getByText("Bo", { selector: "button" }));
    expect(container.textContent).toContain("Übungsheft: 48 Zeichnungen");
    expect(container.textContent).not.toContain("nach 0 Durchgängen");
    fireEvent.click(screen.getByText("+ Schicht"));
    expect(container.textContent).toContain("nach 0 Durchgängen");
    expect(screen.getByLabelText(/^Schicht 2, Neuron 4/)).toBeTruthy();
  });

  it("meldet einen geschafften Auftrag genau einmal und ohne Zeichnung", async () => {
    zeige();
    fireEvent.click(screen.getByText(/Zu klein/, { selector: "button" }));
    fireEvent.click(screen.getByText("schnell"));
    fireEvent.click(screen.getByText("▶︎ Üben lassen"));
    await warte(170);
    expect(geloest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Schicht 1: ein Neuron mehr"));
    fireEvent.click(screen.getByLabelText("Schicht 1: ein Neuron mehr"));
    fireEvent.click(screen.getByText("▶︎ Üben lassen"));
    await warte(130);
    expect(geloest).toHaveBeenCalledTimes(1);
    expect(geloest.mock.calls[0][0]).toBe("netz-klein");
    expect(geloest.mock.calls[0][2].length).toBeLessThan(120);
  });
});
