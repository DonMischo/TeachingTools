/**
 * »Klikk« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Gemeldet wird neutral, was gewählt wurde — nur vorgegebene Antwortmöglichkeiten,
 * keine Bewertung (es gibt keine richtigen oder falschen Knöpfe) und kein Freitext.
 */
import { liste, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/lib/simStand";
import { CHAT_NAME, JONAS_OPTIONEN, TAGE } from "./geschichte";
import { TRENDS } from "./trends";
import type { ChatId, Phase, Stand } from "./typen";

export type KlikkStand = MitLog & {
  phase: Phase; tag: number; follower: number; hausaufgaben: number; entscheidungen: number; still: number;
  handyMinuten: number; checksRichtig: number; checks: number; challenges: number; jonas: number;
};

export const leererKlikkStand = (): KlikkStand => ({
  phase: "start", tag: 0, follower: 0, hausaufgaben: 0, entscheidungen: 0, still: 0,
  handyMinuten: 0, checksRichtig: 0, checks: 0, challenges: 0, jonas: 0, log: [],
});

const PHASE: Record<Phase, string> = {
  start: "Start", onboarding: "Anmeldung", morgen: "Morgen", woche: "Nachmittag", nacht: "Nacht",
  schlaf: "schläft", jonas: "Jonas' Sicht", spiegel: "Datenspiegel",
};

/** Alle getroffenen Wahlen: Nachrichten-Id → [Chat, gewählte Option]. */
function wahlen(s: Stand): Map<string, [ChatId, string, string]> {
  const m = new Map<string, [ChatId, string, string]>();
  for (const [chat, liste] of Object.entries(s.chats) as [ChatId, Stand["chats"][ChatId]][]) {
    for (const n of liste) {
      if (!n.wahl?.gewaehlt) continue;
      const text = n.wahl.gewaehlt === "still" ? "" : n.wahl.optionen.find(o => o.id === n.wahl!.gewaehlt)?.text ?? n.wahl.gewaehlt;
      m.set(n.id, [chat, n.wahl.gewaehlt, text]);
    }
  }
  return m;
}

const jonasGeschrieben = (s: Stand) => JONAS_OPTIONEN.filter(o => s.flags[`jonas_${o.id}`]);

/** Kennzahlen aus dem Spielstand übernehmen; der Verlauf bleibt. */
export function mitKlikk(k: KlikkStand, s: Stand): KlikkStand {
  const w = [...wahlen(s).values()];
  const checks = Object.values(s.checks);
  return {
    ...k, phase: s.phase, tag: s.tag, follower: s.follower,
    hausaufgaben: s.hausaufgaben.filter(Boolean).length,
    entscheidungen: w.filter(x => x[1] !== "still").length, still: w.filter(x => x[1] === "still").length,
    handyMinuten: s.handyMinuten.reduce((a, b) => a + (b || 0), 0),
    checks: checks.length, checksRichtig: checks.filter(c => c.richtig).length,
    challenges: s.videos.length, jonas: jonasGeschrieben(s).length,
  };
}

/** Was seit dem letzten Stand passiert ist, als Logeinträge. */
export function klikkEreignisse(a: Stand, b: Stand): Omit<LogEintrag, "zeit">[] {
  const e: Omit<LogEintrag, "zeit">[] = [];
  if (a.phase !== b.phase) {
    if (b.phase === "onboarding") e.push({ text: "Klikk installiert" });
    if (a.phase === "onboarding") e.push({ text: `Angemeldet (Alter angegeben: ${b.alterAngabe})` });
    if (b.phase === "jonas") e.push({ text: "Woche vorbei: Jonas' Sicht" });
    if (b.phase === "spiegel") e.push({ text: "Datenspiegel erreicht" });
  }
  if (b.tag > a.tag) e.push({ text: `${TAGE[b.tag] ?? `Tag ${b.tag + 1}`} beginnt` });
  const alt = wahlen(a);
  for (const [id, [chat, wahl, text]] of wahlen(b)) {
    if (alt.has(id)) continue;
    e.push({ text: wahl === "still" ? `${CHAT_NAME[chat]}: nicht reagiert` : `${CHAT_NAME[chat]}: »${text}«` });
  }
  const jonasAlt = new Set(jonasGeschrieben(a).map(o => o.id));
  for (const o of jonasGeschrieben(b)) if (!jonasAlt.has(o.id)) e.push({ text: `An Jonas geschrieben: »${o.text}«` });
  for (const v of b.videos.slice(a.videos.length)) {
    const t = TRENDS.find(x => x.id === v.trend);
    e.push({ text: `Challenge mitgemacht: ${t ? `${t.emoji} ${t.name}` : v.trend}${v.fake ? " (nur gestellt)" : ""}` });
  }
  if (b.eigenePosts.length > a.eigenePosts.length) e.push({ text: "Eigenen Beitrag gepostet" });
  b.eigenePosts.forEach(p => {
    const vor = a.eigenePosts.find(x => x.id === p.id);
    p.kommentare.forEach((k, i) => {
      if (k.status && k.status !== vor?.kommentare[i]?.status) {
        e.push({ text: `${k.gemein ? "Gemeinen Kommentar" : "Kommentar"} ${k.status === "beantwortet" ? "beantwortet" : k.status}` });
      }
    });
  });
  for (const [id, c] of Object.entries(b.checks)) {
    if (!a.checks[id]) e.push({ text: `Faktencheck: als ${c.urteil === "fake" ? "Fake" : "echt"} eingestuft`, ok: c.richtig });
  }
  for (const g of b.geteilt.slice(a.geteilt.length)) e.push({ text: `Nachricht geteilt (${g.geprueft ? "vorher geprüft" : "ungeprüft"})` });
  b.hausaufgaben.forEach((h, i) => { if (h && !a.hausaufgaben[i]) e.push({ text: `Hausaufgaben ${TAGE[i] ?? ""} erledigt` }); });
  return e;
}

export function klikkAktuell(s: Stand | null): string | null {
  if (!s) return null;
  return s.phase === "start" || s.phase === "onboarding" || s.phase === "jonas" || s.phase === "spiegel"
    ? PHASE[s.phase] : `${TAGE[s.tag] ?? ""}: ${PHASE[s.phase]}`;
}

const text = (d: Daten, k: string) => (typeof d[k] === "string" ? (d[k] as string) : null);

export function klikkAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "wo", titel: "Wo in der Woche", icon: "📅", art: "text",
        wert: d => { const p = text(d, "phase") as Phase | null; return p ? (p === "start" || p === "onboarding" || p === "jonas" || p === "spiegel" ? PHASE[p] : `${TAGE[zahl(d, "tag") ?? 0]?.slice(0, 2)} ${PHASE[p]}`) : null; } },
      { id: "entscheidungen", titel: "Entscheidungen getroffen", icon: "💬", art: "zahl", wert: d => zahl(d, "entscheidungen") },
      { id: "still", titel: "Nicht reagiert", icon: "🤐", art: "zahl", wert: d => zahl(d, "still") },
      { id: "jonas", titel: "Nachrichten an Jonas", icon: "🎸", art: "zahl", wert: d => zahl(d, "jonas") },
      { id: "challenges", titel: "Challenges mitgemacht", icon: "🎬", art: "zahl", wert: d => zahl(d, "challenges") },
      { id: "checks", titel: "Faktenchecks richtig", icon: "🔎", art: "text",
        wert: d => (zahl(d, "checks") ? `${zahl(d, "checksRichtig") ?? 0}/${zahl(d, "checks")}` : null) },
      { id: "hausaufgaben", titel: "Hausaufgaben erledigt", icon: "📚", art: "anteil", max: 5, wert: d => zahl(d, "hausaufgaben") ?? 0 },
      { id: "handy", titel: "Handyzeit", icon: "📱", art: "zahl", einheit: "min", wert: d => zahl(d, "handyMinuten") },
    ],
    log: d => liste(d, "log") as LogEintrag[],
  };
}
