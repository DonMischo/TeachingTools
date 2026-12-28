/**
 * Alle Erfolge aller Werkzeuge an einer Stelle.
 *
 * Jedes Werkzeug zählt für sich und speichert für sich — das bleibt so. Hier
 * steht nur, **wie man nachsieht**: je Werkzeug eine Quelle, die den
 * gespeicherten Stand liest und daraus eine einheitliche Liste macht. Nichts
 * wird geschrieben; die Übersicht schaut zu, sie greift nicht ein.
 *
 * Zwei Arten von Einträgen:
 *   gewachsen   das Werkzeug führt selbst Erfolge (Sonnensystem, Schichten,
 *               Verkehr, Periodensystem) — die werden hier nur eingesammelt
 *   abgeleitet  das Werkzeug speichert nur seinen Fortschritt (Algorithmen,
 *               Koordinaten-Lauf, Regel-Labor) — die Erfolge stehen hier
 *
 * **Wer schaut, sieht nur Seines.** Angemeldet liest jede Quelle genau die
 * Schlüssel dieses Kontos — sonst bekäme am geteilten Rechner ein Kind die
 * Erfolge eines anderen, und beim Abgleich (konto.ts) sogar ins eigene Konto.
 * Ohne Konto zählt alles, was keinem Konto gehört (Gäste, Stände von früher);
 * liegt es unter mehreren Schlüsseln, gilt je Erfolg der beste Wert.
 * Ausnahme: Ruhe-Safari und TaskCrawler zählen für das Gerät.
 */
import { ERFOLGE as PSE_ERFOLGE, ladeStand as ladePse } from "@/lib/pse/erfolge";
import { ERFOLGE as SONNE_ERFOLGE, LEERE_STATISTIK, type ErfolgsDaten } from "@/lib/sonnensystem/erfolge";
import { ERFOLGE as SCHICHT_ERFOLGE, type ErfolgsStand } from "@/lib/schichten/wertung";
import { ERFOLGE as VERKEHR_ERFOLGE, LEER as VERKEHR_LEER, type Fortschritt as VerkehrStand } from "@/lib/verkehr/missionen";
import { LEVEL as ALGO_LEVEL } from "@/lib/algo/level";
import { ladeStand as ladeAlgo, type AlgoStand } from "@/lib/algo/fortschritt";
import { LEVEL as KOORD_LEVEL, WELTEN as KOORD_WELTEN } from "@/lib/koordinaten/level";
import { RAETSEL } from "@/lib/regeln/lehrgang";
import { KLIKK_ERFOLGE } from "@/lib/klikk/erfolge";
import { ergaenze } from "@/lib/klikk/motor";
import type { Stand } from "@/lib/klikk/typen";
import { ERFOLGE as MEDIEN_ERFOLGE } from "@/lib/medien/erfolge";
import { ERFOLGE as STOCHASTIK_ERFOLGE, lade as ladeStochastik } from "@/lib/stochastik/erfolge";
import { ERFOLGE as BILDER_ERFOLGE, lade as ladeBilder, ladeSterne as ladeBildfunk } from "@/lib/bilder/erfolge";
import { ERFOLGE as FREI_ERFOLGE, ladeErfolge as ladeFrei } from "@/lib/gebaeude/erfolge";
import { ERFOLGE_LISTE as BESTIARIUM_ERFOLGE } from "@/lib/bestiarium/erfolgeListe";
import { leererStand as leeresBestiarium, type Stand as BestiariumStand } from "@/lib/bestiarium/stand";
import { kontoPerson, speicherSchluessel } from "@/lib/modulSpeicher";
import { ERFOLGE as HACKING_ERFOLGE, lade as ladeHacking } from "@/lib/hacking/fortschritt";
import { ERFOLGE as RUHE_ERFOLGE, ladeErfolge as ladeRuhe } from "@/lib/ruhesafari/erfolge";
import { leer as medienLeer, sauber as medienSauber, type Fortschritt as MedienStand } from "@/lib/medien/fortschritt";

/** Ein Erfolg, wie ihn die Übersicht zeigt — unabhängig davon, woher er kommt. */
export interface SchauErfolg {
  id: string;
  icon: string;
  name: string;
  text: string;
  erreicht: boolean;
  /** Fortschritt, wo das Werkzeug ihn kennt; sonst bleibt es beim Ja/Nein. */
  wert?: number;
  ziel?: number;
  gruppe?: string;
}

export interface WerkzeugErfolge {
  slug: string;
  name: string;
  icon: string;
  bereich: "Simulationen" | "Werkzeuge" | "Spiele";
  /** wohin »öffnen« führt (sonst /simulationen/<slug>) */
  link?: string;
  /** Liest den Stand dieser Person (lib/person.ts, "" ohne Konto) aus dem Browser. Ohne Stand: alles offen. */
  lies: (person?: string) => SchauErfolg[];
}

// ── Hilfsmittel ───────────────────────────────────────────────────────────

const json = <T>(schluessel: string, sonst: T): T => {
  try {
    const roh = localStorage.getItem(schluessel);
    return roh ? (JSON.parse(roh) as T) : sonst;
  } catch {
    return sonst;
  }
};

/**
 * Alle Schlüssel, die mit `anfang` beginnen — für Stände je Identität.
 *
 * Gezählt wird über `length` und `key(i)`: `Object.keys` liefert nicht in
 * jeder Umgebung die gespeicherten Namen.
 */
function schluesselMit(anfang: string): string[] {
  const aus: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(anfang)) aus.push(k);
    }
  } catch {
    // Privates Fenster oder gesperrter Speicher: dann gibt es eben nichts.
  }
  return aus;
}

/** So heißt ein Konto in den Ständen von Verkehr, Sonnensystem und Algorithmen: »s12« → »konto-student-12«. */
export const kontoName = (person: string) => `konto-${person.startsWith("s") ? "student" : "teacher"}-${person.slice(1)}`;

const GEHOERT_EINEM_KONTO = /__[ls]\d+$|konto-(student|teacher)-\d+$/;
const ohneKonten = (k: string) => !GEHOERT_EINEM_KONTO.test(k);

/** Stand unter festem Schlüssel: angemeldet genau der eigene, sonst der alte und die von Gästen. */
const feste = (person: string, basis: string): string[] =>
  kontoPerson(person) ? [speicherSchluessel(basis, person)] : [basis, ...schluesselMit(`${basis}__g`)];

/** Stände mit der Kennung im Schlüssel (»<vorn>konto-student-12«). */
const jeKennung = (person: string, vorn: string): string[] =>
  kontoPerson(person) ? [vorn + kontoName(person)] : schluesselMit(vorn).filter(ohneKonten);

/**
 * Fasst mehrere Profile zusammen: je Erfolg zählt das beste Ergebnis.
 * Ohne Profil kommt die Liste mit lauter Nullen zurück — so sieht man auch
 * ungespielte Werkzeuge mit allem, was es dort zu holen gibt.
 */
function bestesVon(profile: SchauErfolg[][], leer: SchauErfolg[]): SchauErfolg[] {
  if (!profile.length) return leer;
  return leer.map((e, i) => {
    const alle = profile.map(p => p[i]).filter(Boolean);
    return {
      ...e,
      erreicht: alle.some(x => x.erreicht),
      wert: e.ziel === undefined ? undefined : Math.max(...alle.map(x => x.wert ?? 0)),
    };
  });
}

// ── Quellen ───────────────────────────────────────────────────────────────

/** Periodensystem: eigene Erfolge mit Fortschritt, fester Schlüssel. */
function pse(person = ""): SchauErfolg[] {
  const aus = (stand: ReturnType<typeof ladePse>): SchauErfolg[] => PSE_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gruppe,
    wert: Math.min(e.wert(stand), e.ziel), ziel: e.ziel,
    erreicht: e.wert(stand) >= e.ziel,
  }));
  return bestesVon(feste(person, "hp_pse_rallye").map(k => aus(ladePse(k))), aus(ladePse("")));
}

/** Sonnensystem: Fortschritt je Konto oder Sitzungscode. */
function sonnensystem(person = ""): SchauErfolg[] {
  const leer: ErfolgsDaten = { erforscht: [], erledigt: [], statistik: LEERE_STATISTIK };
  const aus = (d: ErfolgsDaten): SchauErfolg[] => SONNE_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gruppe,
    wert: Math.min(e.wert(d), e.ziel), ziel: e.ziel,
    erreicht: e.wert(d) >= e.ziel,
  }));
  const profile = jeKennung(person, "sonnensystem-forschung-v1:").map(k => {
    const f = json<Partial<ErfolgsDaten>>(k, {});
    return aus({
      erforscht: f.erforscht ?? [],
      erledigt: f.erledigt ?? [],
      geloest: f.geloest ?? [],
      statistik: { ...LEERE_STATISTIK, ...(f.statistik ?? {}) },
    });
  });
  return bestesVon(profile, aus(leer));
}

/** Schichtenmodell: Ja/Nein-Erfolge, die das Werkzeug selbst freischaltet. */
function schichten(person = ""): SchauErfolg[] {
  const aus = (frei: string[]): SchauErfolg[] => SCHICHT_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text,
    erreicht: frei.includes(e.id),
  }));
  return bestesVon(feste(person, "hp_schichten_erfolge")
    .map(k => aus(json<Partial<ErfolgsStand>>(k, {}).freigeschaltet ?? [])), aus([]));
}

/** Verkehr: Fortschritt je Identität — die Einstellungen daneben zählen nicht. */
function verkehr(person = ""): SchauErfolg[] {
  const aus = (f: VerkehrStand): SchauErfolg[] => VERKEHR_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.titel, text: e.text,
    erreicht: (f.erfolge ?? []).includes(e.id),
  }));
  const profile = jeKennung(person, "hp_verkehr_")
    .map(k => json<Partial<VerkehrStand>>(k, {}))
    // »hp_verkehr_ton« und Geschwister sind Einstellungen, kein Fortschritt.
    .filter(f => f && typeof f === "object" && Array.isArray(f.erledigt))
    .map(f => aus({ ...VERKEHR_LEER, ...f }));
  return bestesVon(profile, aus(VERKEHR_LEER));
}

/** Algorithmen-Werkstatt: abgeleitet aus Leveln, Sternen und Aufgaben. */
function algo(person = ""): SchauErfolg[] {
  const sterne = (s: AlgoStand) => Object.values(s.level).reduce((a, l) => a + l.sterne, 0)
    + Object.values(s.wertung).reduce((a, w) => a + w.sterne, 0);
  const regeln: { id: string; icon: string; name: string; text: string; ziel: number; wert: (s: AlgoStand) => number }[] = [
    { id: "erstes-level", icon: "🚀", name: "Erster Schritt", text: "Löse dein erstes Level im Code-Abenteuer.", ziel: 1, wert: s => Object.keys(s.level).length },
    { id: "zehn-level", icon: "🧗", name: "Auf dem Weg", text: "Löse zehn Level.", ziel: 10, wert: s => Object.keys(s.level).length },
    { id: "alle-level", icon: "🏆", name: "Alle Welten", text: `Löse alle ${ALGO_LEVEL.length} Level.`, ziel: ALGO_LEVEL.length, wert: s => Object.keys(s.level).length },
    { id: "dreisterne", icon: "⭐", name: "Kurz und gut", text: "Hol in fünf Leveln drei Sterne.", ziel: 5, wert: s => Object.values(s.level).filter(l => l.sterne >= 3).length },
    { id: "sterne-30", icon: "🌟", name: "Sternensammler", text: "Sammle dreißig Sterne.", ziel: 30, wert: sterne },
    { id: "flussdiagramm", icon: "🔀", name: "Flussdiagramme", text: "Löse fünf Flussdiagramm-Aufgaben.", ziel: 5, wert: s => s.fluss.length },
    { id: "automat", icon: "🥤", name: "Automatenbauer", text: "Löse fünf Automaten-Aufgaben.", ziel: 5, wert: s => s.automat.length },
  ];
  const aus = (s: AlgoStand): SchauErfolg[] => regeln.map(r => ({
    id: r.id, icon: r.icon, name: r.name, text: r.text,
    wert: Math.min(r.wert(s), r.ziel), ziel: r.ziel, erreicht: r.wert(s) >= r.ziel,
  }));
  const eigene = kontoPerson(person)
    ? [`hp_algo_stand_${kontoName(person)}`]
    : schluesselMit("hp_algo_stand").filter(ohneKonten);
  const profile = eigene.map(k => aus(ladeAlgo(k)));
  return bestesVon(profile, aus({ level: {}, fluss: [], automat: [], wertung: {} }));
}

/** Koordinaten-Lauf: der Stand ist Level-Id → Sterne (1–3). */
function koordinaten(person = ""): SchauErfolg[] {
  type Stand = Record<string, number>;
  const sterne = (s: Stand) => Object.values(s).reduce((a, b) => a + b, 0);
  const regeln: { id: string; icon: string; name: string; text: string; ziel: number; wert: (s: Stand) => number }[] = [
    { id: "erstes", icon: "🏁", name: "Losgelaufen", text: "Schaff dein erstes Level im Koordinaten-Lauf.", ziel: 1, wert: s => Object.keys(s).length },
    { id: "welt", icon: "🌍", name: "Eine Welt geschafft", text: `Schaff ${Math.ceil(KOORD_LEVEL.length / KOORD_WELTEN.length)} Level.`, ziel: Math.ceil(KOORD_LEVEL.length / KOORD_WELTEN.length), wert: s => Object.keys(s).length },
    { id: "alle", icon: "🗺️", name: "Alle Welten", text: `Schaff alle ${KOORD_LEVEL.length} Level.`, ziel: KOORD_LEVEL.length, wert: s => Object.keys(s).length },
    { id: "dreisterne", icon: "⭐", name: "Sauber gelaufen", text: "Hol in fünf Leveln drei Sterne.", ziel: 5, wert: s => Object.values(s).filter(n => n >= 3).length },
    { id: "sterne", icon: "🌟", name: "Sternenlauf", text: "Sammle dreißig Sterne.", ziel: 30, wert: sterne },
  ];
  const aus = (s: Stand): SchauErfolg[] => regeln.map(r => ({
    id: r.id, icon: r.icon, name: r.name, text: r.text,
    wert: Math.min(r.wert(s), r.ziel), ziel: r.ziel, erreicht: r.wert(s) >= r.ziel,
  }));
  const profile = feste(person, "hp_koordinaten_stand").map(k => aus(json<Stand>(k, {})));
  return bestesVon(profile, aus({}));
}

/** Regel-Labor: die gelösten Rätsel stehen als Liste im Speicher. */
function regeln(person = ""): SchauErfolg[] {
  const n = Math.max(0, ...feste(person, "hp_regeln_geloest").map(k => {
    const geloest = json<string[]>(k, []);
    return Array.isArray(geloest) ? geloest.length : 0;
  }));
  const regelwerk = [
    { id: "erstes", icon: "🧬", name: "Erste Regel", text: "Löse dein erstes Rätsel im Regel-Labor.", ziel: 1 },
    { id: "haelfte", icon: "🧪", name: "Halbe Strecke", text: `Löse ${Math.ceil(RAETSEL.length / 2)} Rätsel.`, ziel: Math.ceil(RAETSEL.length / 2) },
    { id: "alle", icon: "🏆", name: "Alle Rätsel", text: `Löse alle ${RAETSEL.length} Rätsel.`, ziel: RAETSEL.length },
  ];
  return regelwerk.map(r => ({
    id: r.id, icon: r.icon, name: r.name, text: r.text,
    wert: Math.min(n, r.ziel), ziel: r.ziel, erreicht: n >= r.ziel,
  }));
}

/** Klikk: gute Erfolge und Schattenseiten, gelesen aus dem Wochenstand. */
function klikk(person = ""): SchauErfolg[] {
  const aus = (s: Stand | null): SchauErfolg[] => {
    const stand = s ? ergaenze(s) : null;
    return KLIKK_ERFOLGE.map(e => ({
      id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gut ? "Erfolge" : "Schattenseiten",
      erreicht: stand ? e.erreicht(stand) : false,
    }));
  };
  return bestesVon(feste(person, "hp_klikk_stand").map(k => aus(json<Stand | null>(k, null))), aus(null));
}

/**
 * Geschichte der Medien: Mit Konto oder Gast-Zugang liegt der Stand am Server —
 * die Sim spiegelt ihn je Identität unter »hp_medien_spiegel:…«; offline und an
 * TaskCrawler-Stationen steht er unter »hp_medien_fortschritt«.
 */
function medien(person = ""): SchauErfolg[] {
  const aus = (f: MedienStand): SchauErfolg[] => MEDIEN_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gruppe,
    wert: Math.min(e.wert(f), e.ziel), ziel: e.ziel, erreicht: e.wert(f) >= e.ziel,
  }));
  const eigene = kontoPerson(person)
    ? [speicherSchluessel("hp_medien_fortschritt", person), speicherSchluessel("hp_medien_spiegel:konto", person)]
    : [...feste(person, "hp_medien_fortschritt"), ...schluesselMit("hp_medien_spiegel:").filter(ohneKonten)];
  const profile = eigene
    .map(k => json<unknown>(k, null))
    .filter(Boolean)
    .map(roh => aus(medienSauber(roh)));
  return bestesVon(profile, aus(medienLeer()));
}

/** Daten und Stochastik: fester Schlüssel, Erfolge mit Fortschritt. */
function stochastik(person = ""): SchauErfolg[] {
  const aus = (stand: ReturnType<typeof ladeStochastik>): SchauErfolg[] => STOCHASTIK_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gruppe,
    wert: Math.min(e.wert(stand), e.ziel), ziel: e.ziel, erreicht: e.wert(stand) >= e.ziel,
  }));
  return bestesVon(feste(person, "hp_stochastik_stand").map(k => aus(ladeStochastik(k))), aus(ladeStochastik("")));
}

/** Cyberspace – Hacking-Spiele: Bestwerte, Ebenen und besondere Taten, fester Schlüssel. */
function hacking(person = ""): SchauErfolg[] {
  const aus = (stand: ReturnType<typeof ladeHacking>): SchauErfolg[] => HACKING_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gruppe,
    wert: Math.min(e.wert(stand), e.ziel), ziel: e.ziel, erreicht: e.wert(stand) >= e.ziel,
  }));
  return bestesVon(feste(person, "hp_hacking_stand").map(k => aus(ladeHacking(k))), aus(ladeHacking("")));
}

/** Digitale Bilder: eigener Erfolgsstand plus die Bildfunk-Sterne, beide feste Schlüssel. */
function bilder(person = ""): SchauErfolg[] {
  const basis = "hp_bilder_erfolge";
  // zum Stand gehören die Bildfunk-Sterne derselben Person (gleiche Endung am Schlüssel)
  const aus = (endung: string): SchauErfolg[] => {
    const w = { stand: ladeBilder(basis + endung), sterne: ladeBildfunk("hp_bildfunk_sterne" + endung) };
    return BILDER_ERFOLGE.map(e => ({
      id: e.id, icon: e.icon, name: e.name, text: e.text, gruppe: e.gruppe,
      wert: Math.min(e.wert(w), e.ziel), ziel: e.ziel, erreicht: e.wert(w) >= e.ziel,
    }));
  };
  const profile = feste(person, basis).map(k => aus(k.slice(basis.length)));
  return bestesVon(profile, profile[0]);
}

/** Bestiarium: errungene Erfolge stehen im Spielstand (Kennung → Zeitpunkt); geheime erst, wenn errungen. */
function bestiarium(person = ""): SchauErfolg[] {
  const da = feste(person, "hp_bestiarium").flatMap(k => Object.keys(json<Partial<BestiariumStand>>(k, leeresBestiarium()).erfolge ?? {}));
  return BESTIARIUM_ERFOLGE.filter(e => !e.geheim || da.includes(e.id)).map(e => ({
    id: e.id, icon: e.icon, name: e.name.de ?? e.id, text: e.text.de ?? "", erreicht: da.includes(e.id),
  }));
}

/** TaskCrawler in der 3D-Welt: Minispiele (Kämpfe, Bosse, Sammelspiele), für alle Spiele zusammen. */
/** Ruhe-Safari: Stand der Klasse auf diesem Gerät, fester Schlüssel. */
function ruheSafari(): SchauErfolg[] {
  const stand = ladeRuhe();
  return RUHE_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text,
    wert: Math.min(e.wert(stand), e.ziel), ziel: e.ziel, erreicht: e.wert(stand) >= e.ziel,
  }));
}

function taskcrawler(): SchauErfolg[] {
  const s = ladeFrei();
  return FREI_ERFOLGE.map(e => ({
    id: e.id, icon: e.icon, name: e.name, text: e.text,
    wert: Math.min(e.wert(s), e.ziel), ziel: e.ziel, erreicht: e.wert(s) >= e.ziel,
  }));
}

export const WERKZEUGE: WerkzeugErfolge[] = [
  { slug: "bestiarium", name: "Das zerstreute Bestiarium", icon: "📖", bereich: "Spiele", link: "/aktivitaeten/bestiarium", lies: bestiarium },
  { slug: "klikk", name: "Klikk", icon: "📱", bereich: "Simulationen", lies: klikk },
  { slug: "medien", name: "Geschichte der Medien", icon: "📜", bereich: "Simulationen", lies: medien },
  { slug: "pse", name: "Periodensystem", icon: "🧪", bereich: "Simulationen", lies: pse },
  { slug: "sonnensystem", name: "Sonnensystem", icon: "🪐", bereich: "Simulationen", lies: sonnensystem },
  { slug: "schichten", name: "Schichtenmodell", icon: "📶", bereich: "Simulationen", lies: schichten },
  { slug: "verkehr", name: "GTA – Verkehr", icon: "🚦", bereich: "Simulationen", lies: verkehr },
  { slug: "algo", name: "Algorithmen-Werkstatt", icon: "🔀", bereich: "Simulationen", lies: algo },
  { slug: "funktionen", name: "Koordinaten-Lauf", icon: "📈", bereich: "Simulationen", lies: koordinaten },
  { slug: "regeln", name: "Regel-Labor", icon: "🧬", bereich: "Simulationen", lies: regeln },
  { slug: "stochastik", name: "Daten und Stochastik", icon: "🎲", bereich: "Simulationen", lies: stochastik },
  { slug: "hacking", name: "Cyberspace – Hacking-Spiele", icon: "🕶️", bereich: "Simulationen", lies: hacking },
  { slug: "bilder", name: "Digitale Bilder", icon: "🖼️", bereich: "Simulationen", lies: bilder },
  { slug: "ruhe-safari", name: "Ruhe-Safari", icon: "🦒", bereich: "Werkzeuge", link: "/tools/ruhe-safari", lies: ruheSafari },
  { slug: "taskcrawler", name: "TaskCrawler – Minispiele", icon: "⚔️", bereich: "Spiele", link: "/play", lies: taskcrawler },
];

export interface WerkzeugSchau extends WerkzeugErfolge {
  erfolge: SchauErfolg[];
  erreicht: number;
  gesamt: number;
}

/** Liest alle Werkzeuge. Nur im Browser aufrufen — es geht an den Speicher. */
export function lieseAlle(person = ""): WerkzeugSchau[] {
  return WERKZEUGE.map(w => {
    const erfolge = w.lies(person);
    return { ...w, erfolge, erreicht: erfolge.filter(e => e.erreicht).length, gesamt: erfolge.length };
  });
}
