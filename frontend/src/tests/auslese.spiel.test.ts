import { describe, expect, it } from "vitest";
import { zufallsquelle } from "@/lib/bausteine/zufall";
import { SPIEL } from "@/lib/auslese/werte";
import { auffaelligkeit, aussehen } from "@/lib/auslese/zucht";
import {
  aktuelleRunde, eingetroffen, generationenZahl, jagdNr, neuesSpiel, spielzug, type Aktion, type Spiel,
} from "@/lib/auslese/spiel";

function funde(s: Spiel, z: () => number) {
  const pop = aktuelleRunde(s).gejagt.at(-1)!;
  return pop.map(f => {
    let k = 0;
    for (let b = 0; b < SPIEL.blicke; b++) if (z() < auffaelligkeit(aussehen(f))) k++;
    return k;
  });
}

/** Spielt eine Runde von der ersten Jagd bis hinter die letzte Pause. */
function jagen(s: Spiel, z: () => number) {
  while (s.phase === "jagd") {
    s = spielzug(s, { art: "gejagt", funde: funde(s, z) });
    s = spielzug(s, { art: "weiter" });
  }
  return s;
}

const fest: Aktion = { art: "festlegen", wie: "aehnlicher", warum: "zufall" };

describe("Spielverlauf", () => {
  it("läuft durch beide Runden bis zum Schluss", () => {
    const z = zufallsquelle(1);
    let s = jagen(spielzug(neuesSpiel(1), fest), z);
    expect(s.phase).toBe("aufloesung");
    s = spielzug(s, { art: "zweiteRunde" });
    expect(s.phase).toBe("vorhersageGleich");
    s = spielzug(s, { art: "festlegenGleich", tipp: "bleibt" });
    expect([s.gleich, generationenZahl(s), jagdNr(s)]).toEqual([true, 4, 1]);
    s = jagen(s, z);
    expect(s.phase).toBe("schluss");
    expect(s.runde1.fang).toHaveLength(8);
    expect(s.runde2.fang).toHaveLength(4);
    expect(s.runde1.gejagt).toHaveLength(9);
    expect(s.runde1.kontrolle).toHaveLength(9);
    expect(s.runde2.gejagt).toHaveLength(5);
    expect(s.runde2.kontrolle).toEqual([]);
    for (const pop of s.runde2.gejagt) for (const f of pop) expect(f).toEqual(s.runde2.gejagt[0][0]);
  });

  it("zählt die Jagd und ist zweimal aufgerufen dasselbe", () => {
    let s = neuesSpiel(3);
    const z = zufallsquelle(3);
    const zug = (a: Aktion) => {
      const vorher = structuredClone(s);
      const eins = spielzug(s, a);
      expect(spielzug(s, a)).toEqual(eins);
      expect(s).toEqual(vorher);
      s = eins;
    };
    zug(fest);
    expect(jagdNr(s)).toBe(1);
    zug({ art: "gejagt", funde: funde(s, z) });
    expect([s.phase, jagdNr(s)]).toEqual(["pause", 1]);
    expect(s.runde1.fang[0]).toBeGreaterThan(0);
    expect(s.runde1.gejagt[0]).toEqual(s.runde1.kontrolle[0]);
    zug({ art: "weiter" });
    expect([s.phase, jagdNr(s)]).toEqual(["jagd", 2]);
    zug({ art: "neu", seed: 9 });
    expect(s).toEqual(neuesSpiel(9));
  });

  it("ignoriert Aktionen, die nicht zur Phase passen", () => {
    const s = neuesSpiel(1);
    const falsch: Aktion[] = [
      { art: "gejagt", funde: [] }, { art: "weiter" }, { art: "zweiteRunde" }, { art: "festlegenGleich", tipp: "bleibt" },
    ];
    for (const a of falsch) expect(spielzug(s, a)).toBe(s);
    const j = spielzug(s, fest);
    expect(spielzug(j, fest)).toBe(j);
    expect(spielzug(j, { art: "weiter" })).toBe(j);
  });

  it("wird bei guten Spielern meist »ähnlicher«", () => {
    let treffer = 0;
    for (let seed = 1; seed <= 50; seed++) {
      if (eingetroffen(jagen(spielzug(neuesSpiel(seed), fest), zufallsquelle(seed + 1000))) === "aehnlicher") treffer++;
    }
    expect(treffer).toBeGreaterThan(35);
  });
});
