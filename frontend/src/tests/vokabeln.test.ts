import { describe, expect, it } from "vitest";
import { abstand, pruefe } from "@/lib/vokabeln/antwort";
import { ablenkerFuer, ablenkerLuecke, auswahl, zufall } from "@/lib/vokabeln/ablenker";
import { exportieren, STANDARD_INHALT } from "@/lib/vokabeln/export";
import { TAG, abruf, abstandFuer, faelligAm, istProblem, neueSpur, note, stufe, verbuche } from "@/lib/vokabeln/gedaechtnis";
import { baueRunde, kandidatenAus, nachAntwort, neueErlaubt, type Karte } from "@/lib/vokabeln/mix";
import {
  BEISPIEL, ausMarkierung, ausTabelle, ausText, ausZeilen, alsMarkierung, kapitelAlsText, neuesKapitel, pruefeKapitel, pruefeLehrwerk,
} from "@/lib/vokabeln/satz";
import { SPRACHEN, sprache } from "@/lib/vokabeln/sprachen";
import { einarbeiten, leererStand, serie, zaehlen, zusammen } from "@/lib/vokabeln/stand";
import type { Eintrag, Kapitel } from "@/lib/vokabeln/typen";
import { grammatikBis, pruefeSatzWoerter, woerterbuchBis } from "@/lib/vokabeln/woerterbuch";

const wort = (id: string, fremd: string, deutsch: string, extra: Partial<Eintrag> = {}): Eintrag => ({
  id, fremd, deutsch: [deutsch], art: "nomen", artikel: "", formen: [], bsp: "", bspDeutsch: "", hilfe: "", ...extra,
});
const kapitel = (nr: number, eintraege: Eintrag[], extra: Partial<Kapitel> = {}): Kapitel => ({
  nr, titel: `Kapitel ${nr}`, grammatik: [], eintraege, saetze: [], bekannt: [], ...extra,
});

const JETZT = Date.UTC(2026, 11, 15, 10);

describe("Antworten", () => {
  it("vergleicht ohne Groß/Klein, Satzzeichen und Klammern", () => {
    expect(pruefe("Elefant!", ["Elefant"])).toBe("richtig");
    expect(pruefe("gehen", ["gehen (to go)"])).toBe("richtig");
  });
  it("lässt Artikel und »to« weg oder dran", () => {
    expect(pruefe("go", ["to go"])).toBe("richtig");
    expect(pruefe("the elephant", ["elephant"], {}, ["the", "a"])).toBe("richtig");
  });
  it("erkennt Tippfehler als »fast«, kurze Wörter nicht", () => {
    expect(pruefe("elephnat", ["elephant"])).toBe("fast");
    expect(pruefe("in", ["an"])).toBe("falsch");
    expect(pruefe("hund", ["katze"])).toBe("falsch");
  });
  it("Akzente: egal oder fast", () => {
    expect(pruefe("cafe", ["café"], { akzente: "egal" })).toBe("richtig");
    expect(pruefe("cafe", ["café"], { akzente: "zaehlen" })).toBe("fast");
  });
  it("Abstand mit Vertauschung", () => {
    expect(abstand("ab", "ba")).toBe(1);
  });
});

describe("Gedächtnis", () => {
  it("erste Antwort setzt Stabilität nach Note", () => {
    const gut = verbuche(undefined, 3, 3000, JETZT);
    const nochmal = verbuche(undefined, 1, 3000, JETZT);
    const leicht = verbuche(undefined, 4, 3000, JETZT);
    expect(gut.s).toBeGreaterThan(nochmal.s);
    expect(leicht.s).toBeGreaterThan(gut.s);
    expect(nochmal.l).toBe(1);
  });
  it("Abruf fällt mit der Zeit und ist bei Stabilität nach einem Tag-Satz 90 %", () => {
    expect(abruf(0, 5)).toBeCloseTo(1, 5);
    expect(abruf(5, 5)).toBeCloseTo(0.9, 2);
    expect(abruf(30, 5)).toBeLessThan(abruf(5, 5));
    expect(abstandFuer(5)).toBeCloseTo(5, 1);
  });
  it("richtig nach Pause wird stabiler, Fehler wirft zurück", () => {
    const a = verbuche(undefined, 3, 3000, JETZT);
    const nach = JETZT + 4 * TAG;
    const gut = verbuche(a, 3, 3000, nach);
    const falsch = verbuche(a, 1, 3000, nach);
    expect(gut.s).toBeGreaterThan(a.s);
    expect(falsch.s).toBeLessThan(a.s);
    expect(falsch.l).toBe(a.l + 1);
  });
  it("Stabilität wächst über mehrere gute Antworten, Abstände werden länger", () => {
    let sp = verbuche(undefined, 3, 3000, JETZT);
    let t = JETZT;
    const abstaende: number[] = [];
    for (let i = 0; i < 5; i++) {
      t = faelligAm(sp);
      sp = verbuche(sp, 3, 3000, t);
      abstaende.push(sp.s);
    }
    for (let i = 1; i < abstaende.length; i++) expect(abstaende[i]).toBeGreaterThan(abstaende[i - 1]);
  });
  it("Schwierigkeit bleibt zwischen 1 und 10", () => {
    let sp = verbuche(undefined, 1, 1000, JETZT);
    let t = JETZT;
    for (let i = 0; i < 20; i++) { t += TAG * 2; sp = verbuche(sp, 1, 1000, t); }
    expect(sp.d).toBeLessThanOrEqual(10);
    expect(sp.d).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 20; i++) { t += TAG * 2; sp = verbuche(sp, 4, 1000, t); }
    expect(sp.d).toBeGreaterThanOrEqual(1);
  });
  it("Note aus Zeit: langsam = schwer, schnell = leicht, falsch = nochmal", () => {
    expect(note({ urteil: "richtig", ms: 4000 }, 4000)).toBe(3);
    expect(note({ urteil: "richtig", ms: 9000 }, 4000)).toBe(2);
    expect(note({ urteil: "richtig", ms: 1500 }, 4000)).toBe(4);
    expect(note({ urteil: "fast", ms: 1000 }, 4000)).toBe(2);
    expect(note({ urteil: "richtig", ms: 1000, hilfe: true }, 4000)).toBe(2);
    expect(note({ urteil: "falsch", ms: 1000 }, 4000)).toBe(1);
  });
  it("Problemspur nach vielen Fehlern", () => {
    let sp = verbuche(undefined, 1, 1000, JETZT);
    let t = JETZT;
    for (let i = 0; i < 3; i++) { t += TAG * 2; sp = verbuche(sp, 1, 1000, t); }
    expect(istProblem(sp)).toBe(true);
    expect(stufe(sp, t)).toBe("problem");
    expect(stufe(undefined, t)).toBe("neu");
  });
});

describe("Wörterbuch", () => {
  const band1 = { titel: "Band 1", kapitel: [kapitel(1, [wort("a", "dog", "Hund")]), kapitel(2, [wort("b", "cat", "Katze")])] };
  const band2 = { titel: "Band 2", kapitel: [kapitel(1, [wort("c", "horse", "Pferd"), wort("a2", "dog", "Hund")]), kapitel(2, [wort("d", "cow", "Kuh")])] };
  it("wächst mit dem Kapitel, Vorgänger zuerst", () => {
    expect(woerterbuchBis([band1], 1).map(e => e.fremd)).toEqual(["dog"]);
    expect(woerterbuchBis([band1], 2).map(e => e.fremd)).toEqual(["dog", "cat"]);
    expect(woerterbuchBis([band1, band2], 1).map(e => e.fremd)).toEqual(["dog", "cat", "horse"]);
  });
  it("doppelte Wörter zählen einmal, beim ersten Auftreten", () => {
    const w = woerterbuchBis([band1, band2]);
    expect(w.filter(e => e.fremd === "dog")).toHaveLength(1);
    expect(w.find(e => e.fremd === "dog")!.band).toBe(0);
  });
  it("Kapitel dürfen fehlen", () => {
    const luecke = { titel: "x", kapitel: [kapitel(1, [wort("a", "dog", "Hund")]), kapitel(4, [wort("b", "cat", "Katze")])] };
    expect(woerterbuchBis([luecke], 3).map(e => e.fremd)).toEqual(["dog"]);
    expect(woerterbuchBis([{ titel: "leer", kapitel: [] }], 3)).toEqual([]);
  });
  it("Grammatik wächst ebenfalls", () => {
    const b = { titel: "b", kapitel: [kapitel(1, [], { grammatik: [{ id: "g1", name: "to be", beispiel: "" }] }), kapitel(2, [], { grammatik: [{ id: "g2", name: "plural", beispiel: "" }] })] };
    expect(grammatikBis([b], 1).map(g => g.name)).toEqual(["to be"]);
    expect(grammatikBis([b], 2)).toHaveLength(2);
  });
  it("meldet unbekannte Wörter in Sätzen, aber keine Namen und Zahlen", () => {
    const b = { titel: "b", kapitel: [kapitel(1, [wort("a", "dog", "Hund", { formen: ["dogs"] }), wort("i", "see", "sehen", { art: "verb", formen: ["sees", "saw"] })])] };
    const en = sprache("en");
    expect(pruefeSatzWoerter("I see dogs", [], [b], 1, en)).toEqual(["I"]);
    expect(pruefeSatzWoerter("We saw Tom with 3 dogs", [], [b], 1, en).sort()).toEqual(["We", "with"].sort());
    expect(pruefeSatzWoerter("The {{1}} saw the dog", ["went"], [b], 1, en)).toContain("went");
  });
});

describe("Mix", () => {
  const woerter = Array.from({ length: 30 }, (_, i) => ({ id: `w${i + 1}`, kap: 1 + Math.floor(i / 10) }));
  const kand = kandidatenAus(woerter, [], ["fd"]);

  it("beginnt mit lauter neuen Wörtern: höchstens neueMax", () => {
    const runde = baueRunde(kand, {}, { jetzt: JETZT, rng: zufall(1), neueMax: 5 });
    expect(runde.length).toBe(5);
    expect(runde.every(k => k.rolle === "neu" && k.form === "wahl")).toBe(true);
    expect(runde.map(k => k.kap)).toEqual([1, 1, 1, 1, 1]);
  });

  it("enthält fällige, Problem- und Erfolgskarten und beginnt und endet mit einem Erfolg", () => {
    const spuren: Record<string, ReturnType<typeof neueSpur>> = {};
    // 10 sichere (lange her, hohe Stabilität, aber noch über 90 %)
    for (let i = 1; i <= 10; i++) spuren[`w${i}.fd`] = { ...neueSpur(), s: 30, d: 4, t: JETZT - 20 * TAG, n: 6, h: [1, 1, 1, 1], rt: 2000 };
    // 8 fällige
    for (let i = 11; i <= 18; i++) spuren[`w${i}.fd`] = { ...neueSpur(), s: 2, d: 5, t: JETZT - 10 * TAG, n: 3, h: [1, 1, 1], rt: 3000 };
    // 4 Problemspuren
    for (let i = 19; i <= 22; i++) spuren[`w${i}.fd`] = { ...neueSpur(), s: 1, d: 8, t: JETZT - 2 * TAG, n: 6, l: 4, f: 4, h: [0, 1, 0, 0], rt: 9000 };
    const runde = baueRunde(kand, spuren, { jetzt: JETZT, rng: zufall(7), laenge: 15 });
    expect(runde.length).toBe(15);
    const rollen = runde.map(k => k.rolle);
    expect(rollen[0]).toBe("erfolg");
    expect(rollen[rollen.length - 1]).toBe("erfolg");
    expect(rollen.filter(r => r === "erfolg").length).toBeGreaterThanOrEqual(3);
    expect(rollen).toContain("problem");
    expect(rollen).toContain("faellig");
    expect(new Set(runde.map(k => k.spur)).size).toBe(runde.length);
  });

  it("viel Rückstand bremst neue Wörter", () => {
    expect(neueErlaubt(40, 15, 5)).toBe(0);
    expect(neueErlaubt(20, 15, 5)).toBe(2);
    expect(neueErlaubt(3, 15, 5)).toBe(5);
  });

  it("falsch heißt wiederkommen: nach 3 Karten, dann nach 8; richtig zweimal beendet", () => {
    const k = (n: number): Karte => ({ spur: `w${n}.fd`, art: "wort", eintragId: `w${n}`, richtung: "fd", kap: 1, rolle: "faellig", form: "wahl", wiederStufe: 0 });
    const rest = Array.from({ length: 10 }, (_, i) => k(i + 2));
    const nach1 = nachAntwort(rest, k(1), false);
    expect(nach1).toHaveLength(11);
    expect(nach1[3].spur).toBe("w1.fd");
    expect(nach1[3].wiederStufe).toBe(1);
    const nach2 = nachAntwort(nach1.slice(4), nach1[3], true);
    expect(nach2.find(c => c.spur === "w1.fd")!.wiederStufe).toBe(2);
    expect(nach2.findIndex(c => c.spur === "w1.fd")).toBe(Math.min(8, nach1.slice(4).length));
    const nach3 = nachAntwort(nach2.slice(9), { ...nach2[8], wiederStufe: 2 }, true);
    expect(nach3.some(c => c.spur === "w1.fd")).toBe(false);
  });

  it("Übungsleiter: stärker = schwerere Form", () => {
    const spuren = {
      "w1.df": { ...neueSpur(), s: 10, n: 5, h: [1, 1, 1], t: JETZT - 20 * TAG, d: 4 },
      "w2.df": { ...neueSpur(), s: 0.5, n: 2, h: [1, 0], t: JETZT - 5 * TAG, d: 6 },
    };
    const kd = kandidatenAus([{ id: "w1", kap: 1 }, { id: "w2", kap: 1 }], [], ["df"]);
    const runde = baueRunde(kd, spuren, { jetzt: JETZT, rng: zufall(3), laenge: 4 });
    expect(runde.find(k => k.spur === "w1.df")!.form).toBe("tippen");
    expect(runde.find(k => k.spur === "w2.df")!.form).toBe("wahl");
  });
});

describe("Ablenker", () => {
  const pool = [
    wort("1", "dog", "Hund", { artikel: "der" }), wort("2", "cat", "Katze", { artikel: "die" }),
    wort("3", "horse", "Pferd", { artikel: "das" }), wort("4", "cow", "Kuh", { artikel: "die" }),
    wort("5", "run", "rennen", { art: "verb" }), wort("6", "hound", "Hund", { artikel: "der" }),
  ];
  it("nimmt nur Wörter aus dem Pool, nie das Ziel und nie ein zweites richtiges", () => {
    const a = ablenkerFuer(pool[0], "fd", pool, { rng: zufall(1) });
    expect(a).toHaveLength(3);
    expect(a.map(e => e.id)).not.toContain("1");
    expect(a.map(e => e.id)).not.toContain("6"); // »hound« heißt auch Hund
    a.forEach(e => expect(pool).toContain(e));
  });
  it("bevorzugt gleiche Wortart und bisherige Verwechslungen", () => {
    const a = ablenkerFuer(pool[0], "fd", pool, { rng: zufall(1), n: 2, verwechselt: { "4": 3 } });
    expect(a.map(e => e.id)).toContain("4");
    expect(a.map(e => e.id)).not.toContain("5");
  });
  it("Lücken: Fehlformen der Lehrkraft zuerst, kein Duplikat der Antwort", () => {
    const l = BEISPIEL.saetze[0].luecken[0];
    const f = ablenkerLuecke(l, [], 3, zufall(1));
    expect(f.sort()).toEqual(["go", "goed", "gone"]);
    expect(f).not.toContain("went");
  });
  it("Auswahlfeld merkt sich die richtige Stelle", () => {
    const a = auswahl("went", ["go", "gone", "goed"], zufall(5));
    expect(a.optionen[a.richtig]).toBe("went");
    expect(a.optionen).toHaveLength(4);
  });
});

describe("Satz und Import", () => {
  it("Beispiel ist gültig und rundet über Text", () => {
    const p = pruefeKapitel(JSON.parse(kapitelAlsText(BEISPIEL)));
    expect(p.fehler).toEqual([]);
    expect(p.wert!.eintraege).toHaveLength(3);
  });
  it("sammelt alle Fehler", () => {
    const p = pruefeKapitel({ nr: 0, eintraege: [{ fremd: "" }], saetze: [{ satz: "ohne", luecken: [] }] });
    expect(p.wert).toBeNull();
    expect(p.fehler.length).toBeGreaterThanOrEqual(5);
  });
  it("Platzhalter und Lücken müssen zueinander passen", () => {
    const p = pruefeKapitel({ titel: "x", saetze: [{ satz: "He {{1}} home {{2}}", luecken: [{ nr: 1, antwort: "went" }] }] });
    expect(p.fehler.join(" ")).toContain("{{2}}");
  });
  it("Lehrwerk ohne Kapitel ist erlaubt, Kapitel kommen nach und nach dazu", () => {
    const leer = pruefeLehrwerk({ titel: "Buch", sprache: "en", jahrgang: 5, kapitel: [] });
    expect(leer.fehler).toEqual([]);
    const k = neuesKapitel(leer.wert!.kapitel);
    expect(k.nr).toBe(1);
    expect(neuesKapitel([{ nr: 1 }, { nr: 3 }]).nr).toBe(4);
  });
  it("erkennt Datei als Kapitel oder Lehrwerk", () => {
    expect(ausText(kapitelAlsText(BEISPIEL)).datei?.art).toBe("kapitel");
    const buch = JSON.stringify({ lehrwerk: { titel: "B", sprache: "fr" }, kapitel: [{ nr: 2, titel: "Zwei" }, { nr: 1, titel: "Eins" }] });
    const d = ausText(buch).datei;
    expect(d?.art).toBe("lehrwerk");
    if (d?.art === "lehrwerk") expect(d.lehrwerk.kapitel.map(k => k.nr)).toEqual([1, 2]);
    expect(ausText("{kaputt").fehler[0]).toContain("JSON");
  });
  it("liest Tabellen aus Excel, Anki und Quizlet", () => {
    const tab = ausTabelle("fremd;deutsch;artikel;beispiel\nle chien;Hund;le;Le chien dort.\nla chatte;Katze | Kätzin;la;");
    expect(tab.fehler).toEqual([]);
    expect(tab.eintraege).toHaveLength(2);
    expect(tab.eintraege[1].deutsch).toEqual(["Katze", "Kätzin"]);
    const anki = ausTabelle("dog\tHund\ncat\tKatze");
    expect(anki.eintraege.map(e => e.fremd)).toEqual(["dog", "cat"]);
    const komma = ausTabelle('dog,"Hund, Rüde"\ncat,Katze');
    expect(komma.eintraege[0].deutsch).toEqual(["Hund, Rüde"]);
  });
  it("liest Zeilenlisten und meldet fehlende Trenner", () => {
    const l = ausZeilen("elephant = Elefant\nbig - groß\nunsinn");
    expect(l.eintraege).toHaveLength(2);
    expect(l.fehler).toHaveLength(1);
  });
  it("Klammer-Markierung ↔ Satz mit Platzhaltern", () => {
    const s = ausMarkierung("Yesterday we [went](go) to the [zoo].", "past")!;
    expect(s.satz).toBe("Yesterday we {{1}} to the {{2}}.");
    expect(s.luecken[0]).toMatchObject({ antwort: "went", lemma: "go", typ: "form" });
    expect(s.luecken[1].typ).toBe("wort");
    expect(alsMarkierung(s)).toBe("Yesterday we [went](go) to the [zoo].");
  });
});

describe("Lernstand", () => {
  const karte: Karte = { spur: "w1.fd", art: "wort", eintragId: "w1", richtung: "fd", kap: 1, rolle: "faellig", form: "wahl", wiederStufe: 0 };
  it("arbeitet Antworten ein, ohne den alten Stand zu verändern", () => {
    const leer = leererStand();
    const neu = einarbeiten(leer, { karte, urteil: "richtig", ms: 3000, text: "dog = Hund", kategorie: "plural" }, JETZT);
    expect(leer.spuren).toEqual({});
    expect(neu.spuren["w1.fd"].n).toBe(1);
    expect(neu.kategorien.plural).toMatchObject({ n: 1, r: 1 });
    expect(neu.log).toHaveLength(1);
    expect(neu.tage).toEqual(["2026-12-15"]);
  });
  it("merkt Verwechslungen", () => {
    const st = einarbeiten(leererStand(), { karte, urteil: "falsch", ms: 3000, text: "x", verwechselt: "w9" }, JETZT);
    expect(st.spuren["w1.fd"].v).toEqual({ w9: 1 });
    expect(st.spuren["w1.fd"].f).toBe(1);
  });
  it("zählt die Stufen", () => {
    const st = einarbeiten(leererStand(), { karte, urteil: "richtig", ms: 3000, text: "t" }, JETZT);
    const z = zaehlen(st, ["w1.fd", "w2.fd"], JETZT);
    expect(z.neu).toBe(1);
    expect(z.lernen).toBe(1);
  });
  it("Serie zählt aufeinanderfolgende Tage", () => {
    expect(serie(["2026-12-13", "2026-12-14", "2026-12-15"], JETZT)).toBe(3);
    expect(serie(["2026-12-13", "2026-12-14"], JETZT)).toBe(2);
    expect(serie(["2026-12-10"], JETZT)).toBe(0);
  });
  it("Zusammenführen nimmt je Spur den weiter fortgeschrittenen Stand", () => {
    const a = einarbeiten(leererStand(), { karte, urteil: "richtig", ms: 3000, text: "a" }, JETZT);
    const b = einarbeiten(a, { karte, urteil: "richtig", ms: 3000, text: "b" }, JETZT + TAG);
    expect(zusammen(a, b).spuren["w1.fd"].n).toBe(2);
    expect(zusammen(b, a).spuren["w1.fd"].n).toBe(2);
  });
});

describe("Export", () => {
  const b1 = { titel: "Band 1", kapitel: [
    kapitel(1, [wort("a", "dog", "Hund", { formen: ["dogs"], bsp: "The dog runs.", hilfe: "geheim" })], { grammatik: [{ id: "g", name: "to be", beispiel: "I am Tom." }] }),
    kapitel(2, [wort("b", "cat", "Katze")]), kapitel(3, [wort("c", "cow", "Kuh")]),
  ] };
  const en = sprache("en");
  const lw = { titel: "Band 1", sprache: "en", jahrgang: 5 };
  const alle = { format: "ki" as const, kumulativ: true, inhalt: STANDARD_INHALT };

  it("KI-Export kumulativ bis Kapitel 2 enthält nur bekannte Wörter", () => {
    const a = exportieren([b1], lw, en, { ...alle, bis: 2 });
    const j = JSON.parse(a.text);
    expect(j.woerter.map((w: { fremd: string }) => w.fremd)).toEqual(["dog", "cat"]);
    expect(j.grammatik).toEqual(["to be (z. B. I am Tom.)"]);
    expect(j.stand).toBe("bis Kapitel 2");
    expect(a.text).not.toContain("geheim");
    expect(a.tokens).toBeGreaterThan(10);
  });
  it("nicht kumulativ: nur der gewählte Bereich", () => {
    const a = exportieren([b1], lw, en, { ...alle, kumulativ: false, von: 2, bis: 3 });
    expect(JSON.parse(a.text).woerter.map((w: { fremd: string }) => w.fremd)).toEqual(["cat", "cow"]);
  });
  it("Notizen nur auf Wunsch", () => {
    const a = exportieren([b1], lw, en, { ...alle, format: "voll", bis: 1, inhalt: { ...STANDARD_INHALT, notizen: true } });
    expect(a.text).toContain("geheim");
    const b = exportieren([b1], lw, en, { ...alle, format: "voll", bis: 1 });
    expect(b.text).not.toContain("geheim");
  });
  it("Textliste, CSV und Anki", () => {
    expect(exportieren([b1], lw, en, { ...alle, format: "text", bis: 1 }).text).toContain("dog (dogs) = Hund [1]");
    expect(exportieren([b1], lw, en, { ...alle, format: "csv", bis: 1 }).text.split("\n")[1]).toMatch(/^dog;Hund;nomen/);
    expect(exportieren([b1], lw, en, { ...alle, format: "anki", bis: 1 }).text).toBe("dog\tHund\tThe dog runs.");
  });
  it("enthält nie Personendaten: nur die Felder des Inhalts", () => {
    const a = exportieren([b1], lw, en, { ...alle, bis: 3 });
    expect(Object.keys(JSON.parse(a.text)).sort()).toEqual(["grammatik", "jahrgang", "regeln", "sprache", "stand", "woerter"]);
  });
});

describe("Sprachen", () => {
  it("kennt en, fr, es und gibt für andere Standardwerte", () => {
    expect(SPRACHEN.map(s => s.code)).toEqual(["en", "fr", "es"]);
    expect(sprache("la").name).toBe("LA");
    expect(sprache("FR").stimme).toBe("fr-FR");
  });
});

describe("Spiel und Aufgaben", () => {
  const spiel = {
    lehrwerk: { id: 7, titel: "B", sprache: "en", jahrgang: 5 },
    baende: [{ id: 7, titel: "B", sprache: "en", kapitel: [
      { nr: 1, titel: "Eins", grammatik: [], bekannt: [], eintraege: [
        wort("w1", "dog", "Hund", { artikel: "" }), wort("w2", "cat", "Katze"), wort("w3", "cow", "Kuh"), wort("w4", "horse", "Pferd")], saetze: [] },
      { nr: 2, titel: "Zwei", grammatik: [], bekannt: [], eintraege: [wort("w1", "pig", "Schwein")], saetze: [
        { id: "s1", satz: "Yesterday we {{1}} to the zoo.", uebersetzung: "Gestern …", luecken: [
          { nr: 1, antwort: "went", alternativen: [], lemma: "go", typ: "form" as const, kategorie: "past", ablenker: ["goed", "gone"] }] }] },
    ] }],
    einstellungen: {} as never, stand: {}, geschlossen: false,
  };
  it("gibt gleichen IDs aus verschiedenen Kapiteln getrennte Spuren", async () => {
    const { aufbereiten } = await import("@/lib/vokabeln/spiel");
    const d = aufbereiten(spiel);
    expect(d.woerter.map(w => w.id)).toEqual(["7.1.w1", "7.1.w2", "7.1.w3", "7.1.w4", "7.2.w1"]);
    expect(d.kandidaten().map(k => k.spur)).toContain("7.2.s1.g1");
    expect(new Set(d.kandidaten().map(k => k.spur)).size).toBe(d.kandidaten().length);
  });
  it("baut Wort- und Lückenaufgaben und bewertet sie", async () => {
    const { aufbereiten } = await import("@/lib/vokabeln/spiel");
    const { baueAufgabe, bewerte } = await import("@/lib/vokabeln/aufgabe");
    const d = aufbereiten(spiel);
    const wortKarte: Karte = { spur: "7.1.w1.fd", art: "wort", eintragId: "7.1.w1", richtung: "fd", kap: 1, rolle: "neu", form: "wahl", wiederStufe: 0 };
    const a = baueAufgabe(wortKarte, d, undefined, zufall(2))!;
    expect(a.frage).toBe("dog");
    expect(a.optionen).toHaveLength(4);
    expect(a.optionen![a.richtigIndex!]).toBe("Hund");
    expect(a.neu).toBe(true);
    expect(bewerte(a, { index: a.richtigIndex }, d, {}).urteil).toBe("richtig");
    const falsch = bewerte(a, { index: (a.richtigIndex! + 1) % 4 }, d, {});
    expect(falsch.urteil).toBe("falsch");
    expect(falsch.verwechselt).toBeTruthy();

    const tippen = baueAufgabe({ ...wortKarte, richtung: "df", form: "tippen", spur: "7.1.w1.df" }, d, undefined, zufall(2))!;
    expect(tippen.optionen).toBeUndefined();
    expect(bewerte(tippen, { text: "Dog" }, d, {}).urteil).toBe("richtig");
    expect(bewerte(tippen, { text: "cat" }, d, {})).toEqual({ urteil: "falsch", verwechselt: "7.1.w2" });

    const luecke: Karte = { spur: "7.2.s1.g1", art: "luecke", satzId: "7.2.s1", nr: 1, kap: 2, typ: "form", rolle: "faellig", form: "tippen", wiederStufe: 0 };
    const g = baueAufgabe(luecke, d, undefined, zufall(1))!;
    expect(g.satz).toEqual(["Yesterday we ", " to the zoo."]);
    expect(g.lemma).toBe("go");
    expect(bewerte(g, { text: "went" }, d, {}).urteil).toBe("richtig");
    expect(bewerte(g, { text: "goed" }, d, {}).urteil).toBe("falsch");
    const wahl = baueAufgabe({ ...luecke, form: "wahl" }, d, undefined, zufall(1))!;
    expect(wahl.optionen).toHaveLength(4);
    expect(wahl.optionen![wahl.richtigIndex!]).toBe("went");
  });
});

describe("Übernahme in andere Werkzeuge", () => {
  const w = (id: string, fremd: string, de: string) => wort(id, fremd, de);
  const baende = [{ titel: "B", kapitel: [
    { nr: 1, titel: "1", grammatik: [], bekannt: [], saetze: [], eintraege: [w("a", "dog", "Hund"), w("b", "cat", "Katze"), w("c", "cow", "Kuh"), w("d", "pig", "Schwein")] },
    { nr: 2, titel: "2", grammatik: [], bekannt: [], saetze: [], eintraege: [w("e", "horse", "Pferd")] },
  ] }];
  it("macht Caputh-Fragen mit vier Antworten und genau einer richtigen", async () => {
    const { alsCaputh } = await import("@/lib/vokabeln/uebernahme");
    const q = alsCaputh(baende, "B", { bis: 1, kumulativ: true, richtung: "fd", saetze: false });
    expect(q.questions).toHaveLength(4);
    for (const f of q.questions) {
      expect(f.answers).toHaveLength(4);
      expect(f.answers.filter(a => a.correct)).toHaveLength(1);
    }
    expect(JSON.stringify(q)).not.toContain("Pferd");
  });
  it("nur ein Kapitel ohne kumulativ, aber Ablenker bleiben bekannt", async () => {
    const { alsCaputh, alsZettelbombe, alsKarteikarten } = await import("@/lib/vokabeln/uebernahme");
    const q = alsCaputh(baende, "B", { bis: 2, von: 2, kumulativ: false, richtung: "df", saetze: false });
    expect(q.questions).toHaveLength(1);
    expect(q.questions[0].answers.map(a => a.text)).toContain("horse");
    expect(alsZettelbombe(baende, "B", { bis: 1, kumulativ: true, richtung: "fd", saetze: false }).paare).toHaveLength(4);
    expect(alsKarteikarten(baende, "B", { kumulativ: true, richtung: "fd", saetze: false }).karten).toHaveLength(5);
  });
});

describe("Wiederholung in der Runde", () => {
  it("hört nach höchstens zwei Wiederholungen auf, auch bei lauter Fehlern", async () => {
    const { nachAntwort } = await import("@/lib/vokabeln/mix");
    const k: Karte = { spur: "x.fd", art: "wort", eintraegId: "x", richtung: "fd", kap: 1, rolle: "faellig", form: "tippen", wiederStufe: 0 } as unknown as Karte;
    let q = nachAntwort([], k, false);
    expect(q).toHaveLength(1);
    q = nachAntwort([], q[0], false);
    expect(q[0].wiederStufe).toBe(2);
    expect(nachAntwort([], q[0], false)).toHaveLength(0);
  });
});

describe("Vorlage", () => {
  it("lässt sich als Kapitel und als Lehrwerk wieder einlesen", async () => {
    const { vorlageAlsText, ausText } = await import("@/lib/vokabeln/satz");
    const k = ausText(vorlageAlsText("kapitel"));
    expect(k.fehler).toEqual([]);
    expect(k.datei?.art).toBe("kapitel");
    const l = ausText(vorlageAlsText("lehrwerk"));
    expect(l.fehler).toEqual([]);
    expect(l.datei?.art).toBe("lehrwerk");
  });
});
