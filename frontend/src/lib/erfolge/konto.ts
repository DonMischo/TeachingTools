/**
 * Erfolge je Konto (api/routers/erfolge.py): Was auf diesem Gerät erreicht ist, wandert ins Konto
 * und steht auf anderen Geräten in /erfolge. Der Server fügt nur hinzu; in die Speicher der Sims
 * wird nie zurückgeschrieben.
 *
 * `lokal` ist hier immer die Liste **dieser** Person (`lieseAlle(person)` in register.ts) — sonst
 * bekäme ein Kind am geteilten Rechner die Erfolge eines anderen.
 */
import type { WerkzeugSchau } from "./register";

export type KontoEintrag = { slug: string; erfolg: string; wert: number; am: string };
type Meldung = { slug: string; erfolg: string; wert: number };
type Antwort = { person: string; erfolge: KontoEintrag[] };

/** Stände des Geräts, nicht der Person: Die Ruhe-Safari zählt für die Klasse, TaskCrawler folgt später. */
export const NUR_DIESES_GERAET = new Set(["ruhe-safari", "taskcrawler"]);

const JE_AUFRUF = 2000;
const name = (slug: string, erfolg: string) => `${slug}/${erfolg}`;

/** Was davon das Konto noch nicht kennt (oder nur mit kleinerem Wert). */
export function zumMelden(lokal: WerkzeugSchau[], konto: KontoEintrag[]): Meldung[] {
  const da = new Map(konto.map(e => [name(e.slug, e.erfolg), e.wert]));
  return lokal
    .filter(w => !NUR_DIESES_GERAET.has(w.slug))
    .flatMap(w => w.erfolge.filter(e => e.erreicht)
      .map(e => ({ slug: w.slug, erfolg: e.id, wert: Math.max(0, Math.round(e.wert ?? 1)) })))
    .filter(m => m.wert > (da.get(name(m.slug, m.erfolg)) ?? -1));
}

/** Konto und Gerät zusammen, je Erfolg der bessere Stand. */
export function mitKonto(lokal: WerkzeugSchau[], konto: KontoEintrag[]): WerkzeugSchau[] {
  const da = new Map(konto.map(e => [name(e.slug, e.erfolg), e.wert]));
  return lokal.map(w => {
    if (NUR_DIESES_GERAET.has(w.slug)) return w;
    const erfolge = w.erfolge.map(e => {
      const wert = da.get(name(w.slug, e.id));
      if (wert === undefined) return e;
      return { ...e, erreicht: true, wert: e.ziel === undefined ? e.wert : Math.min(Math.max(e.wert ?? 0, wert), e.ziel) };
    });
    return { ...w, erfolge, erreicht: erfolge.filter(e => e.erreicht).length };
  });
}

async function anfrage(init?: RequestInit): Promise<Antwort | null> {
  try {
    const r = await fetch("/api/erfolge", { credentials: "include", ...init });
    return r.ok ? await r.json() as Antwort : null;
  } catch {
    return null; // offline: beim nächsten Mal
  }
}

/** Zuletzt gesehene Liste je Person, damit nicht jeder Seitenwechsel neu fragt. */
const gesehen = new Map<string, KontoEintrag[]>();

export const vergiss = () => gesehen.clear();

/**
 * Gleicht ab und gibt die Liste des Kontos zurück (null: Server nicht erreichbar oder inzwischen ein
 * anderes Konto). `neuHolen` fragt den Server auch dann, wenn die Liste schon bekannt ist.
 */
export async function gleicheAb(person: string, lokal: WerkzeugSchau[], neuHolen = false): Promise<KontoEintrag[] | null> {
  let konto = neuHolen ? undefined : gesehen.get(person);
  if (!konto) {
    const a = await anfrage();
    if (!a || a.person !== person) return null;
    konto = a.erfolge;
  }
  const neu = zumMelden(lokal, konto);
  for (let i = 0; i < neu.length; i += JE_AUFRUF) {
    const a = await anfrage({
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ person, erfolge: neu.slice(i, i + JE_AUFRUF) }),
      keepalive: true,
    });
    if (!a || a.person !== person) return null;
    konto = a.erfolge;
  }
  gesehen.set(person, konto);
  return konto;
}
