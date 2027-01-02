import { existsSync, readFileSync, statSync } from "fs";
import { resolve } from "path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Shroomworld from "@/components/shroomworld/Shroomworld";
import { entpacke, ordnerVon, packe, type Dateien } from "@/lib/bausteine/godot";
import { DATEIEN, ERFOLGE, fortschrittAus, istLeer, leererStand, lies, mitFortschritt, SEITEN, WAELDER } from "@/lib/shroomworld/fortschritt";
import { shroomworldAnsicht } from "@/lib/shroomworld/sitzung";
import { MODUL } from "@/module/register";

const spiel = vi.hoisted(() => ({ hinein: [] as [string, unknown, unknown][], heraus: [] as Record<string, string>[], geht: true }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/lib/bausteine/godot", async echt => ({
  ...await echt<typeof import("@/lib/bausteine/godot")>(),
  legeHinein: async (name: string, d: unknown, v: unknown) => { if (!spiel.geht) throw new Error("gesperrt"); spiel.hinein.push([name, d, v]); },
  holeHeraus: async () => spiel.heraus.shift() ?? {},
}));

const json = (x: unknown) => packe(new TextEncoder().encode(JSON.stringify(x)));
const godot = resolve(__dirname, "../../public/godot");

beforeEach(() => { localStorage.clear(); spiel.hinein = []; spiel.heraus = []; spiel.geht = true; });

describe("Dateien des Spiels", () => {
  it("packt und entpackt ohne Verlust, auch große", async () => {
    const b = Uint8Array.from({ length: 200_000 }, (_, i) => (i * i) % 251);
    expect(await entpacke(await packe(b))).toEqual(b);
  });

  it("liegen dort, wo Godot sie sucht", () => expect(ordnerVon("ShroomWorld")).toBe("/userfs/godot/app_userdata/ShroomWorld"));

  it("sind gebaut, und die Größen für den Ladebalken stimmen", () => {
    const liste = JSON.parse(readFileSync(resolve(godot, "spiele.json"), "utf8")) as { groessen: Record<string, number>; spiele: object };
    expect(Object.keys(liste.spiele)).toContain("shroomworld");
    for (const [d, n] of Object.entries(liste.groessen)) expect(statSync(resolve(godot, d)).size, d).toBe(n);
    for (const d of ["godot.js", "LIZENZ.txt", "spiel.html"]) expect(existsSync(resolve(godot, d)), d).toBe(true);
  });
});

describe("Fortschritt", () => {
  it("nimmt nur, was das Spiel kennt", () => {
    expect(lies({ earned: ["giant", "erfunden", 7], homes: 0b100101 | (1 << 20) }, ["oak", "oak", 3, "birch"])).toEqual({ erfolge: ["giant"], waelder: [0, 2, 5], gefunden: ["oak", "birch"] });
    for (const kaputt of [null, 3, "x", [], { earned: "giant", homes: "1" }]) expect(istLeer(lies(kaputt, kaputt === null ? null : {}))).toBe(true);
  });

  it("liest gepackte Dateien und übergeht kaputte", async () => {
    expect(await fortschrittAus({ "progress.json": await json({ earned: ["first_fruit"], homes: 1 }), "field_guide.json": "kein base64!" }))
      .toEqual({ erfolge: ["first_fruit"], waelder: [0], gefunden: [] });
  });

  it("meldet Neues genau einmal und verliert nichts", () => {
    const eins = mitFortschritt(leererStand(), { erfolge: ["first_fruit"], waelder: [], gefunden: ["oak", "birch", "sand"] });
    const zwei = mitFortschritt(eins, { erfolge: ["first_fruit", "giant"], waelder: [1], gefunden: ["oak"] });
    expect(zwei).toMatchObject({ erfolge: ["first_fruit", "giant"], waelder: [1], seiten: 3 });
    expect(zwei.log.map(l => l.text)).toEqual(["Erfolg: Erste Frucht", "Wald gewonnen: Buchenwald", "Erfolg: Riesig"]);
    expect(mitFortschritt(zwei, { erfolge: [], waelder: [], gefunden: [] }).erfolge).toHaveLength(2);
  });

  it("fasst einen mitgebrachten Spielstand in einer Zeile zusammen", () => {
    expect(mitFortschritt(leererStand(), { erfolge: ["giant", "scholar"], waelder: [0], gefunden: ["oak"] }).log).toHaveLength(1);
  });

  it("zeigt sich im Dashboard", () => {
    const a = shroomworldAnsicht(), d = { erfolge: ["giant"], waelder: [2], seiten: 12, log: [] };
    expect(a.aufgaben).toHaveLength(Object.keys(ERFOLGE).length + WAELDER.length);
    expect(a.aufgaben!.filter(x => a.geschafft!(d, x.id)).map(x => x.id)).toEqual(["giant", "wald-2"]);
    expect(a.spalten.map(s => s.wert(d))).toEqual([1, 1, 12]);
    expect(SEITEN).toBeGreaterThan(12);
  });
});

describe("Seite", () => {
  const gespeichert = () => (JSON.parse(localStorage.getItem("hp_modul_shroomworld") ?? "{}") as { dateien: Dateien }).dateien;

  it("lädt das Spiel erst auf Knopfdruck und übernimmt, was es speichert", async () => {
    const wald = await packe(new Uint8Array([1, 2, 3]));
    spiel.heraus = [{}, { "shroomworld.save": wald }];
    const { container } = render(<Shroomworld />);
    expect(container.querySelector("iframe")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Spiel starten/ }));
    await waitFor(() => expect(container.querySelector("iframe")?.getAttribute("src")).toBe("/godot/spiel.html?spiel=shroomworld"));
    expect(spiel.hinein).toEqual([["ShroomWorld", {}, { "language.txt": "de" }]]);
    await screen.findByText(/Spielstand übernommen/, {}, { timeout: 4000 });
    expect(gespeichert()).toEqual({ "shroomworld.save": wald });
  });

  it("gibt den gespeicherten Wald beim nächsten Mal wieder hinein", async () => {
    const dateien = { "shroomworld.save": await packe(new Uint8Array([9])) };
    spiel.heraus = [{}, dateien];
    const erste = render(<Shroomworld />);
    fireEvent.click(screen.getByRole("button", { name: /Spiel starten/ }));
    await screen.findByText(/Spielstand übernommen/, {}, { timeout: 4000 });
    erste.unmount();
    render(<Shroomworld />);
    expect(screen.getByText(/Willkommen zurück/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Spiel starten/ }));
    await waitFor(() => expect(spiel.hinein.at(-1)?.slice(0, 2)).toEqual(["ShroomWorld", dateien]));
  });

  it("nimmt auch mit, was das Spiel von selbst speichert, neben dem eigenen Stand", async () => {
    expect(DATEIEN).toEqual(expect.arrayContaining(["autosave.save", "shroomworld.save"]));
    const eigener = await packe(new Uint8Array([1])), vonSelbst = await packe(new Uint8Array([2]));
    spiel.heraus = [{}, { "shroomworld.save": eigener }, { "autosave.save": vonSelbst }];
    const erste = render(<Shroomworld />);
    expect(screen.queryByText(/Willkommen zurück/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Spiel starten/ }));
    await waitFor(() => expect(gespeichert()).toEqual({ "shroomworld.save": eigener, "autosave.save": vonSelbst }), { timeout: 5000 });
    erste.unmount();
    localStorage.setItem("hp_modul_shroomworld", JSON.stringify({ dateien: { "autosave.save": vonSelbst } }));
    render(<Shroomworld />);
    expect(screen.getByText(/Willkommen zurück.*»Weiter«/)).toBeInTheDocument();
  });

  it("startet auch ohne Speicher und sagt es", async () => {
    spiel.geht = false;
    const { container } = render(<Shroomworld />);
    fireEvent.click(screen.getByRole("button", { name: /Spiel starten/ }));
    await waitFor(() => expect(container.querySelector("iframe")).not.toBeNull());
    expect(screen.getByText(/lässt hier nichts speichern/)).toBeInTheDocument();
  });

  it("darf zwei große Wälder beim Konto ablegen", () => expect(MODUL.shroomworld?.speicher?.maxKB).toBeGreaterThanOrEqual(256));
});
