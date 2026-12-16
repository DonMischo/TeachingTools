import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { lieseAlle } from "@/lib/erfolge/register";
import { gleicheAb, mitKonto, vergiss, zumMelden, type KontoEintrag } from "@/lib/erfolge/konto";
import { kontoSchluessel, setzeKonto } from "@/lib/person";
import { ladeStand, speichereStand } from "@/lib/pse/erfolge";

const setze = (k: string, wert: unknown) => localStorage.setItem(k, JSON.stringify(wert));
const erreicht = (person: string) =>
  lieseAlle(person).flatMap(w => w.erfolge.filter(e => e.erreicht).map(e => `${w.slug}/${e.id}`)).sort();

/** Je Speicher ein Stand für »s1«, »s12« und einer ohne Person; jeder hat einen anderen Erfolg. */
function saeen() {
  setze("hp_schichten_erfolge__s1", { freigeschaltet: ["erste"] });
  setze("hp_schichten_erfolge__s12", { freigeschaltet: ["erste"] });
  setze("hp_regeln_geloest__s12", ["r1"]);
  setze("hp_algo_stand_konto-student-12", { level: { a: { sterne: 3 } }, fluss: [], automat: [], wertung: {} });
  setze("hp_koordinaten_stand__s12", { "w1-1": 3 });
  setze("hp_koordinaten_stand", { "w1-1": 3 });
  setze("hp_verkehr_konto-student-12", { erledigt: [], erfolge: ["x"] });
  setze("hp_bestiarium__s12", { erfolge: { geheim: 1 } });
}

beforeEach(() => { localStorage.clear(); setzeKonto(""); vergiss(); });
afterEach(() => { setzeKonto(""); vi.unstubAllGlobals(); });

describe("Erfolge je Person", () => {
  it("s1 sieht nur Seines — nicht das von s12 und nicht den Altbestand", () => {
    saeen();
    const s1 = erreicht("s1");
    expect(s1.every(x => x.startsWith("schichten/"))).toBe(true);
    expect(zumMelden(lieseAlle("s1"), []).map(m => m.slug)).toEqual(s1.map(() => "schichten"));
    const s12 = erreicht("s12").map(x => x.split("/")[0]);
    expect(s12).toEqual(expect.arrayContaining(["schichten", "regeln", "algo", "funktionen"]));
  });

  it("ohne Konto zählt, was keinem Konto gehört", () => {
    saeen();
    expect(erreicht("").map(x => x.split("/")[0])).toEqual(expect.arrayContaining(["funktionen"]));
    expect(erreicht("").some(x => /^(schichten|regeln|algo)\//.test(x))).toBe(false);
  });

  it("nach dem Kontowechsel ohne Neuladen ist der Speicher des nächsten leer", () => {
    setzeKonto("s1");
    speichereStand({ ...ladeStand(), erfolge: ["a"] });
    setzeKonto("s2");
    expect(ladeStand().erfolge).toEqual([]);
    expect(kontoSchluessel("hp_pse_rallye")).toBe("hp_pse_rallye__s2");
    setzeKonto("");
    expect(kontoSchluessel("hp_pse_rallye")).toBe("hp_pse_rallye");
    expect(ladeStand().erfolge).toEqual([]);
  });
});

describe("Abgleich mit dem Konto", () => {
  const server = { wer: "s1", liste: [] as KontoEintrag[], puts: [] as { slug: string }[][] };
  const falsch = async (_: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      const b = JSON.parse(String(init.body)) as { person: string; erfolge: { slug: string; erfolg: string; wert: number }[] };
      if (b.person !== server.wer) return { ok: false, json: async () => ({}) } as Response;
      server.puts.push(b.erfolge);
      server.liste.push(...b.erfolge.map(e => ({ ...e, am: "2026-01-01T00:00:00Z" })));
    }
    return { ok: true, json: async () => ({ person: server.wer, erfolge: [...server.liste] }) } as Response;
  };
  beforeEach(() => { server.wer = "s1"; server.liste = []; server.puts = []; vi.stubGlobal("fetch", vi.fn(falsch)); });

  it("meldet nur Neues und nie das Gerät", async () => {
    setze("hp_schichten_erfolge__s1", { freigeschaltet: ["erste"] });
    const lokal = lieseAlle("s1").map(w => (w.slug === "ruhe-safari"
      ? { ...w, erfolge: w.erfolge.map((e, i) => ({ ...e, erreicht: i === 0 })) } : w));
    await gleicheAb("s1", lokal);
    await gleicheAb("s1", lokal);
    expect(server.puts).toHaveLength(1);
    expect(server.puts[0].map(e => e.slug)).not.toContain("ruhe-safari");
  });

  it("schickt nichts, wenn inzwischen ein anderes Konto angemeldet ist", async () => {
    setze("hp_schichten_erfolge__s1", { freigeschaltet: ["erste"] });
    server.wer = "s2";
    expect(await gleicheAb("s1", lieseAlle("s1"))).toBeNull();
    expect(server.liste).toEqual([]);
  });

  it("zeigt Erfolge aus dem Konto auf einem leeren Gerät", () => {
    const leer = lieseAlle("s1");
    const ziel = leer.find(w => w.slug === "regeln")!.erfolge[0];
    const mit = mitKonto(leer, [{ slug: "regeln", erfolg: ziel.id, wert: 99, am: "2026-01-01T00:00:00Z" }]);
    const w = mit.find(x => x.slug === "regeln")!;
    expect(w.erreicht).toBe(1);
    expect(w.erfolge[0]).toMatchObject({ erreicht: true, wert: ziel.ziel });
    expect(localStorage.length).toBe(0);
  });
});
