import { describe, expect, it } from "vitest";
import { baumAnsicht, baumEreignis, leererBaumStand } from "@/lib/baum/sitzung";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Baumleben: Stand für die Sitzung", () => {
  it("meldet Quiz-Antworten, Quiz-Ende und ein Spielende und schreibt sie in den Verlauf", () => {
    let s = baumEreignis(leererBaumStand(), { art: "reiter", id: "bestimmen" });
    s = baumEreignis(s, { art: "reiter", id: "bestimmen" }); // doppelt zählt einmal
    s = baumEreignis(s, { art: "quiz", kind: "blatt", baum: "Hainbuche", ok: true });
    s = baumEreignis(s, { art: "quiz", kind: "foto", baum: "Esche", ok: false });
    s = baumEreignis(s, { art: "quizEnde", kind: "blatt", richtig: 7, von: 10 });
    s = baumEreignis(s, { art: "spiel", baum: "Rotbuche", punkte: 42, forst: false, alter: 180 });

    const a = baumAnsicht();
    const wert = (id: string) => (a.spalten.find(x => x.id === id) as { wert: (d: never) => unknown }).wert(s as never);
    expect(wert("quiz")).toBe(1);
    expect(wert("quote")).toBe(50);
    expect(wert("quiz-best")).toBe(7);
    expect(a.rang!.wert(s as never)).toBe(42);
    expect(a.geschafft!(s as never, "bestimmen")).toBe(true);
    const log = a.log!(s as never) as LogEintrag[];
    expect(log.map(e => e.text)).toEqual([
      "🌳 Reiter »Bäume bestimmen«",
      "Quiz Blätter: Hainbuche",
      "Quiz Fotos: Esche",
      "🏁 Quiz Blätter: 7 von 10 richtig",
      "🌱 Sei ein Baum: Rotbuche (Naturwald), 180 Jahre, 42 Punkte",
    ]);
    expect(log[1].ok).toBe(true);
    expect(log[2].ok).toBe(false);
  });
});
