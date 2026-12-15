import { describe, expect, it } from "vitest";
import { KARTEN, karteMit } from "@/lib/bestiarium/daten";
import { auftauchenGeht, auslegen, EREIGNISSE, freieWesen, wannPasst, wegGehen, istTat, NUR_EREIGNIS, fensterUmschalten, gastDa, gastVermerken, istNacht, kerzenUmschalten, lockenGeht, schlafen, vampirKommt, vampirVermerken } from "@/lib/bestiarium/ereignisse";
import { DINGE, KOEDER_REZEPTE, rezeptFehlt, schmieden } from "@/lib/bestiarium/gegenstaende";
import { leererStand } from "@/lib/bestiarium/stand";
import { versatzBis } from "@/lib/bestiarium/zeit";
import { begehbar, DORFLEUTE } from "@/lib/bestiarium/welt";
import { ORTE } from "@/lib/bestiarium/welt";

const SCHLAFRAUM = "city-wirtshaus0-og1";

describe("Särge der Gruft", () => {
  it("Strzyga, Nachzehrer und Pocong kommen nur aus der Gruft, nicht frei auf dem Friedhof", () => {
    const saerge = EREIGNISSE.filter(e => e.art === "sarg");
    expect(saerge.map(e => e.wesen).sort()).toEqual(["nachzehrer", "pocong", "strzyga"]);
    for (const e of saerge) {
      expect(e.ort, e.id).toBe("graveyard-gruft0");
      expect(NUR_EREIGNIS.has(e.wesen), e.id).toBe(true);
      expect(KARTEN.find(k => k.id === e.wesen)?.region, e.id).toBe("graveyard");
    }
    const frei = freieWesen("graveyard").map(k => k.id);
    for (const id of NUR_EREIGNIS) expect(frei, id).not.toContain(id);
    expect(frei.length).toBe(KARTEN.filter(k => k.region === "graveyard").length - 3);
    expect(freieWesen("caves").some(k => k.id === "mimic")).toBe(false);
  });
  it("nachts die Sichel, jederzeit mit Münze; danach Ruhe bis zur nächsten Nacht oder Pause", () => {
    const strzyga = EREIGNISSE.find(e => e.id === "strzyga")!, nachzehrer = EREIGNISSE.find(e => e.id === "nachzehrer")!;
    let s = { ...leererStand(), tasche: ["muenze"] };
    expect(lockenGeht(s, strzyga)).toEqual({ ok: false, grund: "tag" });
    expect(lockenGeht(s, nachzehrer)).toEqual({ ok: true });
    s = auslegen(s, nachzehrer, 1000);
    expect(s.tasche).toEqual([]);
    expect(lockenGeht({ ...s, tasche: ["muenze"] }, nachzehrer, 2000)).toEqual({ ok: false, grund: "pause" });
    s = schlafen(s);
    expect(lockenGeht(s, strzyga)).toEqual({ ok: true });
    s = auslegen(s, strzyga);
    expect(lockenGeht(s, strzyga)).toEqual({ ok: false, grund: "nacht-schon" });
  });
});

describe("Ereignisse der Hauptstadt", () => {
  it("jedes Ereignis hat ein Wesen und einen Köder, die es gibt; die Lockplätze sind begehbar", () => {
    for (const e of EREIGNISSE) {
      expect(KARTEN.some(k => k.id === e.wesen), e.id).toBe(true);
      if (e.koeder) expect(istTat(e) ? DINGE[e.koeder] : DINGE[e.koeder]?.art, e.id).toEqual(istTat(e) ? expect.anything() : "koeder");
      if (e.ort && e.p) {
        const k = ORTE[e.ort!];
        expect(k, e.id).toBeDefined();
        expect(begehbar(k, e.p), `${e.id} bei ${e.p}`).toBe(true);
      }
    }
  });
  it("Rezepte für Köder: aus Fundstücken und Gaben, der Fallensteller steht in der Stadt", () => {
    // Der Fallensteller macht Köder und Reisebedarf (Fackel, Bettrolle, Moorschuhe, Bergausrüstung: zugang.ts)
    for (const r of KOEDER_REZEPTE) { expect(["koeder", "reise"], r.id).toContain(DINGE[r.ergebnis]?.art); for (const z of Object.keys(r.zutaten)) expect(DINGE[z], `${r.id}: ${z}`).toBeDefined(); }
    const s = { ...leererStand(), taler: 100, tasche: ["feder", "feder", "bernstein"] };
    expect(rezeptFehlt(s, KOEDER_REZEPTE[0])).toEqual([]);
    const n = schmieden(s, "koeder_samt");
    expect(n.tasche).toEqual(["koeder_samt"]);
    expect(n.taler).toBe(40);
    expect((DORFLEUTE.city ?? []).some(p => p.laden === "koeder")).toBe(true);
    // jeder Köder aus dem Verzeichnis der Ereignisse lässt sich herstellen
    for (const e of EREIGNISSE.filter(x => x.koeder && x.art === "koeder")) expect(KOEDER_REZEPTE.some(r => r.ergebnis === e.koeder), e.id).toBe(true);
  });
  it("Schlafen: bis zur Nacht, dann bis zum Morgen; der Morgen löscht Kerzen und Fenster", () => {
    let s = leererStand();
    expect(istNacht(s)).toBe(false);
    s = schlafen(s);
    expect(istNacht(s)).toBe(true);
    expect(s.nachtNr).toBe(1);
    s = fensterUmschalten(kerzenUmschalten(s, SCHLAFRAUM), SCHLAFRAUM);
    expect(s.dunkel).toEqual([SCHLAFRAUM]);
    expect(s.fensterAuf).toEqual([SCHLAFRAUM]);
    s = schlafen(s);
    expect(istNacht(s)).toBe(false);
    expect(s.dunkel).toEqual([]);
    expect(s.fensterAuf).toEqual([]);
    expect(schlafen(s).nachtNr).toBe(2);   // die nächste Nacht ist eine neue
  });
  it("Der Vampir kommt nur nachts zu dem, der im Dunkeln mit offenem Fenster schläft, einmal je Nacht", () => {
    let s = schlafen(leererStand());
    expect(vampirKommt(s, SCHLAFRAUM)).toBe(false);                                       // Kerzen brennen, Fenster zu
    s = kerzenUmschalten(s, SCHLAFRAUM);
    expect(vampirKommt(s, SCHLAFRAUM)).toBe(false);                                       // Fenster noch zu
    s = fensterUmschalten(s, SCHLAFRAUM);
    expect(vampirKommt(s, SCHLAFRAUM)).toBe(true);
    expect(vampirKommt(s, "city")).toBe(false);                                           // nicht auf der Straße
    expect(vampirKommt(s, "village-haus0")).toBe(false);                                  // nicht im Dorf
    s = vampirVermerken(s);
    expect(vampirKommt(s, SCHLAFRAUM)).toBe(false);                                       // diese Nacht war er schon da
    const nacht2 = fensterUmschalten(kerzenUmschalten(schlafen(schlafen(s)), SCHLAFRAUM), SCHLAFRAUM);
    expect(vampirKommt(nacht2, SCHLAFRAUM)).toBe(true);                                   // in der nächsten Nacht wieder
    const tag = { ...nacht2, nacht: false };
    expect(vampirKommt(tag, SCHLAFRAUM)).toBe(false);
  });
  it("Köder: Sukkubus und Inkubus nur nachts und mit dem richtigen Köder, der Köder ist danach verbraucht", () => {
    const e = EREIGNISSE.find(x => x.id === "sukkubus")!;
    const mit = { ...leererStand(), tasche: ["koeder_samt", "koeder_samt"] };
    expect(lockenGeht(mit, e)).toEqual({ ok: false, grund: "tag" });
    const nachts = schlafen(mit);
    expect(lockenGeht({ ...nachts, tasche: [] }, e)).toEqual({ ok: false, grund: "koeder" });
    expect(lockenGeht({ ...nachts, tasche: ["koeder_silber"] }, e)).toEqual({ ok: false, grund: "koeder" });   // falscher Köder
    expect(lockenGeht(nachts, e)).toEqual({ ok: true });
    const danach = auslegen(nachts, e);
    expect(danach.tasche).toEqual(["koeder_samt"]);
    expect(lockenGeht(danach, e)).toEqual({ ok: false, grund: "nacht-schon" });
    expect(lockenGeht(schlafen(schlafen(danach)), e)).toEqual({ ok: true });           // eine neue Nacht
  });
  it("Imp und Poltergeist jederzeit, mit Pause", () => {
    const e = EREIGNISSE.find(x => x.id === "imp")!;
    const s = { ...leererStand(), tasche: ["koeder_zucker", "koeder_zucker"] };
    expect(lockenGeht(s, e, 1000)).toEqual({ ok: true });
    const danach = auslegen(s, e, 1000);
    expect(lockenGeht(danach, e, 1000 + 60_000)).toEqual({ ok: false, grund: "pause" });
    expect(lockenGeht(danach, e, 1000 + 11 * 60_000)).toEqual({ ok: true });
  });
  it("Der Wasserspeier wacht nachts einmal je Nacht auf", () => {
    const e = EREIGNISSE.find(x => x.id === "wasserspeier")!;
    expect(gastDa(leererStand(), e)).toBe(false);
    const nacht = schlafen(leererStand());
    expect(gastDa(nacht, e)).toBe(true);
    expect(gastDa(gastVermerken(nacht, e.id), e)).toBe(false);
  });
});

describe("Auftauchen: Wesen, die sich nur zu ihrer Zeit zeigen", () => {
  const auf = EREIGNISSE.filter(e => e.art === "auftauchen");
  const TAGE = (m: number, d: number) => new Date(2026, m, d, 12).getTime();
  it("acht Wesen, nur über ihr Ereignis, an begehbaren und erreichbaren Orten ihrer Region", () => {
    expect(auf.map(e => e.wesen).sort()).toEqual(["kelpie", "krampus", "lorelei", "nessie", "perchta", "unicorn", "werewolf", "will-o-the-wisp"]);
    for (const e of auf) {
      const k = KARTEN.find(x => x.id === e.wesen)!;
      expect(k.region, e.id).toBe(e.ort);
      expect(NUR_EREIGNIS.has(e.wesen), e.id).toBe(true);
      expect(freieWesen(e.ort!).map(x => x.id), e.id).not.toContain(e.wesen);
      expect(e.wege?.length, e.id).toBeGreaterThan(0);
      expect(e.wege!.some(w => w.folge === "kommt"), e.id).toBe(true);
      const karte = ORTE[e.ort!], p = e.p!;
      expect(begehbar(karte, p), `${e.id} bei ${p}`).toBe(true);
      // erreichbar vom Start aus (Breitensuche über begehbare Felder)
      const gesehen = new Set([karte.start!.join(",")]), q = [karte.start!];
      while (q.length) { const [x, y] = q.shift()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n: [number, number] = [x + dx, y + dy]; if (!begehbar(karte, n) || gesehen.has(n.join(","))) continue; gesehen.add(n.join(",")); q.push(n); } }
      expect(gesehen.has(p.join(",")), `${e.id} unerreichbar`).toBe(true);
      expect((karte.objekte as { x: number; y: number }[]).some(o => o.x === p[0] && o.y === p[1]), `${e.id} steht auf einem Objekt`).toBe(false);
      expect((DORFLEUTE[e.ort!] ?? []).some(l => l.p[0] === p[0] && l.p[1] === p[1]), `${e.id} steht auf einer Person`).toBe(false);
      for (const w of e.wege!) if (w.braucht) expect(DINGE[w.braucht], `${e.id}: ${w.braucht}`).toBeDefined();
    }
  });
  it("Zeiten: Dämmerung, Nacht, Vollmond (jede siebte Nacht), Dezember, Rauhnächte", () => {
    const s = leererStand();
    expect(wannPasst("daemmerung", { ...s, zeitVersatz: versatzBis(s, 0.7, 0) }, 0)).toBe(true);
    expect(wannPasst("daemmerung", { ...s, zeitVersatz: versatzBis(s, 0.45, 0) }, 0)).toBe(false);
    expect(wannPasst("daemmerung", { ...s, zeitVersatz: versatzBis(s, 0.12, 0) }, 0)).toBe(true);
    expect(wannPasst("nacht", { ...s, nacht: false }, 0)).toBe(false);
    expect(wannPasst("nacht", { ...s, nacht: true, nachtNr: 3 }, 0)).toBe(true);
    expect(wannPasst("vollmond", { ...s, nacht: true, nachtNr: 3 }, 0)).toBe(false);
    expect(wannPasst("vollmond", { ...s, nacht: true, nachtNr: 7 }, 0)).toBe(true);
    expect(wannPasst("vollmond", { ...s, nacht: false, nachtNr: 7 }, 0)).toBe(false);
    expect(wannPasst("dezember", s, TAGE(11, 15))).toBe(true);
    expect(wannPasst("dezember", s, TAGE(5, 15))).toBe(false);
    expect(wannPasst("rauhnaechte", s, TAGE(11, 15))).toBe(false);
    expect(wannPasst("rauhnaechte", s, TAGE(11, 28))).toBe(true);
    expect(wannPasst("rauhnaechte", s, TAGE(0, 5))).toBe(true);
    expect(wannPasst("rauhnaechte", s, TAGE(0, 8))).toBe(false);
  });
  it("Pause nach dem Auftreten, und Nessie bleibt nur als Sichtung, wenn man sie hat", () => {
    const nessie = auf.find(e => e.id === "nessie")!;
    let s = { ...leererStand(), nacht: true, nachtNr: 1 };
    expect(auftauchenGeht(s, nessie, 1000)).toEqual({ ok: true });
    s = { ...s, ereignisse: { nessie: 1000 } };
    expect(auftauchenGeht(s, nessie, 2000)).toEqual({ ok: false, grund: "pause" });
    expect(auftauchenGeht(s, nessie, 1000 + 16 * 60_000)).toEqual({ ok: true });
    expect(auftauchenGeht({ ...s, nacht: false }, nessie, 1000 + 16 * 60_000)).toEqual({ ok: false, grund: "zeit" });
    expect(auftauchenGeht({ ...s, karten: { nessie: "getroffen" } }, nessie, 1000 + 16 * 60_000)).toEqual({ ok: false, grund: "da" });
  });
  it("Wege: Zaumzeug und Ohrenwachs werden verbraucht; ohne sie bleibt nur der Verlust von Talern", () => {
    const kelpie = auf.find(e => e.id === "kelpie")!, lorelei = auf.find(e => e.id === "lorelei")!;
    const zaum = kelpie.wege!.find(w => w.braucht === "zaumzeug")!, reiten = kelpie.wege!.find(w => w.folge === "verlust")!;
    const s = { ...leererStand(), taler: 100, tasche: ["zaumzeug", "kerze"] };
    expect(wegGehen({ ...s, tasche: [] }, kelpie, zaum)).toBeNull();
    const mit = wegGehen(s, kelpie, zaum, 5000)!;
    expect(mit.folge).toBe("kommt");
    expect(mit.stand.tasche).toEqual(["kerze"]);
    expect(mit.stand.taler).toBe(100);
    expect(mit.stand.ereignisse?.kelpie).toBe(5000);
    const weg = wegGehen(s, kelpie, reiten, 5000)!;
    expect(weg.folge).toBe("verlust");
    expect(weg.verlust).toBe(25);
    expect(weg.stand.taler).toBe(75);
    expect(weg.stand.tasche).toEqual(["zaumzeug", "kerze"]);
    expect(wegGehen({ ...s, taler: 10 }, lorelei, lorelei.wege!.find(w => w.folge === "verlust")!)!.stand.taler).toBe(0);
    for (const id of ["zaumzeug", "ohrenwachs"]) {
      const r = KOEDER_REZEPTE.find(x => x.id === id)!;
      expect(r, id).toBeDefined();
      expect(DINGE[id].art).toBe("koeder");
    }
  });
});

describe("Köderstellen der Regionen", () => {
  const stellen = EREIGNISSE.filter(e => e.art === "koeder");
  it("jeder Köder ist ein Ding mit Rezept des Fallenstellers, dessen Zutaten es gibt", () => {
    for (const e of stellen) {
      expect(DINGE[e.koeder!], e.id).toBeDefined();
      expect(DINGE[e.koeder!].art, e.id).toBe("koeder");
      const r = KOEDER_REZEPTE.find(x => x.id === e.koeder);
      expect(r, `${e.id}: Rezept`).toBeDefined();
      for (const z of Object.keys(r!.zutaten)) expect(DINGE[z], `${e.id}: ${z}`).toBeDefined();
    }
  });
  it("jedes Wesen existiert und der Platz ist auf der Karte begehbar", () => {
    for (const e of stellen) {
      expect(karteMit(e.wesen), e.id).toBeDefined();
      const k = ORTE[e.ort!];
      expect(k, `${e.id}: ${e.ort}`).toBeDefined();
      expect(begehbar(k, e.p!), `${e.id}: ${e.p}`).toBe(true);
    }
  });
  it("auch außerhalb der Hauptstadt gibt es Lockplätze, Tag- wie Nachtköder", () => {
    const aussen = stellen.filter(e => !e.ort!.startsWith("city"));
    expect(aussen.length).toBeGreaterThanOrEqual(10);
    expect(aussen.some(e => e.nurNachts)).toBe(true);
    expect(aussen.some(e => !e.nurNachts && e.pause)).toBe(true);
  });
});
