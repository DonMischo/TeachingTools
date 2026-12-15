import { beforeEach, describe, expect, it } from "vitest";
import { AUFGABEN, fuehreAus, pruefe, verfolge } from "@/lib/hacking/assembler";
import { ERFOLGE, assemblerAufgabe, lade, markiere, rundeEnde, segmenteEbene } from "@/lib/hacking/fortschritt";
import { ausfuehren, erzeuge, neueSitzung, vervollstaendige } from "@/lib/hacking/konsolenhack";
import { zufall } from "@/lib/hacking/zufall";

describe("Assembler zum Zusehen", () => {
  it("jede Aufgabe hat einen Tipp, und die Schritt-Ansicht stimmt mit der Ausführung überein", () => {
    for (const a of AUFGABEN) {
      expect(a.tipp.length).toBeGreaterThan(20);
      expect(pruefe(a, a.referenz).ok).toBe(true);
      for (const t of a.tests) {
        const s = verfolge(a.referenz, t.ein, 500);
        expect(s[s.length - 1].ende).toBe(true);
        expect(s[s.length - 1].ausgabe).toEqual(fuehreAus(a.referenz, t.ein).ausgabe);
      }
    }
  });
  it("beschreibt die Schritte in Worten", () => {
    const s = verfolge([{ op: "IN" }, { op: "ADD", arg: "3" }, { op: "OUT" }], [4]);
    expect(s[0].text).toContain("ACC ist jetzt 4");
    expect(s[1].text).toContain("4 → 7");
    expect(s[2].ausgabe).toEqual([7]);
  });
});

describe("Tab im Konsolen-Hack", () => {
  const server = erzeuge(zufall(5), 0);
  it("ergänzt Befehle", () => {
    expect(vervollstaendige(server, neueSitzung(), "he").text).toBe("help ");
    expect(vervollstaendige(server, neueSitzung(), "l").moeglich.sort()).toEqual(["login", "ls"]);
  });
  it("ergänzt Ordner bei cd und Dateien bei cat", () => {
    const s = neueSitzung();
    expect(vervollstaendige(server, s, "cd lo").text).toBe("cd logs/");
    expect(vervollstaendige(server, s, "cd no").text).toBe("cd notizen/");
    expect(vervollstaendige(server, s, "cat re").text).toBe("cat readme.txt");
    expect(vervollstaendige(server, s, "cat lo").text).toBe("cat logs/"); // Ordner werden wie in der Shell als Pfadstück ergänzt
    const innen = ausfuehren(server, s, "cd logs").sitzung;
    expect(vervollstaendige(server, innen, "cd ").text).toBe("cd ..");
    expect(vervollstaendige(server, innen, "cat s").text).toBe("cat system.log");
  });
  it("rät beim Login nichts", () => {
    expect(vervollstaendige(server, neueSitzung(), "login ").text).toBe("login ");
  });
});

describe("Speichern und Erfolge", () => {
  beforeEach(() => localStorage.clear());
  it("merkt sich Bestwerte, Runden, Ebenen und Aufgaben", () => {
    rundeEnde("breach", 300); rundeEnde("breach", 100); rundeEnde("terminal", 0);
    segmenteEbene(2, 150); assemblerAufgabe(0, 200);
    const s = lade();
    expect(s.best.breach).toBe(300);
    expect(s.runden.breach).toBe(2);
    expect(s.siege.breach).toBe(2);
    expect(s.siege.terminal ?? 0).toBe(0);
    expect(s.segmente).toEqual([0, 0, 150]);
    expect(s.assembler[0]).toBe(200);
  });
  it("meldet neue Erfolge genau einmal", () => {
    expect(rundeEnde("breach", 100).map(e => e.id)).toContain("erster-hack");
    expect(rundeEnde("breach", 100).map(e => e.id)).not.toContain("erster-hack");
    expect(markiere("klammer").map(e => e.id)).toEqual(["klammer"]);
    expect(markiere("klammer")).toEqual([]);
  });
  it("hat eindeutige Kennungen und beginnt ohne Erfolge", () => {
    expect(new Set(ERFOLGE.map(e => e.id)).size).toBe(ERFOLGE.length);
    expect(ERFOLGE.every(e => e.wert(lade()) < e.ziel)).toBe(true);
  });
});
