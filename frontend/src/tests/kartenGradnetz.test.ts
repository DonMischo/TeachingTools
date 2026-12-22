import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { breiteText, istTag, laengeText, ortText, sonnenOrt, uhrText, verdeckt, zone, zuOrt, zuVektor } from "@/lib/karten/gradnetz";

describe("Gradnetz", () => {
  it("rechnet Orte hin und zurück", () => {
    for (const [b, l] of [[0, 0], [51, 11], [-34, 151], [43, -112], [80, -179]]) {
      const o = zuOrt(zuVektor(b, l, 2));
      expect(o.breite).toBeCloseTo(b); expect(o.laenge).toBeCloseTo(l);
    }
  });
  it("liegt genau auf der Textur der three.js-Kugel (u = Länge, v = Breite)", () => {
    const g = new THREE.SphereGeometry(1, 36, 18), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 40; i < p.count - 40; i += 7) {
      const v = zuVektor(uv.getY(i) * 180 - 90, uv.getX(i) * 360 - 180);
      expect(v[0]).toBeCloseTo(p.getX(i), 5); expect(v[1]).toBeCloseTo(p.getY(i), 5); expect(v[2]).toBeCloseTo(p.getZ(i), 5);
    }
  });
  it("mittags um 12 Uhr MEZ steht die Sonne über 15° Ost und wandert nach Westen", () => {
    expect(sonnenOrt("dezember", 12)).toEqual({ breite: -23.5, laenge: 15 });
    expect(sonnenOrt("maerz", 13)).toEqual({ breite: 0, laenge: 0 });
    expect(sonnenOrt("juni", 18).laenge).toBe(-75);
    expect(sonnenOrt("juni", 0).laenge).toBe(-165);
  });
  it("Polarnacht und Polartag hinter dem Polarkreis, nicht davor", () => {
    const stunden = Array.from({ length: 24 }, (_, h) => h);
    const tag = (b: number, t: "juni" | "dezember") => stunden.map((h) => istTag({ breite: b, laenge: 20 }, sonnenOrt(t, h)));
    expect(tag(70, "dezember").some(Boolean)).toBe(false);
    expect(tag(70, "juni").every(Boolean)).toBe(true);
    expect(tag(60, "dezember").some(Boolean)).toBe(true);
    expect(tag(-70, "dezember").every(Boolean)).toBe(true);
  });
  it("schreibt Koordinaten deutsch", () => {
    expect(breiteText(-23.5, 1)).toBe("23,5° S");
    expect(laengeText(-112)).toBe("112° W");
    expect(laengeText(180)).toBe("180°");
    expect(laengeText(-0.2)).toBe("0°");
    expect(ortText({ breite: 51.2, laenge: 11.1 })).toBe("51° N, 11° O");
    expect(uhrText(23.9999)).toBe("00:00");
  });
  it("kennt die Zonen und verdeckte Punkte", () => {
    expect([0, 51, -51, 80].map(zone)).toEqual(["Tropen", "nördliche gemäßigte Zone", "südliche gemäßigte Zone", "nördliche Polarzone"]);
    expect(verdeckt([3.5, 0, 0], zuVektor(0, 0, 1.01))).toBe(false);
    expect(verdeckt([3.5, 0, 0], zuVektor(0, 180, 1.01))).toBe(true);
    expect(verdeckt([3.5, 0, 0], [0, 1.27, 0])).toBe(false);
  });
});
