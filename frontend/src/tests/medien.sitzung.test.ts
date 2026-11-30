/** Geschichte der Medien meldet geschaffte Stationen, gelöste Demos und Rekorde an die Sitzung. */
import { describe, expect, it } from "vitest";
import { leer, mitErprobt, mitStation } from "@/lib/medien/fortschritt";
import { MEDIEN } from "@/lib/medien/medien";
import { leererMedienStand, medienAnsicht, medienTexte, mitFortschritt } from "@/lib/medien/sitzung";
import { mitLog } from "@/lib/simStand";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Medien im Sitzungsstand", () => {
  it("meldet eine geschaffte Station und loggt sie", () => {
    const erste = MEDIEN[0];
    const vorher = leer();
    const nachher = mitErprobt("morse")(mitStation(erste.id)(vorher));
    let s = mitFortschritt(leererMedienStand(), nachher);
    for (const t of medienTexte(vorher, nachher)) s = mitLog(s, t, true);
    const a = medienAnsicht();
    expect(a.geschafft!(s, erste.id)).toBe(true);
    expect(a.spalten.find(x => x.id === "demos")!.wert(s)).toBe(1);
    const texte = (a.log!(s) as LogEintrag[]).map(e => e.text);
    expect(texte).toContain(`Station geschafft: ${erste.icon} ${erste.name}`);
    expect(texte).toContain("Demo gelöst: ⚡ SOS gefunkt");
  });

  it("loggt nichts, wenn sich nichts ändert", () => {
    const f = mitStation(MEDIEN[0].id)(leer());
    expect(medienTexte(f, f)).toEqual([]);
  });
});
