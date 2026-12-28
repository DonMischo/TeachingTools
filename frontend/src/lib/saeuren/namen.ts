/** Kartenspiel »Säuren und ihre Reste«: je Säure drei Karten (Name, Formel, Säurerest) und die Erklärung der Fallen. */
import { rng } from "@/lib/bausteine/rng";
import { SAEUREN, type SaeureF } from "./formeln";

export type KartenArt = "name" | "formel" | "rest";
export type Karte = { key: string; art: KartenArt; saeure: string; text: string; unten?: string };

export function karten(saat: number): Karte[] {
  const alle: Karte[] = SAEUREN.flatMap(s => [
    { key: `name-${s.id}`, art: "name" as const, saeure: s.id, text: s.name },
    { key: `formel-${s.id}`, art: "formel" as const, saeure: s.id, text: s.formel },
    { key: `rest-${s.id}`, art: "rest" as const, saeure: s.id, text: s.restFormel, unten: s.restName },
  ]);
  const r = rng(saat);
  for (let i = alle.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [alle[i], alle[j]] = [alle[j], alle[i]];
  }
  return alle;
}

const nach = (id: string): SaeureF => SAEUREN.find(s => s.id === id)!;
const SCHWEFEL = new Set(["h2so4", "h2so3"]);
const sulfFalle = (a: SaeureF, b: SaeureF) => a !== b && SCHWEFEL.has(a.id) && SCHWEFEL.has(b.id);
const SULF = "Sulfat und Sulfit verwechselt: Schwefelsäure H₂SO₄ bildet Sulfat SO₄²⁻, die Schweflige Säure H₂SO₃ hat ein O weniger und bildet Sulfit SO₃²⁻.";

/** null, wenn die drei Karten zusammengehören, sonst was nicht passt. */
export function pruefeDrei(drei: readonly Karte[]): string | null {
  const von = (art: KartenArt) => nach(drei.find(k => k.art === art)!.saeure);
  const name = von("name"), formel = von("formel"), rest = von("rest");
  if (name === formel && formel === rest) return null;
  if (sulfFalle(name, formel) || sulfFalle(formel, rest) || sulfFalle(name, rest)) return SULF;
  if (formel !== rest) {
    if (formel.h !== rest.h) return `Die Ladung passt nicht: ${formel.formel} gibt ${formel.h} H⁺ ab, also ist der Säurerest ${formel.h}-fach negativ geladen. ${rest.restFormel} gehört zu einer Säure mit ${rest.h} H⁺.`;
    return `Schau auf die Buchstaben: Gibt ${formel.formel} alle H⁺ ab, bleibt ${formel.restFormel} übrig, nicht ${rest.restFormel}.`;
  }
  return `Formel und Rest passen, der Name nicht: ${formel.formel} heißt ${formel.name}.`;
}
