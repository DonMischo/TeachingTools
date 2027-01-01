// @vitest-environment node
import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { AUFTRAEGE, RAEUME } from "@/lib/tiefblau/auftraege";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { LEUTE } from "@/lib/tiefblau/schritt";

const namen = [
  "titel", "meer", "funk", "ende-geschafft", "ende-kapsel",
  ...AUFTRAEGE.map(a => `auftrag-${a.id}`), ...Object.keys(RAEUME).map(a => `raum-${a}`), ...Object.keys(GERAETE).map(a => `geraet-${a}`), ...LEUTE.map(p => `crew-${p.id}`),
];
it.each(namen)("das Bild »%s« liegt bereit", n => expect(existsSync(`public/tiefblau/${n}.webp`)).toBe(true));
