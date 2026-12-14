import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Spielalgorithmen from "@/components/spielalgo/Spielalgorithmen";

describe("Spielalgorithmen", () => {
  it("zeigt jeden Reiter mit Steuerung und Erklärung", async () => {
    render(<Spielalgorithmen />);
    const reiter = screen.getAllByRole("tab");
    expect(reiter).toHaveLength(10);
    for (const tab of reiter) {
      await act(async () => { fireEvent.click(tab); });
      if (tab.textContent?.includes("Mehr")) {
        expect(screen.getByText("Regel-Labor")).toBeTruthy();
        continue;
      }
      expect(document.querySelector("[data-steuerung]") ?? document.querySelector("[data-wegsuche]") ?? document.querySelector("[data-spiel]")).toBeTruthy();
      expect(document.querySelector("section.card h3")?.textContent).toBeTruthy();
      // »Genauer hinschauen« mit Code und Stellschrauben
      expect(document.querySelector("[data-vertiefung] [data-code]")?.textContent?.length).toBeGreaterThan(100);
      expect(document.querySelector("[data-vertiefung] [data-stellschrauben]")).toBeTruthy();
    }
  });

  it("Growing Tree erscheint als fünfte Spalte und reagiert auf den Regler", async () => {
    render(<Spielalgorithmen vorgabe={{ reiter: "labyrinth" }} />);
    await act(async () => { fireEvent.click(screen.getByText("⏩ bis zum Ende")); });
    const kopf = () => [...document.querySelectorAll("[data-vergleich] thead th")].map(t => t.textContent);
    expect(kopf()).toContain("Eigen");
    const sack = () => document.querySelectorAll("[data-vergleich] tbody tr")[0].lastElementChild!.textContent;
    const vorher = sack();
    const regler = document.querySelector("[data-stellschrauben] input[type=range]") as HTMLInputElement;
    await act(async () => { fireEvent.change(regler, { target: { value: "0" } }); });
    await act(async () => { fireEvent.click(screen.getByText("⏩ bis zum Ende")); });
    expect(Number(sack())).toBeGreaterThan(Number(vorher)); // »wie Prim« hat mehr Sackgassen
  });

  it("»bis zum Ende« fertigt den Ablauf-Graphen und prüft ihn", async () => {
    render(<Spielalgorithmen vorgabe={{ reiter: "zyklus" }} />);
    expect(screen.queryAllByRole("tab")).toHaveLength(0); // fester Reiter
    await act(async () => { fireEvent.click(screen.getByText("⏩ bis zum Ende")); });
    expect(document.querySelector("[data-pruefung]")?.textContent).toMatch(/lösbar – nur mit Schlüssel/);
    expect(document.querySelectorAll("[data-graph] circle").length).toBeGreaterThan(5);
  });

  it("Parallax: Szenen wechseln, Ebenen ein- und ausblenden, Scratch-Skripte", async () => {
    render(<Spielalgorithmen vorgabe={{ reiter: "parallax" }} />);
    const zeilen = () => [...document.querySelectorAll("[data-ebenen] tbody tr")].map(z => z.textContent);
    expect(zeilen().some(z => z?.includes("Dorf und Straße"))).toBe(true);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Weltall/ })); });
    expect(zeilen().some(z => z?.includes("Planet"))).toBe(true);
    const haken = document.querySelector("[data-ebenen] input[type=checkbox]") as HTMLInputElement;
    await act(async () => { fireEvent.click(haken); });
    expect(haken.checked).toBe(false);
    await act(async () => { fireEvent.change(screen.getByLabelText(/Faktor-Regel/), { target: { value: "gleich" } }); });
    expect(zeilen().every(z => z?.includes("1,00"))).toBe(true);
    // Scratch: Figuren umschalten, Skripte erscheinen
    expect(document.querySelector("[data-scratch]")?.textContent).toMatch(/scrollX/);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /^\S+ Ebene$/ })); });
    expect(document.querySelector("[data-scratch]")?.textContent).toMatch(/Wenn ich als Klon entstehe/);
  });

  it("Springen: Vorlage schaltet die Hilfen, Scratch-Download baut ein .sb3", async () => {
    const urls: Blob[] = [];
    const alt = URL.createObjectURL;
    URL.createObjectURL = ((b: Blob) => { urls.push(b); return "blob:x"; }) as typeof URL.createObjectURL;
    try {
      render(<Spielalgorithmen vorgabe={{ reiter: "sprung" }} />);
      const coyote = screen.getByRole("checkbox", { name: /Coyote-Zeit/ }) as HTMLInputElement;
      expect(coyote.checked).toBe(true);
      await act(async () => { fireEvent.change(screen.getByLabelText("Physik"), { target: { value: "frueher" } }); });
      expect(coyote.checked).toBe(false);
      expect(document.querySelector("[data-sprungkurve] figcaption")?.textContent).toMatch(/Taste gehalten/);
      await act(async () => { fireEvent.click(screen.getByRole("button", { name: "modern" })); });
      expect(document.querySelector("[data-scratch]")?.textContent).toMatch(/puffer/);
      await act(async () => { fireEvent.click(document.querySelector("[data-scratch-laden]")!); });
      expect(urls).toHaveLength(1);
      expect(urls[0].size).toBeGreaterThan(3000);
    } finally {
      URL.createObjectURL = alt;
    }
  });

  it("BSP: Baum wächst bis zum Ende", async () => {
    render(<Spielalgorithmen vorgabe={{ reiter: "bsp" }} />);
    await act(async () => { fireEvent.click(screen.getByText("⏩ bis zum Ende")); });
    expect(document.querySelector("[data-notiz]")?.textContent).toMatch(/Gang zwischen/);
    expect(document.querySelectorAll("svg[aria-label='BSP-Baum'] circle").length).toBeGreaterThan(8);
  });
});
