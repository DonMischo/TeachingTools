/** »Finde es!« für Adern und Nerven: Nerven gibt es erst, wenn genug davon beschriftet sind. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import AdernFinden from "@/components/anatomie/adern/Finden";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import type { Klasse } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });

const auswahl = (klasse: Klasse) => {
  render(<Einstellungen.Provider value={{ namen: "alltag", klasse }}><AdernFinden /></Einstellungen.Provider>);
  return within(screen.getByRole("group", { name: "Blutgefäße oder Nerven" })).getAllByRole("button").map(b => b.textContent);
};

describe("Adern und Nerven finden", () => {
  it("bietet in Klasse 6 nur Blutgefäße an und sagt, wann die Nerven dazukommen", () => {
    expect(auswahl(6)).toEqual(["Blutgefäße"]);
    expect(screen.getByText("Nerven kommen ab Klasse 8 dazu.")).toBeTruthy();
  });

  it("bietet ab Klasse 8 beides an", () => {
    expect(auswahl(8)).toEqual(["Blutgefäße", "Nerven"]);
    expect(screen.queryByText("Nerven kommen ab Klasse 8 dazu.")).toBeNull();
  });
});
