import { describe, expect, it } from "vitest";
import { zufall } from "@/lib/hacking/zufall";
import * as nadel from "@/lib/hacking/nadel";
import * as abg from "@/lib/hacking/codeabgleich";
import * as ds from "@/lib/hacking/datenstrom";
import * as sk from "@/lib/hacking/schaltkreis";
import * as qh from "@/lib/hacking/quickhack";
import * as sl from "@/lib/hacking/serverlauf";
import * as ko from "@/lib/hacking/konsolenhack";
import * as asm from "@/lib/hacking/assembler";

describe("Nadel-Hack", () => {
  it("jede Runde hat eine grüne Zone mit blauem Kern, rote Zonen überlappen nicht", () => {
    for (let runde = 0; runde < nadel.RUNDEN; runde++) for (let s = 1; s < 30; s++) {
      const z = nadel.erzeuge(zufall(s), runde);
      const g = z.find(q => q.art === "gruen")!, b = z.find(q => q.art === "blau")!;
      expect(b.von).toBeGreaterThanOrEqual(g.von); expect(b.bis).toBeLessThanOrEqual(g.bis);
      for (const rot of z.filter(q => q.art === "rot")) expect(rot.bis < g.von || rot.von > g.bis).toBe(true);
      expect(nadel.treffer(z, (b.von + b.bis) / 2)).toBe("blau");
      expect(nadel.treffer(z, g.von + 0.001)).toBe("gruen");
    }
  });
  it("die Nadel pendelt zwischen 0 und 1", () => {
    for (let t = 0; t < 10; t += 0.13) { const p = nadel.position(t, 0.8); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }
    expect(nadel.position(1 / 0.8, 0.8)).toBeCloseTo(1); expect(nadel.position(2 / 0.8, 0.8)).toBeCloseTo(0);
  });
});

describe("Code-Abgleich", () => {
  it("genau ein Block passt zum Ziel", () => {
    for (let st = 0; st < 3; st++) for (let s = 1; s < 25; s++) {
      const r = abg.erzeuge(zufall(s * 7), st);
      expect(r.felder).toHaveLength(abg.SPALTEN[st] * abg.ZEILEN[st]);
      expect(r.felder.filter(f => f === r.ziel)).toHaveLength(1);
      expect(r.felder[r.index]).toBe(r.ziel);
      expect(new Set(r.felder).size).toBe(r.felder.length);
    }
  });
});

describe("Datenstrom", () => {
  it("jedes erzeugte Feld ist lösbar, und die Lösung gewinnt wirklich", () => {
    for (let st = 0; st < 3; st++) for (let s = 1; s < 15; s++) {
      const f = ds.erzeuge(zufall(s * 11), st);
      const weg = ds.loesung(f, 80)!;
      expect(weg).not.toBeNull();
      let z: ds.Zustand = { x: Math.floor(ds.SPALTEN / 2), reihe: 0, takt: 0, leben: 3, zuege: 0 };
      for (const zug of weg) z = ds.ziehe(f, z, zug);
      expect(ds.gewonnen(f, z)).toBe(true);
      expect(z.leben).toBe(3);
    }
  });
  it("ein Treffer kostet ein Leben und setzt zurück", () => {
    const f: ds.Feld = { spuren: [{ richtung: 1, tempo: 1, muster: Array(ds.SPALTEN).fill(true) }] };
    const z = ds.ziehe(f, { x: 4, reihe: 0, takt: 0, leben: 3, zuege: 0 }, "hoch");
    expect(z.leben).toBe(2); expect(z.reihe).toBe(0);
  });
});

describe("Schaltkreis", () => {
  it("jedes Brett ist mit den erzeugenden Klicks lösbar", () => {
    for (let st = 0; st < 3; st++) for (let s = 1; s < 20; s++) {
      const b = sk.erzeuge(zufall(s * 5), sk.GROESSEN[st], sk.KLICKS[st]);
      expect(sk.fertig(b.an)).toBe(false);
      let an = b.an;
      for (const i of b.klicks) an = sk.druecke(an, b.n, i);
      expect(sk.fertig(an)).toBe(true);
    }
  });
  it("ein Klick schaltet Knoten und Nachbarn", () => {
    const an = sk.druecke(Array(9).fill(true), 3, 4);
    expect(an.filter(x => !x)).toHaveLength(5);
  });
});

describe("Quickhacks", () => {
  const spiele = (stufe: number, wahl: (z: qh.Zustand) => { id: qh.HackId; ziel: number } | null, n = 40) => {
    let siege = 0;
    for (let s = 1; s <= n; s++) {
      let z = qh.neu(zufall(s * 17), stufe);
      for (let runde = 0; runde < 30 && !qh.besiegt(z) && !qh.verloren(z); runde++) {
        for (let k = 0; k < 6; k++) { const w = wahl(z); if (!w) break; z = qh.hacke(z, w.id, w.ziel); }
        z = qh.beende(z);
      }
      if (qh.besiegt(z) && !qh.verloren(z)) siege++;
    }
    return siege / n;
  };
  it("Hacks kosten RAM und beenden den Zug nicht; der RAM füllt sich erst beim Zugende um 2 auf", () => {
    let z = qh.neu(zufall(3), 0);
    expect(z.ram).toBe(qh.MAX_RAM);
    z = qh.hacke(z, "kurzschluss", 0); z = qh.hacke(z, "kurzschluss", 0);
    expect(z.ram).toBe(qh.MAX_RAM - 2);
    expect(z.zug).toBe(0);
    expect(qh.kannHack(z, "schock")).toBe(false);
    z = qh.beende(z);
    expect(z.ram).toBe(qh.MAX_RAM - 2 + qh.RAM_REGEN);
    expect(z.zug).toBe(1);
  });
  it("Schild fängt Kurzschluss ab, Überhitzung geht durch", () => {
    let z = qh.neu(zufall(3), 0);
    const w = z.gegner.findIndex(g => g.art === "wache");
    const hp = z.gegner[w].hp;
    z = qh.hacke(z, "kurzschluss", w);
    expect(z.gegner[w].hp).toBe(hp); expect(z.gegner[w].schild).toBe(1);
    z = qh.hacke(z, "ueberhitzung", w); z = qh.beende(z);
    expect(z.gegner[w].hp).toBe(hp - 1);
  });
  it("Heiler heilt, Blenden stoppt Angriff und Kanone", () => {
    let z = qh.neu(zufall(5), 2);
    const k = z.gegner.findIndex(g => g.art === "geschuetz"), h = z.gegner.findIndex(g => g.art === "heiler");
    z = qh.hacke(z, "blenden", k);
    expect(z.gegner[k].ladung).toBe(2);
    z.gegner[h + 0].hp = z.gegner[h].max; // Heiler selbst voll
    const d = z.gegner.findIndex(g => g.art === "wache");
    z = qh.hacke(z, "kurzschluss", d); z = qh.hacke(z, "kurzschluss", d); z = qh.hacke(z, "kurzschluss", d);
    const hpWache = z.gegner[d].hp;
    z = qh.beende(z);
    expect(z.gegner[k].ladung).toBe(2); // geblendet: nicht weitergeladen
    expect(z.gegner[d].hp).toBe(Math.min(z.gegner[d].max, hpWache + qh.HEILUNG));
  });
  it("die Kanone feuert nach zwei Runden, die Absicht warnt vorher", () => {
    let z = qh.neu(zufall(5), 2);
    const k = z.gegner.findIndex(g => g.art === "geschuetz");
    expect(qh.absicht(z.gegner[k], z).gefahr).toBe(false);
    z = qh.beende(z);
    expect(qh.absicht(z.gegner[k], z).gefahr).toBe(true);
    const hp = z.hp; z = qh.beende(z);
    expect(z.hp).toBeLessThanOrEqual(hp - qh.KANONE);
  });
  it("Netzschock-Spam ist keine Strategie, ein Plan gewinnt dagegen meistens", () => {
    for (let st = 0; st < 3; st++) {
      const spam = spiele(st, z => (qh.kannHack(z, "schock") ? { id: "schock", ziel: 0 } : null));
      const plan = spiele(st, qh.bot);
      expect(spam, `Spam Stufe ${st}`).toBeLessThan(0.2);
      expect(plan, `Plan Stufe ${st}`).toBeGreaterThanOrEqual(0.7);
    }
  });
});

describe("Server-Lauf", () => {
  it("Daten geben Punkte, Firewalls Leben, am Ende ist Schluss", () => {
    const r = zufall(1);
    let z = sl.neu();
    z.reihen[sl.REIHEN - 1][z.spur] = "daten";
    z = sl.takt(z, r, 0);
    expect(z.punkte).toBe(10);
    z.reihen[sl.REIHEN - 1][z.spur] = "firewall";
    z = sl.takt(z, r, 0);
    expect(z.leben).toBe(sl.LEBEN - 1);
    for (let i = 0; i < sl.TAKTE; i++) z = sl.takt(z, r, 0);
    expect(z.ende).toBe(true);
  });
  it("neue Reihen lassen immer einen Ausweg", () => {
    for (let s = 1; s < 200; s++) for (let t = 0; t < sl.TAKTE; t += 2) {
      const row = sl.neueReihe(zufall(s), t);
      expect(row.filter(d => d === "firewall").length).toBeLessThanOrEqual(sl.SPUREN - 2);
    }
  });
  it("ein Spieler, der nur Daten holt und Firewalls meidet, gewinnt", () => {
    const r = zufall(9);
    let z = sl.neu();
    while (!z.ende) {
      // Vorschau: was liegt in der untersten Reihe, welche Spur ist sicher?
      const unten = z.reihen[sl.REIHEN - 1];
      const sicher = [0, -1, 1].find(b => { const s = z.spur + b; return s >= 0 && s < sl.SPUREN && unten[s] !== "firewall"; });
      z = sl.takt(z, r, (sicher ?? 0) as -1 | 0 | 1);
    }
    expect(sl.geschafft(z)).toBe(true);
  });
});

describe("Konsolen-Hack", () => {
  it("das Passwort steht in jeder Stufe in einer Datei, und der Weg dorthin funktioniert", () => {
    for (let st = 0; st < 3; st++) for (let s = 1; s < 15; s++) {
      const srv = ko.erzeuge(zufall(s * 3), st);
      expect(ko.fundstellen(srv).length).toBeGreaterThanOrEqual(1);
      const pfad = ko.fundstellen(srv)[0];
      let sz = ko.neueSitzung();
      const teile = pfad.split("/");
      for (const o of teile.slice(0, -1)) sz = ko.ausfuehren(srv, sz, `cd ${o}`).sitzung;
      const lese = ko.ausfuehren(srv, sz, `cat ${teile[teile.length - 1]}`);
      expect(lese.aus.join(" ")).toContain(srv.passwort);
      sz = ko.ausfuehren(srv, sz, `login ${srv.nutzer} ${srv.passwort}`).sitzung;
      expect(sz.offen).toBe(true);
    }
  });
  it("drei falsche Logins sperren, cd .. und Fehler verhalten sich", () => {
    const srv = ko.erzeuge(zufall(2), 0);
    let sz = ko.neueSitzung();
    for (let i = 0; i < 3; i++) sz = ko.ausfuehren(srv, sz, "login x y").sitzung;
    expect(ko.gesperrt(sz)).toBe(true);
    sz = ko.neueSitzung();
    sz = ko.ausfuehren(srv, sz, "cd logs").sitzung; expect(sz.pfad).toEqual(["logs"]);
    sz = ko.ausfuehren(srv, sz, "cd ..").sitzung; expect(sz.pfad).toEqual([]);
    expect(ko.ausfuehren(srv, sz, "cat gibtsnicht").aus[0]).toContain("nicht gefunden");
  });
});

describe("Assembler", () => {
  it("die Referenzlösung jeder Aufgabe besteht alle Tests", () => {
    for (const a of asm.AUFGABEN) expect(asm.pruefe(a, a.referenz).ok, a.id).toBe(true);
  });
  it("ein falsches Programm fällt durch, ein Programm ohne IN wird gemeldet", () => {
    const a = asm.AUFGABEN[1];
    expect(asm.pruefe(a, [{ op: "IN" }, { op: "OUT" }]).ok).toBe(false);
    expect(asm.fuehreAus([{ op: "OUT" }], [1]).fehler).toBeTruthy();
  });
  it("mehr Zeilen als die Referenz kosten Punkte", () => {
    const a = asm.AUFGABEN[0];
    expect(asm.punkteFuer(a, [...a.referenz, { op: "SAV" }, { op: "SWP" }])).toBeLessThan(asm.punkteFuer(a, a.referenz));
  });
});
