/**
 * Spielstände von Godot-Spielen im Browser (public/godot, gebaut mit scripts/godot-spiel.mjs).
 *
 * Godot legt `user://` in die IndexedDB »/userfs«, je Browser statt je Person. Auf
 * geteilten Rechnern erbte so das nächste Kind den Stand. Darum legt TT vor dem
 * Start die Dateien der Person hinein und holt sie beim Spielen wieder heraus;
 * von dort wandern sie mit dem Konto (useModulSpeicher). Das Spiel merkt davon nichts.
 */
const DB = "/userfs", VERSION = 21, LAGER = "FILE_DATA"; // wie IDBFS in Emscripten

/** Dateiname in `user://` → Inhalt, mit gzip gepackt und als base64. */
export type Dateien = Record<string, string>;
type Eintrag = { timestamp: Date; mode: number; contents?: Uint8Array };

/** Wo Godot die Dateien eines Spiels ablegt; `name` ist der Projektname. */
export const ordnerVon = (name: string) => `/userfs/godot/app_userdata/${name}`;

async function durch(b: Uint8Array, strom: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const schreiber = strom.writable.getWriter();
  const fertig = new Response(strom.readable).arrayBuffer();
  // Fehler im Strom kommen auch über `fertig` an.
  schreiber.write(b as BufferSource).catch(() => {});
  schreiber.close().catch(() => {});
  return new Uint8Array(await fertig);
}

export async function packe(b: Uint8Array): Promise<string> {
  const g = await durch(b, new CompressionStream("gzip"));
  let s = "";
  for (let i = 0; i < g.length; i += 0x8000) s += String.fromCharCode(...g.subarray(i, i + 0x8000));
  return btoa(s);
}

export const entpacke = (s: string): Promise<Uint8Array> =>
  durch(Uint8Array.from(atob(s), c => c.charCodeAt(0)), new DecompressionStream("gzip"));

const warte = <T>(r: IDBRequest<T>) => new Promise<T>((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });

async function oeffne(): Promise<IDBDatabase> {
  const r = indexedDB.open(DB, VERSION);
  r.onupgradeneeded = () => {
    const lager = r.result.objectStoreNames.contains(LAGER) ? r.transaction!.objectStore(LAGER) : r.result.createObjectStore(LAGER);
    if (!lager.indexNames.contains("timestamp")) lager.createIndex("timestamp", "timestamp", { unique: false });
  };
  return warte(r);
}

/** Ersetzt alles, was im Ordner des Spiels liegt, durch die Dateien dieser Person; `vorgaben` (Klartext) gelten, wo sie noch keine hat. */
export async function legeHinein(name: string, dateien: Dateien, vorgaben: Record<string, string> = {}): Promise<void> {
  const ordner = ordnerVon(name), jetzt = new Date();
  // Erst auspacken: Eine IndexedDB-Transaktion wartet nicht auf anderes.
  const inhalte: [string, Uint8Array][] = Object.entries(vorgaben).filter(([d]) => !(d in dateien)).map(([d, text]) => [d, new TextEncoder().encode(text)]);
  for (const [datei, s] of Object.entries(dateien)) {
    try { inhalte.push([datei, await entpacke(s)]); } catch { /* eine kaputte Datei hält die anderen nicht auf */ }
  }
  const db = await oeffne();
  try {
    const t = db.transaction(LAGER, "readwrite"), lager = t.objectStore(LAGER);
    const fertig = new Promise<void>((ok, nein) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => nein(t.error); });
    lager.delete(IDBKeyRange.bound(`${ordner}/`, `${ordner}/\uffff`));
    const teile = ordner.split("/");
    for (let i = 3; i <= teile.length; i++) lager.put({ timestamp: jetzt, mode: 0o40777 } satisfies Eintrag, teile.slice(0, i).join("/"));
    for (const [datei, contents] of inhalte) lager.put({ timestamp: jetzt, mode: 0o100666, contents } satisfies Eintrag, `${ordner}/${datei}`);
    await fertig;
  } finally { db.close(); }
}

/** Die genannten Dateien des Spiels, soweit es sie gibt; `seit` überspringt alles, was noch denselben Zeitstempel hat. */
export async function holeHeraus(name: string, namen: readonly string[], seit: Map<string, number>): Promise<Dateien> {
  const db = await oeffne(), neu: [string, Uint8Array][] = [];
  try {
    const lager = db.transaction(LAGER).objectStore(LAGER);
    const eintraege = await Promise.all(namen.map(d => warte(lager.get(`${ordnerVon(name)}/${d}`) as IDBRequest<Eintrag | undefined>)));
    eintraege.forEach((e, i) => {
      if (!e?.contents || seit.get(namen[i]) === e.timestamp.getTime()) return;
      seit.set(namen[i], e.timestamp.getTime());
      neu.push([namen[i], e.contents]);
    });
  } finally { db.close(); }
  const out: Dateien = {};
  for (const [d, b] of neu) out[d] = await packe(b);
  return out;
}
