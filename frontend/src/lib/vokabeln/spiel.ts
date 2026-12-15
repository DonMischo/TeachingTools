/**
 * Aus der Antwort des Servers (`/vokabeln/{code}/spiel`) alles machen, was die Übung braucht.
 *
 * Eintrags-IDs sind nur je Kapitel eindeutig (w1, w2 …). Für den Lernstand bekommen sie hier einen
 * Namensraum »Band.Kapitel.ID«. Wer ein Kapitel nach dem Üben umnummeriert, löst die Spuren dieses
 * Kapitels von ihren Wörtern; der Editor warnt davor.
 */
import type { VokabelSpiel } from "@/lib/api";
import { kandidatenAus, type Kandidat } from "./mix";
import { sprache as sprachenKonfig } from "./sprachen";
import type { Eintrag, Grammatik, Richtung, Satzaufgabe, Sprache } from "./typen";
import { grammatikBis, woerterbuchBis, type Band, type Bekannt } from "./woerterbuch";

export type SatzMitKap = { satz: Satzaufgabe; kap: number };

export type Spieldaten = {
  sprache: Sprache;
  baende: Band[];
  woerter: Bekannt[];
  saetze: SatzMitKap[];
  grammatik: (Grammatik & { kap: number })[];
  wort: Map<string, Bekannt>;
  satz: Map<string, SatzMitKap>;
  /** Alle Lücken mit ihrem Satz (für Fehlformen aus dem gleichen Thema). */
  luecken: { satz: Satzaufgabe; luecke: Satzaufgabe["luecken"][number] }[];
  /** Alle Spuren (Wort × Richtung, Lücken) mit Kapitel. */
  spuren: (richtungen?: Richtung[]) => { id: string; kap: number }[];
  kandidaten: (richtungen?: Richtung[]) => Kandidat[];
};

export function aufbereiten(spiel: Pick<VokabelSpiel, "baende" | "lehrwerk">): Spieldaten {
  const baende: Band[] = spiel.baende.map(b => ({
    titel: b.titel,
    kapitel: b.kapitel.map(k => {
      const raum = `${b.id}.${k.nr}.`;
      return {
        nr: k.nr, titel: k.titel, grammatik: k.grammatik ?? [], bekannt: k.bekannt ?? [],
        eintraege: (k.eintraege ?? []).map((e: Eintrag) => ({ ...e, id: raum + e.id })),
        saetze: (k.saetze ?? []).map((s: Satzaufgabe) => ({ ...s, id: raum + s.id })),
      };
    }),
  }));
  const woerter = woerterbuchBis(baende);
  const saetze: SatzMitKap[] = [];
  baende.forEach((b, i) => b.kapitel.forEach(k => k.saetze.forEach(s => saetze.push({ satz: s, kap: ordnung(i, k.nr, baende.length) }))));
  const wort = new Map(woerter.map(w => [w.id, w]));
  const satz = new Map(saetze.map(s => [s.satz.id, s]));
  const luecken = saetze.flatMap(s => s.satz.luecken.map(l => ({ satz: s.satz, luecke: l })));
  const kandidaten = (r: Richtung[] = ["fd", "df"]) => kandidatenAus(
    woerter.map(w => ({ id: w.id, kap: ordnung(w.band, w.kap, baende.length) })),
    saetze.map(s => ({ id: s.satz.id, kap: s.kap, luecken: s.satz.luecken.map(l => ({ nr: l.nr, typ: l.typ })) })), r);
  const spuren = (r: Richtung[] = ["fd", "df"]) => kandidaten(r).map(k => ({ id: k.spur, kap: k.kap }));
  return {
    sprache: sprachenKonfig(spiel.lehrwerk.sprache), baende, woerter, saetze,
    grammatik: grammatikBis(baende), wort, satz, luecken, spuren, kandidaten,
  };
}

/** Wie eine Spur für Menschen heißt (Lehrkraft-Ansicht, »Mein Stand«). */
export function beschreibeSpur(d: Spieldaten, id: string): { text: string; kap: number | null; art: "wort" | "luecke" } | null {
  const l = id.match(/^(.*)\.g(\d+)$/);
  if (l) {
    const s = d.satz.get(l[1]);
    const g = s?.satz.luecken.find(x => x.nr === Number(l[2]));
    if (!s || !g) return null;
    return { text: `${s.satz.satz.replace(/\{\{(\d+)\}\}/g, (_m, n: string) => (Number(n) === g.nr ? "____" : s.satz.luecken.find(x => x.nr === Number(n))?.antwort ?? "…"))} → ${g.antwort}`, kap: s.kap, art: "luecke" };
  }
  const w = id.match(/^(.*)\.(fd|df)$/);
  if (!w) return null;
  const e = d.wort.get(w[1]);
  if (!e) return null;
  const fremd = [e.artikel, e.fremd].filter(Boolean).join(" ");
  return { text: w[2] === "fd" ? `${fremd} → ${e.deutsch.join(" / ")}` : `${e.deutsch[0]} → ${fremd}`, kap: e.kap, art: "wort" };
}

/** Reihenfolge neuer Wörter: Vorgänger-Bände zuerst (negative Kapitel), dann das eigene Buch. */
const ordnung = (band: number, kap: number, anzahl: number): number => (band === anzahl - 1 ? kap : kap - 1000 * (anzahl - band));
