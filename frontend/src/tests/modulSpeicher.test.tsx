import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const auth = vi.hoisted(() => ({ wer: "s1" as string | null }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    ready: true,
    auth: auth.wer ? { user_type: "student", role: "student", student: { id: Number(auth.wer.slice(1)) } } : null,
  }),
}));

import SpeicherAbgleich from "@/components/SpeicherAbgleich";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { Abgleich, DROSSEL_MS, entscheide, speicherGeaendert, syncLesen, type ServerStand } from "@/lib/modulSpeicher";

/** Ein Server wie api/routers/speicher.py: je Konto ein Stand, Version, Personenprüfung. */
const server = {
  staende: new Map<string, { daten: unknown; version: number }>(),
  angemeldet: "s1",
  offline: false,
  puts: 0,
};

const antwort = (status: number, koerper: unknown) => ({ ok: status < 300, status, json: async () => koerper }) as Response;

async function falscherServer(url: string, init?: RequestInit): Promise<Response> {
  if (server.offline) throw new TypeError("offline");
  const wer = server.angemeldet;
  const alt = server.staende.get(wer) ?? { daten: null, version: 0 };
  if (init?.method !== "PUT") return antwort(200, { ...alt, person: wer, aktualisiert_am: alt.version ? "2026-01-02T10:00:00Z" : null });
  const body = JSON.parse(String(init.body)) as { daten: unknown; version: number; person: string };
  if (body.person !== wer) return antwort(403, {});
  if (body.version !== alt.version) return antwort(409, {});
  server.puts += 1;
  server.staende.set(wer, { daten: body.daten, version: alt.version + 1 });
  return antwort(200, { version: alt.version + 1 });
}

const ausser = async (ms = DROSSEL_MS + 10) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const lokal = (person: string) => JSON.parse(localStorage.getItem(`hp_modul_probe__${person}`) ?? "null") as unknown;

function Zaehler() {
  const [n, setN, bereit] = useModulSpeicher("probe", 0);
  return bereit ? <button type="button" onClick={() => setN(x => x + 1)}>Stand {n}</button> : null;
}
const Sim = () => <SpeicherAbgleich slug="probe"><Zaehler /></SpeicherAbgleich>;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  server.staende.clear();
  server.angemeldet = "s1";
  server.offline = false;
  server.puts = 0;
  auth.wer = "s1";
  vi.stubGlobal("fetch", vi.fn(falscherServer));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("entscheide", () => {
  const s = (version: number, daten: unknown): ServerStand => ({ version, daten, person: "s1", aktualisiert_am: null });
  it.each([
    ["beides leer", null, null, s(0, null), "nichts"],
    ["nur hier etwas", '{"a":1}', null, s(0, null), "senden"],
    ["nur im Konto etwas", null, null, s(3, { a: 1 }), "nehmen"],
    ["gleicher Inhalt, andere Reihenfolge", '{"b":2,"a":1}', null, s(3, { a: 1, b: 2 }), "nehmen"],
    ["nie abgeglichen und verschieden", '{"a":2}', null, s(3, { a: 1 }), "frage"],
    ["nur hier geändert", '{"a":2}', { version: 3, offen: true }, s(3, { a: 1 }), "senden"],
    ["nur im Konto geändert", '{"a":1}', { version: 2, offen: false }, s(3, { a: 5 }), "nehmen"],
    ["beides geändert", '{"a":2}', { version: 2, offen: true }, s(3, { a: 5 }), "frage"],
  ] as const)("%s", (_, l, sync, srv, erwartet) => {
    expect(entscheide(l, sync, srv)).toBe(erwartet);
  });
});

describe("Abgleich", () => {
  it("sendet nichts, solange der Server nicht geantwortet hat", async () => {
    server.offline = true;
    const a = new Abgleich("probe", "hp_modul_probe__s1", "s1", () => {});
    await a.hole();
    localStorage.setItem("hp_modul_probe__s1", "7");
    speicherGeaendert("hp_modul_probe__s1");
    await ausser();
    expect(server.puts).toBe(0);
    expect(syncLesen("hp_modul_probe__s1")).toMatchObject({ offen: true, version: 0 });
    a.schliesse();
  });
});

describe("zwei Kinder an einem Browser", () => {
  it("jedes sieht und speichert nur seinen Stand", async () => {
    const { rerender } = render(<Sim />);
    await ausser(10);
    fireEvent.click(screen.getByRole("button", { name: "Stand 0" }));
    fireEvent.click(screen.getByRole("button", { name: "Stand 1" }));
    await ausser();
    expect(server.staende.get("s1")).toEqual({ daten: 2, version: 1 });

    auth.wer = "s2";
    server.angemeldet = "s2";
    rerender(<Sim />);
    await ausser(10);
    expect(screen.getByRole("button", { name: "Stand 0" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stand 0" }));
    await ausser();
    expect(server.staende.get("s2")).toEqual({ daten: 1, version: 1 });
    expect(server.staende.get("s1")).toEqual({ daten: 2, version: 1 });
    expect(lokal("s1")).toBe(2);
  });

  it("eine wartende Änderung landet nie im Konto des nächsten Kindes", async () => {
    const { rerender } = render(<Sim />);
    await ausser(10);
    fireEvent.click(screen.getByRole("button", { name: "Stand 0" }));

    // Konto gewechselt, bevor die Drossel gefeuert hat.
    auth.wer = "s2";
    server.angemeldet = "s2";
    rerender(<Sim />);
    await ausser();
    expect(server.staende.has("s2")).toBe(false);
    expect(server.puts).toBe(0);
    expect(syncLesen("hp_modul_probe__s1")?.offen).toBe(true);

    // Beim nächsten Anmelden holt das erste Kind es nach.
    auth.wer = "s1";
    server.angemeldet = "s1";
    rerender(<Sim />);
    await ausser();
    expect(server.staende.get("s1")).toEqual({ daten: 1, version: 1 });
  });

  it("der Stand folgt dem Konto in einen leeren Browser", async () => {
    server.staende.set("s1", { daten: 5, version: 4 });
    render(<Sim />);
    await ausser(10);
    expect(screen.getByRole("button", { name: "Stand 5" })).toBeTruthy();
    expect(server.puts).toBe(0);
  });

  it("fragt, wenn Gerät und Konto sich widersprechen", async () => {
    server.staende.set("s1", { daten: 5, version: 4 });
    localStorage.setItem("hp_modul_probe__s1", "9");
    render(<Sim />);
    await ausser(10);
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Stand \d/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Stand von diesem Gerät/ }));
    await ausser();
    expect(screen.getByRole("button", { name: "Stand 9" })).toBeTruthy();
    expect(server.staende.get("s1")).toEqual({ daten: 9, version: 5 });
  });

  it("übernimmt auf Wunsch den Stand aus dem Konto", async () => {
    server.staende.set("s1", { daten: 5, version: 4 });
    localStorage.setItem("hp_modul_probe__s1", "9");
    render(<Sim />);
    await ausser(10);
    fireEvent.click(screen.getByRole("button", { name: /Stand aus dem Konto/ }));
    await ausser();
    expect(screen.getByRole("button", { name: "Stand 5" })).toBeTruthy();
    expect(server.puts).toBe(0);
  });

  it("holt er den Stand erst nach, während die Sim schon läuft, liest sie ihn neu", async () => {
    server.staende.set("s1", { daten: 5, version: 4 });
    localStorage.setItem("hp_modul_probe__s1", "2");
    localStorage.setItem("hp_modul_probe__s1__sync", JSON.stringify({ version: 3, offen: false }));
    server.offline = true;
    render(<Sim />);
    await ausser(10);
    expect(screen.getByRole("button", { name: "Stand 2" })).toBeTruthy();

    server.offline = false;
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); await vi.advanceTimersByTimeAsync(10); });
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Stand 5" }));
    await ausser();
    expect(server.staende.get("s1")).toEqual({ daten: 6, version: 5 });
  });

  it("unverändert zurückschreiben zählt nicht als Änderung", async () => {
    server.staende.set("s1", { daten: 5, version: 4 });
    function Ruecksetzer() {
      const [n, setN, bereit] = useModulSpeicher("probe", 0);
      return bereit ? <button type="button" onClick={() => setN(x => x)}>Stand {n}</button> : null;
    }
    render(<SpeicherAbgleich slug="probe"><Ruecksetzer /></SpeicherAbgleich>);
    await ausser(10);
    fireEvent.click(screen.getByRole("button", { name: "Stand 5" }));
    await ausser();
    expect(syncLesen("hp_modul_probe__s1")).toEqual({ version: 4, offen: false });
    expect(server.puts).toBe(0);
  });

  it("ohne Konto bleibt alles im Browser", async () => {
    auth.wer = null;
    render(<Sim />);
    await ausser(10);
    fireEvent.click(screen.getByRole("button", { name: "Stand 0" }));
    await ausser();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
    expect(localStorage.getItem("hp_modul_probe")).toBe("1");
  });
});
