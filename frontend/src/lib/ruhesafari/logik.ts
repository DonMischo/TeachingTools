/**
 * Ruhe-Safari: der Ablauf als reiner Zustandsautomat.
 *
 * Kein React, keine Uhr, kein Zufall von außen: `schritt` bekommt die Zeit, den
 * geglätteten Pegel und eine Zufallsquelle und gibt den neuen Zustand zurück.
 * Deshalb lässt sich alles mit einer falschen Uhr testen.
 *
 * Zustände: idle (noch nicht oder geplant gestartet), ruhig, zuLaut,
 * erholung (nach »zu laut« erst N Sekunden ruhig), fertig. `pausiert` liegt quer
 * dazu: in der Pause bleibt alles stehen.
 */
import { grenzeFuer } from "./laut";
import { fliegendesTier, spielraum } from "./verhalten";
import { SELTENHEITEN, type Chancen, type Einstellungen, type Seltenheit, type Sichtung, type Szene, type Tier } from "./typen";

export type Lage = "idle" | "ruhig" | "zuLaut" | "erholung" | "fertig";

export interface PlanPhase {
  name: string;
  /** null = ohne Zeitlimit */
  dauerMs: number | null;
  grenze: number;
}

export interface Plan {
  phasen: PlanPhase[];
  karenzMs: number;
  erholungMs: number;
  ersteTierMinMs: number;
  ersteTierMaxMs: number;
  tierAbstandMs: number;
  chancen: Chancen;
  zuLaut: Einstellungen["zuLaut"];
  nachsicht: { an: boolean; anzahl: number; fensterMs: number };
  zeitModus: Einstellungen["zeitModus"];
  empfindlichkeit: number;
}

export interface Zustand {
  lage: Lage;
  pausiert: boolean;
  /** geplanter Start (ms), solange lage = idle */
  startUm: number | null;
  phase: number;
  /** gezählte Zeit der laufenden Phase (Uhr oder nur Ruhezeit, je zeitModus) */
  phaseMs: number;
  /** +5 min / −1 min auf die laufende Phase */
  extraMs: number;
  /** wie lange es schon ununterbrochen zu laut ist */
  ueberMs: number;
  erholungMs: number;
  /** Ruhezeit seit dem letzten Tier und wann das nächste fällig ist */
  tierRuheMs: number;
  naechstesTierMs: number;
  tiere: Sichtung[];
  /** gerade weggelaufene Tiere (für die Animation) */
  geflohen: Sichtung[];
  /** Zeitstempel, ab wann die Szene getrübt ist (null = klar) */
  truebSeit: number | null;
  /** Zeitstempel verziehener Ausrutscher */
  ausrutscher: number[];
  zaehler: number;
  /** Statistik für den Abschluss */
  gesehen: Record<string, number>;
  ruheMs: number;
  gesamtMs: number;
  serieMs: number;
  laengsteSerieMs: number;
  letzteZeit: number | null;
  /** letzter (korrigierter) Pegel und ob er über der Grenze lag, nur zur Anzeige */
  pegel: number;
  ueber: boolean;
}

export interface Messung {
  jetzt: number;
  /** geglätteter Pegel (0–100) */
  pegel: number;
}

export type Zufall = () => number;

// ── Plan aus den Einstellungen ─────────────────────────────────────────────

export function plane(cfg: Einstellungen): Plan {
  const roh = cfg.phasenAn && cfg.phasen.length > 0
    ? cfg.phasen
    : [{ name: "Stillarbeit", minuten: cfg.minuten, ziel: cfg.ziel }];
  return {
    phasen: roh.map(p => ({
      name: p.name,
      dauerMs: p.minuten == null ? null : Math.max(0, p.minuten) * 60_000,
      grenze: grenzeFuer(p.ziel, cfg),
    })),
    karenzMs: cfg.karenzS * 1000,
    erholungMs: cfg.erholungS * 1000,
    ersteTierMinMs: cfg.ersteTierMinS * 1000,
    ersteTierMaxMs: Math.max(cfg.ersteTierMinS, cfg.ersteTierMaxS) * 1000,
    tierAbstandMs: cfg.tierAbstandS * 1000,
    chancen: cfg.chancen,
    zuLaut: cfg.zuLaut,
    nachsicht: { an: cfg.nachsicht.an, anzahl: cfg.nachsicht.anzahl, fensterMs: cfg.nachsicht.fensterMin * 60_000 },
    zeitModus: cfg.zeitModus,
    empfindlichkeit: cfg.empfindlichkeit,
  };
}

// ── Anfang und Bedienung ───────────────────────────────────────────────────

export function leer(): Zustand {
  return {
    lage: "idle", pausiert: false, startUm: null, phase: 0, phaseMs: 0, extraMs: 0,
    ueberMs: 0, erholungMs: 0, tierRuheMs: 0, naechstesTierMs: 0,
    tiere: [], geflohen: [], truebSeit: null, ausrutscher: [], zaehler: 0,
    gesehen: {}, ruheMs: 0, gesamtMs: 0, serieMs: 0, laengsteSerieMs: 0,
    letzteZeit: null, pegel: 0, ueber: false,
  };
}

const ersteFrist = (plan: Plan, zufall: Zufall) =>
  plan.ersteTierMinMs + Math.round(zufall() * (plan.ersteTierMaxMs - plan.ersteTierMinMs));

/** Startet sofort oder (mit `inMs` > 0) später. */
export function starten(plan: Plan, jetzt: number, zufall: Zufall, inMs = 0): Zustand {
  const z = { ...leer(), naechstesTierMs: ersteFrist(plan, zufall), letzteZeit: jetzt };
  return inMs > 0 ? { ...z, startUm: jetzt + inMs } : { ...z, lage: "ruhig" };
}

export function pausieren(z: Zustand): Zustand {
  return z.lage === "fertig" ? z : { ...z, pausiert: true };
}

export function fortsetzen(z: Zustand, jetzt: number): Zustand {
  return { ...z, pausiert: false, letzteZeit: jetzt };
}

/**
 * Zeit der laufenden Phase ändern (+5 min, −1 min …). Ohne Zeitlimit bleibt
 * alles, wie es ist; weniger als die schon gelaufene Zeit geht nicht.
 */
export function verlaengern(z: Zustand, plan: Plan, ms: number): Zustand {
  const dauer = plan.phasen[z.phase]?.dauerMs;
  if (dauer == null || z.lage === "fertig") return z;
  const extraMs = Math.max(z.phaseMs - dauer, z.extraMs + ms);
  return { ...z, extraMs };
}

export function beenden(z: Zustand): Zustand {
  return { ...z, lage: "fertig", pausiert: false };
}

/** Restzeit der laufenden Phase in ms (null = ohne Zeitlimit). */
export function restMs(z: Zustand, plan: Plan): number | null {
  const dauer = plan.phasen[z.phase]?.dauerMs;
  return dauer == null ? null : Math.max(0, dauer + z.extraMs - z.phaseMs);
}

/** Anteil der laufenden Phase, der schon um ist (0–1); ohne Zeitlimit 0. */
export function anteil(z: Zustand, plan: Plan): number {
  const dauer = plan.phasen[z.phase]?.dauerMs;
  if (dauer == null) return 0;
  const gesamt = dauer + z.extraMs;
  return gesamt <= 0 ? 1 : Math.min(1, z.phaseMs / gesamt);
}

// ── Tiere ──────────────────────────────────────────────────────────────────

/** Würfelt die Stufe: erst episch, dann selten, dann ungewöhnlich, sonst häufig. */
export function wuerfleStufe(chancen: Chancen, wurf: number): Seltenheit {
  let grenze = 0;
  for (const stufe of ["episch", "selten", "ungewoehnlich"] as const) {
    grenze += chancen[stufe];
    if (wurf < grenze) return stufe;
  }
  return "haeufig";
}

/** Wie lange ununterbrochene Ruhe die selteneren Chancen verdoppelt; höchstens dreifach */
export const RUHE_BONUS_MS = 10 * 60_000;
export const RUHE_BONUS_MAX = 3;

/**
 * Je länger es am Stück ruhig ist (serieMs, beginnt nach »zu laut« neu), desto öfter kommt
 * Seltenes: ungewöhnlich, selten und episch steigen gleichmäßig, nach 10 min aufs Doppelte,
 * nach 20 min aufs Dreifache. Häufiges bleibt immer mindestens 10 %.
 */
export function chancenNachRuhe(chancen: Chancen, serieMs: number): Chancen {
  const f = Math.min(RUHE_BONUS_MAX, 1 + Math.max(0, serieMs) / RUHE_BONUS_MS);
  const roh = { ungewoehnlich: chancen.ungewoehnlich * f, selten: chancen.selten * f, episch: chancen.episch * f };
  const summe = roh.ungewoehnlich + roh.selten + roh.episch;
  if (summe <= 0.9) return roh;
  const k = 0.9 / summe;
  return { ungewoehnlich: roh.ungewoehnlich * k, selten: roh.selten * k, episch: roh.episch * k };
}

/**
 * Wählt das nächste Tier: die Stufe wird gewürfelt. Steht von dieser Stufe
 * schon jedes Tier in der Szene, kommt eins der nächst häufigeren (danach der
 * selteneren). Wer schon da ist, kommt nicht doppelt; noch nie gesehene Tiere
 * haben Vorrang, damit die Sammlung wächst.
 */
export function waehleTier(szene: Szene, z: Zustand, chancen: Chancen, zufall: Zufall): Tier | null {
  const da = new Set(z.tiere.map(t => t.tierId));
  const frei = szene.tiere.filter(t => !da.has(t.id));
  if (frei.length === 0) return null;
  const stufe = wuerfleStufe(chancen, zufall());
  const i = SELTENHEITEN.indexOf(stufe);
  const reihe = [...SELTENHEITEN.slice(0, i + 1).reverse(), ...SELTENHEITEN.slice(i + 1)];
  let topf: Tier[] = [];
  for (const s of reihe) {
    topf = frei.filter(t => t.seltenheit === s);
    if (topf.length > 0) break;
  }
  const neu = topf.filter(t => !z.gesehen[t.id]);
  if (neu.length > 0) topf = neu;
  return topf[Math.min(topf.length - 1, Math.floor(zufall() * topf.length))];
}

/**
 * Fläche, die ein Tier an (x | y) etwa einnimmt, als Anteil der Bühne (Fußpunkt unten Mitte).
 * Höhe wie bei den Stilen (weiter hinten kleiner, Fliegendes als mittlere Tiefe),
 * Breite für das 16 : 9-Bild umgerechnet, etwas breiter als hoch, plus Laufweg.
 */
export function flaeche(tier: Tier, x: number, y: number) {
  const h = tier.groesse * (0.45 + 0.65 * Math.max(y, 0.7));
  // dazu der Spielraum, in dem das Wesen herumläuft bzw. -fliegt (verhalten.ts)
  const fliegt = fliegendesTier(tier);
  const b = h * (9 / 16) * 1.2 + 2 * spielraum(fliegt);
  const auf = fliegt ? 0.012 : 0;
  return { l: x - b / 2, r: x + b / 2, o: y - h - auf, u: y + auf };
}

type Kasten = ReturnType<typeof flaeche>;
const ueberlapp = (a: Kasten, b: Kasten) =>
  Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.u, b.u) - Math.max(a.o, b.o));

/** Platz suchen: bis zu 40 Würfe im Lebensraum; der erste ohne Überlappung gewinnt (ueber = 0), sonst der mit der kleinsten. */
const VERSUCHE = 40;
function platz(szene: Szene, z: Zustand, tier: Tier, zufall: Zufall) {
  // Wurf i um den goldenen Schnitt versetzt: streut die Versuche auch bei schlechtem Zufall
  const zwischen = ([a, b]: [number, number], i: number, g: number) => a + ((zufall() + i * g) % 1) * (b - a);
  const nachId = new Map(szene.tiere.map(t => [t.id, t]));
  const andere = z.tiere.flatMap(s => {
    const t = nachId.get(s.tierId);
    return t ? [flaeche(t, s.x, s.y)] : [];
  });
  let best = { x: 0, y: 0, ueber: Infinity };
  for (let i = 0; i < VERSUCHE && best.ueber > 0; i++) {
    const x = zwischen(tier.ort.x, i, 0.618034);
    const y = zwischen(tier.ort.y, i, 0.381966);
    const k = flaeche(tier, x, y);
    const ueber = andere.reduce((summe, a) => summe + ueberlapp(k, a), 0);
    if (ueber < best.ueber) best = { x, y, ueber };
  }
  return best;
}

/**
 * Gewähltes Tier mit freiem Platz; hat es keinen, kommt ein anderes, das noch Platz
 * findet (noch nie gesehene zuerst). Ist alles voll, kommt diesmal keins.
 */
function mitPlatz(szene: Szene, z: Zustand, tier: Tier, zufall: Zufall) {
  const p = platz(szene, z, tier, zufall);
  if (p.ueber === 0) return { tier, ...p };
  const da = new Set(z.tiere.map(s => s.tierId));
  const rest = szene.tiere.filter(t => t !== tier && !da.has(t.id));
  for (const t of [...rest.filter(t => !z.gesehen[t.id]), ...rest.filter(t => z.gesehen[t.id])]) {
    const q = platz(szene, z, t, zufall);
    if (q.ueber === 0) return { tier: t, ...q };
  }
  return null;
}

function setzeTier(z: Zustand, tier: Tier, x: number, y: number, jetzt: number, zufall: Zufall): Zustand {
  const s: Sichtung = {
    nr: z.zaehler + 1, tierId: tier.id, x, y,
    gespiegelt: zufall() < 0.5, seit: jetzt,
  };
  return {
    ...z, zaehler: s.nr, tiere: [...z.tiere, s],
    gesehen: { ...z.gesehen, [tier.id]: (z.gesehen[tier.id] ?? 0) + 1 },
  };
}

// ── Ein Schritt ────────────────────────────────────────────────────────────

/** Höchstens so viel Zeit zählt je Schritt (Tab im Hintergrund, Rechner im Schlaf). */
const MAX_SCHRITT_MS = 60_000;

export function schritt(z: Zustand, m: Messung, plan: Plan, szene: Szene, zufall: Zufall): Zustand {
  const dt = z.letzteZeit == null ? 0 : Math.min(MAX_SCHRITT_MS, Math.max(0, m.jetzt - z.letzteZeit));
  const pegel = m.pegel + plan.empfindlichkeit;
  let n: Zustand = { ...z, letzteZeit: m.jetzt, pegel };

  if (n.lage === "fertig" || n.pausiert) return n;
  if (n.lage === "idle") {
    if (n.startUm == null || m.jetzt < n.startUm) return n;
    return { ...n, lage: "ruhig", startUm: null };
  }

  // Einstellungen können sich während des Laufs ändern: Phase bleibt im Plan
  if (n.phase >= plan.phasen.length) n.phase = plan.phasen.length - 1;
  const phase = plan.phasen[n.phase];
  const ueber = pegel > phase.grenze;
  n.ueber = ueber;
  n.gesamtMs += dt;
  n.ueberMs = ueber ? n.ueberMs + dt : 0;
  if (n.geflohen.length > 0 && n.truebSeit != null && m.jetzt - n.truebSeit > 4000) n.geflohen = [];

  // Zeit der Phase: Uhrzeit oder nur Zeit im Ruhebereich
  if (plan.zeitModus === "uhr" || !ueber) n.phaseMs += dt;

  const zuLautJetzt = n.ueberMs >= plan.karenzMs && n.ueberMs > 0;

  if (n.lage === "ruhig") {
    if (zuLautJetzt) {
      const fenster = n.ausrutscher.filter(t => m.jetzt - t < plan.nachsicht.fensterMs);
      if (plan.nachsicht.an && fenster.length < plan.nachsicht.anzahl) {
        // Verziehen: die Szene bleibt klar, der Ausrutscher wird gezählt.
        n = { ...n, ausrutscher: [...fenster, m.jetzt], ueberMs: 0 };
      } else {
        const weg = plan.zuLaut === "weglaufen";
        n = {
          ...n, lage: "zuLaut", truebSeit: m.jetzt, serieMs: 0, erholungMs: 0,
          ausrutscher: fenster,
          tiere: weg ? [] : n.tiere,
          geflohen: weg ? n.tiere : [],
          tierRuheMs: weg ? 0 : n.tierRuheMs,
          naechstesTierMs: weg ? ersteFrist(plan, zufall) : n.naechstesTierMs,
        };
      }
    } else if (!ueber) {
      n.ruheMs += dt;
      n.serieMs += dt;
      n.laengsteSerieMs = Math.max(n.laengsteSerieMs, n.serieMs);
      n.tierRuheMs += dt;
      if (n.tierRuheMs >= n.naechstesTierMs) {
        const tier = waehleTier(szene, n, chancenNachRuhe(plan.chancen, n.serieMs), zufall);
        const wahl = tier && mitPlatz(szene, n, tier, zufall);
        if (wahl) n = setzeTier(n, wahl.tier, wahl.x, wahl.y, m.jetzt, zufall);
        n = { ...n, tierRuheMs: 0, naechstesTierMs: plan.tierAbstandMs };
      }
    }
  } else if (n.lage === "zuLaut") {
    if (!ueber) n = { ...n, lage: "erholung", erholungMs: 0 };
  } else if (n.lage === "erholung") {
    if (zuLautJetzt) {
      n = { ...n, lage: "zuLaut", erholungMs: 0 };
    } else if (!ueber) {
      n.erholungMs += dt;
      if (n.erholungMs >= plan.erholungMs) n = { ...n, lage: "ruhig", truebSeit: null, erholungMs: 0, ueberMs: 0 };
    }
  }

  // Phasenende
  const dauer = phase.dauerMs;
  if (dauer != null && n.phaseMs >= dauer + n.extraMs) {
    if (n.phase + 1 < plan.phasen.length) {
      n = { ...n, phase: n.phase + 1, phaseMs: 0, extraMs: 0, ueberMs: 0 };
    } else {
      n = { ...n, lage: "fertig" };
    }
  }
  return n;
}

// ── Abschluss ──────────────────────────────────────────────────────────────

export interface Zusammenfassung {
  ruheMinuten: number;
  gesamtMinuten: number;
  laengsteSerieMinuten: number;
  /** verschiedene Tiere */
  tiere: string[];
  /** selten oder episch */
  selten: string[];
  episch: string[];
  sichtungen: number;
}

export function zusammenfassen(z: Zustand, szene: Szene): Zusammenfassung {
  const ids = Object.keys(z.gesehen);
  const stufe = new Map(szene.tiere.map(t => [t.id, t.seltenheit]));
  return {
    ruheMinuten: Math.floor(z.ruheMs / 60_000),
    gesamtMinuten: Math.floor(z.gesamtMs / 60_000),
    laengsteSerieMinuten: Math.floor(z.laengsteSerieMs / 60_000),
    tiere: ids,
    selten: ids.filter(id => stufe.get(id) === "selten" || stufe.get(id) === "episch"),
    episch: ids.filter(id => stufe.get(id) === "episch"),
    sichtungen: Object.values(z.gesehen).reduce((a, b) => a + b, 0),
  };
}
