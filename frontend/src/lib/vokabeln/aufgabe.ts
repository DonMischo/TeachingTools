/**
 * Aus einer Karte der Runde eine Aufgabe machen und die Antwort bewerten.
 * Reine Funktionen: die Oberfläche (components/vokabeln/Runde.tsx) zeigt nur an.
 */
import { pruefe, richtige, verwechselt as findeVerwechslung, type Optionen, type Urteil } from "./antwort";
import { ablenkerFuer, ablenkerLuecke, anzeige, auswahl, type Zufall } from "./ablenker";
import type { Spur } from "./gedaechtnis";
import type { Form, Karte } from "./mix";
import type { Spieldaten } from "./spiel";

export type Aufgabe = {
  karte: Karte;
  form: Form;
  /** Wort (Frage) oder Satz mit Lücke. */
  frage: string;
  /** Bei Lücken: Text vor und hinter der Lücke. */
  satz?: [string, string];
  /** Grundform oder Hinweis neben der Lücke. */
  lemma?: string;
  uebersetzung?: string;
  optionen?: string[];
  richtigIndex?: number;
  /** Je Option: ID des Worts, aus dem sie kommt (für Verwechslungen). */
  optionIds?: (string | null)[];
  richtig: string[];
  anzeigeRichtig: string;
  erklaerung: string;
  tipp: string;
  sprechen: string;
  /** Wort steht zum ersten Mal an: vorher kurz zeigen. */
  neu: boolean;
  kategorie?: string;
};

const LUECKE = "\u0000";

export function baueAufgabe(karte: Karte, d: Spieldaten, sp: Spur | undefined, rng: Zufall): Aufgabe | null {
  if (karte.art === "wort") {
    const e = d.wort.get(karte.eintragId!);
    if (!e || !karte.richtung) return null;
    const r = karte.richtung;
    const richtigText = anzeige(e, r);
    const pool = d.woerter;
    const falsche = karte.form === "wahl"
      ? ablenkerFuer(e, r, pool, { rng, verwechselt: sp?.v, kap: e.kap, kapitelVon: x => (x as typeof e).kap })
      : [];
    const a = karte.form === "wahl" && falsche.length >= 2 ? auswahl(richtigText, falsche.map(f => anzeige(f, r)), rng) : null;
    const index = a ? a.optionen.map(t => (t === richtigText ? e.id : falsche.find(f => anzeige(f, r) === t)?.id ?? null)) : undefined;
    return {
      karte, form: a ? "wahl" : "tippen",
      frage: r === "fd" ? [e.artikel, e.fremd].filter(Boolean).join(" ") : e.deutsch[0],
      optionen: a?.optionen, richtigIndex: a?.richtig, optionIds: index,
      richtig: richtige(e, r),
      anzeigeRichtig: r === "fd" ? e.deutsch.join(" / ") : richtigText,
      erklaerung: [e.bsp, e.bspDeutsch].filter(Boolean).join(" – "),
      tipp: e.hilfe || (r === "fd" ? `${e.deutsch[0][0]}…` : `${e.fremd[0]}…`),
      sprechen: e.fremd, neu: !sp?.n,
    };
  }
  const s = d.satz.get(karte.satzId!);
  const g = s?.satz.luecken.find(l => l.nr === karte.nr);
  if (!s || !g) return null;
  const gefuellt = s.satz.satz.replace(/\{\{(\d+)\}\}/g, (_m, n: string) => {
    const l = s.satz.luecken.find(x => x.nr === Number(n));
    return Number(n) === g.nr ? LUECKE : l?.antwort ?? "…";
  });
  const [vor, nach] = gefuellt.split(LUECKE);
  const falsche = ablenkerLuecke(g, d.luecken, 3, rng);
  const wahl = karte.form === "wahl" && falsche.length >= 2;
  const a = wahl ? auswahl(g.antwort, falsche, rng) : null;
  const voll = s.satz.satz.replace(/\{\{(\d+)\}\}/g, (_m, n: string) => s.satz.luecken.find(x => x.nr === Number(n))?.antwort ?? "");
  return {
    karte, form: a ? "wahl" : "tippen", frage: gefuellt.replace(LUECKE, "____"), satz: [vor ?? "", nach ?? ""],
    lemma: g.lemma || undefined, uebersetzung: s.satz.uebersetzung || undefined,
    optionen: a?.optionen, richtigIndex: a?.richtig,
    richtig: [g.antwort, ...g.alternativen], anzeigeRichtig: g.antwort,
    erklaerung: voll, tipp: g.lemma ? `Grundform: ${g.lemma}` : `${g.antwort[0]}…`, sprechen: voll,
    neu: false, kategorie: g.kategorie || undefined,
  };
}

export type Bewertung = { urteil: Urteil; verwechselt?: string };

/** Antwort bewerten: Auswahl über den Index, sonst Eingabe als Text. */
export function bewerte(a: Aufgabe, eingabe: { text?: string; index?: number }, d: Spieldaten, opt: Optionen): Bewertung {
  if (a.optionen && eingabe.index != null) {
    if (eingabe.index === a.richtigIndex) return { urteil: "richtig" };
    return { urteil: "falsch", verwechselt: a.optionIds?.[eingabe.index] ?? undefined };
  }
  const text = eingabe.text ?? "";
  const urteil = pruefe(text, a.richtig, opt, d.sprache.artikel);
  if (urteil !== "falsch") return { urteil };
  if (a.karte.art !== "wort" || !a.karte.richtung) return { urteil };
  const andere = findeVerwechslung(text, d.woerter.filter(w => w.id !== a.karte.eintragId), a.karte.richtung, d.sprache.artikel);
  return { urteil, verwechselt: andere?.id };
}

/** Fehlerfreie Anzeige für das Protokoll der Lehrkraft. */
export function protokollText(a: Aufgabe): string {
  return a.satz ? `${a.erklaerung}` : a.karte.richtung === "fd" ? `${a.frage} = ${a.anzeigeRichtig}` : `${a.frage} → ${a.anzeigeRichtig}`;
}
