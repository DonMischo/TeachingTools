/**
 * Vokabeln für andere Werkzeuge: Caputh-Quiz (4 Antworten), Zettelbombe-Paare, Karteikarten.
 * Reine Umwandlung; die Dateien werden dort über deren Import geladen. Die falschen Antworten
 * kommen nur aus dem bekannten Wörterbuch bis zum gewählten Kapitel (siehe woerterbuch.ts).
 */
import { ablenkerFuer, ablenkerLuecke, anzeige, auswahl, mische, zufall } from "./ablenker";
import type { Eintrag, Richtung } from "./typen";
import { woerterbuchBis, type Band } from "./woerterbuch";

export type Umfang = { bis?: number; von?: number; kumulativ: boolean; richtung: Richtung; saetze: boolean; anzahl?: number; startwert?: number };

const wortFrage = (e: Eintrag, r: Richtung) => (r === "fd" ? [e.artikel, e.fremd].filter(Boolean).join(" ") : e.deutsch[0]);

/** Wörter im Umfang: alle bekannten bis `bis`, oder nur die Kapitel von … bis … */
function waehlen(baende: Band[], o: Umfang) {
  const bekannt = woerterbuchBis(baende, o.bis);
  const ziel = o.kumulativ || o.von == null ? bekannt : bekannt.filter(w => w.kap >= o.von!);
  return { bekannt, ziel };
}

export function alsCaputh(baende: Band[], titel: string, o: Umfang) {
  const rng = zufall(o.startwert ?? 7);
  const { bekannt, ziel } = waehlen(baende, o);
  const fragen: { type: "single"; question: string; answers: { text: string; correct: boolean }[] }[] = [];
  for (const e of mische(ziel, rng)) {
    const f = ablenkerFuer(e, o.richtung, bekannt, { rng, kap: e.kap, kapitelVon: x => (x as typeof e).kap });
    if (f.length < 2) continue;
    const richtig = anzeige(e, o.richtung);
    const a = auswahl(richtig, f.map(x => anzeige(x, o.richtung)), rng);
    fragen.push({ type: "single", question: o.richtung === "fd" ? `Was heißt „${wortFrage(e, "fd")}“?` : `Wie heißt „${wortFrage(e, "df")}“?`,
      answers: a.optionen.map((t, i) => ({ text: t, correct: i === a.richtig })) });
  }
  if (o.saetze) {
    const letzter = baende[baende.length - 1];
    const saetze = [...baende.slice(0, -1).flatMap(b => b.kapitel), ...(letzter?.kapitel ?? [])]
      .filter(k => o.bis == null || k.nr <= o.bis || baende.slice(0, -1).some(b => b.kapitel.includes(k)))
      .filter(k => o.kumulativ || o.von == null || k.nr >= o.von)
      .flatMap(k => k.saetze);
    const alle = saetze.flatMap(s => s.luecken.map(l => ({ satz: s, luecke: l })));
    for (const { satz, luecke } of alle) {
      const f = ablenkerLuecke(luecke, alle, 3, rng);
      if (f.length < 2) continue;
      const a = auswahl(luecke.antwort, f, rng);
      const text = satz.satz.replace(/\{\{(\d+)\}\}/g, (_m, n: string) => (Number(n) === luecke.nr ? "____" : satz.luecken.find(x => x.nr === Number(n))?.antwort ?? "…"));
      fragen.push({ type: "single", question: luecke.lemma ? `${text} (${luecke.lemma})` : text, answers: a.optionen.map((t, i) => ({ text: t, correct: i === a.richtig })) });
    }
  }
  const sicher = o.anzahl ? fragen.slice(0, o.anzahl) : fragen;
  return { title: `${titel}${o.bis != null ? `, bis Kapitel ${o.bis}` : ""}`, description: "Aus dem Vokabeltrainer", questions: sicher };
}

export function alsZettelbombe(baende: Band[], titel: string, o: Umfang) {
  const { ziel } = waehlen(baende, o);
  const paare = ziel.map((e, i) => ({ id: `p${i + 1}`, frage: o.richtung === "fd" ? wortFrage(e, "fd") : e.deutsch[0], antwort: o.richtung === "fd" ? e.deutsch[0] : [e.artikel, e.fremd].filter(Boolean).join(" ") }));
  return { version: 1 as const, titel: `${titel}${o.bis != null ? `, bis Kapitel ${o.bis}` : ""}`, paare };
}

export function alsKarteikarten(baende: Band[], titel: string, o: Umfang) {
  const { ziel } = waehlen(baende, o);
  const karten = ziel.map((e, i) => ({
    id: `k${i + 1}`, thema: `Kapitel ${e.kap}`, titel: [e.artikel, e.fremd].filter(Boolean).join(" "), icon: "",
    fakten: [e.deutsch.join(" / "), ...(e.formen.length ? [`Formen: ${e.formen.join(", ")}`] : []), ...(e.bsp ? [e.bsp] : [])],
  }));
  return { titel: `${titel}${o.bis != null ? `, bis Kapitel ${o.bis}` : ""}`, fach: "", karten };
}

