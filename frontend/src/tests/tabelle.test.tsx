// Lebende Tabelle: Fälle lösen, Chips und Kästchen, Kreis, Sperren, Welle und gemerkter Stand.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Tabelle from "@/components/tabelle/Tabelle";
import { spaltenBreiten } from "@/lib/tabelle/masse";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const zelle = (a: string) => document.querySelector<HTMLElement>(`[data-adresse="${a}"]`)!;
const tippe = (el: Element) => { fireEvent.pointerDown(el); fireEvent.pointerUp(el); };
const knopf = (name: string | RegExp) => screen.getByRole("button", { name });
const stand = () => JSON.parse(localStorage.getItem("hp_modul_tabelle") ?? "{}");

/** Zelle wählen und per Tastatur füllen. */
async function schreibe(user: ReturnType<typeof userEvent.setup>, a: string, text: string) {
  tippe(zelle(a));
  await user.keyboard(`${text}{Enter}`);
}

beforeEach(() => localStorage.clear());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("tabelle: Fälle", () => {
  it("Taschengeld nur mit der Tastatur lösen", async () => {
    const user = userEvent.setup();
    render(<Tabelle vorgabe={{ reiter: "faelle" }} />);
    act(() => zelle("B5").focus());
    await user.keyboard("=summe(b2:b4){Enter}");
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toBe(zelle("B10"));
    await user.keyboard("=summe(b7:b9){Enter}{ArrowDown}=b5-b10{Enter}");
    expect(zelle("B11").getAttribute("aria-label")).toBe("B11: 22,46 €, Formel =B5-B10");
    await user.click(knopf("Prüfen"));
    expect(screen.getByText(/Geschafft!/)).toBeInTheDocument();
    expect(stand().geschafft).toEqual(["taschengeld"]);
    expect(knopf(/Taschengeld ✔/)).toBeInTheDocument();
    await user.click(knopf("Zum nächsten Fall"));
    expect(screen.getByText(/verkauft Muffins/)).toBeInTheDocument();
  });

  it("getippte Ergebnisse gehen nicht durch", async () => {
    const user = userEvent.setup();
    render(<Tabelle vorgabe={{ reiter: "faelle" }} />);
    await schreibe(user, "B5", "47,25");
    await schreibe(user, "B10", "24,79");
    await schreibe(user, "B11", "22,46");
    await user.click(knopf("Prüfen"));
    expect(screen.queryByText(/Geschafft!/)).not.toBeInTheDocument();
    expect(screen.getByText(/fest getippte Zahl/)).toBeInTheDocument();
    expect(stand().geschafft).toEqual([]);
  });

  it("»Prüfen« übernimmt eine offene Formel und wartet auf eine unfertige", async () => {
    const user = userEvent.setup();
    render(<Tabelle vorgabe={{ reiter: "faelle" }} />);
    await schreibe(user, "B5", "=summe(b2:b4)");
    await schreibe(user, "B10", "=summe(b7:b9)");
    tippe(zelle("B11"));
    await user.keyboard("=b5-");
    await user.click(knopf("Prüfen"));
    expect(screen.getByRole("status")).toHaveTextContent("Hier fehlt noch ein Wert.");
    expect(screen.queryByText(/Geschafft!/)).not.toBeInTheDocument();
    await user.keyboard("b10");
    await user.click(knopf("Prüfen"));
    expect(zelle("B11").getAttribute("aria-label")).toBe("B11: 22,46 €, Formel =B5-B10");
    expect(screen.getByText(/Geschafft!/)).toBeInTheDocument();
  });

  it("halb getippt: die Erklärung nennt B4, »Zeig’s mir« ändert B4", async () => {
    const user = userEvent.setup();
    render(<Tabelle vorgabe={{ reiter: "faelle" }} />);
    await schreibe(user, "B5", "=b2+b3+4,75");
    await user.click(knopf("Prüfen"));
    expect(screen.getByText(/Ich habe B4 von 4,75/)).toBeInTheDocument();
    await user.click(knopf(/Zeig’s mir: B4 auf 2,25/));
    expect(zelle("B4").getAttribute("aria-label")).toBe("B4: 2,25 €");
    expect(screen.getByText(/Ich habe B4 von 4,75/)).toBeInTheDocument();
    await user.click(knopf("↺ Startzahlen"));
    expect(zelle("B4").getAttribute("aria-label")).toBe("B4: 4,75 €");
  });

  it("Klassenkasse mit Chips, Antippen, Anker und Füllen per Umschalt+Pfeil", async () => {
    const user = userEvent.setup();
    render(<Tabelle vorgabe={{ fall: "klassenkasse" }} />);
    await user.click(knopf("= Formel"));
    tippe(zelle("B3"));
    await user.click(knopf("mal"));
    tippe(zelle("B1"));
    await user.click(knopf("Anker"));
    expect(knopf("Zelle B1, fest verankert")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    await user.keyboard("{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{/Shift}{Enter}");
    expect(zelle("C4").getAttribute("aria-label")).toContain("Formel =B4*$B$1");
    expect(zelle("C6").getAttribute("aria-selected")).toBe("true");
    expect(stand().faelle.klassenkasse.C6).toBe("=B6*$B$1");
  });
});

describe("tabelle: Blatt", () => {
  it("füllt mit dem Kästchen: antippen, dann die letzte Zielzelle", () => {
    render(<Tabelle />);
    fireEvent.click(screen.getByRole("button", { name: /Einkauf/ }));
    tippe(zelle("D3"));
    tippe(knopf("Ausfüllkästchen"));
    expect(screen.getByRole("status")).toHaveTextContent("Tippe auf die letzte Zelle");
    tippe(zelle("D6"));
    expect(zelle("D6").getAttribute("aria-label")).toContain("Formel =B6*C6*(1-$B$1)");
    expect(zelle("D6").getAttribute("aria-selected")).toBe("true");
  });

  it("zeigt einen Kreis an und nimmt ihn mit Strg+Z zurück", async () => {
    const user = userEvent.setup();
    render(<Tabelle />);
    await user.click(knopf(/Leeres Blatt/));
    await schreibe(user, "A1", "=b1");
    await schreibe(user, "B1", "=a1");
    expect(screen.getByRole("alert")).toHaveTextContent("A1 → B1 → A1");
    expect(zelle("A1")).toHaveTextContent("#KREIS!");
    expect(zelle("B1")).toHaveTextContent("#KREIS!");
    await user.keyboard("{Control>}z{/Control}");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lässt Beschriftungen nicht ändern", async () => {
    const user = userEvent.setup();
    render(<Tabelle />);
    tippe(zelle("A2"));
    await user.keyboard("5{Enter}=1{Delete}");
    expect(zelle("A2").getAttribute("aria-label")).toBe("A2: Montag, Beschriftung");
    expect(screen.getByRole("status")).toHaveTextContent("Das ist eine Beschriftung.");
  });

  it("nennt bei halber Formel den Grund und lässt den Editor offen; Esc verwirft", async () => {
    const user = userEvent.setup();
    render(<Tabelle />);
    await schreibe(user, "D2", "=1+");
    expect(screen.getByRole("status")).toHaveTextContent("Hier fehlt noch ein Wert.");
    expect(knopf("✔ Übernehmen")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "✔ Übernehmen" })).not.toBeInTheDocument();
    expect(zelle("D2").getAttribute("aria-label")).toBe("D2: leer");
  });

  it("ein Rechenzeichen im Zahlmodus wird erklärt, eine angefangene Zahl beim Antippen übernommen", async () => {
    const user = userEvent.setup();
    render(<Tabelle />);
    tippe(zelle("C2"));
    await user.keyboard("12+");
    expect(screen.getByRole("status")).toHaveTextContent("Eine Rechnung beginnt mit =.");
    tippe(zelle("C3"));
    expect(zelle("C2").getAttribute("aria-label")).toBe("C2: 12");
    expect(screen.getByRole("status")).toHaveTextContent("Aus C2 liest keine Formel.");
  });

  it("schließt offene Klammern beim Übernehmen selbst", async () => {
    const user = userEvent.setup();
    render(<Tabelle />);
    await schreibe(user, "D2", "=summe(b2:b3");
    expect(zelle("D2").getAttribute("aria-label")).toBe("D2: 215, Formel =SUMME(B2:B3)");
  });

  it("zeigt in der bearbeiteten Zelle, was getippt wird; Doppelklick bearbeitet", async () => {
    const user = userEvent.setup();
    render(<Tabelle />);
    tippe(zelle("D2"));
    await user.keyboard("=1+su");
    expect(zelle("D2")).toHaveTextContent("=1+SU");
    await user.keyboard("{Escape}");
    await user.dblClick(zelle("B9"));
    expect(zelle("B9")).toHaveTextContent("=SUMME(B2:B8)");
    expect(knopf("✔ Übernehmen")).toBeInTheDocument();
  });

  it("wählt beim abgebrochenen Antippen (Wischen) nichts aus", () => {
    render(<Tabelle />);
    fireEvent.pointerDown(zelle("C3"));
    fireEvent.pointerCancel(zelle("C3"));
    fireEvent.pointerUp(zelle("C3"));
    expect(zelle("C3").getAttribute("aria-selected")).toBe("false");
    expect(zelle("B9").getAttribute("aria-selected")).toBe("true");
  });

  it("die Welle läuft Stufe für Stufe durchs Blatt", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.useFakeTimers();
    render(<Tabelle />);
    tippe(zelle("B2"));
    for (const key of ["2", "1", "5", "Enter"]) fireEvent.keyDown(zelle("B2"), { key });
    expect(zelle("B12")).toHaveTextContent("640");
    for (let i = 0; i < 3; i++) act(() => { vi.advanceTimersByTime(500); });
    expect(zelle("B12")).toHaveTextContent("720");
    expect(screen.getByRole("status")).toHaveTextContent("🌊 B2 → B9, B10 → B11 → B12");
  });
});

describe("tabelle: Vorgabe und Stand", () => {
  it("eine Vorgabe zeigt nur ihren Fall bzw. keine Reiter", () => {
    const { unmount } = render(<Tabelle vorgabe={{ fall: "klassenkasse" }} />);
    expect(screen.getByText(/verkauft Muffins/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Taschengeld|Tabellenblatt/ })).not.toBeInTheDocument();
    unmount();
    render(<Tabelle vorgabe={{ reiter: "blatt" }} />);
    expect(screen.queryByRole("button", { name: /Fälle/ })).not.toBeInTheDocument();
    expect(screen.getByRole("grid")).toBeInTheDocument();
  });

  it.each(["{}", '{"vorlage":"gibtsnicht","blaetter":{"handyzeit":5},"faelle":null,"geschafft":"x"}'])(
    "ein fremder gemerkter Stand stürzt nicht ab: %s", gemerkt => {
      localStorage.setItem("hp_modul_tabelle", gemerkt);
      render(<Tabelle />);
      expect(zelle("A2")).toHaveTextContent("Montag");
    });
});

describe("tabelle: Maße", () => {
  it("Spaltenbreiten bleiben in ihren Grenzen", () => {
    expect(spaltenBreiten(200, 4)).toEqual([112, 60, 60, 60]);
    expect(spaltenBreiten(2000, 4)).toEqual([220, 130, 130, 130]);
    const summe = spaltenBreiten(452, 4).reduce((a, b) => a + b, 0);
    expect(summe).toBeLessThanOrEqual(452);
    expect(summe).toBeGreaterThan(440);
  });
});
