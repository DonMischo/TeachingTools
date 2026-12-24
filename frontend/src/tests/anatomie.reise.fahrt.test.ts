/** Reise eines Blutkörperchens: Spielablauf, Bewegung auf den Adern, Kamera, Ziffern, Nahbilder. */
import { describe, expect, it } from "vitest";
import {
  RUECKWEG, SICHT, ZOOM, abschnitt, aderVon, aeste, ausschnitt, bei, dauer, heimwaerts, hell, kamera, lage, laenge, marken, naechsterHalt, spur, start, waehle, weiter,
  type Punkt, type Stand,
} from "@/lib/anatomie/reise/fahrt";
import { NB, NH, ladung, mitLeben, teilchenIn, zeichneNahbild } from "@/lib/anatomie/reise/nahbild";
import { AUFTRAEGE, KREUZUNGEN, LUNGENRUNDE, ZIELE, kreuzung, linie, route } from "@/lib/anatomie/reise/netz";
import wege from "@/lib/anatomie/reise/wege.json";
import { TEILE } from "@/lib/anatomie/teile";

/** Bis zum Organ `ziel` abbiegen; liefert den Stand am Nahbild. */
function hin(z: Stand, ziel: string): Stand {
  for (const w of route(ziel, z.an)!) z = naechsterHalt(waehle(z, kreuzung(z.an)!.wahl.indexOf(w)));
  return z;
}
const zurueck = (z: Stand) => naechsterHalt(heimwaerts(z));
const zurStrecke = (q: Punkt, p: Punkt[]) => Math.min(...p.slice(1).map((b, i) => {
  const a = p[i], dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t);
}));

describe("Spielablauf", () => {
  it("der richtige Weg braucht bei jedem Auftrag genau eine Runde", () => {
    for (const a of AUFTRAEGE) {
      const am = hin(start(a), a);
      expect([am.phase, am.an, am.runde]).toEqual(["nahbild", a, 1]);
      const fertig = zurueck(am);
      expect([fertig.phase, fertig.runde], a).toEqual(["fertig", 1]);
      expect(lage(fertig)).toEqual([156, 163]);
    }
  });

  it("falsch abgebogen geht es einmal ganz herum zum selben Auftrag", () => {
    const falsch = hin(start("wade"), "niere");
    expect([falsch.phase, falsch.runde]).toEqual(["nahbild", 1]);
    const neu = zurueck(falsch);
    expect([neu.phase, neu.an, neu.auftrag, neu.runde]).toEqual(["kreuzung", "klappe", "wade", 2]);
    expect(zurueck(hin(neu, "wade")).phase).toBe("fertig");
  });

  it("der Rückweg vom Darm führt über Pfortader, Leber, Herz und Lunge", () => {
    let z = heimwaerts(hin(start("wade"), "darm"));
    const strecken = [z.weg.at(-1)];
    while (z.phase === "heim" || z.phase === "lunge") {
      z = weiter(z, 0.1);
      if (z.weg.at(-1) !== strecken.at(-1)) strecken.push(z.weg.at(-1));
    }
    expect(strecken.slice(0, 6)).toEqual(["v-pfortader", "v-leber", "v-cava-inferior", "rechtes-herz", "a-pulmonalis", "v-pulmonalis"]);
  });

  it("ist vom Ziel bis zur Lunge sauerstoffarm und danach wieder hell", () => {
    let z = heimwaerts(hin(start("wade"), "wade"));
    for (; z.phase === "heim" || z.phase === "lunge"; z = weiter(z, 0.1)) expect(hell(z), z.weg.at(-1)).toBe(z.weg.at(-1) === "v-pulmonalis");
    expect(hell(z)).toBe(true);
  });

  it("kennt zu jeder Strecke eine Ader und zu jedem Rückweg einen Namen", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    const rueck = [...ZIELE.flatMap(z => z.heim), ...LUNGENRUNDE.slice(1)];
    for (const s of rueck) expect(bekannt.has(RUECKWEG[s]!), s).toBe(true);
    for (const s of Object.keys(wege) as (keyof typeof wege)[]) expect(bekannt.has(aderVon(s)), s).toBe(true);
  });

  it("macht an einer Kreuzung jeden nachgezeichneten Ast antippbar", () => {
    const leer = { breite: 280, hoehe: 640, teile: [], ids: new Uint16Array(280 * 640), farben: new Uint8ClampedArray(280 * 640 * 4) };
    const z = start("wade"), b = ausschnitt(leer, z, 0);
    expect(b.teile.map(t => t.teil)).toEqual(kreuzung(z.an)!.wahl.map(w => w.ader));
    expect(new Set(b.ids)).toEqual(new Set([0, 1, 2]));
  });

  it("wählen geht nur an einer Kreuzung", () => {
    const z = waehle(start("bizeps"), 1);
    expect(waehle(z, 0)).toBe(z);
    expect(heimwaerts(z)).toBe(z);
  });
});

describe("Bewegung", () => {
  it("kommt auf jeder Strecke gleichmäßig voran, 1,5 bis 4 Sekunden lang", () => {
    for (const k of KREUZUNGEN) {
      for (const p of aeste(k.id)) {
        expect(dauer(p)).toBeGreaterThanOrEqual(1.5);
        expect(dauer(p)).toBeLessThanOrEqual(4);
      }
    }
    let z = waehle(start("wade"), 1);
    const schritte: number[] = [];
    while (z.phase === "unterwegs") {
      const vor = z.s;
      z = weiter(z, 0.1);
      if (z.phase === "unterwegs") schritte.push(z.s - vor);
    }
    expect(schritte.length).toBeGreaterThan(5);
    for (const d of schritte) expect(d).toBeCloseTo(schritte[0]);
  });

  it("auch mit den Pulsschüben nie rückwärts und immer auf der Ader", () => {
    let z = waehle(start("wade"), 1);
    z = naechsterHalt(z);
    z = waehle(z, 3);
    const p = abschnitt(z.weg);
    const wo = (q: Punkt) => {
      let s = 0;
      while (s < laenge(p) && Math.hypot(bei(p, s)[0] - q[0], bei(p, s)[1] - q[1]) > 0.3) s += 0.1;
      return s;
    };
    let zuvor = 0;
    for (; z.phase === "unterwegs"; z = weiter(z, 0.05)) {
      const q = lage(z);
      expect(zurStrecke(q, p)).toBeLessThan(0.01);
      expect(wo(q)).toBeGreaterThanOrEqual(zuvor - 0.2);
      zuvor = wo(q);
    }
  });

  it("die Spur trennt Hinweg und Rückweg", () => {
    const am = hin(start("wade"), "wade");
    expect(spur(am).heim).toEqual([]);
    const fertig = spur(zurueck(am));
    expect(fertig.hin.at(-1)).toEqual(linie(am.weg).at(-1));
    expect(fertig.heim.at(-1)).toEqual([156, 163]);
  });
});

describe("Kamera und Ziffern", () => {
  it("das Fenster bleibt im Bild", () => {
    for (const p of Object.values(wege).flat() as Punkt[]) {
      for (const zoom of [2, 3]) {
        const [x, y] = kamera(p, zoom, 280, 640);
        expect(x >= 0 && y >= 0 && x + SICHT / zoom <= 280 && y + SICHT / zoom <= 640).toBe(true);
      }
    }
  });

  it("jede Ziffer sitzt auf ihrem Ast, im Fenster und frei neben den anderen", () => {
    for (const k of KREUZUNGEN) {
      const orte = marken(k.id), zweige = aeste(k.id), zoom = ZOOM;
      const [x0, y0] = kamera(zweige[0][0], zoom, 280, 640);
      orte.forEach((o, i) => {
        expect(zurStrecke(o, zweige[i]), k.id).toBeLessThan(0.01);
        expect((o[0] - x0) * zoom >= 5 && (o[0] - x0) * zoom <= SICHT - 5, k.id).toBe(true);
        expect((o[1] - y0) * zoom >= 6 && (o[1] - y0) * zoom <= SICHT - 6, k.id).toBe(true);
        for (const q of orte.slice(i + 1)) expect(Math.hypot(o[0] - q[0], o[1] - q[1]) * zoom, k.id).toBeGreaterThanOrEqual(11);
      });
    }
  });
});

describe("Nahbilder", () => {
  const arten = [...new Set(ZIELE.map(z => z.art))];
  const bekannt = new Set(TEILE.map(t => t.id));

  it("haben für jedes Organ ein Bild mit bekannten Teilen, das sich bewegt und dabei die Teile behält", () => {
    for (const art of arten) {
      const b = zeichneNahbild(art);
      expect([b.breite, b.hoehe]).toEqual([NB, NH]);
      expect(b.teile.filter(t => !bekannt.has(t.teil))).toEqual([]);
      const a = mitLeben(b, art, 1), c = mitLeben(b, art, 1.5);
      expect(a.ids).toBe(b.ids);
      expect(a.farben).not.toEqual(c.farben);
    }
  });

  it("die Zelle gibt unterwegs Sauerstoff ab; Nährstoffe nur im Darm, Harnstoff nur in der Niere", () => {
    expect([ladung(0), ladung(199)]).toEqual([1, 0]);
    expect(ladung(120)).toBeLessThan(ladung(60));
    expect(arten.filter(a => teilchenIn(a).includes("naehr"))).toEqual(["duenndarm"]);
    expect(arten.filter(a => teilchenIn(a).includes("harn"))).toEqual(["niere"]);
  });
});
