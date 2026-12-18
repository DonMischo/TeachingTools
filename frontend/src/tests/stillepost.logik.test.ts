import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EMOJI_LISTE, EMOJIS, KANAELE, KANAL_IDS, kuerzen, pruefeEmoji, rauschen, rundenZahl, istBildAdresse,
} from "@/lib/stillepost/kanaele";
import { SAETZE, zufallsSaetze } from "@/lib/stillepost/saetze";

const backend = readFileSync(join(process.cwd(), "..", "api/routers/stillepost.py"), "utf8");

describe("Stille Post: Rechnung", () => {
  it("Telegramm kürzt auf 20 Zeichen", () => {
    expect(kuerzen("Der dicke Igel backt heute drei Kuchen")).toBe("Der dicke Igel backt");
    expect(Array.from(kuerzen("Der dicke Igel backt heute drei Kuchen")).length).toBe(20);
    expect(kuerzen("kurz")).toBe("kurz");
  });
  it("Rauschen ist deterministisch, längentreu und lässt Leerzeichen stehen", () => {
    const t = "Der dicke Igel backt Kuchen";
    const a = rauschen(t, 5);
    expect(a).toBe(rauschen(t, 5));
    expect(a.length).toBe(t.length);
    expect(a).toContain("▒");
    for (let i = 0; i < t.length; i++) if (t[i] === " ") expect(a[i]).toBe(" ");
    expect(new Set(Array.from({ length: 10 }, (_, s) => rauschen(t, s))).size).toBeGreaterThan(1);
  });
  it("Rauschen ersetzt etwa ein Drittel", () => {
    const t = "abcdefghij".repeat(30);
    const n = Array.from(rauschen(t, 3)).filter(c => c === "▒").length;
    expect(n).toBeGreaterThan(70);
    expect(n).toBeLessThan(130);
  });
  it("Emojis: nur der feste Satz, 1 bis 8", () => {
    expect(pruefeEmoji(["😀", "🐶"])).toBe(true);
    expect(pruefeEmoji([])).toBe(false);
    expect(pruefeEmoji(Array(9).fill("😀"))).toBe(false);
    expect(pruefeEmoji(["😀", "🧟"])).toBe(false);
    expect(pruefeEmoji("😀")).toBe(false);
    expect(new Set(EMOJI_LISTE).size).toBe(EMOJI_LISTE.length);
    expect(EMOJI_LISTE.length).toBeGreaterThanOrEqual(55);
  });
  it("Runden: höchstens n − 1", () => {
    expect(rundenZahl(2, KANAL_IDS)).toBe(1);
    expect(rundenZahl(10, ["a", "b"])).toBe(2);
    expect(rundenZahl(1, KANAL_IDS)).toBe(0);
  });
  it("Bild-Adresse wie im Server", () => {
    expect(istBildAdresse("data:image/png;base64,AAAA")).toBe(true);
    expect(istBildAdresse("data:image/svg+xml;base64,AAAA")).toBe(false);
    expect(istBildAdresse("data:image/png;base64," + "A".repeat(200_000))).toBe(false);
  });
});

describe("Stille Post: Startsätze", () => {
  it("mindestens 40, je 5 bis 120 Zeichen, keine Doppelten", () => {
    expect(SAETZE.length).toBeGreaterThanOrEqual(40);
    for (const s of SAETZE) { expect(s.length).toBeGreaterThanOrEqual(5); expect(s.length).toBeLessThanOrEqual(120); }
    expect(new Set(SAETZE).size).toBe(SAETZE.length);
  });
  it("Wortzahl bleibt kindgerecht", () => {
    for (const s of SAETZE) {
      const w = s.split(/\s+/).length;
      expect(w, s).toBeGreaterThanOrEqual(8);
      expect(w, s).toBeLessThanOrEqual(14);
    }
  });
  it("zufallsSaetze gibt n verschiedene", () => {
    const z = zufallsSaetze(12);
    expect(z).toHaveLength(12);
    expect(new Set(z).size).toBe(12);
    expect(zufallsSaetze(999)).toHaveLength(SAETZE.length);
  });
});

describe("Stille Post: Spiegel des Servers", () => {
  it("Kanäle wie im Backend", () => {
    expect(KANAL_IDS).toEqual(["blitz", "telegramm", "emoji", "bild", "rauschen"]);
    const ids = [...backend.matchAll(/^\s+"(\w+)": \("(?:text|emoji|bild)", [\d_]+\),$/gm)].map(m => m[1]);
    expect(ids).toEqual(KANAL_IDS);
    for (const k of KANAELE) expect(backend).toContain(`"${k.id}": ("${k.art}", ${k.grenze.toLocaleString("en").replace(/,/g, "_")})`);
  });
  it("Emoji-Satz wie im Backend", () => {
    const m = backend.match(/^EMOJIS = "(.*)"$/m);
    expect(m?.[1]).toBe(EMOJIS);
  });
});
