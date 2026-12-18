/**
 * Die Ereignisse an den Übergängen: ein Stoß, ein Schalter, Strom, Licht, Wärme —
 * jedes einmal, mit Zahlen, die zur Formel passen, und jedes Mal gleich.
 */
import { afterEach, describe, expect, it } from "vitest";
import { Ablauf, spule, wende } from "@/lib/physik/kern/ablauf";
import { Beobachter, zahl, type LaborEreignis } from "@/lib/physik/kern/ereignis";
import { amTeil, fuegeTeilHinzu, neuerAufbau, verbinde, wand, type Aufbau, type TeilArt } from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { Welt } from "@/lib/physik/kern/welt";

const welten: Welt[] = [];
afterEach(() => { while (welten.length) welten.pop()!.zerstoere(); });

function teil(a: Aufbau, art: TeilArt, pos: { x: number; y: number }, werte: Record<string, number> = {}, winkel = 0) {
  return fuegeTeilHinzu(a, art, pos, { ...standardWerteTeil(art), ...werte }, winkel);
}
const links = (id: string) => amTeil(id, { x: -0.03, y: 0 });
const rechts = (id: string) => amTeil(id, { x: 0.03, y: 0 });

/** Rechnet `s` Sekunden und sammelt alle Ereignisse. */
function lauf(a: Aufbau, s: number, vorSchritt?: (w: Welt, t: number) => void): LaborEreignis[] {
  const w = new Welt(a);
  welten.push(w);
  const b = new Beobachter(a);
  const alle: LaborEreignis[] = [];
  for (let i = 0; i < Math.round(s * 60); i++) {
    vorSchritt?.(w, i / 60);
    w.schritt();
    alle.push(...b.beobachte(w));
  }
  return alle;
}

/** Batterie → Schalter → Strahler (halb Licht, halb Wärme), Brett im Strahl. */
function lichtkette() {
  let a = neuerAufbau();
  const bat = teil(a, "batterie", { x: 0, y: 2 }, { spannung: 12, innenwiderstand: 0 }); a = bat.aufbau;
  a = verbinde(a, "schraube", amTeil(bat.id), wand({ x: 0, y: 2 })).aufbau;
  const s = teil(a, "strahler", { x: 0, y: 1 }, { widerstand: 4, wirkungsgrad: 0.5, strahlen: 3 }); a = s.aufbau;
  a = verbinde(a, "schraube", amTeil(s.id), wand({ x: 0, y: 1 })).aufbau;
  const schalter = teil(a, "schalter", { x: 0.4, y: 2 }, { geschlossen: 0 }); a = schalter.aufbau;
  a = verbinde(a, "schraube", amTeil(schalter.id), wand({ x: 0.4, y: 2 })).aufbau;
  const brett = teil(a, "brett", { x: 0.7, y: 1 }, { laenge: 0.6, dicke: 0.02 }, Math.PI / 2); a = brett.aufbau;
  a = verbinde(a, "schraube", amTeil(brett.id), wand({ x: 0.7, y: 1 })).aufbau;
  a = verbinde(a, "kabel", rechts(bat.id), links(schalter.id)).aufbau;
  a = verbinde(a, "kabel", rechts(schalter.id), rechts(s.id)).aufbau;
  a = verbinde(a, "kabel", links(s.id), links(bat.id)).aufbau;
  return { a, bat, s, schalter, brett };
}

describe("zahl", () => {
  it("setzt Komma und gültige Stellen", () => {
    expect(zahl(0.9604)).toBe("0,960");
    expect(zahl(36)).toBe("36,0");
    expect(zahl(1234.5)).toBe("1235");
    expect(zahl(0)).toBe("0");
  });
});

describe("Der Stoß", () => {
  it("meldet den Aufprall einer Kugel mit E = ½·m·v² und den eingesetzten Zahlen", () => {
    const k = teil(neuerAufbau(), "kugel", { x: 0, y: 1 }, { durchmesser: 0.04 });
    const ereignisse = lauf(k.aufbau, 1);
    const stoss = ereignisse.filter(e => e.art === "stoss");
    expect(stoss.length).toBeGreaterThan(0);
    const e = stoss[0];
    const v = e.werte.find(w => w.name === "Aufprallgeschwindigkeit")!.wert;
    const m = e.werte.find(w => w.name === "wirksame Masse")!.wert;
    const ek = e.werte.find(w => w.name === "Bewegungsenergie")!.wert;
    // Aus rund 1 m Höhe fällt etwas mit v ≈ √(2·g·h) ≈ 4 m/s.
    expect(v).toBeGreaterThan(3);
    expect(v).toBeLessThan(5);
    expect(ek).toBeCloseTo(0.5 * m * v * v, 9);
    expect(e.rechnung.formel).toBe("E = ½·m·v²");
    expect(e.rechnung.eingesetzt).toContain(zahl(v));
    expect(e.rechnung.ergebnis).toBe(`${zahl(ek)} J`);
  });

  it("meldet dasselbe Paar nicht zweimal in kurzer Folge", () => {
    const k = teil(neuerAufbau(), "kugel", { x: 0, y: 0.5 }, { durchmesser: 0.04 });
    const ts = lauf(k.aufbau, 3).filter(e => e.art === "stoss").map(e => e.t);
    for (let i = 1; i < ts.length; i++) expect(ts[i] - ts[i - 1]).toBeGreaterThanOrEqual(0.25 - 1e-9);
  });
});

describe("Die Kette Schalter → Strom → Licht → Wärme", () => {
  it("meldet jeden Übergang genau einmal und in der Reihenfolge der Ursachen", () => {
    const { a, schalter, s, brett } = lichtkette();
    const ereignisse = lauf(a, 30, (w, t) => { if (t >= 0.5 && t < 0.5 + 1 / 60) w.setzeTeilWert(schalter.id, { geschlossen: 1 }); });

    const art = (x: string, von?: string) => ereignisse.filter(e => e.art === x && (!von || e.von === von));
    expect(art("kontakt")).toHaveLength(1);
    expect(art("kontakt")[0].titel).toBe("Schalter schließt");
    expect(art("strom", s.id)).toHaveLength(1);
    expect(art("licht", brett.id)).toHaveLength(1);
    // Die andere Hälfte der 36 W bleibt im Strahler und heizt ihn in rund 20 s um 2 K.
    expect(art("waerme", s.id)).toHaveLength(1);

    // Ursache vor Wirkung.
    const t = (x: LaborEreignis[]) => x[0].t;
    expect(t(art("kontakt"))).toBeLessThanOrEqual(t(art("strom", s.id)));
    expect(t(art("strom", s.id))).toBeLessThanOrEqual(t(art("licht", brett.id)));
    expect(t(art("licht", brett.id))).toBeLessThan(t(art("waerme", s.id)));
  });

  it("rechnet P = U·I mit den Zahlen des Kreises", () => {
    const { a, schalter, s } = lichtkette();
    const strom = lauf(a, 1.5, (w, t) => { if (t >= 0.5 && t < 0.5 + 1 / 60) w.setzeTeilWert(schalter.id, { geschlossen: 1 }); })
      .find(e => e.art === "strom" && e.von === s.id)!;
    expect(strom.rechnung.formel).toBe("P = U·I");
    // 12 V über 4 Ω: 3 A, 36 W.
    expect(strom.werte.find(w => w.name === "Stromstärke")!.wert).toBeCloseTo(3, 2);
    expect(strom.rechnung.ergebnis).toBe(`${zahl(36, 3)} W`);
  });

  it("bleibt still, solange der Schalter offen ist", () => {
    const { a } = lichtkette();
    const ereignisse = lauf(a, 3).filter(e => e.art !== "stoss");
    expect(ereignisse).toEqual([]);
  });

  it("liefert bei jedem Lauf dieselben Ereignisse", () => {
    const { a, schalter } = lichtkette();
    const schliesse = (w: Welt, t: number) => { if (t >= 0.5 && t < 0.5 + 1 / 60) w.setzeTeilWert(schalter.id, { geschlossen: 1 }); };
    const erste = lauf(a, 5, schliesse);
    const zweite = lauf(a, 5, schliesse);
    expect(zweite).toEqual(erste);
  });
});

describe("Zurückspulen", () => {
  it("baut aus Aufbau und Eingaben denselben Versuch wieder auf", () => {
    const { a, schalter, brett } = lichtkette();
    // Live: Schalter bei 0,5 s, aufgezeichnet.
    const ablauf = new Ablauf();
    const w = new Welt(a);
    welten.push(w);
    const b = new Beobachter(a);
    const live: LaborEreignis[] = [];
    for (let i = 0; i < 6 * 60; i++) {
      if (i === 30) {
        const e = { t: w.t, art: "wert" as const, teil: schalter.id, werte: { geschlossen: 1 } };
        ablauf.nimm(e);
        wende(w, e);
      }
      w.schritt();
      live.push(...b.beobachte(w));
    }
    expect(ablauf.spulbar).toBe(true);

    const nochmal = spule(a, ablauf.eingaben, 6);
    welten.push(nochmal.welt);
    expect(nochmal.ereignisse).toEqual(live);
    expect(nochmal.welt.t).toBeCloseTo(w.t, 9);
    expect(nochmal.welt.uebertemperatur(brett.id)).toBeCloseTo(w.uebertemperatur(brett.id), 12);
  });

  it("hält an jedem Ereignis den Zustand von damals", () => {
    const { a, schalter, s } = lichtkette();
    const schliesse = [{ t: 0.5, art: "wert" as const, teil: schalter.id, werte: { geschlossen: 1 } }];
    const voll = spule(a, schliesse, 3);
    welten.push(voll.welt);
    const strom = voll.ereignisse.find(e => e.art === "strom" && e.von === s.id)!;
    // Eine Sekunde vor dem Ereignis fließt noch nichts, danach schon.
    const davor = spule(a, schliesse, strom.t - 0.1);
    const danach = spule(a, schliesse, strom.t + 0.1);
    welten.push(davor.welt, danach.welt);
    expect(Math.abs(davor.welt.stromMessung(s.id).strom)).toBeLessThan(1e-3);
    expect(Math.abs(danach.welt.stromMessung(s.id).strom)).toBeGreaterThan(1);
  });
});
