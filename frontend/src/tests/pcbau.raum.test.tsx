/**
 * 3D-Ansicht der PC-Werkstatt, soweit sie ohne Grafikkarte prüfbar ist: Jedes Teil, jeder Anschluss und jedes Kabel hat
 * eine Lage, Teile schweben über ihrem Platz, und die Klänge laufen erst nach einem Klick und lassen sich abschalten.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PC } from "@/lib/pcbau/geraete/pc";
import { kisteTeile } from "@/lib/pcbau/logik";
import { STIMMEN } from "@/lib/pcbau/klang";
import { RAUM, type V3 } from "@/lib/pcbau/raum";
import { BAENKE, KASTEN } from "@/lib/pcbau/raum/pc";

const raum = RAUM.pc!;
const laenge = (v: V3) => Math.hypot(...v);

describe("Lage der PC-Teile", () => {
  it("genau die Teile, Anschlüsse und Kabel des PCs haben eine Lage", () => {
    expect(Object.keys(raum.teile).sort()).toEqual(PC.teile.map(t => t.id).sort());
    expect(Object.keys(raum.ports).sort()).toEqual(PC.teile.flatMap(t => t.ports ?? []).map(p => p.id).sort());
    expect(Object.keys(raum.kabel).sort()).toEqual(PC.kabel.map(k => k.id).sort());
    for (const t of PC.teile) expect(!!raum.teile[t.id].fest, t.id).toBe(!!t.fest);
  });

  it("jedes Teil aus der Kiste schwebt über seinem Platz und fährt von dort geradewegs hinein", () => {
    for (const t of kisteTeile(PC)) {
      const r = raum.teile[t.id], s = r.schwebt!, d = r.richtung!;
      expect(r.sitz && r.klang && r.dauer, t.id).toBeTruthy();
      expect(laenge(d), t.id).toBeCloseTo(1, 2);
      expect(d[2], `${t.id} sinkt`).toBeLessThan(-.9);
      expect(s[2], t.id).toBeGreaterThan(5);
      for (let i = 0; i < 3; i++) expect(s[i] / laenge(s), t.id).toBeCloseTo(-d[i], 2);
    }
  });

  it("Plätze liegen im Gehäuse, Stecker zeigen in eine Richtung quer zu ihrer breiten Seite", () => {
    const drin = (p: V3) => p[0] >= KASTEN.links && p[0] <= KASTEN.rechts && p[1] >= KASTEN.unten && p[1] <= KASTEN.oben && p[2] >= -1 && p[2] <= KASTEN.tief;
    for (const [id, t] of Object.entries(raum.teile)) if (t.sitz) expect(drin(t.sitz.ort), id).toBe(true);
    for (const [id, p] of Object.entries(raum.ports)) {
      expect(drin(p.ort), id).toBe(true);
      expect(laenge(p.raus), id).toBeCloseTo(1);
      expect(p.raus.reduce((a, x, i) => a + x * p.quer[i], 0), id).toBeCloseTo(0);
    }
  });

  it("Riegel: die Antwort bestimmt die Plätze, schwebend verraten sie nichts", () => {
    const s = raum.teile.ram.stuecke!, frage = PC.teile.find(t => t.id === "ram")!.frage!;
    expect(s.antworten).toHaveLength(frage.optionen.length);
    for (const plaetze of s.antworten) for (const x of plaetze) expect(BAENKE).toContain(x);
    for (const x of s.schwebend) expect(BAENKE).not.toContain(x);
    // Richtig ist A2 und B2, also der zweite und vierte Platz
    expect(s.antworten[frage.optionen.findIndex(o => o.richtig)]).toEqual([BAENKE[1], BAENKE[3]]);
  });

  it("jede Art von Teil klingt anders", () => {
    const arten = [...Object.values(raum.teile), ...Object.values(raum.kabel)].flatMap(x => x.klang ?? []);
    for (const a of arten) expect(STIMMEN[a], a).toBeTruthy();
    expect(new Set(Object.values(STIMMEN).map(s => JSON.stringify(s))).size).toBe(Object.keys(STIMMEN).length);
  });
});

describe("Klang in der Oberfläche", () => {
  const gebaut = vi.fn();
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const knoten = () => ({ connect() {}, start() {}, stop() {}, type: "", buffer: null, loop: false, frequency: param(), gain: param(), Q: param() });
  class Attrappe {
    currentTime = 0; sampleRate = 100; destination = {};
    constructor() { gebaut(); }
    createGain = knoten; createOscillator = knoten; createBiquadFilter = knoten; createBufferSource = knoten; createConvolver = knoten; createDynamicsCompressor = knoten;
    createBuffer = (_k: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
    resume = () => Promise.resolve(); close = () => Promise.resolve();
  }
  beforeEach(() => { vi.stubGlobal("AudioContext", Attrappe); gebaut.mockClear(); localStorage.clear(); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.resetModules(); });
  const zeige = async () => { vi.resetModules(); const { default: Bauen } = await import("@/components/pcbau/Bauen"); render(<Bauen g={PC} blick="real" />); };
  const baueMainboardEin = () => { fireEvent.click(screen.getByRole("button", { name: /^Mainboard/ })); fireEvent.click(screen.getByRole("button", { name: "Mainboard hier einsetzen" })); };

  it("ohne WebGL steht die Zeichnung da, und der Ton beginnt erst nach dem ersten Klick", async () => {
    await zeige();
    expect(screen.getByRole("img", { name: "Gaming-PC, Realansicht" })).toBeTruthy();
    expect(gebaut).not.toHaveBeenCalled();
    baueMainboardEin();
    expect(screen.getByText(/Mainboard sitzt/)).toBeTruthy();
    expect(gebaut).toHaveBeenCalledTimes(1);
  });

  it("ausgeschaltet bleibt alles still, auch die Piepcodes, und das bleibt gemerkt", async () => {
    await zeige();
    fireEvent.click(screen.getByRole("button", { name: "Ton ausschalten" }));
    baueMainboardEin();
    fireEvent.click(screen.getByText("⏻ Einschalten"));
    expect(gebaut).not.toHaveBeenCalled();
    expect(localStorage.getItem("hp_pcbau_ton")).toBe("aus");
    cleanup(); await zeige();
    expect(screen.getByRole("button", { name: "Ton einschalten" })).toBeTruthy();
  });
});
