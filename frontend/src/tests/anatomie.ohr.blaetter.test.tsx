/** Die Ohr-Blätter: kein Ton und kein Mikrofon ohne Tippen, Stationen, Regler, Aufgaben. Die Bilder sind ersetzt. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import { aufBuehne, ausschnitt, mischen, mitte } from "@/components/anatomie/ohr/fahrt";
import Hoerreise, { DAUER } from "@/components/anatomie/ohr/Hoerreise";
import Laerm from "@/components/anatomie/ohr/Laerm";
import { OHR } from "@/components/anatomie/ohr/blaetter";
import { Blaetter } from "@/components/anatomie/Blaetter";
import Richtung from "@/components/anatomie/ohr/Richtung";
import Stimme from "@/components/anatomie/ohr/Stimme";
import { STATIONEN } from "@/components/anatomie/ohr/stationen";
import { SimMelden } from "@/hooks/useSimStand";
import { MAX_PEGEL } from "@/lib/anatomie/ohr/klang";
import { teil } from "@/lib/anatomie/teile";
import type { Klasse, PixelBild } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

vi.mock("@/components/anatomie/ohr/bilder", () => {
  const bild = (breite: number, hoehe: number) => () => {
    const ids = new Uint16Array(breite * hoehe).fill(1);
    return { breite, hoehe, ids, teile: [{ teil: "cochlea" }], farben: new Uint8ClampedArray(breite * hoehe * 4) };
  };
  return {
    zeichneOhr: bild(320, 240), zeichneMittelohr: bild(320, 240), zeichneCorti: bild(320, 240), zeichneGehirn: bild(320, 240),
    zeichneLuft: bild(320, 160), zeichneAusgerollt: bild(320, 160), zeichneKopf: bild(200, 200),
    xAusOrt: (s: number) => 10 + 300 * s, HOERBAHN: [{ name: "Hörnerv", punkte: [[10, 10], [100, 100]] }],
    OHR_LINKS: [40, 100], OHR_RECHTS: [160, 100],
  };
});
// Wie nach dem Verdrahten: die Teile des Ohrs stehen mit in TEILE.
vi.mock("@/lib/anatomie/teile", async original => {
  const echt = await original<typeof import("@/lib/anatomie/teile")>();
  const { OHR_TEILE } = await import("@/lib/anatomie/ohr/teile");
  const alle = [...echt.TEILE.filter(t => !OHR_TEILE.some(o => o.id === t.id)), ...OHR_TEILE];
  return { ...echt, TEILE: alle, teil: (id: string) => alle.find(t => t.id === id)! };
});

/** Alle Werte, die je an einem Lautstärkeregler gesetzt wurden, mit dem Regler. */
let kontexte: AttrappeKontext[] = [];
const parameter = () => {
  const werte: number[] = [];
  return {
    werte,
    set value(v: number) { werte.push(v); },
    get value() { return werte[werte.length - 1] ?? 0; },
    setValueAtTime: (v: number) => { werte.push(v); },
    linearRampToValueAtTime: (v: number) => { werte.push(v); },
    setTargetAtTime: (v: number) => { werte.push(v); },
    cancelScheduledValues: () => {},
  };
};
class Knoten {
  gain = parameter(); frequency = parameter(); Q = parameter(); delayTime = parameter();
  type = ""; fftSize = 0; smoothingTimeConstant = 0; frequencyBinCount = 2048;
  ziele: unknown[] = [];
  connect(z: unknown) { this.ziele.push(z); }
  start() {} stop() {}
  getByteFrequencyData(a: Uint8Array) { a.fill(0); a[85] = 220; }
}
class AttrappeKontext {
  currentTime = 0; sampleRate = 48000; destination = {}; knoten: Knoten[] = []; zu = false;
  constructor() { kontexte.push(this); }
  neu() { const k = new Knoten(); this.knoten.push(k); return k; }
  createGain() { return this.neu(); }
  createOscillator() { return this.neu(); }
  createBiquadFilter() { return this.neu(); }
  createDelay() { return this.neu(); }
  createChannelMerger() { return this.neu(); }
  createAnalyser() { return this.neu(); }
  createMediaStreamSource() { return this.neu(); }
  resume() { return Promise.resolve(); }
  close() { this.zu = true; return Promise.resolve(); }
}

const spur = { stop: vi.fn() };
const getUserMedia = vi.fn();

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal("AudioContext", AttrappeKontext);
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
});
beforeEach(() => {
  vi.useFakeTimers();
  kontexte = [];
  spur.stop.mockClear();
  getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [spur] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

function oeffne(kind: React.ReactNode, klasse: Klasse = 6) {
  const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
  const aussen = render(
    <SimMelden.Provider value={melden}><Einstellungen.Provider value={{ namen: "alltag", klasse }}>{kind}</Einstellungen.Provider></SimMelden.Provider>);
  return { ...aussen, melden };
}
const knopf = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
const stelle = (name: string, wert: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(wert) } });
const laufe = (s: number) => act(async () => { await vi.advanceTimersByTimeAsync(s * 1000); });
const station = () => screen.getByRole("region", { name: "Station" }).querySelector("h3")!.textContent;

/** Kein Weg zum Lautsprecher führt an dem einen leisen Regler vorbei. */
function pruefeAusgang() {
  for (const k of kontexte) {
    const am = k.knoten.filter(n => n.ziele.includes(k.destination));
    expect(am).toHaveLength(1);
    for (const wert of am[0].gain.werte) expect(wert).toBeLessThanOrEqual(MAX_PEGEL);
    expect(am[0].gain.werte.length).toBeGreaterThan(0);
    for (const n of k.knoten) if (n !== am[0]) for (const wert of n.gain.werte) expect(wert).toBeLessThanOrEqual(1);
  }
}

describe("Fahrt", () => {
  const bild = (nr: number): PixelBild => ({ breite: 320, hoehe: 240, teile: [{ teil: `t${nr}` }], ids: new Uint16Array(320 * 240).fill(1), farben: new Uint8ClampedArray(320 * 240 * 4).fill(nr) });
  it("Ausschnitt, Überblendung und Bühne halten Farben und Nummern beisammen", () => {
    const a = bild(1);
    a.ids.fill(0);
    a.ids[100 * 320 + 200] = 1;
    expect(mitte(a, "t1")).toEqual([200, 100]);
    const nah = ausschnitt(a, 2, 200, 100);
    expect(nah.ids.reduce((s, v) => s + v, 0)).toBe(4);
    const halb = mischen(bild(1), bild(2), 0.5);
    expect(halb.ids.filter(v => v === 2)).toHaveLength(320 * 120);
    expect(halb.teile.map(t => t.teil)).toEqual(["t1", "t2"]);
    const flach = { ...bild(3), hoehe: 160, ids: new Uint16Array(320 * 160).fill(1), farben: new Uint8ClampedArray(320 * 160 * 4).fill(3) };
    const buehne = aufBuehne(flach);
    expect(buehne.ids[39 * 320]).toBe(0);
    expect(buehne.ids[40 * 320]).toBe(1);
  });
});

describe("Weg des Schalls", () => {
  it("jeder Teil-Knopf der Stationen ist ein bekanntes Teil", () => {
    for (const s of STATIONEN) for (const id of s.teile) expect(teil(id), id).toBeTruthy();
  });

  it("die Stationsknöpfe wechseln die Station, ohne Ton zu machen", async () => {
    oeffne(<Hoerreise />);
    expect(station()).toBe("1. Schall in der Luft");
    for (const [n, s] of STATIONEN.entries()) {
      await knopf(`${n + 1} ${s.kurz}`);
      expect(station()).toBe(`${n + 1}. ${s.titel}`);
      await laufe(0.3);
    }
    await knopf("Station zurück");
    expect(station()).toContain("6.");
    expect(kontexte).toHaveLength(0);
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("Kanäle stehen nur bei Klasse 10 im Text", async () => {
    oeffne(<Hoerreise />, 6);
    await knopf("6 Haarzellen");
    expect(screen.queryByText(/Ionenkanäle/)).toBeNull();
    cleanup();
    oeffne(<Hoerreise />, 10);
    await knopf("6 Haarzellen");
    expect(screen.getByText(/Ionenkanäle/)).toBeTruthy();
  });

  it("der Tongenerator ändert die Ablesungen, die Zeitlupe passt sich an", async () => {
    oeffne(<Hoerreise />);
    expect(screen.getByText(/440-mal in der Sekunde, hier 0,44-mal/)).toBeTruthy();
    await knopf("Grillenzirpen");
    expect(screen.getByText(/4500-mal in der Sekunde/).textContent).toContain("hier 4,5-mal");
    await knopf("1 : 200");
    expect(screen.getByText(/Für 1 : 200 ist der Ton zu hoch/).textContent).toContain("1 : 1000");
    stelle("Lautstärke", 100);
    expect(screen.getByText(/Ab 85 dB/)).toBeTruthy();
    expect(screen.getByText("Das Bild zeigt 100 dB, dein Lautsprecher bleibt leise.")).toBeTruthy();
    await knopf("zweiten Ton dazu");
    expect(screen.getByRole("slider", { name: "Zweite Tonhöhe" })).toBeTruthy();
    expect(kontexte).toHaveLength(0);
  });

  it("Ton erst nach dem Tippen, immer unter der Grenze, beim Verlassen zu", async () => {
    const { unmount } = oeffne(<Hoerreise />);
    await knopf("🔊 Ton anhören");
    stelle("Lautstärke", 110);
    await knopf("zweiten Ton dazu");
    stelle("Tonhöhe", 1000);
    expect(kontexte).toHaveLength(1);
    pruefeAusgang();
    unmount();
    expect(kontexte[0].zu).toBe(true);
  });

  it("die Reise läuft durch, meldet einmal und fragt die Reihenfolge ab", async () => {
    const { melden } = oeffne(<Hoerreise />);
    await knopf("▶ Reise starten");
    await laufe(DAUER * 2 + 3);
    expect(station()).toContain("3.");
    await knopf("⏸ Anhalten");
    await laufe(20);
    expect(station()).toContain("3.");
    await knopf("▶ Reise starten");
    await laufe(DAUER * 6);
    expect(melden.erkundet).toHaveBeenCalledWith("Weg des Schalls angesehen", "hoerreise");
    expect(melden.erkundet.mock.calls.filter(c => c[1] === "hoerreise")).toHaveLength(1);
    const aufgabe = within(screen.getByRole("region", { name: "Reihenfolge" }));
    for (const s of STATIONEN) fireEvent.click(aufgabe.getByRole("button", { name: s.kurz }));
    expect(melden.geloest).toHaveBeenLastCalledWith("hoerweg", true, expect.any(String));
  });

  it("Station 4 vergleicht mit und ohne Knöchelchen, Station 5 rollt die Schnecke aus", async () => {
    oeffne(<Hoerreise />);
    await knopf("4 Hammer, Amboss, Steigbügel");
    expect(screen.getByText(/etwa 20-mal so viel Druck/)).toBeTruthy();
    await knopf("Ohne Gehörknöchelchen");
    expect(screen.getByText(/prallt fast alles ab/)).toBeTruthy();
    await knopf("5 Schnecke");
    await laufe(0.3);
    await knopf("Schnecke ausrollen");
    expect(screen.getByRole("img", { name: "Tonhöhen entlang der Schnecke" })).toBeTruthy();
    await knopf("Schnecke wieder aufrollen");
    expect(screen.queryByRole("img", { name: "Tonhöhen entlang der Schnecke" })).toBeNull();
  });
});

describe("Deine Stimme", () => {
  it("Mikrofon erst nach dem Tippen, Anzeige, beim Verlassen frei", async () => {
    const { unmount } = oeffne(<Stimme />);
    await laufe(0.5);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(kontexte).toHaveLength(0);
    await knopf("🎤 Mikrofon an");
    await laufe(0.5);
    expect(screen.getByText(/99\d Hz|1,0 kHz/)).toBeTruthy();
    expect(kontexte[0].knoten.some(n => n.ziele.includes(kontexte[0].destination))).toBe(false);
    unmount();
    expect(spur.stop).toHaveBeenCalled();
    expect(kontexte[0].zu).toBe(true);
  });

  it("eine späte Erlaubnis nach dem Verlassen wird gleich freigegeben", async () => {
    let erlaube!: (s: unknown) => void;
    getUserMedia.mockReturnValue(new Promise(r => { erlaube = r; }));
    const { unmount } = oeffne(<Stimme />);
    await knopf("🎤 Mikrofon an");
    unmount();
    await act(async () => erlaube({ getTracks: () => [spur] }));
    expect(spur.stop).toHaveBeenCalled();
    expect(kontexte).toHaveLength(0);
  });

  it("verborgene Seite schaltet ab; Verweigern und Beispiele", async () => {
    oeffne(<Stimme />);
    await knopf("🎤 Mikrofon an");
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    expect(spur.stop).toHaveBeenCalled();
    getUserMedia.mockRejectedValue(Object.assign(new Error(), { name: "NotAllowedError" }));
    await knopf("🎤 Mikrofon an");
    expect(screen.getByText(/darf das Mikrofon nicht benutzen/)).toBeTruthy();
    await knopf("Pfeifen");
    await laufe(0.5);
    expect(screen.getByText(/1,8 kHz/)).toBeTruthy();
  });
});

describe("Lärm und Richtung", () => {
  it("zeigt die erlaubte Zeit und spielt leise", async () => {
    oeffne(<Laerm />);
    expect(kontexte).toHaveLength(0);
    await knopf(/Laubbläser/);
    expect(screen.getByText("15 Minuten")).toBeTruthy();
    await knopf(/Gespräch/);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /mit der Lücke/ }).disabled).toBe(true);
    await knopf(/Konzert/);
    await knopf(/So klang es vorher/);
    await knopf(/mit der Lücke/);
    pruefeAusgang();
    expect(kontexte[0].knoten.filter(n => n.type === "peaking")).toHaveLength(3);
  });

  it("Pfeiltasten drehen, Klicks kommen zeitversetzt, die Aufgabe wird gemeldet", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { melden } = oeffne(<Richtung />);
    const kreis = screen.getByRole("slider", { name: /Schallquelle/ });
    for (let i = 0; i < 6; i++) fireEvent.keyDown(kreis, { key: "ArrowRight" });
    expect(kreis.getAttribute("aria-valuetext")).toBe("Rechtes Ohr 0,66 ms früher");
    for (let i = 0; i < 18; i++) fireEvent.keyDown(kreis, { key: "ArrowLeft" });
    expect(kreis.getAttribute("aria-valuetext")).toBe("von vorn: gleichzeitig");
    expect(kontexte).toHaveLength(0);
    await knopf("Von wo kam es?");
    for (let i = 0; i < 5; i++) { await knopf("links"); await laufe(1); }
    expect(melden.geloest).toHaveBeenLastCalledWith("richtung", true, expect.stringContaining("5 von 5"));
    pruefeAusgang();
    // Quelle links: das rechte Ohr hört später.
    const spaet = kontexte[0].knoten.flatMap(n => n.delayTime.werte);
    expect(spaet.slice(0, 2)[0]).toBe(0);
    expect(spaet.slice(0, 2)[1]).toBeGreaterThan(0.0004);
    vi.mocked(Math.random).mockRestore();
  });
});

describe("Aufbau und Reiter", () => {
  it("vier Bilder zur Wahl, Liste und Karte", async () => {
    const { melden } = oeffne(<Blaetter blaetter={OHR} onBlatt={() => {}} />);
    expect(screen.getByText(/Gleichgewichtsorgan/)).toBeTruthy();
    await knopf("Hörbahn");
    expect(screen.getByText(/rechte Körperseite liegt links/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Schnecke.*Cochlea/ })[0]);
    expect(within(screen.getByRole("region", { name: "Gewähltes Teil" })).getByRole("heading", { name: "Schnecke" })).toBeTruthy();
    expect(melden.erkundet).toHaveBeenCalledWith("Angesehen: Schnecke", "teile");
    await knopf("🧭 Richtung");
    expect(screen.getByRole("button", { name: "Von wo kam es?" })).toBeTruthy();
  });
});
