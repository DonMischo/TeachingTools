import { describe, expect, it } from "vitest";
import { KARTEN, SPIELBARE_REGIONEN } from "@/lib/bestiarium/daten";
import { ARENA, ARENA_PAUSE_MS, arenaRuhtBis, REZEPTE, rezeptFehlt } from "@/lib/bestiarium/gegenstaende";
import { HUETER_FOKUS, HUETER_RANG, REGION_TIEFE } from "@/lib/bestiarium/gegner";
import { hilfAn, hilfsmittel, hilfUmschalten } from "@/lib/bestiarium/hilfsmittel";
import { fangJeRegion, leererStand } from "@/lib/bestiarium/stand";
import { gebieteDerStufe, gebietStufe, pruefungKey, pruefungNachtragen, pruefungOffen, stufeVon } from "@/lib/bestiarium/stufen";
import { REISE_STOFFE, ZUGAENGE } from "@/lib/bestiarium/zugang";
import { verliesFuer } from "@/lib/bestiarium/verlies";
import { neuerKampf, ZEITEN } from "@/lib/gebaeude/kampf";

describe("Stufenprüfung", () => {
  it("Hüter spielen immer eine Stufe über ihrem Gebiet, Burgherrin Mechthild als Stufe 3", () => {
    for (const r of SPIELBARE_REGIONEN) expect(HUETER_RANG[r], r).toBe(Math.min(5, gebietStufe(r) + 1));
    expect(gebietStufe("castle")).toBe(2);
    expect(HUETER_RANG.castle).toBe(3);
  });
  it("jeder Hüter einer Stufe hat einen anderen Schwerpunkt", () => {
    for (const nr of [1, 2, 3]) {
      const fokus = gebieteDerStufe(nr).map(r => HUETER_FOKUS[r]);
      expect(fokus.every(Boolean), `Stufe ${nr}`).toBe(true);
      expect(new Set(fokus).size, `Stufe ${nr}`).toBe(fokus.length);
    }
  });
  it("die Stufe steigt erst mit der Prüfung nach den drei Hütern", () => {
    const hueter = gebieteDerStufe(1);
    const s = { ...leererStand(), hueter };
    expect(pruefungOffen(s, 1)).toBe(true);
    expect(stufeVon(s).nr).toBe(1);
    expect(stufeVon({ ...s, hueter: [...hueter, pruefungKey(1)] }).nr).toBe(2);
    expect(pruefungOffen({ ...s, hueter: [...hueter, pruefungKey(1)] }, 1)).toBe(false);
    expect(pruefungOffen(leererStand(), 1)).toBe(false);
  });
  it("alte Spielstände bekommen die schon geschafften Prüfungen nachgetragen, neue nicht", () => {
    const alt = pruefungNachtragen({ ...leererStand(), hueter: [...gebieteDerStufe(1), ...gebieteDerStufe(2)] });
    expect(alt.pruefungV).toBe(1);
    expect(alt.hueter).toEqual(expect.arrayContaining([pruefungKey(1), pruefungKey(2)]));
    expect(stufeVon(alt).nr).toBe(3);
    const neu = pruefungNachtragen(leererStand());
    expect(neu.hueter ?? []).toEqual([]);
    expect(pruefungNachtragen(neu)).toBe(neu);
  });
});

describe("Zugang: Stoffe liegen in leichteren Gebieten", () => {
  it("jeder Stoff für den Reisebedarf kommt aus einem Gebiet, das leichter ist als das Ziel", () => {
    for (const z of ZUGAENGE) {
      const r = REISE_STOFFE.find(x => x.fuer === z.ding);
      if (!r) continue;   // Wissen von Leuten (Kunde) steht in KUNDE
      const quelle = "verlies" in r.quelle ? r.quelle.verlies : r.quelle.trainer.split(":")[0];
      expect(gebietStufe(quelle), `${z.region} braucht ${r.stoff} aus ${quelle}`).toBeLessThan(gebietStufe(z.region));
    }
  });
});

describe("Schmiede: epische Stücke aus drei magischen, das Amulett aus allen epischen Arten", () => {
  it("epische Rezepte brauchen drei Stück des magischen Vorgängers", () => {
    for (const id of ["schuppenhandschuhe", "runenglasstab", "mondsilberreif", "schattenstiefel", "mondsilberbeutel"]) {
      const r = REZEPTE.find(x => x.id === id)!;
      expect(Object.values(r.zutaten).filter(n => n === 3).length, id).toBe(1);
    }
    const amulett = REZEPTE.find(x => x.id === "sternenamulett")!;
    for (const id of ["schuppenhandschuhe", "runenglasstab", "mondsilberreif", "schattenstiefel", "mondsilberbeutel", "sternenkern"]) expect(amulett.zutaten[id], id).toBe(1);
    expect(rezeptFehlt({ ...leererStand(), taler: 5000, tasche: [] }, amulett).length).toBeGreaterThan(0);
  });
});

describe("Arena: fünf Ränge mit Ruhezeit", () => {
  it("ein Rang je Stufe, nach dem Antreten ruht er", () => {
    expect(ARENA.map(r => r.nr)).toEqual([1, 2, 3, 4, 5]);
    expect(arenaRuhtBis(leererStand(), 2)).toBe(0);
    expect(arenaRuhtBis({ ...leererStand(), arenaPause: { 2: 5 + ARENA_PAUSE_MS } }, 2)).toBe(5 + ARENA_PAUSE_MS);
  });
});

describe("Verliese: das Wesen im Innersten wechselt", () => {
  it("nach jedem geschafften Verlies zieht ein anderes Wesen ein, solange es mehrere gibt", () => {
    const region = "forest";
    const wesen = KARTEN.filter(k => k.region === region);
    let geprueft = 0;
    for (let nr = 0; nr < 40 && geprueft < 6; nr++) {
      const bosse = [0, 1, 2].map(mal => verliesFuer("saat", region, nr, "hoehleneingang", wesen, mal, 1));
      if (bosse.some(b => !b || b.spass)) continue;
      const ids = bosse.map(b => b!.boss.id);
      expect(ids[1], `Stelle ${nr}`).not.toBe(ids[0]);
      geprueft++;
    }
    expect(geprueft).toBeGreaterThan(0);
  });
  it("Verlies-Tiefe bleibt wie früher gestaffelt", () => {
    expect(REGION_TIEFE.village).toBe(1);
    expect(REGION_TIEFE.mythic_forest).toBe(5);
  });
});

describe("Teleportstein und Hilfsmittel", () => {
  it("zählt gefangene Wesen je Region", () => {
    const wesen = KARTEN.find(k => k.region === "village" && k.id !== "mimic")!;
    const f = fangJeRegion({ ...leererStand(), karten: { [wesen.id]: "getroffen" } });
    expect(f.village.hat).toBe(1);
    expect(f.village.alle).toBeGreaterThan(1);
    expect(f.forest.hat).toBe(0);
  });
  it("Hilfsmittel lassen sich mit einem Häkchen an- und ausschalten", () => {
    const s = { ...leererStand(), tasche: ["fackel", "sonnenhut", "kiesel"] };
    expect(hilfsmittel(s).sort()).toEqual(["fackel", "sonnenhut"]);
    expect(hilfAn(s, "fackel")).toBe(true);
    const aus = hilfUmschalten(hilfUmschalten(s, "fackel"), "sonnenhut");
    expect(hilfAn(aus, "fackel")).toBe(false);
    expect(hilfAn(aus, "sonnenhut")).toBe(false);
    expect(hilfAn(hilfUmschalten(aus, "sonnenhut"), "sonnenhut")).toBe(true);
  });
});

describe("Augenspiel: mehr Augen, die meisten zeigen den Weg", () => {
  it("Anzahl der Augen wächst mit der Stufe und die Mehrheit gibt die Richtung vor", () => {
    expect([ZEITEN.leicht.augen, ZEITEN.mittel.augen, ZEITEN.schwer.augen]).toEqual([2, 3, 5]);
    for (const stufe of ["leicht", "mittel", "schwer"] as const) {
      let gegenlaeufig = 0;
      for (let i = 0; i < 200; i++) {
        const k = neuerKampf("ausweichen", stufe, Math.random);
        expect(k.augen).toHaveLength(ZEITEN[stufe].augen);
        const dafuer = k.augen.filter(a => a === k.richtung).length;
        expect(dafuer * 2).toBeGreaterThan(k.augen.length);
        if (dafuer < k.augen.length) gegenlaeufig++;
      }
      if (stufe === "leicht") expect(gegenlaeufig).toBe(0); else expect(gegenlaeufig).toBeGreaterThan(0);
    }
  });
});
