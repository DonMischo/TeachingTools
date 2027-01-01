// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fluesse, messreihe, rechenwegGeraet } from "@/lib/tiefblau/anzeige";
import { hinweis } from "@/lib/tiefblau/hinweise";
import { VERSUCHE } from "@/lib/tiefblau/versuche";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { AUFTRAEGE, auftragNach } from "@/lib/tiefblau/auftraege";
import { befehle, geraetAufstellen, rechne, weiter } from "@/lib/tiefblau/lauf";
import { STUNDE, TAG } from "@/lib/tiefblau/schritt";
import type { Befehl, GeraetArt } from "@/lib/tiefblau/typen";

const bau = (geraet: GeraetArt, raum: string, t = 0): Befehl => ({ t, art: "bauen", geraet, raum });
const lauf = (t: number, ...befehle: Befehl[]) => rechne({ auftrag: AUFTRAEGE[0].id, befehle, t });

describe("Gerätekarten", () => {
  // Der Elektrolyseur regelt sich selbst: eine Stunde nehmen, in der er gerade läuft.
  const mitElektrolyse = Array.from({ length: 48 }, (_, h) => lauf((h + 1) * STUNDE, bau("elektrolyseur", "schlaf"))).find(s => s.geraete[0].laeuft)!;
  const alles = rechne({ auftrag: "allein", t: 3 * STUNDE, befehle: [bau("waescher", "technik"), bau("becken", "garten"), bau("turbine", "garten"), bau("kuehlgeraet", "klasse")] });
  const ofen = rechne({ auftrag: "der-kalk", t: STUNDE, befehle: [bau("kalkofen", "schlaf")] });
  const kuehlung = rechne({ auftrag: "heiss", t: 12 * STUNDE, befehle: [bau("tauscher", "technik")] });
  const station = auftragNach("station").start();
  befehle(station, bau("turbine", "klasse", station.t));
  while (station.t < 16 * STUNDE) weiter(station);
  // Alle erforschten Geräte in einer Station auf offener See.
  const see = auftragNach("offen").start({ saat: 3 });
  for (const [g, r] of [["steuerrechner", "schlaf"], ["h2tank", "technik"], ["brennstoffzelle", "klasse"], ["sabatier", "technik"], ["entsalzer", "technik"], ["akkubank", "technik"], ["thermo", "schlaf"]] as const) geraetAufstellen(see, g, r);
  see.wasserstoff = 900; see.strom.versorgung = 0; see.strom.akku = 0.2 * see.strom.akkuMax;
  for (let i = 0; i < 12; i++) weiter(see);
  const z = [station, see, alles, ofen, kuehlung, lauf(TAG, bau("waescher", "klasse"), bau("luefter", "klasse"), bau("sensor", "schlaf")), mitElektrolyse];
  // Geregelte Geräte ruhen zeitweise: nur die laufenden prüfen, aber jede Art muss einmal dabei sein.
  const laufende = z.flatMap(s => s.geraete.filter(g => g.laeuft && !GERAETE[g.art].passiv).map(g => [g.art, g, s] as const));
  it("jede Geräteart kommt vor", () => expect(new Set(laufende.map(([art]) => art))).toEqual(new Set(Object.keys(GERAETE).filter(a => !GERAETE[a as GeraetArt].passiv))));
  it.each(laufende)("%s: hinein ist gleich heraus, für Masse und Energie", (_, g, s) => {
    const f = fluesse(s, g);
    for (const art of ["stoff", "energie"] as const) {
      const summe = (l: typeof f.hinein) => l.filter(x => x.art === art).reduce((n, x) => n + x.menge, 0);
      expect(summe(f.heraus)).toBeCloseTo(summe(f.hinein), 6);
    }
  });
});

describe("Hinweise führen Schritt für Schritt weiter", () => {
  const t = 2 * TAG;
  it("schweigt, solange es der Crew gut geht", () => expect(hinweis(lauf(STUNDE), [])).toBeNull());
  it("erst messen", () => expect(hinweis(lauf(t), [])).toMatch(/Luftsensor/));
  it("dann der Versuch", () => expect(hinweis(lauf(t, bau("sensor", "schlaf")), [])).toMatch(/Versuch/));
  it("Sauerstoff hilft nicht", () => expect(hinweis(lauf(t, bau("sensor", "schlaf"), bau("elektrolyseur", "klasse")), [])).toMatch(/nicht gebessert/));
  it("nach dem Versuch das Gerät", () => expect(hinweis(lauf(t, bau("sensor", "schlaf")), ["kalkwasser"])).toMatch(/Welches Gerät/));
  it("der Weg der Luft zum Wäscher", () => expect(hinweis(lauf(5.2 * TAG, bau("sensor", "schlaf"), bau("waescher", "technik", 1.5 * TAG)), ["kalkwasser"])).toMatch(/Wie kommt die Luft/));
  it("mit Lüfter ist alles gesagt", () => expect(hinweis(lauf(3 * TAG, bau("sensor", "schlaf"), bau("waescher", "technik", 1.5 * TAG), bau("luefter", "klasse", 1.5 * TAG)), ["kalkwasser"])).toBeNull());
});

describe("Hinweise der übrigen Aufträge", () => {
  const h = (auftrag: string, t: number, versuche: string[], ...befehle: Befehl[]) => hinweis(rechne({ auftrag, befehle, t }), versuche);
  it("zeigen erst auf den Versuch, dann auf das Gerät", () => {
    expect(h("wasser-spalten", 2 * TAG, [])).toMatch(/Versuch/);
    expect(h("wasser-spalten", 2 * TAG, ["hofmann"])).toMatch(/Welches Gerät/);
    expect(h("der-kalk", 2 * TAG, [])).toMatch(/Versuch/);
    expect(h("der-kalk", 2 * TAG, ["brennen"])).toMatch(/Welches Gerät/);
    expect(h("licht", TAG, [])).toMatch(/Versuch/);
  });
  it("erkennen die typischen Irrwege", () => {
    expect(h("der-kalk", 2 * TAG, [], bau("waescher", "klasse"))).toMatch(/teilen sich/);
    expect(h("heiss", TAG / 4, [], bau("kuehlgeraet", "technik"))).toMatch(/Kühlgerät/);
    expect(h("regler", TAG, ["schwelle"])).toMatch(/Reparatur/);
  });
  it("sagen nichts mehr, wenn die Lösung steht", () => {
    expect(h("wasser-spalten", 3 * TAG, ["hofmann"], bau("elektrolyseur", "klasse"))).toBeNull();
    expect(h("der-kalk", 3 * TAG, ["brennen"], bau("kalkofen", "technik"))).toBeNull();
  });
});

describe("Aufträge und Versuche passen zusammen", () => {
  it("jede Frage hat eine richtige Antwort und lauter eigene Kennungen", () => {
    const fragen = [...AUFTRAEGE.filter(a => !a.frei).flatMap(a => [a.vorhersage, a.erklaerung]), ...Object.values(VERSUCHE).flatMap(v => [v.vorher, v.warum])];
    for (const f of fragen) { expect(f.wahl.map(w => w.id)).toContain(f.richtig); expect(new Set(f.wahl.map(w => w.id)).size).toBe(f.wahl.length); }
  });
  it("jeder Versuch schaltet in seinem Auftrag auch etwas frei", () => {
    for (const a of AUFTRAEGE) for (const v of a.versuche) {
      expect(VERSUCHE[v]).toBeDefined();
      expect(v === "schwelle" ? a.regelbar : a.geraete.some(g => GERAETE[g].versuch === v), `${a.id}: ${v}`).toBe(true);
    }
  });
});

it("der Rechenweg des Algenbeckens nennt, was bremst", () => {
  const z = rechne({ auftrag: "licht", t: STUNDE, befehle: [bau("becken", "garten")] });
  expect(rechenwegGeraet(z, z.geraete.find(g => g.art === "becken")!).at(-1)).toMatch(/Es bremst/);
});

it("der Sensor kennt nur die Zeit seit seinem Einbau", () => {
  const z = lauf(TAG, bau("sensor", "schlaf", TAG / 2));
  expect(messreihe(z, "klasse")).toBeNull();
  expect(messreihe(z, "schlaf")![0].t).toBeGreaterThanOrEqual(TAG / 2);
  expect(messreihe(z, "schlaf")!.at(-1)!.t).toBe(TAG);
});
