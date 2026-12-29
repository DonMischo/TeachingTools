/**
 * Das Netz zum Selberbauen: Rechnung, Übungsstoff und Aufträge.
 *
 * Die Aufträge leben davon, dass etwas zuverlässig schiefgeht und sich dann
 * reparieren lässt. Beides ist hier festgehalten — sonst steht eine Klasse vor
 * einem Fehler, der nicht kommt, oder vor einem Ziel, das nicht erreichbar ist.
 */
import { describe, expect, it } from "vitest";
import {
  baue, durchgang, fehlerVon, gradient, landkarte, miss, quote, rueckwaerts, schritt, stellschrauben, vorwaerts,
  type Fall, type Netz,
} from "@/lib/ki/netzbau";
import { PRUEFUNG_JE, SEITE, UEBUNG_JE, UEBUNG_SEED, alsFall, gesichter, pruefungsstapel, punkte, punktstapel, type Hand } from "@/lib/ki/gesichter";
import {
  AUFTRAEGE, GRUNDAUFBAU, MAX_NEURONEN, MAX_SCHICHTEN, NETZ_SEED, RATEN,
  type Aufbau, type GemalteHand, type Lage,
} from "@/lib/ki/netzauftraege";

const HAENDE = ["ada", "bo", "cem"] as const;
const PRUEFUNG = pruefungsstapel();

function stoff(a: Aufbau) {
  if (a.aufgabe !== "gesichter") return { ...punktstapel(a.aufgabe), aus: 2, ein: 2 };
  const uebung = gesichter(a.haende.filter((h): h is GemalteHand => h !== "ich"), a.je, UEBUNG_SEED).map(alsFall);
  return { uebung, pruefung: PRUEFUNG.map(alsFall), aus: 3, ein: SEITE * SEITE };
}

/** Üben wie die Station; `bis` hört auf, sobald die Lage passt. */
function uebe(a: Aufbau, max: number, bis?: (l: Lage) => boolean, seed = NETZ_SEED, start?: Netz) {
  const { uebung, pruefung, ein, aus } = stoff(a);
  let netz = start ?? baue([ein, ...a.verdeckt, aus], seed);
  let alt = Infinity;
  let spruenge = 0;
  let lage!: Lage;
  for (let i = 1; i <= max; i++) {
    netz = durchgang(netz, uebung, a.rate, i);
    const u = miss(netz, uebung);
    if (u.fehler > alt * 1.15 && u.fehler > 0.1) spruenge++;
    alt = u.fehler;
    if (!bis && i < max) continue;
    const jeHand: Partial<Record<Hand, ReturnType<typeof miss>>> = {};
    if (a.aufgabe === "gesichter") for (const h of HAENDE) jeHand[h] = miss(netz, PRUEFUNG.filter(g => g.hand === h).map(alsFall));
    lage = { aufbau: a, durchgaenge: i, uebung: u, pruefung: miss(netz, pruefung), jeHand, spruenge, eigenesErkannt: false };
    if (bis?.(lage)) return { lage, netz, da: true };
  }
  return { lage, netz, da: false };
}

describe("Die Rechnung", () => {
  it("verteilt den Fehler richtig rückwärts (Gegenprobe durch Wackeln an jedem Gewicht)", () => {
    const faelle: Fall[] = punkte("spirale", 6, 5);
    for (const form of [[2, 3, 2], [2, 4, 3, 2], [2, 3, 4, 2, 2]]) {
      const n = baue(form, 11);
      const g = gradient(n, faelle);
      const h = 1e-5;
      for (const teil of ["w", "b"] as const) {
        n[teil].forEach((x, s) => x.forEach((_, i) => {
          const mit = (d: number) => {
            const k: Netz = { form: n.form, w: n.w.map(y => y.slice()), b: n.b.map(y => y.slice()) };
            k[teil][s][i] += d;
            return miss(k, faelle).fehler;
          };
          expect(g[teil][s][i], `${form} ${teil}[${s}][${i}]`).toBeCloseTo((mit(h) - mit(-h)) / (2 * h), 7);
        }));
      }
    }
  });

  it("gibt Anteile, die zusammen 1 ergeben, auch bei riesigen Gewichten", () => {
    const n = baue([2, 4, 3], 1);
    n.w[1].fill(900);
    n.w[1][0] = -900;
    const { werte } = vorwaerts(n, [1, 1]);
    expect(werte[2].reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(Number.isFinite(fehlerVon(vorwaerts(n, [1, 1]), 0))).toBe(true);
  });

  it("verändert beim Nachstellen nie das alte Netz und zählt die Stellschrauben", () => {
    const n = baue([2, 3, 2], 1);
    const vorher = [...n.w[0]];
    const f = punkte("ring", 4, 1);
    schritt(n, gradient(n, f), 1);
    durchgang(n, f, 1, 1);
    expect([...n.w[0]]).toEqual(vorher);
    expect(stellschrauben(n)).toBe(2 * 3 + 3 + 3 * 2 + 2);
  });

  it("macht in der Zeitlupe ein einzelnes Beispiel mit einem Schritt besser", () => {
    const { uebung } = stoff(GRUNDAUFBAU);
    const n = baue([100, 6, 3], NETZ_SEED);
    for (const f of uebung.slice(0, 9)) {
      const d = vorwaerts(n, f.ein);
      const neu = schritt(n, rueckwaerts(n, d, f.ziel), GRUNDAUFBAU.rate);
      expect(fehlerVon(vorwaerts(neu, f.ein), f.ziel)).toBeLessThan(fehlerVon(d, f.ziel));
    }
  });

  it("übt reproduzierbar und bleibt bei jeder Lernrate und Größe eine Zahl", () => {
    const { uebung } = stoff(GRUNDAUFBAU);
    const einmal = () => durchgang(baue([100, 4, 3], 5), uebung, 1, 1).w[0][7];
    expect(einmal()).toBe(einmal());
    for (const rate of RATEN) {
      const verdeckt = new Array<number>(MAX_SCHICHTEN).fill(MAX_NEURONEN);
      const { netz } = uebe({ ...GRUNDAUFBAU, verdeckt, rate }, 15);
      expect(netz.w.every(w => w.every(Number.isFinite)), `Lernrate ${rate}`).toBe(true);
    }
  });

  it("zeichnet für jedes Neuron eine Landkarte", () => {
    const k = landkarte(baue([2, 3, 2], 1), 6);
    expect(k.map(s => s.length)).toEqual([3, 2]);
    expect(k[1][0][8] + k[1][1][8]).toBeCloseTo(1);
  });
});

describe("Der Übungsstoff", () => {
  it("gibt gleichem Seed gleiche Zeichnungen und jede Miene gleich oft", () => {
    expect(gesichter(HAENDE, 2, 1)).toEqual(gesichter(HAENDE, 2, 1));
    const g = gesichter(["bo"], 4, 1);
    expect([0, 1, 2].map(m => g.filter(x => x.miene === m).length)).toEqual([4, 4, 4]);
  });

  it("stellt kein Prüfungsbild ins Übungsheft, auch nicht verschoben", () => {
    const text = (g: (typeof PRUEFUNG)[number]) => alsFall(g).ein.join("");
    const heft = new Set(gesichter(HAENDE, UEBUNG_JE, UEBUNG_SEED).map(text));
    expect(PRUEFUNG.filter(g => heft.has(text(g)))).toEqual([]);
    for (const h of HAENDE) for (const m of [0, 1, 2]) {
      expect(PRUEFUNG.filter(g => g.hand === h && g.miene === m), `${h} ${m}`).toHaveLength(PRUEFUNG_JE);
    }
  });

  it("hält die Zeichnungen einer Hand gleich, egal wer sonst dabei ist", () => {
    const nurCem = gesichter(["cem"], 2, 1);
    expect(gesichter(HAENDE, 2, 1).filter(g => g.hand === "cem")).toEqual(nurCem);
  });
});

describe("Die Aufträge", () => {
  const auftrag = (id: string) => AUFTRAEGE.find(a => a.id === id)!;

  it("Grundstellung: kommt mit vielen Startwerten an", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const { lage } = uebe(GRUNDAUFBAU, 60, undefined, seed);
      expect(quote(lage.uebung), `Startwert ${seed}`).toBe(1);
      expect(quote(lage.pruefung), `Startwert ${seed}`).toBeGreaterThanOrEqual(0.85);
    }
  });

  it("die erste Schicht achtet mehr auf den Mund als auf die Augen", () => {
    // Das behauptet das Fazit des ersten Auftrags, also muss es stimmen.
    for (let seed = 1; seed <= 5; seed++) {
      const { netz } = uebe(GRUNDAUFBAU, 60, undefined, seed);
      let auge = 0;
      let mund = 0;
      netz.w[0].forEach((w, i) => { if (Math.floor((i % 100) / SEITE) < 4) auge += Math.abs(w) / 40; else mund += Math.abs(w) / 60; });
      expect(mund / auge, `Startwert ${seed}`).toBeGreaterThan(1.25);
    }
  });

  it("Zu klein: zwei Neuronen reichen nie, drei reichen", () => {
    const a = auftrag("netz-klein");
    for (const seed of [1, 2, NETZ_SEED, 4, 5]) {
      const { lage } = uebe(a.aufbau, 400, undefined, seed);
      expect(a.schritte[0].wenn(lage), `Startwert ${seed}: ${quote(lage.uebung)}`).toBe(true);
      expect(uebe(a.aufbau, 400, a.schritte[1].wenn, seed).da, `Startwert ${seed}`).toBe(false);
      expect(uebe({ ...a.aufbau, verdeckt: [3] }, 600, a.schritte[1].wenn, seed).da, `drei, Startwert ${seed}`).toBe(true);
    }
  });

  it("Zu hastig: der Fehler springt, mit kleiner Lernrate klappt es", () => {
    const a = auftrag("netz-hastig");
    for (const seed of [1, 2, NETZ_SEED, 4, 5]) expect(uebe(a.aufbau, 80, a.schritte[0].wenn, seed).da, `Startwert ${seed}`).toBe(true);
    for (const rate of [0.1, 0.3, 1, 3]) expect(uebe({ ...a.aufbau, rate }, 200, a.schritte[1].wenn).da, `Lernrate ${rate}`).toBe(true);
  });

  it("Auswendig gelernt: Übungsheft perfekt, Prüfung nicht — mehr Bilder helfen", () => {
    const a = auftrag("netz-auswendig");
    for (const seed of [1, 2, NETZ_SEED, 4, 5]) {
      const { lage, netz } = uebe(a.aufbau, 200, undefined, seed);
      expect(a.schritte[0].wenn(lage), `Startwert ${seed}: ${quote(lage.pruefung)}`).toBe(true);
      // Weiter mit dem auswendig gelernten Netz, wie es die Lernenden tun.
      expect(uebe({ ...a.aufbau, je: 8 }, 200, a.schritte[1].wenn, seed, netz).da, `Startwert ${seed}`).toBe(true);
    }
  });

  it("Unfair geübt: nur Cem funktioniert, mit allen wird es fair", () => {
    const a = auftrag("netz-unfair");
    for (const seed of [1, 2, NETZ_SEED, 4, 5]) {
      const { lage, netz } = uebe(a.aufbau, 60, undefined, seed);
      expect(a.schritte[0].wenn(lage), `Startwert ${seed}`).toBe(true);
      expect(uebe({ ...a.aufbau, haende: [...HAENDE] }, 200, a.schritte[1].wenn, seed, netz).da, `Startwert ${seed}`).toBe(true);
    }
  });

  it("kein Auftrag ist schon vor dem ersten Durchgang geschafft", () => {
    for (const a of AUFTRAEGE) {
      const { uebung, pruefung, ein, aus } = stoff(a.aufbau);
      const n = baue([ein, ...a.aufbau.verdeckt, aus], NETZ_SEED);
      const lage: Lage = { aufbau: a.aufbau, durchgaenge: 0, uebung: miss(n, uebung), pruefung: miss(n, pruefung), jeHand: {}, spruenge: 0, eigenesErkannt: false };
      expect(a.schritte[0].wenn(lage), a.id).toBe(false);
    }
  });

  it("die Spirale braucht mehr als vier Neuronen", () => {
    const spirale: Aufbau = { ...GRUNDAUFBAU, aufgabe: "spirale", rate: 1 };
    const gut = (l: Lage) => quote(l.pruefung) >= 0.97;
    expect(uebe({ ...spirale, verdeckt: [3] }, 500, gut).da).toBe(false);
    expect(uebe({ ...spirale, verdeckt: [8, 8] }, 900, gut).da).toBe(true);
  });
});
