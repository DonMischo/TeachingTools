/** Klikk meldet neutral, was gewählt wurde: Challenges, Faktenchecks, Wahlen im Chat. */
import { describe, expect, it } from "vitest";
import { agbAkzeptiert, challengePosten, faktencheck, neuerStand, onboardingFertig, profil, recht, starte } from "@/lib/klikk/motor";
import { klikkAnsicht, klikkEreignisse, leererKlikkStand, mitKlikk } from "@/lib/klikk/sitzung";
import { mitLog } from "@/lib/simStand";
import type { LogEintrag } from "@/lib/sitzung/typen";
import type { ChatId, Stand } from "@/lib/klikk/typen";

function angemeldet(): Stand {
  let s = starte(neuerStand(7));
  s = profil(s, "testi", 16, 14);
  s = agbAkzeptiert(s, 3);
  for (const r of ["kontakte", "mitteilungen", "standort", "mikrofon"] as const) s = recht(s, r, false);
  return onboardingFertig(s);
}

const melde = (a: Stand, b: Stand) =>
  klikkEreignisse(a, b).reduce((x, e) => mitLog(x, e.text, e.ok), mitKlikk(leererKlikkStand(), b));

describe("Klikk im Sitzungsstand", () => {
  it("meldet eine mitgemachte Challenge und einen Faktencheck", () => {
    const a = angemeldet();
    const b = faktencheck(challengePosten(a, "spiegel", false), "p1", "fake", true);
    const k = melde(a, b);
    const ansicht = klikkAnsicht();
    expect(ansicht.spalten.find(s => s.id === "challenges")!.wert(k)).toBe(1);
    expect(ansicht.spalten.find(s => s.id === "checks")!.wert(k)).toBe("1/1");
    const log = ansicht.log!(k) as LogEintrag[];
    expect(log.map(e => e.text)).toContain("Challenge mitgemacht: 🪞 #SpiegelTanz");
    expect(log.find(e => e.text.startsWith("Faktencheck"))).toMatchObject({ text: "Faktencheck: als Fake eingestuft", ok: true });
  });

  it("loggt eine Wahl im Chat mit der vorgegebenen Antwort, Schweigen als »nicht reagiert«", () => {
    const a = angemeldet();
    const b = structuredClone(a);
    b.chats.lea = [...b.chats.lea, { id: "w1", von: "Lea", text: "?", tag: 0, uhr: 900,
      wahl: { id: "test", optionen: [{ id: "ja", text: "Klar, bin dabei" }], gewaehlt: "ja" } }];
    b.chats.mo = [...b.chats.mo, { id: "w2", von: "Mo", text: "?", tag: 0, uhr: 900,
      wahl: { id: "test2", optionen: [{ id: "x", text: "x" }], gewaehlt: "still" } }];
    const texte = klikkEreignisse(a, b).map(e => e.text);
    expect(texte).toContain("Lea: »Klar, bin dabei«");
    expect(texte).toContain("Mo: nicht reagiert");
    const k = mitKlikk(leererKlikkStand(), b);
    expect(k.still).toBeGreaterThanOrEqual(1);
    expect((Object.keys(b.chats) as ChatId[]).length).toBeGreaterThan(0);
  });
});
