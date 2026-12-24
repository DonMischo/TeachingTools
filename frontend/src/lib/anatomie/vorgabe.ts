/** Was die Lehrkraft für ihre Sitzung (ToolSession.settings) oder eine Station in der Sim »Anatomie« festlegt. */
import type { Namen } from "./teile";
import type { Klasse } from "./typen";

export type Vorgabe = {
  /** »<reiter>/<blatt>«; ohne Angabe sind alle offen, die nicht gesperrt sind */
  blaetter?: string[];
  klasse?: Klasse;
  namen?: Namen;
  auftrag?: string;
  /** Das Blatt »Fortpflanzung« ist zu, bis die Lehrkraft es hiermit freischaltet, auch wenn sonst alles offen ist. */
  fortpflanzung?: true;
};

export const KLASSEN: readonly Klasse[] = [6, 8, 10];
export const NAMEN: readonly (readonly [Namen, string])[] = [["alltag", "Alltag"], ["fach", "Fachsprache"]];
export const AUFTRAG_MAX = 300;

/** Nur Gültiges bleibt; `bekannt` sind die Blätter, die es gibt (ein umbenanntes fällt heraus). */
export function liesVorgabe(settings: unknown, bekannt: readonly string[]): Vorgabe {
  const s = (settings && typeof settings === "object" ? settings : {}) as Record<string, unknown>;
  const liste: unknown[] = Array.isArray(s.blaetter) ? s.blaetter : [];
  const blaetter = bekannt.filter(id => liste.includes(id));
  // Stationen schreiben die Klasse auch als Text (»8«).
  const klasse = KLASSEN.find(k => k === s.klasse || String(k) === s.klasse);
  const namen = NAMEN.find(([n]) => n === s.namen)?.[0];
  const auftrag = typeof s.auftrag === "string" ? s.auftrag.trim().slice(0, AUFTRAG_MAX) : "";
  return {
    ...(blaetter.length ? { blaetter } : {}),
    ...(klasse ? { klasse } : {}),
    ...(namen ? { namen } : {}),
    ...(auftrag ? { auftrag } : {}),
    ...(s.fortpflanzung === true ? { fortpflanzung: true } : {}),
  };
}
