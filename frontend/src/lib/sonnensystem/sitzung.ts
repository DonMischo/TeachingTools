/**
 * »Sonnensystem« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 *
 * Gemeldet wird ein Abbild des Forschungsstands (Scans, Aufträge,
 * Himmelsaufgaben, Erfolge, Flugzeit) und ein Verlauf. Der Verlauf entsteht durch Vergleich: was im
 * Forschungsstand neu ist, aber noch nicht gemeldet wurde, kommt als Eintrag dazu.
 */
import { liste, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";
import { KOERPER_NACH_ID } from "./daten";
import { AUFTRAEGE } from "./auftraege";
import { ERFOLGE } from "./erfolge";
import { HIMMELSAUFGABEN } from "./himmelsaufgaben";
import { ERFASSBAR, ORTE_NACH_ID } from "./orte";

export interface SonnensystemStand extends MitLog {
  erforscht: string[];
  erledigt: string[];
  /** Aufgaben zu Mond, Finsternissen und Jahreszeiten */
  geloest: string[];
  erfolge: string[];
  /** Minuten im Flug */
  flugMin: number;
  /** Schon einmal mit dem Forschungsstand abgeglichen? */
  abgeglichen: boolean;
}

export const leererSonnensystemStand = (): SonnensystemStand =>
  ({ erforscht: [], erledigt: [], geloest: [], erfolge: [], flugMin: 0, abgeglichen: false, log: [] });

/** Der Teil des Forschungsstands, den der Abgleich braucht. */
export interface ForschungsAbbild {
  erforscht: readonly string[];
  erledigt: readonly string[];
  geloest: readonly string[];
  erfolge: Record<string, number>;
  flugzeit: number;
}

const name = (id: string) => KOERPER_NACH_ID[id]?.name ?? ORTE_NACH_ID[id]?.name ?? id;
const auftragZiel = (id: string) => name(AUFTRAEGE.find(a => a.id === id)?.ziel ?? id);
const himmelTitel = (id: string) => HIMMELSAUFGABEN.find(a => a.id === id)?.titel ?? id;
const erfolgName = (id: string) => ERFOLGE.find(e => e.id === id)?.name ?? id;
const neu = (vorher: readonly string[], jetzt: readonly string[]) => jetzt.filter(id => !vorher.includes(id));

/** Gleicht den gemeldeten Stand an die Forschung an; gibt `s` zurück, wenn sich nichts geändert hat. */
export function sonnensystemAbgleich(s: SonnensystemStand, f: ForschungsAbbild): SonnensystemStand {
  const erfolge = Object.keys(f.erfolge);
  const flugMin = Math.floor(f.flugzeit / 60);
  const scans = neu(s.erforscht, f.erforscht), auftraege = neu(s.erledigt, f.erledigt), erreicht = neu(s.erfolge, erfolge);
  const himmel = neu(s.geloest, f.geloest);
  if (s.abgeglichen && !scans.length && !auftraege.length && !himmel.length && !erreicht.length && flugMin === s.flugMin) return s;

  let n: SonnensystemStand = { ...s, erforscht: [...f.erforscht], erledigt: [...f.erledigt], geloest: [...f.geloest], erfolge, flugMin, abgeglichen: true };
  if (!s.abgeglichen) {
    // Was vor der Sitzung schon erforscht war, steht als ein Eintrag da — nicht als 80.
    if (scans.length || auftraege.length || himmel.length || erreicht.length)
      n = mitLog(n, `Bisheriger Stand: ${scans.length} erforscht, ${auftraege.length} Aufträge, ${himmel.length} Himmelsaufgaben, ${erreicht.length} Erfolge`);
    return n;
  }
  for (const id of scans) n = mitLog(n, `📡 ${name(id)} gescannt`);
  for (const id of auftraege) n = mitLog(n, `◆ Auftrag »${auftragZiel(id)}« gelöst`, true);
  for (const id of himmel) n = mitLog(n, `✓ ${himmelTitel(id)}`, true);
  for (const id of erreicht) n = mitLog(n, `🏆 Erfolg: ${erfolgName(id)}`, true);
  return n;
}

export function sonnensystemAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "erforscht", titel: "Erforscht (Scans)", icon: "📡", art: "anteil", max: ERFASSBAR, wert: d => liste(d, "erforscht").length },
      { id: "auftraege", titel: "Gelöste Aufträge", icon: "◆", art: "anteil", max: AUFTRAEGE.length, wert: d => liste(d, "erledigt").length },
      { id: "himmel", titel: "Mond und Jahreszeiten", icon: "🌙", art: "anteil", max: HIMMELSAUFGABEN.length, wert: d => liste(d, "geloest").length },
      { id: "erfolge", titel: "Erfolge", icon: "🏆", art: "anteil", max: ERFOLGE.length, wert: d => liste(d, "erfolge").length },
      { id: "flug", titel: "Flugzeit", icon: "🚀", art: "zahl", einheit: "min", wert: (d: Daten) => zahl(d, "flugMin") },
    ],
    aufgaben: [
      ...HIMMELSAUFGABEN.map(a => ({ id: a.id, titel: a.titel, icon: a.icon })),
      ...AUFTRAEGE.map(a => ({ id: a.id, titel: `Auftrag ${auftragZiel(a.id)}`, icon: "◆" })),
    ],
    geschafft: (d, id) => liste(d, "geloest").includes(id) || liste(d, "erledigt").includes(id),
    log: d => liste(d, "log") as LogEintrag[],
  };
}
