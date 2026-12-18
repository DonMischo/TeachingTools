/** Gleichungswaage: eine beantwortete Aufgabe im Rechnen-Modus wird an die Sitzung gemeldet. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Gleichungswaage from "@/components/waage/Gleichungswaage";
import { gleichungswaageAnsicht } from "@/lib/gleichungswaage/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Gleichungswaage in der Sitzung", () => {
  it("meldet das gewählte Vergleichszeichen mit Ergebnis", () => {
    render(<Gleichungswaage />);
    fireEvent.click(screen.getByRole("button", { name: /Rechnen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Welches Zeichen/ }));
    fireEvent.click(screen.getByRole("button", { name: "=" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben["rechnen-zeichen"].versuche).toBe(1);
    const e = daten.log.at(-1);
    expect(e.text).toMatch(/^\d+ [+−·:] \d+ = \d+ (✓|✗ \(richtig: [<>]\))$/);
    expect(e.ok).toBe(e.text.endsWith("✓"));
    expect(aktuell).toBe("🍎 Rechnen");
    expect(gleichungswaageAnsicht().geschafft!(daten, "rechnen-zeichen")).toBe(e.ok);
  });

  it("Chemie: eine schon ausgeglichene Vorgabe gilt erst als gelöst, wenn man selbst etwas verstellt hat", () => {
    const chemie = () => melden.mock.calls.filter(c => c[1]).at(-1)?.[1].aufgaben?.chemie;
    render(<Gleichungswaage start={{ modus: "chemie", reaktion: "H2 + O2 -> H2O" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Kalk brennen" }));
    expect(chemie()).toBeUndefined();
    fireEvent.click(screen.getAllByRole("button", { name: /Faktor.*größer/ })[0]);
    expect(chemie()).toBeUndefined();
    fireEvent.click(screen.getAllByRole("button", { name: /Faktor.*kleiner/ })[0]);
    expect(chemie()).toBeDefined();
  });
});
