import { describe, expect, it } from "vitest";
import { zufall } from "@/lib/hacking/zufall";
import * as ch from "@/lib/hacking/chiffre";
import * as bits from "@/lib/hacking/bits";
import * as ga from "@/lib/hacking/gatter";
import * as ph from "@/lib/hacking/phishing";
import * as lo from "@/lib/hacking/login";
import * as pw from "@/lib/hacking/passwort";
import * as dp from "@/lib/hacking/digipick";
import * as gl from "@/lib/hacking/glyphen";
import * as fq from "@/lib/hacking/frequenz";
import * as st from "@/lib/hacking/strom";
import * as we from "@/lib/hacking/wette";
import * as lab from "@/lib/hacking/labyrinth";
import { ERFOLGE, ebeneGeschafft, geschafftIn, lade, leer, sauber } from "@/lib/hacking/fortschritt";
import { SPIELE } from "@/lib/hacking/spiele";

describe("Chiffre-Knacker", () => {
  it("Caesar und Vigenère sind umkehrbar, der E-Trick findet die Verschiebung eines langen Textes", () => {
    const t = "DER SCHATZ LIEGT UNTER DER ALTEN EICHE";
    expect(ch.verschiebe(ch.verschiebe(t, 7), -7)).toBe(t);
    expect(ch.vigenere(ch.vigenere(t, [3, 1, 4]), [3, 1, 4], -1)).toBe(t);
    const lang = ch.SAETZE.join(" ");
    expect(ch.eTrick(ch.verschiebe(lang, 11))).toBe(11);
  });
  it("drei Runden, die letzte Vigenère, und der richtige Schlüssel löst sie", () => {
    for (let s = 0; s < 20; s++) {
      const r = ch.erzeuge(zufall(s));
      expect(r.map(x => x.art)).toEqual(["caesar", "caesar", "vigenere"]);
      for (const x of r) { expect(ch.richtig(x, x.schluessel)).toBe(true); expect(x.geheim).not.toBe(x.klar); }
    }
  });
});

describe("Bit-Schalter", () => {
  it("Wert, Wertigkeiten und Hex stimmen", () => {
    expect(bits.wert([true, false, true, true])).toBe(11);
    expect(bits.wertigkeiten(8)).toEqual([128, 64, 32, 16, 8, 4, 2, 1]);
    expect(bits.hex(60)).toBe("0x3C");
  });
  it("zwölf Ziele: 4 Bit, 8 Bit, Hex – alle darstellbar und nicht 0", () => {
    const z = bits.ziele(zufall(4));
    expect(z).toHaveLength(12);
    for (const x of z) { expect(x.zahl).toBeGreaterThan(0); expect(x.zahl).toBeLessThan(2 ** x.breite); }
    expect(z.filter(x => x.hex)).toHaveLength(4);
  });
});

describe("Logikgatter", () => {
  const S = (gatter: ga.Gatter[], aus: string[]): ga.Schaltung => ({ gatter, ausgaenge: aus });
  it("jede Aufgabe ist mit ihrer Mindestzahl erlaubter Gatter lösbar", () => {
    const l: Record<string, ga.Schaltung> = {
      nicht: S([{ typ: "NAND", a: "A", b: "A" }], ["g0"]),
      und: S([{ typ: "NAND", a: "A", b: "B" }, { typ: "NICHT", a: "g0", b: "" }], ["g1"]),
      oder: S([{ typ: "NICHT", a: "A", b: "" }, { typ: "NICHT", a: "B", b: "" }, { typ: "NAND", a: "g0", b: "g1" }], ["g2"]),
      xor: S([{ typ: "ODER", a: "A", b: "B" }, { typ: "NAND", a: "A", b: "B" }, { typ: "UND", a: "g0", b: "g1" }], ["g2"]),
      halb: S([{ typ: "XOR", a: "A", b: "B" }, { typ: "UND", a: "A", b: "B" }], ["g0", "g1"]),
      mehrheit: S([{ typ: "UND", a: "A", b: "B" }, { typ: "ODER", a: "A", b: "B" }, { typ: "UND", a: "C", b: "g1" }, { typ: "ODER", a: "g0", b: "g2" }], ["g3"]),
      voll: S([{ typ: "XOR", a: "A", b: "B" }, { typ: "XOR", a: "g0", b: "Ü" }, { typ: "UND", a: "A", b: "B" }, { typ: "UND", a: "g0", b: "Ü" }, { typ: "ODER", a: "g2", b: "g3" }], ["g1", "g4"]),
    };
    for (const a of ga.AUFGABEN) {
      expect(ga.geloest(a, l[a.id]), a.id).toBe(true);
      expect(ga.benutzt(l[a.id]), a.id).toBe(a.minimal);
    }
  });
  it("verbotene Gatter und falsche Schaltungen gelten nicht", () => {
    const und = ga.AUFGABEN[1];
    expect(ga.geloest(und, S([{ typ: "UND", a: "A", b: "B" }], ["g0"]))).toBe(false);
    expect(ga.geloest(und, S([{ typ: "NAND", a: "A", b: "B" }], ["g0"]))).toBe(false);
    expect(ga.werte(S([{ typ: "NAND", a: "g1", b: "A" }], ["g0"]), { A: true })).toBeNull();
  });
});

describe("Phishing-Check", () => {
  it("jede Falle hat Warnzeichen, echte Mails keine; Postfach halb und halb", () => {
    for (const m of ph.MAILS) {
      const w = ph.teile(m).filter(t => t.warn);
      if (m.echt) expect(w, m.id).toHaveLength(0); else expect(w.length, m.id).toBeGreaterThanOrEqual(2);
    }
    const p = ph.postfach(zufall(3));
    expect(p).toHaveLength(ph.ANZAHL);
    expect(p.filter(m => m.echt)).toHaveLength(ph.ANZAHL / 2);
  });
  it("Bewertung: richtige Entscheidung, gefundene Zeichen und falscher Alarm", () => {
    const m = ph.MAILS.find(x => x.id === "paket-zoll")!;
    const u = ph.bewerte(m, true, ["absender", "link", "s1"]);
    expect(u).toMatchObject({ richtig: true, gefunden: 2, fehlalarm: 1, punkte: 30 + 20 - 5 });
    expect(ph.bewerte(m, false, []).richtig).toBe(false);
  });
});

describe("Login-Lücke", () => {
  it("normale Anmeldung klappt nur mit dem richtigen Passwort", () => {
    const a = lo.anmelden("mia", "Pony123", "offen");
    expect(a.ok && a.zeilen[0].name).toBe("mia");
    const b = lo.anmelden("mia", "falsch", "offen");
    expect(b.ok && b.zeilen.length).toBe(0);
  });
  it("Kommentar-Trick und OR-Trick führen zum admin, der Filter blockt nur den Kommentar", () => {
    const k = lo.anmelden("admin' --", "", "offen");
    expect(k.ok && k.zeilen[0].name).toBe("admin");
    const kf = lo.anmelden("admin' --", "", "filter");
    expect(kf.ok).toBe(false);
    const o = lo.anmelden("x", "' OR '1'='1", "filter");
    expect(o.ok && o.zeilen[0].name).toBe("admin");
    expect(o.ok && o.zeilen.length).toBe(lo.NUTZER.length);
  });
  it("Parameter schließen die Lücke; kaputte Abfragen melden Fehler", () => {
    for (const [n, p] of [["admin' --", ""], ["x", "' OR '1'='1"]]) { const a = lo.anmelden(n, p, "parameter"); expect(a.ok && a.zeilen.length).toBe(0); }
    expect(lo.fuehreAus("SELECT * FROM nutzer WHERE name = 'a").ok).toBe(false);
    expect(lo.fuehreAus("SELECT * FROM nutzer WHERE foo = 1").ok).toBe(false);
    const x = lo.fuehreAus("SELECT * FROM nutzer WHERE rolle = 'schueler' AND NOT name = 'mia'");
    expect(x.ok && x.zeilen.map(z => z.name)).toEqual(["jonas"]);
  });
});

describe("Passwort-Knacker", () => {
  it("Regeln erkennen Wort + Zahl und Ersetzungen", () => {
    for (const p of ["Sommer2024", "pferd123", "pizza2010!", "P4ssw0rt", "H4ll0!", "S0nn3nsch3in", "Dr4ch3"]) expect(pw.regelTreffer(p), p).toBe(true);
    expect(pw.regelTreffer("Tg5mR2qa")).toBe(false);
  });
  it("mit klugen Angriffen schafft man fünf von sechs in 24 Stunden, das sechste nie", () => {
    for (let s = 0; s < 30; s++) {
      const k = pw.leck(zufall(s));
      const angriffe: pw.Angriff[] = [{ art: "woerterbuch" }, { art: "regeln" }, { art: "brute", satz: "kleinziffern", laenge: 6 }, { art: "brute", satz: "alnum", laenge: 8 }];
      const zeit = angriffe.reduce((n, a) => n + pw.dauer(a), 0);
      expect(zeit).toBeLessThan(pw.BUDGET);
      const geknackt = k.filter(x => angriffe.some(a => pw.knackt(a, x.pw)));
      expect(geknackt.length, k.map(x => x.pw).join(" ")).toBe(5);
      const stark = k.find(x => x.art === "stark" || x.art === "satz")!;
      expect(pw.schaetze(stark.pw).sekunden).toBeGreaterThan(pw.BUDGET * 365);
    }
  });
  it("lesbare Dauer", () => {
    expect(pw.lesbar(0.2)).toBe("unter 1 Sekunde");
    expect(pw.lesbar(7200)).toBe("2 Stunden");
    expect(pw.lesbar(1e30)).toMatch(/Universum/);
  });
});

describe("Digipick", () => {
  it("die gespeicherte Lösung öffnet jedes Schloss", () => {
    for (let s = 0; s < 30; s++) for (const n of dp.RINGE) {
      const sch = dp.erzeuge(zufall(s * 7 + n), n);
      expect(sch.ringe).toHaveLength(n);
      const belegt: number[][] = sch.ringe.map(() => []);
      for (const l of sch.loesung) {
        const p = sch.picks.find(x => x.id === l.pick)!;
        const pos = dp.lagen(p, l.dreh);
        expect(dp.passt(sch.ringe[l.ring], belegt[l.ring], pos)).toBe(true);
        belegt[l.ring].push(...pos);
      }
      sch.ringe.forEach((r, k) => expect(belegt[k].sort((a, b) => a - b)).toEqual(r));
      expect(sch.picks.length).toBe(n * 2 + 2);
    }
  });
});

describe("Glyphen-Rätsel", () => {
  it("Quadrat ist lateinisch, Vorgabe eindeutig lösbar und passt zur Lösung", () => {
    for (const n of gl.GROESSEN) for (let s = 0; s < 5; s++) {
      const b = gl.erzeuge(zufall(s + n * 10), n);
      expect(gl.konflikte(b.loesung, n).size).toBe(0);
      expect(gl.loesungen(b.vorgabe, n)).toBe(1);
      b.vorgabe.forEach((z, i) => { if (z >= 0) expect(z).toBe(b.loesung[i]); });
      expect(b.vorgabe.filter(z => z < 0).length).toBeGreaterThan(n);
    }
  });
});

describe("Frequenz-Scanner", () => {
  it("die Zielwerte rasten ein, weit daneben nicht; Phase rundum", () => {
    for (const s of fq.signale(zufall(9))) {
      expect(fq.eingerastet(s, s.f, s.zweit)).toBe(true);
      expect(fq.naehe(s, s.f, s.zweit)).toBeCloseTo(1);
      expect(fq.eingerastet(s, s.f + 1, s.zweit)).toBe(false);
      expect(s.f).toBeGreaterThanOrEqual(fq.F_MIN); expect(s.f).toBeLessThanOrEqual(fq.F_MAX);
    }
    const p: fq.Signal = { f: 3, zweit: 0.05, art: "phase", rauschen: 0 };
    expect(fq.eingerastet(p, 3, Math.PI * 2 - 0.05)).toBe(true);
  });
});

describe("Strom umleiten", () => {
  it("jede Station hat mindestens eine Lösung, und leer ist keine", () => {
    for (const s of st.STATIONEN) {
      expect(st.loesungen(s).length, s.titel).toBeGreaterThan(0);
      expect(st.pruefe(s, new Set()).length).toBeGreaterThan(0);
    }
  });
  it("Budget wird geprüft", () => {
    const s = st.STATIONEN[0];
    expect(st.pruefe(s, new Set(s.systeme.map(x => x.id)))).toContain(-1);
  });
});

describe("Knoten-Wette", () => {
  it("bester Weg: Produkt der Chancen, eigene Knoten zählen voll, Sperren blockieren", () => {
    const b: we.Brett = { w: 2, h: 1, knoten: [{ p: 0.5, alarm: false }, { p: 0.8, alarm: false }] };
    expect(we.besterWeg(b, ["frei", "frei"]).chance).toBeCloseTo(0.4);
    expect(we.besterWeg(b, ["meins", "frei"]).chance).toBeCloseTo(0.8);
    expect(we.besterWeg(b, ["gesperrt", "frei"]).chance).toBe(0);
    expect(we.durch(b, ["meins", "meins"])).toBe(true);
    expect(we.klickbar(b, ["frei", "frei"], 1)).toBe(false);
    expect(we.klickbar(b, ["meins", "frei"], 1)).toBe(true);
  });
  it("neue Bretter haben Chancen zwischen 50 und 90 Prozent", () => {
    const b = we.erzeuge(zufall(5), 7, 5);
    for (const k of b.knoten) { expect(k.p).toBeGreaterThanOrEqual(0.5); expect(k.p).toBeLessThanOrEqual(0.9); }
    expect(we.besterWeg(b, b.knoten.map(() => "frei")).chance).toBeGreaterThan(0);
  });
});

describe("Signal-Labyrinth", () => {
  it("Irrgarten ist zusammenhängend (Baum: Zellen − 1 Durchgänge)", () => {
    const o = lab.irrgarten(zufall(2), 9, 7);
    const durchgaenge = o.reduce((n, c) => n + Number(c.o) + Number(c.s), 0);
    expect(durchgaenge).toBe(9 * 7 - 1);
  });
  it("der Impuls läuft nicht durch Wände und bleibt im Feld", () => {
    const l = lab.erzeuge(zufall(3), 7, 5);
    let p: [number, number] = [0.5, 0.5];
    for (let i = 0; i < 400; i++) p = lab.bewege(p, -1, -1, 0.05, l);
    expect(p[0]).toBeGreaterThanOrEqual(lab.RADIUS); expect(p[1]).toBeGreaterThanOrEqual(lab.RADIUS);
    // An der linken Außenwand von Zelle 0 vorbei kommt man nicht
    expect(p[0]).toBeLessThan(1);
  });
});

describe("Fortschritt der neuen Spiele", () => {
  it("Ebenen werden gespeichert und alte Stände bleiben lesbar", () => {
    localStorage.clear();
    ebeneGeschafft("gatter", 2, 120);
    expect(lade().ebenen.gatter).toEqual([0, 0, 120]);
    expect(geschafftIn(lade(), "gatter")).toBe(1);
    expect(sauber({ best: {}, ebenen: { gatter: [1, "x"], kaputt: [3] } }).ebenen).toEqual({ gatter: [1, 0] });
    expect(sauber(null)).toEqual(leer());
  });
  it("jeder Erfolg hat eine eindeutige ID und ist mit leerem Stand offen", () => {
    expect(new Set(ERFOLGE.map(e => e.id)).size).toBe(ERFOLGE.length);
    for (const e of ERFOLGE) expect(e.wert(leer()), e.id).toBeLessThan(e.ziel);
    expect(SPIELE).toHaveLength(28);
  });
});

import * as ko from "@/lib/hacking/konsolenhack";

describe("Konsolen-Hack wie eine echte Shell", () => {
  const s = ko.erzeuge(zufall(1), 1);
  const lauf = (befehle: string[]) => befehle.reduce((acc, b) => {
    const r = ko.ausfuehren(s, acc.sz, b);
    return { sz: r.sitzung, aus: r.aus, leeren: r.leeren };
  }, { sz: ko.neueSitzung(), aus: [] as string[], leeren: undefined as boolean | undefined });

  it("cd und cat gehen über mehrere Ordner, mit .., . und /", () => {
    expect(lauf(["cd logs/alt/"]).sz.pfad).toEqual(["logs", "alt"]);
    expect(lauf(["cd logs/alt", "cd ../../notizen"]).sz.pfad).toEqual(["notizen"]);
    expect(lauf(["cd logs/./alt", "cd /"]).sz.pfad).toEqual([]);
    expect(lauf(["cd logs/alt", "cd"]).sz.pfad).toEqual([]);
    expect(lauf(["cat logs/alt/vergessen.log"]).aus.join(" ")).toContain(s.passwort);
    expect(lauf(["cd notizen", "cat ../logs/alt/vergessen.log"]).aus.join(" ")).toContain(s.passwort);
    expect(lauf(["cd notizen", "cat /logs/alt/vergessen.log"]).aus.join(" ")).toContain(s.passwort);
  });
  it("ls mit Pfad, Fehler wie in der Shell, pwd und clear", () => {
    expect(lauf(["ls notizen/"]).aus).toEqual(["zugang.txt"]);
    expect(lauf(["ls logs"]).aus).toEqual(["alt/", "system.log"]);
    expect(lauf(["cd logs/nix"]).aus[0]).toMatch(/nicht gefunden/);
    expect(lauf(["cd readme.txt"]).aus[0]).toMatch(/kein Ordner/);
    expect(lauf(["cat logs"]).aus[0]).toMatch(/Ordner/);
    expect(lauf(["cat readme.txt/x"]).aus[0]).toMatch(/kein Ordner/);
    expect(lauf(["cd logs/alt", "pwd"]).aus).toEqual(["/logs/alt"]);
    expect(lauf(["clear"]).leeren).toBe(true);
    expect(lauf(["cd constructor"]).aus[0]).toMatch(/nicht gefunden/);
  });
  it("Tab ergänzt auch das letzte Stück eines Pfades", () => {
    const sz = ko.neueSitzung();
    expect(ko.vervollstaendige(s, sz, "cd logs/a").text).toBe("cd logs/alt/");
    expect(ko.vervollstaendige(s, sz, "cat logs/alt/v").text).toBe("cat logs/alt/vergessen.log");
    expect(ko.vervollstaendige(s, sz, "ls no").text).toBe("ls notizen/");
    expect(ko.vervollstaendige(s, sz, "p").text).toBe("pwd ");
  });
});
