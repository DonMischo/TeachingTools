/**
 * Planungsaufträge für den neuen Aufbau (Reiter »Planen«, Fassung »neu«). Jeder beginnt auf leerem Land und wird
 * mit denselben Regeln gespielt wie der Aufbau; »✔ Prüfen« bewertet die Stadt, wie sie dann dasteht.
 */
import { BAUTEN, STAENDE, type BauArt, type Dienst, type Ware } from "./regeln";
import { WARE_NAME } from "./namen";
import { bewohner, hatDienst, type Gebaeude, type Haus, type Welt } from "./welt";
import type { Parzelle } from "./viertel";

export interface Befund { ok: boolean; hinweis: string }
export interface Ziel { id: string; text: string; warum: string; pruefe: (w: Welt) => Befund }
export interface NeuAuftrag { id: string; icon: string; titel: string; auftrag: string; ziele: Ziel[] }

/** weniger Häuser sind noch keine Stadt: sonst wäre »alle Häuser haben Wasser« mit einem Haus schon erfüllt */
const MIN_HAEUSER = 10;
/** »am Markt«: so viele Felder dürfen zwischen den Mitten liegen */
export const AM_MARKT = 16;

const prozent = (x: number) => `${Math.floor(x * 100)} %`;

function anzahl(stand: number | null, noetig: number, warum: string): Ziel {
  const wer = stand === null ? "Einwohner" : STAENDE[stand].name;
  return {
    id: `ew-${stand ?? "alle"}`, text: `Mindestens ${noetig} ${wer}`, warum,
    pruefe: w => {
      const ew = bewohner(w), hat = stand === null ? ew.reduce((a, x) => a + x, 0) : ew[stand];
      return { ok: hat >= noetig, hinweis: `${hat} von ${noetig} ${wer}.` };
    },
  };
}

/** Anteil der betrachteten Häuser, auf die `gut` zutrifft */
function haeuser(id: string, text: string, warum: string, anteil: number, zaehlt: (h: Haus) => boolean, gut: (w: Welt, h: Haus, p: Parzelle) => boolean): Ziel {
  return {
    id, text, warum,
    pruefe: w => {
      let alle = 0, ja = 0;
      for (const [i, h] of w.haeuser) if (zaehlt(h)) { alle++; if (gut(w, h, w.nachId.get(i)!)) ja++; }
      if (alle < MIN_HAEUSER) return { ok: false, hinweis: `Erst ${alle} von mindestens ${MIN_HAEUSER} Häusern, die hier zählen.` };
      return { ok: ja / alle >= anteil, hinweis: `${ja} von ${alle} Häusern (${prozent(ja / alle)}).` };
    },
  };
}
const dienst = (d: Dienst, id: string, text: string, warum: string, anteil = 0.95, ab = 0): Ziel =>
  haeuser(id, text, warum, anteil, h => h.stand >= ab, (w, _h, p) => hatDienst(w, p, d));

/** die Ware wird gebraucht (es wohnen Leute da, die sie wollen), selbst hergestellt und kommt an */
function ware(x: Ware, warum: string): Ziel {
  return {
    id: `ware-${x}`, text: `${WARE_NAME[x][1]} reicht für alle`, warum,
    pruefe: w => {
      const ew = bewohner(w), braucht = STAENDE.some((s, k) => (s.waren[x] ?? 0) > 0 && ew[k] > 0);
      if (!braucht) return { ok: false, hinweis: `Noch wohnt niemand hier, der ${WARE_NAME[x][1]} braucht.` };
      const da = w.bauten.some(b => BAUTEN[b.art] && "aus" in BAUTEN[b.art] && x in (BAUTEN[b.art] as { aus: object }).aus);
      if (!da) return { ok: false, hinweis: `Niemand stellt ${WARE_NAME[x][1]} her.` };
      return { ok: w.versorgung[x] >= 0.9, hinweis: `Versorgung ${prozent(Math.min(1, w.versorgung[x]))}.` };
    },
  };
}

const mitte = (b: Gebaeude) => ({ x: b.i + b.w / 2, y: b.j + b.h / 2 });
function amMarkt(art: BauArt, id: string, text: string, warum: string): Ziel {
  return {
    id, text, warum,
    pruefe: w => {
      const da = w.bauten.filter(b => b.art === art), maerkte = w.bauten.filter(b => b.art === "markt");
      if (!da.length || !maerkte.length) return { ok: false, hinweis: `Noch kein ${BAUTEN[art].name} gebaut.` };
      const d = Math.min(...da.flatMap(b => maerkte.map(m => Math.hypot(mitte(b).x - mitte(m).x, mitte(b).y - mitte(m).y))));
      return d <= AM_MARKT ? { ok: true, hinweis: `${BAUTEN[art].name} steht am Markt.` } : { ok: false, hinweis: `${BAUTEN[art].name} steht zu weit vom Markt (${Math.round(d)} Felder, erlaubt ${AM_MARKT}).` };
    },
  };
}

export const NEU_AUFTRAEGE: NeuAuftrag[] = [
  {
    id: "neu-marktflecken", icon: "🌱", titel: "Gründe einen Marktflecken",
    auftrag: "Suche einen Platz für den Markt und sorge dafür, dass die ersten Siedler Wasser, Essen und eine Kapelle haben.",
    ziele: [
      anzahl(null, 150, "Erst ab einigen hundert Menschen lohnen sich Händler und Handwerker — so wurde aus einem Dorf ein Marktflecken."),
      dienst("wasser", "wasser", "Fast jedes Haus hat einen Brunnen in der Nähe", "Wasser wurde in Eimern getragen. Ein Brunnen versorgte nur die Häuser, die nah genug lagen."),
      ware("fisch", "Ohne Nahrung zieht niemand zu. Siedlungen am Wasser hatten Fisch als sicheres Essen."),
      dienst("glaube", "kapelle", "Die meisten Häuser haben eine Kapelle in der Nähe", "Die Kirche war Treffpunkt und Mittelpunkt des Lebens.", 0.75),
    ],
  },
  {
    id: "neu-tuchmacher", icon: "🧵", titel: "Werde Tuchmacherstadt",
    auftrag: "Aus Siedlern sollen Handwerker werden. Dafür braucht es eine Kette: Schäferei → Weberei → Tuch, und Bretter für den Umbau der Häuser.",
    ziele: [
      anzahl(1, 100, "Handwerker zahlen mehr Steuern und bedienen Mühlen, Bäckereien und Schmieden."),
      ware("tuch", "Tuch war eine der wichtigsten Handelswaren: Viele Städte wurden durch ihre Weber reich."),
      dienst("glaube", "kapelle", "Fast jedes Handwerkerhaus hat eine Kapelle oder Kirche in der Nähe", "Zünfte und Nachbarschaften hatten ihre eigene Kirche oder Kapelle.", 0.95, 1),
      dienst("wasser", "wasser", "Fast jedes Haus hat einen Brunnen in der Nähe", "Eine wachsende Stadt braucht mehr Brunnen, sonst werden die Wege zu lang."),
    ],
  },
  {
    id: "neu-rathaus", icon: "🏛️", titel: "Bürger, Kirche und Rathaus",
    auftrag: "Mache aus deiner Stadt eine Bürgerstadt: Brot und Bier, eine Kirche und ein Rathaus — beide dort, wo sie hingehören.",
    ziele: [
      anzahl(2, 90, "Bürger (Kaufleute und Meister) regierten die Stadt und bezahlten ihre großen Bauten."),
      ware("brot", "Korn → Mehl → Brot: Eine Stadt lebt von den Bauern vor ihren Toren und den Mühlen und Bäckern."),
      ware("bier", "Bier war Alltagsgetränk — oft sauberer als das Wasser aus manchem Brunnen."),
      amMarkt("kirche", "kirche", "Die Kirche steht am Markt", "Kirche (geistliche Macht) und Rathaus (Bürger) stehen am wichtigsten Platz der Stadt."),
      amMarkt("rathaus", "rathaus", "Das Rathaus steht am Markt", "Im Rathaus tagte der Rat: Er regelte Markt, Maße und Recht — gleich neben dem Handel."),
    ],
  },
  {
    id: "neu-wege", icon: "🚶", titel: "Stadt der kurzen Wege",
    auftrag: "Baue eine große Stadt, in der niemand weit laufen muss. Ein Markt reicht dafür nicht.",
    ziele: [
      anzahl(null, 400, "Je größer eine Stadt, desto wichtiger ist, wo Märkte, Brunnen und Kirchen liegen."),
      { id: "maerkte", text: "Mindestens zwei Marktplätze", warum: "Große Städte hatten mehrere Märkte — Fischmarkt, Kornmarkt, Heumarkt — und damit kurze Wege.",
        pruefe: w => { const n = w.bauten.filter(b => b.art === "markt").length; return { ok: n >= 2, hinweis: `${n} Marktplätze.` }; } },
      haeuser("alles", "9 von 10 Häusern erreichen alles, was ihr Stand braucht", "Was zu weit weg ist, wird zu Fuß nicht genutzt.", 0.9, () => true,
        (w, h, p) => STAENDE[h.stand].dienste.every(d => hatDienst(w, p, d))),
      haeuser("zufrieden", "9 von 10 Häusern sind zufrieden", "Unzufriedene ziehen weg — eine Stadt muss ihre Menschen halten.", 0.9, () => true, (_w, h) => h.zufrieden >= 0.7),
    ],
  },
  {
    id: "neu-dom", icon: "⛪", titel: "Die Domstadt",
    auftrag: "Das große Ziel: Patrizier in der Stadt und ein vollendeter Dom. Dafür braucht es Stein, Werkzeug, Ziegel und viel Geld.",
    ziele: [
      anzahl(3, 60, "Patrizier — reiche Fernhändler — stifteten Geld für Kirchen und Dome."),
      ware("salz", "Salz machte haltbar und war so wertvoll, dass ganze Städte vom Salzhandel lebten."),
      { id: "dom", text: "Der Dom ist vollendet", warum: "An Domen bauten Bauhütten oft Jahrhunderte. Nur eine reiche, gut versorgte Stadt konnte das bezahlen.",
        pruefe: w => { const f = Math.max(0, ...w.bauten.filter(b => b.art === "dom").map(b => b.fort ?? 0)); return { ok: f >= 1, hinweis: `Baufortschritt ${prozent(f)}.` }; } },
    ],
  },
];
