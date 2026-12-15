import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { auslegen, EREIGNISSE, freieWesen, istTat, NUR_EREIGNIS, fensterUmschalten, gastDa, gastVermerken, istNacht, kerzenUmschalten, lockenGeht, schlafen, vampirKommt, vampirVermerken } from "@/lib/bestiarium/ereignisse";
import { DINGE, KOEDER_REZEPTE, rezeptFehlt, schmieden } from "@/lib/bestiarium/gegenstaende";
import { leererStand } from "@/lib/bestiarium/stand";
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
        const k = ORTE[e.ort];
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
