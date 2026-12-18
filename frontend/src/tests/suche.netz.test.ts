import { describe, expect, it } from "vitest";
import { SEITEN, SEITE, STARTSEITEN } from "@/lib/suche/netz";
import { krabbeln } from "@/lib/suche/krabbeln";
import { AUFGABEN, finde, pruefe } from "@/lib/suche/aufgaben";
import { GEFUNDEN, MASCHINEN, VERGLEICHSFRAGEN, fragen, indexVon } from "@/lib/suche/maschinen";
import { FAELLE, URTEILE, richtigesUrteil } from "@/lib/suche/faelle";
import { KI_FRAGEN, ENDE, STARTS, naechsteWoerter, ziehe, type Wahl } from "@/lib/suche/ki";
import { tokens } from "@/lib/suche/wort";

const WAISEN = ["wa-igel", "wa-quiz"];

describe("das erfundene Netz", () => {
  it("hat rund 40 Seiten mit eindeutigen Kennungen", () => {
    expect(SEITEN.length).toBeGreaterThanOrEqual(30);
    expect(SEITEN.length).toBeLessThanOrEqual(45);
    expect(new Set(SEITEN.map(s => s.id)).size).toBe(SEITEN.length);
  });
  it("alles ist erfunden: Domains enden auf .example, Daten sind ISO", () => {
    for (const s of SEITEN) {
      expect(s.domain, s.id).toMatch(/\.example$/);
      expect(s.datum, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("jeder Link zeigt auf eine Seite des Netzes, keiner auf sich selbst", () => {
    for (const s of SEITEN) for (const l of s.links) {
      expect(SEITE.has(l), `${s.id} → ${l}`).toBe(true);
      expect(l).not.toBe(s.id);
    }
  });
  it("der Crawler findet alles außer den zwei Waisen", () => {
    const ids = krabbeln(SEITEN, STARTSEITEN).map(x => x.id);
    expect(SEITEN.map(s => s.id).filter(i => !ids.includes(i)).sort()).toEqual(WAISEN);
    expect(GEFUNDEN).toHaveLength(SEITEN.length - 2);
  });
  it("auf Waisen zeigt wirklich kein Link", () => {
    for (const w of WAISEN) expect(SEITEN.some(s => s.links.includes(w)), w).toBe(false);
  });
  it("die drei Anzeigen sind Shops mit Gebot", () => {
    const ads = SEITEN.filter(s => s.anzeige);
    expect(ads.map(a => a.id).sort()).toEqual(["bi-honig-shop", "fa-deal", "ig-shop"]);
    for (const a of ads) { expect(a.art).toBe("shop"); expect(a.zweck).toBe("verkaufen"); }
  });
  it("zu jeder veralteten Seite gibt es eine neuere zum selben Thema, die ihr widerspricht", () => {
    const paare: [string, string][] = [["ig-alt", "ig-zaehlung"], ["fa-test-alt", "fa-test"], ["mo-mission-alt", "mo-mission-neu"]];
    for (const [alt, neu] of paare) {
      expect(SEITE.get(alt)!.stand).toBe("veraltet");
      expect(SEITE.get(neu)!.datum > SEITE.get(alt)!.datum).toBe(true);
    }
  });
});

describe("Suchaufgaben prüfen die Treffer, nicht den Wortlaut", () => {
  for (const a of AUFGABEN) {
    it(`${a.id}: die Lösung gelingt`, () => {
      expect(pruefe(a, finde(a.loesung)), a.loesung.q).toMatchObject({ ok: true });
    });
    it(`${a.id}: andere Formulierungen gelingen ebenso`, () => {
      expect(a.auchRichtig.length).toBeGreaterThan(0);
      for (const v of a.auchRichtig) expect(pruefe(a, finde(v)).ok, v.q).toBe(true);
    });
    it(`${a.id}: die naive Anfrage scheitert (der Operator wird gebraucht)`, () => {
      const p = pruefe(a, finde(a.naiv));
      expect(p.ok, a.naiv.q).toBe(false);
      expect(p.hinweis.length).toBeGreaterThan(5);
    });
  }
  it("jeder Operator und jeder Filter kommt dran", () => {
    expect(new Set(AUFGABEN.map(a => a.lernt))).toEqual(
      new Set(["stichwort", "phrase", "minus", "site", "datum", "lizenz", "art", "oder", "intitle", "kombi"]));
  });
  it("kleines »oder« zeigt keinen Treffer, aber den Hinweis auf GROSS", () => {
    const e = finde({ q: "hummel oder wespe" });
    expect(e.treffer).toHaveLength(0);
    expect(e.hinweise.join(" ")).toMatch(/GROSS/);
  });
});

describe("drei Suchmaschinen über demselben Netz", () => {
  it("jede Vergleichsfrage hat genau eine richtige Maschine", () => {
    for (const f of VERGLEICHSFRAGEN) expect(MASCHINEN.filter(f.stimmt), f.id).toHaveLength(1);
  });
  it("Kindersuche und Lexikon kennen weniger, nur Zugelassenes", () => {
    const n = (id: "allgemein" | "kinder" | "lexikon") => indexVon(id).seiten.size;
    expect(n("kinder")).toBeLessThan(n("allgemein"));
    expect(n("lexikon")).toBeLessThan(n("kinder"));
    for (const e of indexVon("kinder").seiten.values()) expect(e.seite.kinder).toBe(true);
    for (const e of indexVon("lexikon").seiten.values()) expect(e.seite.domain).toBe("wissensbuch.example");
  });
  it("nur die allgemeine Suche zeigt Anzeigen", () => {
    const [allg, kind, lex] = MASCHINEN;
    expect(fragen(allg, "helm").anzeigen.length).toBeGreaterThan(0);
    expect(fragen(kind, "helm").anzeigen).toEqual([]);
    expect(fragen(lex, "helm").anzeigen).toEqual([]);
  });
  it("dieselbe Anfrage gibt je Maschine eine andere Liste", () => {
    const [allg, kind, lex] = MASCHINEN;
    const a = fragen(allg, "igel").treffer.length, k = fragen(kind, "igel").treffer.length, l = fragen(lex, "igel").treffer.length;
    expect(a).toBeGreaterThan(k);
    expect(k).toBeGreaterThan(l);
    expect(l).toBeGreaterThan(0);
  });
});

describe("Treffer prüfen", () => {
  it("jede Seite des Falls und jede zweite Quelle gibt es", () => {
    for (const f of FAELLE) {
      expect(SEITE.has(f.seite), f.id).toBe(true);
      for (const i of f.zweite.ids) expect(SEITE.has(i), f.id).toBe(true);
      expect(f.zweite.sagt === "nichts").toBe(f.zweite.ids.length === 0);
    }
  });
  it("das richtige Urteil folgt aus der Seite und ist über alle drei Stufen verteilt", () => {
    const erwartet: Record<string, string> = {
      milch: "nein", lexikon: "vertrauen", zahl2012: "nein", helmwerbung: "nein", blog: "vorsicht", vollmond: "vorsicht", zahl2025: "vertrauen", bienen: "nein",
    };
    for (const f of FAELLE) expect(richtigesUrteil(f), f.id).toBe(erwartet[f.id]);
    expect(new Set(FAELLE.map(richtigesUrteil))).toEqual(new Set(URTEILE.map(u => u.id)));
  });
});

describe("Suche gegen KI", () => {
  const enthaelt = (id: string, wort: string) => SEITE.get(id)!.text.includes(wort);
  const irgendwo = (wort: string) => SEITEN.some(s => s.text.includes(wort) || s.titel.includes(wort));

  it("jede belegte Behauptung steht wirklich auf ihrer Beweisseite", () => {
    for (const q of KI_FRAGEN) for (const b of q.antwort.filter(x => x.art === "belegt")) {
      expect(b.beweis?.length, b.text).toBeGreaterThan(0);
      for (const id of b.beweis!) expect(enthaelt(id, b.stichwort), `${id}: ${b.stichwort}`).toBe(true);
    }
  });
  it("falsche und veraltete Behauptungen haben eine Seite, die widerspricht", () => {
    for (const q of KI_FRAGEN) for (const b of q.antwort.filter(x => x.art === "falsch" || x.art === "veraltet")) {
      expect(b.widerlegt?.length, b.text).toBeGreaterThan(0);
      for (const id of b.widerlegt!) expect(enthaelt(id, b.stichwort), `${id}: ${b.stichwort}`).toBe(true);
    }
  });
  it("veraltet heißt: Die alte Seite gibt es und die widersprechende ist neuer", () => {
    for (const q of KI_FRAGEN) for (const b of q.antwort.filter(x => x.art === "veraltet")) {
      expect(SEITE.get(b.alt!)).toBeTruthy();
      for (const id of b.widerlegt!) expect(SEITE.get(id)!.datum > SEITE.get(b.alt!)!.datum).toBe(true);
    }
  });
  it("Erfundenes steht auf keiner Seite", () => {
    for (const q of KI_FRAGEN) for (const b of q.antwort.filter(x => x.art === "erfunden")) expect(irgendwo(b.stichwort), b.stichwort).toBe(false);
  });
  it("die Suche zur Frage zeigt die Beweisseiten", () => {
    for (const q of KI_FRAGEN) {
      const e = finde({ q: q.suche });
      const ids = [...e.treffer, ...e.anzeigen].map(t => t.seite.id);
      for (const b of q.antwort) for (const id of [...(b.beweis ?? []), ...(b.widerlegt ?? []), ...(b.alt ? [b.alt] : [])]) expect(ids, `${q.id}: ${id}`).toContain(id);
    }
  });
  it("jede Antwort mischt Belegtes mit Fehlern", () => {
    for (const q of KI_FRAGEN) {
      expect(q.antwort.some(b => b.art === "belegt")).toBe(true);
      expect(q.antwort.some(b => b.art !== "belegt")).toBe(true);
    }
  });
  it("alle Wörter in Stichwörtern sind gewöhnliche Wörter (kein Tippfehler im Token)", () => {
    for (const q of KI_FRAGEN) for (const b of q.antwort) expect(tokens(b.stichwort).length).toBeGreaterThan(0);
  });

  it("Wortvorhersage: Wahrscheinlichkeiten ergeben 1 und jeder Satz endet nach wenigen Wörtern", () => {
    const gehe = (satz: string[], tiefe: number) => {
      const w: Wahl[] = naechsteWoerter(satz);
      expect(w.reduce((a, x) => a + x.p, 0)).toBeCloseTo(1, 6);
      for (const x of w) {
        if (x.wort === ENDE) continue;
        expect(tiefe, satz.join(" ")).toBeLessThan(6);
        gehe([...satz, x.wort], tiefe + 1);
      }
    };
    for (const start of STARTS) gehe(start.split(" "), 0);
  });
  it("Wortvorhersage: auch ein falsches Wort ist wahrscheinlich (wahrscheinlich ≠ wahr)", () => {
    const w = naechsteWoerter(["Der", "Igel", "frisst"]);
    expect(w.find(x => x.wort === "Milch")!.p).toBeGreaterThan(0.2);
    expect(ziehe(w, 0)).toBe(w[0].wort);
    expect(ziehe(w, 0.999)).toBe(w[w.length - 1].wort);
  });
});
