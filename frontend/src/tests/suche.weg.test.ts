import { describe, expect, it } from "vitest";
import { entdecker, fund, krabbeln } from "@/lib/suche/krabbeln";
import { MASCHINEN } from "@/lib/suche/maschinen";
import { SEITE, SEITEN, STARTSEITEN } from "@/lib/suche/netz";
import { ZIELE, wegSchritte, wissenBis } from "@/lib/suche/weg";

const SCHRITTE = krabbeln(SEITEN, STARTSEITEN);

describe("Notizen des Crawlers", () => {
  it("jede gefundene Seite außer den Startseiten hat genau einen Entdecker, der auf sie verlinkt", () => {
    const von = entdecker(SCHRITTE);
    for (const s of SCHRITTE) {
      if (STARTSEITEN.includes(s.id)) { expect(von.has(s.id)).toBe(false); continue; }
      expect(SEITE.get(von.get(s.id)!)!.links).toContain(s.id);
    }
  });

  it("der Entdecker wurde vor der Seite besucht", () => {
    const von = entdecker(SCHRITTE), platz = new Map(SCHRITTE.map((s, i) => [s.id, i]));
    for (const [kind, eltern] of von) expect(platz.get(eltern)!).toBeLessThan(platz.get(kind)!);
  });

  it("nennt Startseite, Links und neue Seiten in Stichwörtern", () => {
    const erste = SCHRITTE[0];
    const w = fund(erste, SEITE.get(erste.id)!, true);
    expect(w[0]).toBe("Startseite");
    expect(w).toContain(`${SEITE.get(erste.id)!.links.length} Links`);
    expect(w[w.length - 1]).toMatch(/neue Seiten?$/);
  });

  it("Einzahl, »nichts Neues« und Anzeige", () => {
    const seite = { ...SEITE.get("ig-shop")!, links: ["x"] };
    expect(fund({ id: seite.id, neu: [] }, seite, false)).toEqual(["Shop", "Anzeige €", "1 Link", "nichts Neues"]);
    expect(fund({ id: seite.id, neu: ["x"] }, seite, false)).toContain("1 neue Seite");
  });
});

describe("Weg der Anfrage und der Daten", () => {
  const [fuchs, nase] = MASCHINEN;
  const ziel = (id: string) => ZIELE.find(z => z.id === id)!;
  const pakete = (s: ReturnType<typeof wegSchritte>) => s.flatMap(x => x.pakete);

  it("die Ziele gibt es im Netz, die Anzeige ist wirklich eine", () => {
    expect(ziel("anzeige").seite.anzeige).toBeTruthy();
    expect(ziel("lexikon").seite.anzeige).toBeFalsy();
    expect(ziel("koeder").seite.domain).toBe("schnellwissen.example");
    expect(ziel("koeder").seite.stand).toBe("falsch");
  });

  it("jede Reise beginnt mit der Anfrage an die Suchmaschine, samt IP-Adresse", () => {
    for (const m of MASCHINEN) for (const z of ZIELE) {
      const p = wegSchritte(m, z, false)[0].pakete[0];
      expect([p.von, p.nach, p.art]).toEqual(["du", "maschine", "anfrage"]);
      expect(p.inhalt).toContain("IP-Adresse");
    }
  });

  it("Lexikon-Artikel: keine Daten an Dritte, mit Kindersuche auch kein Geld", () => {
    const s = wegSchritte(nase, ziel("lexikon"), false);
    expect(pakete(s).some(p => p.art === "daten" || p.art === "geld")).toBe(false);
    expect(pakete(s).some(p => p.nach === "netz")).toBe(false);
  });

  it("Anzeige bei der allgemeinen Suche: Die Firma bietet und bezahlt den Klick", () => {
    const geld = pakete(wegSchritte(fuchs, ziel("anzeige"), true)).filter(p => p.art === "geld" && p.nach === "maschine");
    // Das Gebot ist nur versprochen; Geld fließt erst mit dem Klick
    expect(geld.map(p => [p.text, !!p.versprochen])).toEqual([["Gebot", true], ["Klickpreis", false]]);
    // Ohne Anzeigen kann sich niemand einen Platz kaufen
    expect(pakete(wegSchritte(nase, ziel("anzeige"), true)).some(p => p.nach === "maschine" && p.art === "geld")).toBe(false);
  });

  it("Werbeseite: Meldung ans Werbenetz, daraus Profil und Geld für die Seite", () => {
    const s = wegSchritte(fuchs, ziel("koeder"), false);
    expect(pakete(s).filter(p => p.art === "daten").map(p => [p.von, p.nach, !!p.gestoppt])).toEqual([["du", "netz", false]]);
    expect(pakete(s).some(p => p.art === "geld" && p.nach === "seite")).toBe(true);
    expect(wissenBis(s, s.length).some(w => w.wer === "netz" && /Profil/.test(w.was))).toBe(true);
  });

  it("der Blocker stoppt die Meldung: kein Wissen beim Werbenetz, kein Werbegeld", () => {
    const s = wegSchritte(fuchs, ziel("koeder"), true);
    expect(pakete(s).filter(p => p.art === "daten").every(p => p.gestoppt)).toBe(true);
    expect(wissenBis(s, s.length).some(w => w.wer === "netz")).toBe(false);
    expect(pakete(s).some(p => p.art === "geld" && !p.versprochen)).toBe(false);
    // Was die Suchmaschine selbst speichert, bleibt
    expect(wissenBis(s, s.length).filter(w => w.wer === "maschine" && w.speichert).map(w => w.was)).toContain(fuchs.datenschutz.verlauf);
  });

  it("die Kindersuche behält nichts, die allgemeine Suche Verlauf, IP und Profil", () => {
    const behalten = (m: typeof fuchs) => { const s = wegSchritte(m, ziel("lexikon"), false); return wissenBis(s, s.length).filter(w => w.wer === "maschine" && w.speichert).length; };
    expect(behalten(fuchs)).toBe(3);
    expect(behalten(nase)).toBe(0);
  });

  it("ohne Klick auf die Anzeige verdient die Suchmaschine nichts", () => {
    for (const z of ["lexikon", "koeder"]) expect(pakete(wegSchritte(fuchs, ziel(z), false)).some(p => p.nach === "maschine" && p.art === "geld" && !p.versprochen)).toBe(false);
  });

  it("wissenBis wächst mit den Schritten", () => {
    const s = wegSchritte(fuchs, ziel("koeder"), false);
    let vorher = 0;
    for (let n = 1; n <= s.length; n++) { const jetzt = wissenBis(s, n).length; expect(jetzt).toBeGreaterThanOrEqual(vorher); vorher = jetzt; }
  });
});
