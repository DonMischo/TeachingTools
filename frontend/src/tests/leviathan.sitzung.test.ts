/** Leviathan meldet Land, Runde, Lebensqualität und je gespielte Runde einen Logeintrag. */
import { describe, expect, it } from "vitest";
import { leereVerteilung, neuesSpiel, runde } from "@/lib/leviathan/motor";
import { leviathanAnsicht, leviathanStand } from "@/lib/leviathan/sitzung";
import { STANDARD_EINSTELLUNGEN } from "@/lib/leviathan/typen";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Leviathan im Sitzungsstand", () => {
  it("meldet eine gespielte Runde und loggt sie", () => {
    const z0 = neuesSpiel("nordisch", STANDARD_EINSTELLUNGEN, 42, "Testland");
    const z1 = runde(z0, leereVerteilung());
    const d = leviathanStand(z1);
    expect(d.land).toBe("Testland");
    expect(d.runde).toBe(z1.runde);
    const log = leviathanAnsicht().log!(d) as LogEintrag[];
    expect(log[0].text).toContain("Testland");
    expect(log.some(e => e.text.startsWith(`Runde ${z1.runde}`))).toBe(true);
    expect(leviathanAnsicht().spalten.find(s => s.id === "lq")).toBeTruthy();
  });
});
