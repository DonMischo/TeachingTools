/**
 * Server-Kopie eines Stands aus dem localStorage (modul.json → "speicher", api/routers/speicher.py).
 *
 * Die Arbeitskopie bleibt der Browser-Schlüssel der Sim, je Person (`<basis>__s12`) — so lesen die
 * Sims weiter synchron. Daneben merkt `<schluessel>__sync`, welche Server-Version zuletzt gesehen
 * wurde und ob seither etwas geändert ist. Nur Konten; Gäste und »niemand« bleiben im Browser.
 *
 * Regeln:
 * - Gesendet wird erst, nachdem der Server geantwortet hat (sonst überschriebe ein leerer Anfang).
 * - Nur Server-Stand neu → übernehmen. Nur hier geändert → senden. Beides → die Person fragen.
 * - Jede Anfrage nennt die Person, für die der Schlüssel gilt; passt das Konto nicht, lehnt der
 *   Server ab (geteilter Rechner: nie landet der Stand eines Kindes im Konto des nächsten).
 */

export type SyncStand = { version: number; offen: boolean; geaendert?: string };
export type ServerStand = { daten: unknown; version: number; person: string; aktualisiert_am: string | null };
export type Entscheidung = "nichts" | "senden" | "nehmen" | "frage";

/** So lange werden Änderungen gesammelt, bevor sie zum Server gehen. */
export const DROSSEL_MS = 5000;
/** Große Stände (volles Bestiarium: einige hundert kB) seltener, sonst laden 30 Geräte ständig hoch. */
export const DROSSEL_GROSS_MS = 20_000;
const GROSS_ZEICHEN = 32_000;
/** Antwortet der Server nicht, geht es mit dem Browser-Stand weiter. */
export const HOLEN_MS = 4000;
/** Browser lehnen größere `keepalive`-Anfragen (beim Verlassen der Seite) ab. */
const KEEPALIVE_ZEICHEN = 60_000;

export const kontoPerson = (person: string) => /^[ls]\d+$/.test(person);
export const speicherSchluessel = (basis: string, person: string) => (person ? `${basis}__${person}` : basis);

const syncName = (schluessel: string) => `${schluessel}__sync`;

function roh(schluessel: string): string | null {
  try { return localStorage.getItem(schluessel); } catch { return null; }
}

function schreib(schluessel: string, wert: string) {
  try { localStorage.setItem(schluessel, wert); } catch { /* voll oder gesperrt */ }
}

export function syncLesen(schluessel: string): SyncStand | null {
  try { return JSON.parse(roh(syncName(schluessel)) ?? "null") as SyncStand | null; } catch { return null; }
}

function syncSchreiben(schluessel: string, s: SyncStand) { schreib(syncName(schluessel), JSON.stringify(s)); }

/** Vergleich ohne Rücksicht auf die Reihenfolge der Felder. */
function stabil(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stabil).join(",")}]`;
  if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${stabil(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(x) ?? "null";
}

function gelesen(text: string | null): unknown {
  if (text === null) return null;
  try { return JSON.parse(text) as unknown; } catch { return null; }
}

/** Was nach der Antwort des Servers zu tun ist. */
export function entscheide(lokal: string | null, sync: SyncStand | null, server: ServerStand): Entscheidung {
  const hier = gelesen(lokal);
  if (server.version === 0) return hier === null ? "nichts" : "senden";
  if (hier === null || stabil(hier) === stabil(server.daten)) return "nehmen";
  // Nie abgeglichen heißt: hier liegt etwas, das der Server noch nicht kennt.
  const s = sync ?? { version: 0, offen: true };
  if (s.version === server.version) return s.offen ? "senden" : "nichts";
  return s.offen ? "frage" : "nehmen";
}

const aktive = new Map<string, Abgleich>();
const pruefungen = new Map<string, (daten: unknown) => unknown>();

/**
 * Eine Sim prüft, was aus dem Konto kommt, bevor es in den Browser geschrieben wird;
 * `null` heißt unbrauchbar (dann bleibt der Browser-Stand). Beim Laden des Moduls aufrufen.
 */
export function beimUebernehmen(slug: string, pruefe: (daten: unknown) => unknown) {
  pruefungen.set(slug, pruefe);
}

/** Nach jedem Schreiben eines Schlüssels aufrufen; was nicht gespiegelt wird, geht hier leer aus. */
export function speicherGeaendert(schluessel: string) {
  if (!/__[ls]\d+$/.test(schluessel)) return;
  const s = syncLesen(schluessel);
  if (!s && !aktive.has(schluessel)) return;
  syncSchreiben(schluessel, { version: s?.version ?? 0, offen: true, geaendert: new Date().toISOString() });
  aktive.get(schluessel)?.plane();
}

export class Abgleich {
  private uhr: ReturnType<typeof setTimeout> | null = null;
  private laeuft = false;
  private geholt = false;
  private zu = false;
  /** Server-Stand, zu dem die Person gefragt wird. Solange wird nichts gesendet. */
  frage: ServerStand | null = null;

  constructor(
    private slug: string,
    private schluessel: string,
    private person: string,
    private fragen: (server: ServerStand | null) => void,
    /** Der Browser-Stand wurde ersetzt: Eine schon sichtbare Sim muss neu lesen. */
    private ersetzt: () => void = () => {},
  ) {
    aktive.set(schluessel, this);
  }

  /** Den Server-Stand holen und danach handeln. */
  async hole(): Promise<void> {
    let server: ServerStand;
    try {
      const abbruch = new AbortController();
      const frist = setTimeout(() => abbruch.abort(), HOLEN_MS);
      try {
        const r = await fetch(`/api/speicher/${this.slug}`, { credentials: "include", signal: abbruch.signal });
        if (!r.ok) return;
        server = await r.json() as ServerStand;
      } finally {
        clearTimeout(frist);
      }
    } catch {
      return; // offline: es bleibt beim Browser-Stand, »offen« bleibt stehen
    }
    if (this.zu || server.person !== this.person) return;
    this.geholt = true;
    const sync = syncLesen(this.schluessel);
    const was = entscheide(roh(this.schluessel), sync, server);
    if (was === "nehmen") this.uebernimm(server);
    else if (was === "senden") {
      syncSchreiben(this.schluessel, { ...sync, version: server.version, offen: true });
      this.plane();
    } else if (was === "frage") {
      this.frage = server;
      this.fragen(server);
    }
  }

  private uebernimm(server: ServerStand) {
    const lokal = gelesen(roh(this.schluessel));
    if (lokal === null || stabil(lokal) !== stabil(server.daten)) {
      const pruefe = pruefungen.get(this.slug);
      const daten = pruefe ? pruefe(server.daten) : server.daten;
      if (daten === null) return;
      schreib(this.schluessel, JSON.stringify(daten));
      this.ersetzt();
    }
    syncSchreiben(this.schluessel, { version: server.version, offen: false });
  }

  /** Antwort auf die Frage: den Stand vom Konto oder den von diesem Gerät behalten. */
  waehle(wahl: "server" | "hier") {
    const server = this.frage;
    if (!server) return;
    this.frage = null;
    if (wahl === "server") this.uebernimm(server);
    else {
      syncSchreiben(this.schluessel, { ...syncLesen(this.schluessel), version: server.version, offen: true });
      this.plane();
    }
    this.fragen(null);
  }

  plane() {
    if (this.uhr || this.zu) return;
    const gross = (roh(this.schluessel)?.length ?? 0) > GROSS_ZEICHEN;
    this.uhr = setTimeout(() => { this.uhr = null; void this.sende(); }, gross ? DROSSEL_GROSS_MS : DROSSEL_MS);
  }

  async sende(beimVerlassen = false): Promise<void> {
    if (this.laeuft || this.frage) return;
    if (!this.geholt) {
      if (!this.zu) await this.hole();
      return;
    }
    const text = roh(this.schluessel);
    const sync = syncLesen(this.schluessel);
    if (text === null || !sync?.offen) return;
    const daten = gelesen(text);
    if (daten === null) return;
    const body = JSON.stringify({ daten, version: sync.version, person: this.person });
    this.laeuft = true;
    try {
      const r = await fetch(`/api/speicher/${this.slug}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: beimVerlassen && body.length < KEEPALIVE_ZEICHEN,
      });
      if (r.ok) {
        const { version } = await r.json() as { version: number };
        const inzwischen = roh(this.schluessel) !== text;
        syncSchreiben(this.schluessel, { ...syncLesen(this.schluessel), version, offen: inzwischen });
        if (inzwischen) this.plane();
      } else if (r.status === 409) {
        await this.hole(); // ein anderes Gerät war schneller
      } else if (r.status === 413) {
        console.warn(`Stand »${this.slug}« ist zu groß für den Server, er bleibt nur auf diesem Gerät.`);
      }
    } catch {
      // offline: »offen« bleibt stehen, der nächste Abgleich holt es nach
    } finally {
      this.laeuft = false;
    }
  }

  /** Beim Abbauen: was noch offen ist, einmal senden. Ist inzwischen jemand anderes da, lehnt der Server ab. */
  schliesse() {
    if (this.uhr) clearTimeout(this.uhr);
    this.uhr = null;
    this.zu = true;
    if (aktive.get(this.schluessel) === this) aktive.delete(this.schluessel);
    void this.sende(true);
  }
}
