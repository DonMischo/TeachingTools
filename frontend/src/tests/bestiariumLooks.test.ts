import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NPC_BERUFE } from "@/components/gebaeude/avatar";
import { avatarDatei } from "@/components/gebaeude/avatarModell";
import { avatarFuer } from "@/components/bestiarium/drei/leicht";
import { DORFLEUTE } from "@/lib/bestiarium/welt";

const alle = Object.entries(DORFLEUTE).flatMap(([ort, leute]) => leute.map(n => ({ ort, ...n })));

describe("NPC-Looks der Dorfleute", () => {
  it("avatarFuer wählt das Berufsmodell, ohne look bleibt es bei der Figur zur Pixelfigur", () => {
    expect(avatarFuer("townsfolk_m", "schmied_w")).toMatchObject({ npc: "schmied", form: "w" });
    expect(avatarFuer("townsfolk_m")).toEqual({ klasse: "normal", form: "m", haut: 0 });
    expect(avatarFuer("townsfolk_m", "unbekannt_x").npc).toBeUndefined();
    expect(avatarDatei(avatarFuer("king", "adlige_w"))).toBe("/modelle/avatare/npc_adlige_w.glb");
  });

  it("jeder look der Welt ist ein gültiger Beruf mit Modelldatei", () => {
    const mitLook = alle.filter(n => n.look);
    expect(mitLook.length).toBeGreaterThan(70);
    for (const n of mitLook) {
      const a = avatarFuer(n.figur, n.look);
      expect(a.npc, `${n.ort}/${n.id}`).toBeTruthy();
      expect((NPC_BERUFE as readonly string[]).includes(a.npc!), `${n.ort}/${n.id}`).toBe(true);
      expect(existsSync(join(__dirname, "../../public", avatarDatei(a))), `${n.ort}/${n.id}: ${avatarDatei(a)}`).toBe(true);
    }
  });

  it("jede Person hat in ihrem Ort eine eigene id (außer den Hütern) und die Berufe sind gut gemischt", () => {
    for (const [ort, leute] of Object.entries(DORFLEUTE)) {
      const ids = leute.filter(n => n.id !== "hueter").map(n => n.id);
      expect(new Set(ids).size, ort).toBe(ids.length);
    }
    const berufe = new Set(alle.map(n => n.look?.split("_")[0]).filter(Boolean));
    expect(berufe.size).toBe(NPC_BERUFE.length);
  });
});
