/** Blätter von »Sternenleben«: Bedienung, Daten und Bilder passen zusammen */
import { existsSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Sterne, { BLAETTER } from "@/components/sterne/Sterne";
import { reihe } from "@/components/sterne/Groessen";
import { HAUFEN, knick, stand } from "@/components/sterne/Haufen";
import { ansichtVon, PHASEN } from "@/lib/sterne/ablauf";
import { FUNDE } from "@/lib/sterne/forschung";
import { BEREICHE, GALERIE, nachweisFuer, WEGE } from "@/lib/sterne/galerie";
import { dichte, KOERPER } from "@/lib/sterne/koerper";
import { inPhase, leben } from "@/lib/sterne/modell";
import lexi from "@/module/sterne/lexi.json";

const geloest = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useSimStand", async o => ({ ...(await o<typeof import("@/hooks/useSimStand")>()), useStandMelden: () => ({ melden: { geloest, erkundet: vi.fn(), gespielt: vi.fn() } }) }));
beforeEach(() => { geloest.mockClear(); localStorage.clear(); });
const druck = (n: RegExp | string) => fireEvent.click(screen.getByRole("button", { name: n }));

describe("Daten", () => {
  it("jedes Bild ist da und nennt Urheber und Lizenz", () => {
    expect(GALERIE).toHaveLength(38); for (const b of GALERIE) { const n = nachweisFuer(b.id)!; expect(n, b.id).toBeTruthy(); expect(existsSync(path.resolve("public" + n.datei)), n.datei).toBe(true); expect(n.urheber.length).toBeGreaterThan(2); expect(n.seite).toMatch(/^https:/); expect(BEREICHE.some(x => x.id === b.bereich)).toBe(true); }
    for (const id of [...WEGE.flatMap(w => w.stufen.flatMap(s => [...s[1]])), ...FUNDE.map(f => f.bild)]) expect(GALERIE.some(b => b.id === id), id).toBe(true);
  });
  it("Körper sind nach Größe geordnet, Überriesen dünner als Luft", () => { const R = KOERPER.map(k => k.R); expect([...R].sort((a, b) => a - b)).toEqual(R); expect(dichte(KOERPER.find(k => k.id === "beteigeuze")!)).toBeLessThan(1.2); });
  it("im Größenvergleich überlappt nichts, die Sonne ist immer dabei", () => { for (const nah of [false, true]) KOERPER.forEach((_, i) => { const l = reihe(i, nah).koerper; expect(l.some(k => k.id === "sonne")).toBe(true); for (const a of l) for (const b of l) if (a !== b) expect(Math.abs(a.x - b.x), `${a.name} ${b.name}`).toBeGreaterThan(a.R + b.R); }); });
  it("jeder Lebensabschnitt gibt ein gültiges Bild", () => { for (const m of [.1, .2, .4, 1, 3, 7.9, 8, 15, 22, 30, 45, 60]) for (const p of leben(m)) for (const a of [0, .05, .3, .7, 1]) { const b = ansichtVon(m, p, a); expect(PHASEN[p.id]).toBeTruthy(); expect(b.blick, `${m} ${p.id} ${a}`).toBeGreaterThan(0); expect(Number.isFinite(b.blick + b.mitte)).toBe(true); for (const k of b.koerper) expect(Number.isFinite(k.R + k.T + k.x) && k.R > 0, `${m} ${p.id} ${a} ${k.id}`).toBe(true); } });
  it("Haufen: der Knick wandert mit dem Alter zu leichteren Sternen", () => { expect(knick(10000)).toBeCloseTo(1, 1); const k = HAUFEN.map(h => knick(h.alter)); expect(k[0]).toBeGreaterThan(k[1]); expect(k[1]).toBeGreaterThan(k[2]); const t = (a: number) => stand(a).filter(q => q.z.phase.id === "haupt").length; expect(t(10)).toBeGreaterThan(t(1000)); expect(t(1)).toBeGreaterThan(280); });
  it("jeder Rundgang gehört zu einem Blatt", () => { for (const b of BLAETTER) expect(lexi.rundgaenge.some(r => r.ort === b.id), b.id).toBe(true); });
  it("Hauptreihe: erst am Ende hell", () => { const p = leben(1)[1]; expect(inPhase(p, .5).L).toBeLessThan(1.2); });
});
describe("Blätter", () => {
  it("alle sieben öffnen sich", async () => { render(<Sterne />); for (const [n, w] of [["📏 Größenvergleich", /Schätz mal/], ["🌈 Farbe und Temperatur", /Heiz einen Stern/], ["⏳ Sternhaufen", /Wie alt ist dieser Haufen/], ["☀️ Unsere Sonne", /sechs Augen/], ["🔭 Echte Bilder", /Bring den Lebensweg/], ["📰 Neu erforscht", /Beteigeuze ist nicht allein/], ["🌟 Ein Sternenleben", /Wie schwer/]] as const) { druck(n); expect(await screen.findByRole("heading", { name: w }, { timeout: 15000 })).toBeTruthy(); } }, 60000);
  it("Leben startet erst nach der Vorhersage", async () => { render(<Sterne vorgabe={{ reiter: "leben" }} />); const s = await screen.findByRole("button", { name: "▶ Leben starten" }, { timeout: 15000 }) as HTMLButtonElement; expect(s.disabled).toBe(true); druck(/Weißer Zwerg/); expect(s.disabled).toBe(false); fireEvent.click(s); expect(screen.getByRole("button", { name: "⏸ Anhalten" })).toBeTruthy(); }, 30000);
  it("Schätzen meldet richtig und falsch", async () => { render(<Sterne vorgabe={{ reiter: "groessen" }} />); fireEvent.click(await screen.findByRole("button", { name: "Auflösen" }, { timeout: 15000 })); expect(geloest).toHaveBeenLastCalledWith("schaetzen", false, expect.stringContaining("Sirius")); druck("Nächster Stern"); fireEvent.change(screen.getByRole("slider", { name: "Dein Tipp" }), { target: { value: "1.4" } }); druck("Auflösen"); expect(geloest).toHaveBeenLastCalledWith("schaetzen", true, expect.stringContaining("Arktur")); }, 30000);
  it("Lebensweg ordnen", async () => { render(<Sterne vorgabe={{ reiter: "bilder" }} />); await screen.findByRole("heading", { name: /Bring den Lebensweg/ }, { timeout: 15000 }); for (const [, ids] of WEGE[0].stufen) { const t = ids.map(id => GALERIE.find(g => g.id === id)!.titel), b = screen.getAllByRole("button").find(x => t.some(q => x.getAttribute("aria-label") === `Bild: ${q}`))!; fireEvent.click(b); } await waitFor(() => expect(geloest).toHaveBeenLastCalledWith("ordnen", true, expect.any(String))); }, 30000);
  it("Forschung: umstritten bleibt umstritten", async () => { render(<Sterne vorgabe={{ reiter: "neu" }} />); await screen.findByRole("heading", { name: /einfach verschwand/ }, { timeout: 15000 }); const g = screen.getByRole("group", { name: /Schwarzen Loch geworden/ }); fireEvent.click(g.querySelectorAll("button")[2]); expect(geloest).toHaveBeenLastCalledWith("forschung", true, expect.any(String)); }, 30000);
});
