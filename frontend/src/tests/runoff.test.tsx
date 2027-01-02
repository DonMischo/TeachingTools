import { readFileSync } from "fs";
import { resolve } from "path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Runoff from "@/components/runoff/Runoff";
import { packe, type Dateien } from "@/lib/bausteine/godot";
import { FARBEN, fortschrittAus, istLeer, KAPITEL, leererStand, lies, mitFortschritt, neues, TATEN, ZETTEL } from "@/lib/runoff/fortschritt";
import { runoffAnsicht } from "@/lib/runoff/sitzung";

const spiel = vi.hoisted(() => ({ hinein: [] as [string, unknown, unknown][], heraus: [] as Record<string, string>[] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/lib/bausteine/godot", async echt => ({
  ...await echt<typeof import("@/lib/bausteine/godot")>(),
  legeHinein: async (name: string, d: unknown, v: unknown) => { spiel.hinein.push([name, d, v]); },
  holeHeraus: async () => spiel.heraus.shift() ?? {},
}));

const json = (x: unknown) => packe(new TextEncoder().encode(JSON.stringify(x)));
/** So sieht `save.json` im Spiel aus (main.gd). */
const SAVE = {
  v: 3, tongue: "de", at: 1, reached: 1, over: 0, wet: 2, letters: ["park"], kept: ["park.oak"], seen: ["ochre"], scraps: ["park.a"], deeds: ["self"],
  pages: { park: { tried: 3, done: 1, ledge: {} }, castle: { tried: 1, done: 0, ledge: { room: 2, x: 800, y: 500 } } },
};
const leer = lies(null);

beforeEach(() => { localStorage.clear(); spiel.hinein = []; spiel.heraus = []; });

describe("Fortschritt", () => {
  it("liest den Spielstand", async () => {
    const f = { kapitel: ["park"], farben: ["ochre"], taten: ["self"], zettel: ["park.a"] };
    expect(lies(SAVE)).toEqual(f);
    expect(await fortschrittAus({ "save.json": await json(SAVE) })).toEqual(f);
  });

  it("nimmt nur, was das Spiel kennt, und übersteht Kaputtes", async () => {
    expect(lies({ seen: ["blue", "lila", 3], deeds: ["erfunden"], scraps: ["margin.a", "house.b"], pages: { keller: { done: 4 }, crypt: null } }))
      .toEqual({ kapitel: [], farben: ["blue"], taten: [], zettel: ["house.b"] });
    for (const k of [null, 3, "x", [], { seen: "blue", pages: 7 }]) expect(istLeer(lies(k))).toBe(true);
    expect(istLeer(await fortschrittAus({ "save.json": "kein base64!" }))).toBe(true);
  });

  it("meldet Neues genau einmal und verliert nichts", () => {
    const eins = mitFortschritt(leererStand(), { ...leer, farben: ["ochre"], zettel: ["park.a", "park.b"] });
    const zwei = mitFortschritt(eins, { ...leer, kapitel: ["park"], farben: ["ochre"], taten: ["self"] });
    expect(zwei).toMatchObject({ kapitel: ["park"], farben: ["ochre"], taten: ["self"], zettel: 2 });
    expect(zwei.log.map(l => l.text)).toEqual(["Farbe gefunden: Ocker", "Kapitel geschafft: Der überflutete Park", "Im Skizzenbuch: Auf dir selbst"]);
    expect(mitFortschritt(zwei, leer).kapitel).toEqual(["park"]);
  });

  it("fasst einen mitgebrachten Spielstand in einer Zeile zusammen", () => expect(mitFortschritt(leererStand(), lies(SAVE)).log).toHaveLength(1));

  it("sagt Lexi nur, was dazukam, und verwechselt Kapitel und Tat »margin« nicht", () => {
    expect(neues(lies(SAVE), lies(SAVE))).toEqual([]);
    expect(neues(leer, { kapitel: ["margin"], farben: ["red"], taten: ["margin"], zettel: ["park.a", "park.b"] }))
      .toEqual([{ art: "geloest", id: "margin" }, { art: "geloest", id: "tat-margin" }, { art: "erkundet", id: "red" }, { art: "erkundet", id: "zettel" }]);
  });

  it("zeigt sich im Dashboard", () => {
    const a = runoffAnsicht(), d = { kapitel: ["margin"], farben: ["red"], taten: ["self"], zettel: 5, log: [] };
    expect(a.aufgaben).toHaveLength(Object.keys(KAPITEL).length + Object.keys(FARBEN).length + Object.keys(TATEN).length);
    expect(a.aufgaben!.filter(x => a.geschafft!(d, x.id)).map(x => x.id)).toEqual(["margin", "farbe-red", "tat-self"]);
    expect(a.spalten.map(s => s.wert(d))).toEqual([1, 1, 5]);
    expect(ZETTEL).toHaveLength(16);
  });
});

describe("Seite", () => {
  const gespeichert = () => (JSON.parse(localStorage.getItem("hp_modul_runoff") ?? "{}") as { dateien: Dateien }).dateien;

  it("startet auf Deutsch und übernimmt, was das Spiel speichert", async () => {
    const save = await json(SAVE);
    spiel.heraus = [{}, { "save.json": save }];
    const { container, unmount } = render(<Runoff />);
    expect(container.querySelector("iframe")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Spiel starten/ }));
    await waitFor(() => expect(container.querySelector("iframe")?.getAttribute("src")).toBe("/godot/spiel.html?spiel=runoff"));
    const [name, dateien, vorgaben] = spiel.hinein[0] as [string, Dateien, Record<string, string>];
    expect([name, dateien]).toEqual(["Runoff", {}]);
    expect(JSON.parse(vorgaben["save.json"])).toEqual({ v: 3, tongue: "de" });
    await screen.findByText(/Spielstand übernommen/, {}, { timeout: 4000 });
    expect(gespeichert()).toEqual({ "save.json": save });
    unmount();
    render(<Runoff />);
    expect(screen.getByText(/Willkommen zurück/)).toBeInTheDocument();
  });

  it("ist gebaut, und die Größe für den Ladebalken stimmt", () => {
    const godot = resolve(__dirname, "../../public/godot");
    const liste = JSON.parse(readFileSync(resolve(godot, "spiele.json"), "utf8")) as { groessen: Record<string, number>; spiele: object };
    expect(Object.keys(liste.spiele)).toContain("runoff");
    expect(readFileSync(resolve(godot, "runoff.pck")).length).toBe(liste.groessen["runoff.pck"]);
  });
});
