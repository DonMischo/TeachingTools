/** »Der Berg« zum Anfassen (ohne WebGL, also mit dem Diagramm): Blätter, Lesen, Echte Zahlen, Lexi */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "fs";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAUSCH } from "@/components/berg/Wettrennen";
import { RENNEN } from "@/lib/berg/faelle";
import Berg, { BLAETTER } from "@/components/berg/Berg";
import { AUFGABEN } from "@/lib/berg/sitzung";
import { pruefeLexi } from "@/lib/lexi/rundgang";

beforeEach(() => { localStorage.clear(); vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 }))); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const druck = (n: RegExp | string) => fireEvent.click(screen.getByRole("button", { name: n }));

describe("Der Berg", () => {
  it("öffnet jedes Blatt; die Vorgabe der Station legt eines fest", async () => {
    render(<Berg />); await screen.findByRole("slider", { name: "Temperatur" }, { timeout: 8000 });
    druck("🔥 Zünden"); await screen.findByRole("button", { name: "🔥 Streichholz" }); druck("🏁 Wettrennen"); await screen.findByRole("button", { name: /Ich tippe auf »wärmer«/ });
    druck("📐 Diagramm lesen"); await screen.findByLabelText("Antwort in Kilojoule pro Mol"); druck("🔢 Echte Zahlen"); await screen.findByText(/Wasserstoffperoxid zerfällt/); cleanup();
    render(<Berg vorgabe={{ reiter: "lesen" }} />); await screen.findByLabelText("Antwort in Kilojoule pro Mol"); expect(screen.queryByRole("button", { name: "🔥 Zünden" })).toBeNull();
  }, 30000);
  it("Diagramm lesen: erklärt den Fehler, nimmt die richtige Zahl an und merkt sie sich", async () => {
    render(<Berg vorgabe={{ reiter: "lesen" }} />); const feld = await screen.findByLabelText("Antwort in Kilojoule pro Mol");
    fireEvent.change(feld, { target: { value: "140" } }); druck("Prüfen"); expect(screen.getByRole("button", { name: "Prüfen" })).toBeTruthy();
    fireEvent.change(feld, { target: { value: "80" } }); druck("Prüfen"); expect(screen.getByText(/Stimmt: 80 kJ\/mol/)).toBeTruthy();
    druck("Nächstes Diagramm"); expect((feld as HTMLInputElement).value).toBe(""); await act(async () => { await new Promise(r => setTimeout(r, 1200)); });
    expect(Array.from({ length: localStorage.length }, (_, i) => localStorage.getItem(localStorage.key(i)!)).join()).toContain("lesen");
  }, 15000);
  it("Wettrennen: der Sieger steht mal links, mal rechts", () => { expect(TAUSCH).toHaveLength(RENNEN.length); expect(new Set(TAUSCH).size).toBe(2); });
  it("Fragen: falsch lässt neu versuchen, richtig erklärt", async () => {
    render(<Berg vorgabe={{ reiter: "zahlen" }} />); fireEvent.click(await screen.findByText("um ein Viertel schneller")); expect(screen.getByText(/Weit gefehlt/)).toBeTruthy();
    fireEvent.click(screen.getByText("etwa 2000-mal so schnell")); expect(screen.getByText(/Energiereiche Teilchen sind sehr selten/)).toBeTruthy();
  });
  it("Lexi: Orte und Ereignisse gibt es wirklich", () => {
    const { datei, fehler } = pruefeLexi(JSON.parse(readFileSync(join(process.cwd(), "src/module/berg/lexi.json"), "utf8"))); expect(fehler).toEqual([]);
    const orte = BLAETTER.map(b => b.id as string), da = [...AUFGABEN.map(a => `geloest:${a.id}`), "erkundet:peroxid"]; expect(datei.rundgaenge.flatMap(r => r.ort ?? [])).toEqual(orte);
    for (const r of datei.rundgaenge) { if (r.ort) expect(orte).toContain(r.ort); for (const s of r.schritte) if (s.bei) expect(da).toContain(s.bei); }
  });
});
