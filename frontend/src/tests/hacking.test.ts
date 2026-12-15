import { describe, expect, it } from "vitest";
import { zufall } from "@/lib/hacking/zufall";
import * as breach from "@/lib/hacking/breach";
import * as term from "@/lib/hacking/terminal";
import * as rohre from "@/lib/hacking/rohre";
import * as kn from "@/lib/hacking/knoten";
import * as ice from "@/lib/hacking/ice";
import * as mm from "@/lib/hacking/mastermind";
import * as dlg from "@/lib/hacking/dialog";
import { SPIELE } from "@/lib/hacking/spiele";
import * as pf from "@/lib/hacking/platine";

describe("Breach", () => {
  it("die erzeugte Lösung ist ein erlaubter Zug und knackt alle Folgen", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const r = breach.erzeuge(zufall(seed));
      const pfad: breach.Feld[] = [];
      for (const f of r.loesung) { expect(breach.erlaubt(pfad, f, r.n)).toBe(true); pfad.push(f); }
      const puffer = r.loesung.map(f => r.matrix[f.y][f.x]);
      expect(r.folgen.length).toBeGreaterThanOrEqual(2);
      for (const f of r.folgen) expect(breach.geknackt(puffer, f.codes)).toBe(true);
    }
  });
  it("alle drei Folgen sind zusammen lösbar – die Suche bestätigt das Maximum", () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = breach.erzeuge(zufall(seed * 13));
      const alle = r.folgen.reduce((s, f) => s + f.punkte, 0);
      expect(r.folgen).toHaveLength(3);
      expect(breach.bestmoeglich(r.matrix, r.folgen, r.puffer).punkte).toBe(alle);
    }
  });
  it("6×6 und 7×7: längerer Puffer, längere Folgen, alle drei zusammen in einem echten Zug lösbar", () => {
    let laenge = 0;
    for (const st of breach.STUFEN) {
      let maxLen = 0;
      for (let seed = 1; seed <= 30; seed++) {
        const r = breach.erzeuge(zufall(seed * 29), st.n, st.puffer);
        expect(r.matrix).toHaveLength(st.n); expect(r.puffer).toBe(st.puffer);
        expect(r.folgen).toHaveLength(3); expect(r.loesung).toHaveLength(st.puffer);
        const pfad: breach.Feld[] = [];
        for (const f of r.loesung) { expect(breach.erlaubt(pfad, f, r.n)).toBe(true); pfad.push(f); }
        const puffer = r.loesung.map(f => r.matrix[f.y][f.x]);
        for (const f of r.folgen) { expect(breach.geknackt(puffer, f.codes)).toBe(true); maxLen = Math.max(maxLen, f.codes.length); }
        expect(breach.bestmoeglich(r.matrix, r.folgen, r.puffer, r.loesung).punkte).toBe(r.folgen.reduce((x, f) => x + f.punkte, 0));
      }
      expect(maxLen).toBeGreaterThan(laenge); laenge = maxLen;
    }
  });
  it("Regeln: erster Zug Zeile 0, dann abwechselnd Spalte und Zeile, kein Feld doppelt", () => {
    expect(breach.erlaubt([], { x: 2, y: 1 }, 5)).toBe(false);
    expect(breach.erlaubt([], { x: 2, y: 0 }, 5)).toBe(true);
    expect(breach.erlaubt([{ x: 2, y: 0 }], { x: 2, y: 3 }, 5)).toBe(true);
    expect(breach.erlaubt([{ x: 2, y: 0 }], { x: 3, y: 0 }, 5)).toBe(false);
    expect(breach.erlaubt([{ x: 2, y: 0 }, { x: 2, y: 3 }], { x: 2, y: 3 }, 5)).toBe(false);
  });
});

describe("Terminal", () => {
  it("Wörter haben die richtige Länge und es gibt keine Doppelten", () => {
    for (const [l, liste] of Object.entries(term.WOERTER)) {
      for (const w of liste) expect(w.length).toBe(Number(l));
      expect(new Set(liste).size).toBe(liste.length);
    }
  });
  it("Runde enthält das Passwort genau einmal", () => {
    for (const l of [5, 6, 7] as const) {
      const r = term.erzeuge(zufall(l * 7), l);
      expect(r.woerter.filter(w => w === r.passwort)).toHaveLength(1);
      expect(new Set(r.woerter).size).toBe(r.woerter.length);
      expect(r.woerter.length).toBeGreaterThanOrEqual(8);
    }
  });
  it("Zeilen enthalten jedes Wort einmal", () => {
    const r = term.erzeuge(zufall(3), 6);
    const z = term.zeilen(zufall(4), r.woerter).flat().filter(s => s.wort).map(s => s.wort);
    expect(z.sort()).toEqual([...r.woerter].sort());
  });
  it("gleichstand zählt Stellen", () => expect(term.gleichstand("SERVER", "SOCKET")).toBe(2));
});

describe("Rohre", () => {
  it("die Lösung leitet durch, die Mischung meist nicht", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = rohre.erzeuge(zufall(seed));
      expect(rohre.fliesst({ n: r.n, zellen: r.loesung }).ziel).toBe(true);
      expect(rohre.fliesst(r).ziel).toBe(false);
    }
  });
  it("Vierfaches Drehen ändert nichts", () => {
    expect(rohre.dreh(rohre.dreh(rohre.dreh(rohre.dreh(rohre.N | rohre.O))))).toBe(rohre.N | rohre.O);
    expect(rohre.dreh(rohre.N)).toBe(rohre.O);
  });
});

describe("Knoten", () => {
  it("alles verbunden, Start und Kern vorhanden", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const n = kn.erzeuge(zufall(seed));
      const gesehen = new Set([0]); const st = [0];
      while (st.length) for (const m of kn.nachbarn(n, st.pop()!)) if (!gesehen.has(m)) { gesehen.add(m); st.push(m); }
      expect(gesehen.size).toBe(n.knoten.length);
      expect(n.knoten.filter(k => k.typ === "start")).toHaveLength(1);
      expect(n.knoten.filter(k => k.typ === "kern")).toHaveLength(1);
    }
  });
  it("nur Nachbarn lassen sich hacken, der Kern entscheidet den Sieg", () => {
    let n = kn.erzeuge(zufall(5));
    const start = n.knoten.find(k => k.typ === "start")!;
    const ziel = n.knoten.find(k => k.typ === "kern")!;
    expect(kn.kannHacken(n, start.id)).toBe(false);
    // Weg per Breitensuche zum Kern, dann Knoten für Knoten übernehmen
    const vor = new Map<number, number>([[start.id, -1]]); const q = [start.id];
    while (q.length) { const a = q.shift()!; for (const b of kn.nachbarn(n, a)) if (!vor.has(b)) { vor.set(b, a); q.push(b); } }
    const weg: number[] = []; for (let a = ziel.id; a !== start.id; a = vor.get(a)!) weg.unshift(a);
    for (const id of weg) { n = kn.starte(n, id); for (let i = 0; i < 200 && n.aktiv !== null && !n.ende; i++) n = kn.tick(n, 0.1); }
    expect(n.ende === "sieg" || n.ende === "entdeckt").toBe(true);
  });
  it("ohne Eingriff wird man irgendwann entdeckt", () => {
    let n = kn.erzeuge(zufall(2));
    for (let i = 0; i < 5000 && !n.ende; i++) n = kn.tick(n, 0.1);
    expect(n.ende).toBe("entdeckt");
  });
});

describe("Matrix-Lauf", () => {
  it("jede Ebene ist lösbar", () => {
    for (const e of ice.EBENEN) {
      const l = ice.loesbar(e);
      expect(l.ok, e.name).toBe(true);
    }
  });
  it("ICE-Pfade bleiben auf freien Feldern und sind lückenlos benachbart", () => {
    for (const e of ice.EBENEN) for (const p of e.ice) p.forEach(([x, y], i) => {
      expect(ice.frei(e, x, y), `${e.name} ${x},${y}`).toBe(true);
      const [qx, qy] = p[(i + 1) % p.length];
      expect(Math.abs(qx - x) + Math.abs(qy - y), `${e.name} Schritt ${i}`).toBe(1);
    });
  });
  it("Zusammenstoß und Platztausch erwischen dich", () => {
    const e: ice.Ebene = { name: "t", text: "", raster: ["#####", "#S.Z#", "#####"], ice: [[[2, 1], [1, 1]]] };
    expect(ice.schritt(e, ice.start(e), "rechts").tot).toBe(true);   // Wächter kommt nach (1,1)->? Tausch
    expect(ice.schritt(e, ice.start(e), "warten").tot).toBe(true);   // Wächter betritt dein Feld
  });
});

describe("Zahlenschloss", () => {
  it("bewertet Treffer und Beinahe", () => {
    expect(mm.bewerte([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ treffer: 4, beinahe: 0 });
    expect(mm.bewerte([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ treffer: 0, beinahe: 4 });
    expect(mm.bewerte([0, 0, 1, 1], [0, 1, 0, 1])).toEqual({ treffer: 2, beinahe: 2 });
    expect(mm.bewerte([0, 0, 0, 1], [1, 1, 1, 1])).toEqual({ treffer: 1, beinahe: 0 });
  });
});

describe("Der Anruf", () => {
  it("alle Ziele existieren", () => {
    for (const s of Object.values(dlg.SZENEN)) for (const o of s.optionen) expect(dlg.SZENEN[o.zu], o.text).toBeDefined();
  });
  it("mit den Hinweisen und klugen Sätzen gewinnt man", () => {
    let s = dlg.anfang();
    const nimm = (teil: string) => {
      const o = dlg.SZENEN[s.szene].optionen.find(x => x.text.includes(teil) && dlg.sichtbar(s, x));
      expect(o, teil).toBeDefined();
      s = dlg.waehle(s, o!);
    };
    nimm("Profile"); nimm("Papiermüll"); nimm("Jetzt anrufen");
    nimm("Kai"); nimm("IT-4471"); nimm("SMS");
    expect(dlg.SZENEN[s.szene].ende).toBe("sieg");
    expect(dlg.punkteDialog(s)).toBeGreaterThan(0);
  });
  it("Passwort verlangen ohne Vorbereitung endet verloren", () => {
    let s = dlg.anfang();
    s = dlg.waehle(s, dlg.SZENEN.recon.optionen[3]);
    s = dlg.waehle(s, dlg.SZENEN.anruf.optionen[1]);
    s = dlg.waehle(s, dlg.SZENEN.quelle.optionen[2]);
    expect(dlg.SZENEN[s.szene].ende).toBe("verloren");
  });
});

describe("Platine", () => {
  const pl = pf.baue();
  it("jedes Spiel steckt in einem Bauteil, jeder Eingang ist vom Start erreichbar, jeder Raum führt zu seinen Spielen", () => {
    expect(Object.keys(pf.SPIEL_BAUTEIL).sort()).toEqual(SPIELE.map(s => s.id).sort());
    for (const b of Object.keys(pf.EINGAENGE) as pf.BauteilId[]) {
      expect(pl.knoten.get(b)?.bauteil, b).toBe(b);
      expect(pf.weg(pl, pf.START, b).length, b).toBeGreaterThan(0);
      const raum = pf.raumNetz(b);
      expect(pf.spieleIn(b).length, b).toBeGreaterThan(0);
      for (const s of pf.spieleIn(b)) expect(pf.weg(raum, pf.RAUS, s).length, `${b}/${s}`).toBeGreaterThan(0);
    }
    for (const s of SPIELE) expect(pf.EINGAENGE[pf.SPIEL_BAUTEIL[s.id]], s.id).toBeTruthy();
  });
  it("Busse liegen als eigene Lage auf der Platine und verkürzen Wege", () => {
    const busKanten = pl.kanten.filter(k => k.bus);
    expect(busKanten.length).toBeGreaterThan(20);
    // Jeder benannte Bus kommt vor
    for (const b of pf.BUSSE.filter(x => x.name)) expect(busKanten.some(k => k.bus === b.id), b.id).toBe(true);
    // CPU → Grafikkarte über PCIe ×16 ist kürzer als über die Leiterbahnen allein
    const ohne = { ...pl, kanten: pl.kanten.filter(k => !k.bus), nachbarn: new Map([...pl.nachbarn].map(([k, v]) => [k, v.filter(n => !pl.knoten.get(n)!.bus && !pl.knoten.get(k)!.bus && !busKanten.some(e => (e.a === k && e.b === n) || (e.b === k && e.a === n)))])) };
    expect(pf.weglaenge(pl, "cpu", pf.weg(pl, "cpu", "gpu"))).toBeLessThan(pf.weglaenge(ohne, "cpu", pf.weg(ohne, "cpu", "gpu")));
  });
  it("an keinem Knoten zeigen zwei Bahnen in dieselbe Richtung (Tastatur bleibt eindeutig)", () => {
    const netze = [pl, ...(Object.keys(pf.EINGAENGE) as pf.BauteilId[]).map(b => pf.raumNetz(b))];
    for (const n of netze) for (const [id, nb] of n.nachbarn) {
      const r = nb.map(x => pf.richtungVon(n.knoten.get(id)!, n.knoten.get(x)!));
      expect(new Set(r).size, id).toBe(r.length);
    }
  });
  it("Leiterbahnen laufen nur waagerecht oder senkrecht, nie schräg", () => {
    for (const k of pl.kanten) {
      const p = pl.knoten.get(k.a)!, q = pl.knoten.get(k.b)!;
      expect((p.x === q.x) !== (p.y === q.y), k.id).toBe(true);
      expect(k.laenge).toBeGreaterThan(40);
    }
  });
  it("Anschlüsse liegen auf der Platine und kein Ort ist doppelt belegt", () => {
    const orte = new Set<string>();
    for (const k of pl.knoten.values()) {
      expect(k.x).toBeGreaterThan(0); expect(k.x).toBeLessThan(pf.BREITE);
      expect(k.y).toBeGreaterThan(0); expect(k.y).toBeLessThan(pf.HOEHE);
      const o = `${k.x},${k.y}`; expect(orte.has(o), o).toBe(false); orte.add(o);
    }
  });
  it("Wegsuche: Weg ist zusammenhängend, nachbarIn und Kamera verhalten sich", () => {
    const w = pf.weg(pl, pf.START, "lan");
    let akt = pf.START;
    for (const n of w) { expect(pl.nachbarn.get(akt)).toContain(n); akt = n; }
    expect(akt).toBe("lan");
    expect(pf.nachbarIn(pl, pf.START, "links")).toBeTruthy();
    const kam = pf.kamera({ x: 0, y: 0 }, 880, 600);
    expect(kam.x).toBe(-120); expect(kam.y).toBe(-120);
  });
  it("jedes Bauteil hat Name und Erklärung", () => {
    for (const b of Object.keys(pf.EINGAENGE) as pf.BauteilId[]) { expect(pf.BAUTEILE[b].name.length).toBeGreaterThan(3); expect(pf.BAUTEILE[b].info.length).toBeGreaterThan(40); }
  });
});

describe("Terminal: Klammer-Tricks", () => {
  it("setzt die gewünschte Zahl Klammerpaare, jedes in einer Zeile ohne Wort", () => {
    const r = term.erzeuge(zufall(8), 6);
    const z = term.zeilen(zufall(2), r.woerter, 14, 24, 3);
    const paare = z.flat().filter(s => s.klammer);
    expect(paare).toHaveLength(3);
    expect(new Set(paare.map(s => s.klammer!.id)).size).toBe(3);
    for (const s of paare) expect(s.text).toMatch(/^(\(.*\)|\[.*\]|\{.*\}|<.*>)$/);
    for (const zeile of z) { if (zeile.some(s => s.klammer)) expect(zeile.some(s => s.wort)).toBe(false); expect(zeile.map(s => s.text).join("")).toHaveLength(24); }
    expect(term.zeilen(zufall(2), r.woerter).flat().some(s => s.klammer)).toBe(false);
  });
});

describe("Knoten: Mankind Divided", () => {
  it("Dunkelheit zeigt nur Nachbarn und Kern, Firewalls halten den Hack auf", () => {
    let n = kn.erzeuge(zufall(11), 5, 4, true);
    const start = n.knoten.find(k => k.typ === "start")!;
    const sichtbarIds = n.knoten.filter(k => kn.sichtbar(n, k.id)).map(k => k.id).sort();
    const erwartet = [start.id, ...kn.nachbarn(n, start.id), n.knoten.find(k => k.typ === "kern")!.id];
    expect(sichtbarIds).toEqual([...new Set(erwartet)].sort());
    expect(n.knoten.some(k => k.typ === "firewall")).toBe(true);
    // Eine Firewall neben dem Start auslösen
    n = { ...n, knoten: n.knoten.map(k => (k.id === kn.nachbarn(n, start.id)[0] ? { ...k, typ: "firewall" as const } : k)) };
    const fw = kn.nachbarn(n, start.id)[0];
    const a0 = n.alarm;
    n = kn.starte(n, fw);
    expect(n.sperre).toBeGreaterThan(0);
    expect(n.alarm).toBeGreaterThan(a0);
    n = kn.tick(n, 1);
    expect(n.fortschritt).toBe(0);
    for (let i = 0; i < 100 && !n.knoten[fw].mein; i++) n = kn.tick(n, 0.1);
    expect(n.knoten[fw].mein).toBe(true);
  });
  it("in der Standardvariante gibt es keine Firewalls und alles ist sichtbar", () => {
    const n = kn.erzeuge(zufall(11));
    expect(n.knoten.some(k => k.typ === "firewall")).toBe(false);
    expect(n.knoten.every(k => kn.sichtbar(n, k.id))).toBe(true);
  });
});
