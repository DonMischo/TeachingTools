/**
 * Unterrichtssperre: Aufrufe an api/routers/unterricht.py. Eigene Datei statt
 * eines Blocks in lib/api.ts — und mit Status am Fehler (409: schon gebunden).
 */
export type StundeWerkzeug = {
  slug: string; label: string; icon: string; bereich: string;
  /** Beitritts-Code und Spielerseite, wenn das Werkzeug an einer Sitzung hängt */
  code: string | null; join_url: string | null;
};
export type MeineStunde = {
  lehrkraft: string; bis: string; rest_sekunden: number;
  werkzeuge: StundeWerkzeug[]; aktiv: string; gerufen: string;
  schwarz: boolean; schwarz_text: string;
};
/** Eine laufende Sperre aus Sicht der Lehrkraft */
export type Stunde = Omit<MeineStunde, "gerufen"> & {
  id: number; class_id: number | null; group_id: number | null; klasse: string;
  mein: boolean; verbunden: number; gesamt: number;
};
export type WerkzeugWahl = { slug?: string; code?: string };
export type Gruppe = { class_id?: number; group_id?: number };

export class StundeFehler extends Error {
  constructor(public status: number, meldung: string) { super(meldung); }
}

async function ruf<T>(pfad: string, methode = "GET", inhalt?: unknown): Promise<T> {
  const res = await fetch(`/api/unterricht${pfad}`, {
    method: methode,
    credentials: "include",
    headers: inhalt ? { "Content-Type": "application/json" } : undefined,
    body: inhalt ? JSON.stringify(inhalt) : undefined,
    // Eine hängende Verbindung darf die Nachfragen nicht aufhalten.
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("hp:logout"));
    const antwort = await res.json().catch(() => null);
    throw new StundeFehler(res.status, typeof antwort?.detail === "string" ? antwort.detail : "Das hat nicht geklappt.");
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const stundeApi = {
  mein: () => ruf<MeineStunde | null>("/mein"),
  liste: () => ruf<Stunde[]>(""),
  binden: (wer: Gruppe & WerkzeugWahl & { uebernehmen?: boolean }) => ruf<Stunde>("", "POST", wer),
  angebot: (id: number) => ruf<StundeWerkzeug[]>(`/${id}/angebot`),
  dazu: (id: number, w: WerkzeugWahl) => ruf<Stunde>(`/${id}/werkzeuge`, "POST", w),
  weg: (id: number, slug: string) => ruf<Stunde>(`/${id}/werkzeuge/${encodeURIComponent(slug)}`, "DELETE"),
  alleHierher: (id: number, w: WerkzeugWahl) => ruf<Stunde>(`/${id}/aktiv`, "PUT", w),
  schwarz: (id: number, an: boolean, text = "") => ruf<Stunde>(`/${id}/schwarz`, "PUT", { an, text }),
  verlaengern: (id: number, minuten = 15) => ruf<Stunde>(`/${id}/verlaengern`, "POST", { minuten }),
  beenden: (id: number) => ruf<void>(`/${id}`, "DELETE"),
};
