import { describe, expect, it } from "vitest";
import caves from "@/lib/bestiarium/texte/caves.json";
import castle from "@/lib/bestiarium/texte/castle.json";
import dark from "@/lib/bestiarium/texte/dark_forest.json";
import forest from "@/lib/bestiarium/texte/forest.json";
import graveyard from "@/lib/bestiarium/texte/graveyard.json";
import moor from "@/lib/bestiarium/texte/moor.json";
import mountains from "@/lib/bestiarium/texte/mountains.json";
import mythic from "@/lib/bestiarium/texte/mythic_forest.json";
import village from "@/lib/bestiarium/texte/village.json";
import waters from "@/lib/bestiarium/texte/waters.json";

type Eintrag = { hintergrund?: { de: string }; wiki?: { de?: { summary: string; origin_and_history: string; stories_and_traits: string; today: string; think_about_it: string } };
  quiz?: { frage: { de: string }; antworten: { de: string[] } }[] };
const REGIONEN: Record<string, Record<string, Eintrag>> = { caves, castle, dark_forest: dark, forest, graveyard, moor, mountains, mythic_forest: mythic, village, waters } as never;

/** Fragen, deren Antwort sinngemäß im Text steht, auch wenn die Wortprobe sie nicht findet (von Hand geprüft) */
const GEPRUEFT = new Set(["castle/enfield/Der Bär", "forest/dryad/Sie stirbt mit ihm", "forest/munjya/Im Pipal-Baum", "forest/bifang/Eins", "graveyard/lemures/Im Mai",
  "moor/cat-s-th/Nach der neunten", "mountains/vishap/In der Nähe von Wasserstellen", "village/sanni-yakuma/Achtzehn", "village/onry/Goryō-Verehrung",
  "village/majini/Er nahm sie in sich auf", "waters/nuggle/Er ist wie ein Rad", "forest/huli-jing/Daji"]);
const norm = (s: string) => s.toLowerCase().replace(/[»«"“”„.,;:!?()]/g, " ");

describe("Studieren: Die Lösung steht im Wiki-Text", () => {
  it("Die richtige Antwort jeder Quizfrage (die erste) lässt sich im Text des Wesens finden", () => {
    const fehlen: string[] = [];
    for (const [region, texte] of Object.entries(REGIONEN)) {
      for (const [id, v] of Object.entries(texte)) {
        const w = v.wiki?.de;
        if (!w || !v.quiz) continue;
        const text = norm([w.summary, w.origin_and_history, w.stories_and_traits, w.today, w.think_about_it, v.hintergrund?.de ?? ""].join(" "));
        for (const q of v.quiz) {
          const a = q.antworten.de[0];
          const worte = norm(a).split(/\s+/).filter(x => x.length >= 4);
          const belegt = worte.length ? worte.some(x => text.includes(x.slice(0, Math.max(4, x.length - 2)))) : text.includes(norm(a).trim());
          if (!belegt && !GEPRUEFT.has(`${region}/${id}/${a}`)) fehlen.push(`${region}/${id}: ${q.frage.de} => ${a}`);
        }
      }
    }
    expect(fehlen).toEqual([]);
  });
  it("Huli jing: Der Text nennt Daji (Frage zum Roman »Fengshen Yanyi«)", () => {
    const e = (forest as unknown as Record<string, { wiki: { de: { stories_and_traits: string }; en: { stories_and_traits: string } } }>)["huli-jing"];
    expect(e.wiki.de.stories_and_traits).toContain("Daji");
    expect(e.wiki.en.stories_and_traits).toContain("Daji");
  });
});
