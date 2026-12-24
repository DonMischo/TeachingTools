/** Lexis Rundgänge durch »Anatomie«: jeder Ort ist ein Blatt, jedes `bei` meldet dieses Blatt, und die Sim reicht beides weiter. */
import { readFileSync } from "fs";
import { join } from "path";
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Anatomie, { REITER } from "@/components/anatomie/Anatomie";
import { kennungAusText } from "@/lib/lexi/aenderung";
import { pruefeLexi, rundgaengeFuer } from "@/lib/lexi/rundgang";

const mock = vi.hoisted(() => ({
  zugang: undefined as { code: string; token: string | null } | undefined,
  settings: {} as Record<string, unknown>,
  ort: vi.fn(),
  lexi: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => mock.zugang }));
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: () => {} }));
vi.mock("@/lib/api", () => ({ api: { toolSessions: { get: async () => ({ settings: mock.settings }) } } }));
vi.mock("@/components/begleiterin/useLexiOrt", () => ({ useLexiOrt: mock.ort, useLexiEreignis: () => mock.lexi }));

const SRC = join(process.cwd(), "src");
const { datei } = pruefeLexi(JSON.parse(readFileSync(join(SRC, "module", "anatomie", "lexi.json"), "utf8")));

/** Woraus jedes Blatt mit Rundgang besteht (unter components/anatomie): nur diese Dateien können dort etwas melden. */
const DATEIEN: Record<string, string[]> = {
  "auge-aufbau": ["auge/Aufbau"],
  "auge-nah": ["auge/NahUndFern"],
  "auge-brille": ["auge/Brille"],
  "linse-bauen": ["linse/BildBauen"],
  "linse-scharf": ["linse/Schaerfe"],
  "ohr-reise": ["ohr/Hoerreise", "ohr/Tongenerator", "ohr/Reihenfolge"],
  "knochen-aufbau": ["skelett/Aufbau"],
  "knochen-gelenk": ["skelett/Gelenk"],
  "knochen-puzzle": ["skelett/puzzle/Spiel"],
  "knochen-roentgen": ["skelett/Roentgen"],
  "muskeln-aufbau": ["muskeln/Aufbau", "SchichtenBlatt"],
  "organe-aufbau": ["organe/Aufbau", "SchichtenBlatt"],
  "organe-herzschlag": ["organe/Herzschlag"],
  "organe-atmen": ["organe/Atmen"],
  "organe-verdauung": ["organe/Verdauung", "organe/Verdauungslabor"],
  "organe-niere": ["organe/Niere"],
  "adern-adern": ["adern/Adern", "SchichtenBlatt"],
  "adern-reise": ["adern/Reise"],
  "adern-reaktion": ["adern/Reaktion", "adern/ReaktionFahrt"],
};

const lies = (d: string) => readFileSync(join(SRC, "components", "anatomie", `${d}.tsx`), "utf8");

/** Die Ereignisse, die in diesen Dateien stehen. */
function ereignisse(dateien: string[]) {
  const quelle = dateien.map(lies).join("\n");
  const alle = (muster: RegExp) => [...quelle.matchAll(muster)].map(m => m[1]);
  return new Set([
    // angesehene Teile meldet, wer useAngesehen benutzt (Einstellungen.tsx)
    ...(quelle.includes("= useAngesehen()") ? ["erkundet:teile"] : []),
    // Aufgaben: direkt gemeldet, über <Fragen id> oder die Texte einer <Reihenfolge>
    ...[...alle(/geloest\("([\w-]+)"/g), ...alle(/<Fragen id="([\w-]+)"/g), ...alle(/\bid: "([\w-]+)", (?:\r?\n\s*)?mischung/g)]
      .map(id => `geloest:${id}`),
    ...alle(/erkundet\(.*, "([\w-]+)"\)/g).map(id => `erkundet:${id}`),
    // Regler und Schalter: die Kennung macht Lexi aus der Beschriftung
    ...[...alle(/<Schieber name="([^"]+)"/g), ...alle(/abnehmen="([^"]+)"/g), ...alle(/^\s*(Größe der Linse)$/gm),
      ...alle(/^\s*(Auge stellt selbst scharf)$/gm)].map(n => `geaendert:${kennungAusText(n)}`),
  ]);
}

describe("lexi.json der Anatomie", () => {
  const orte = datei.rundgaenge.flatMap(r => r.ort ?? []);

  it("ein Überblick und je ein Rundgang für die Blätter", () => {
    expect(datei.rundgaenge).toHaveLength(20);
    expect(datei.rundgaenge.filter(r => !r.ort)).toHaveLength(1);
    expect([...orte].sort()).toEqual(Object.keys(DATEIEN).sort());
  });

  it("jeder Ort ist ein Blatt der Sim", () => {
    const blaetter = REITER.flatMap(r => r.blaetter.map(b => `${r.id}-${b.id}`));
    for (const ort of orte) expect(blaetter).toContain(ort);
  });

  it("die Bausteine eines Blattes werden dort auch eingebunden", () => {
    for (const [ort, [blatt, ...teile]] of Object.entries(DATEIEN))
      for (const t of teile) expect(lies(blatt), `${ort}: ${t}`).toContain(`/${t.split("/").at(-1)}"`);
  });

  it("jedes `bei` meldet das Blatt dieses Rundgangs, der Schluss wartet auf nichts", () => {
    for (const r of datei.rundgaenge) {
      const da = r.ort ? ereignisse(DATEIEN[r.ort]) : new Set<string>();
      for (const s of r.schritte) if (s.bei) expect([...da], `${r.id}/${s.id}`).toContain(s.bei);
      expect(r.schritte.at(-1)!.bei, r.id).toBeUndefined();
    }
  });
});

describe("Anschluss an Lexi", () => {
  beforeEach(() => {
    localStorage.clear();
    mock.zugang = undefined;
    mock.ort.mockClear();
    mock.lexi.mockClear();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(cleanup);

  const ort = () => mock.ort.mock.lastCall?.[0];
  const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  const reiter = (id: string) => REITER.find(r => r.id === id)!;
  const blatt = (r: string, b: string) => reiter(r).blaetter.find(x => x.id === b)!.titel;

  it("sagt, welches Blatt offen ist, und damit welcher Rundgang angeboten wird", () => {
    render(createElement(Anatomie));
    expect(ort()).toBe("auge-aufbau");
    expect(rundgaengeFuer(datei.rundgaenge, ort()).map(r => r.ort)).toEqual(["auge-aufbau", undefined]);
    klick(blatt("auge", "brille"));
    expect(ort()).toBe("auge-brille");
  });

  it("nennt beim Reiterwechsel kein Blatt, das nicht offen ist", () => {
    render(createElement(Anatomie));
    klick(reiter("adern").name);
    klick(blatt("adern", "reise"));
    mock.ort.mockClear();
    klick(reiter("ohr").name);
    expect(ort()).toBe("ohr-aufbau");
    expect(mock.ort.mock.calls.map(c => c[0])).not.toContain("ohr-reise");
  });

  it("kennt das feste Blatt einer Station und das einzige Blatt eines Reiters in der Sitzung", async () => {
    render(createElement(Anatomie, { vorgabe: { reiter: "knochen", blatt: "gelenk" } }));
    expect(ort()).toBe("knochen-gelenk");
    cleanup();
    mock.zugang = { code: "TEST01", token: null };
    mock.settings = { blaetter: ["linse/scharf"] };
    render(createElement(Anatomie));
    await act(async () => {});
    expect(ort()).toBe("linse-scharf");
  });

  it("reicht Gelöstes nur bei Erfolg weiter", () => {
    render(createElement(Anatomie));
    klick(blatt("auge", "brille"));
    klick("Prüfen"); // Auge A ist ohne Glas unscharf
    expect(mock.lexi).not.toHaveBeenCalled();
    klick("Auge B");
    klick("Prüfen");
    expect(mock.lexi).toHaveBeenCalledWith("geloest:brille");
  });

  it("reicht Erkundetes mit seinem Zähler weiter", () => {
    render(createElement(Anatomie));
    klick(blatt("auge", "fleck"));
    klick("Punkt ist weg!");
    expect(mock.lexi).toHaveBeenCalledWith("erkundet:fleck");
  });
});
