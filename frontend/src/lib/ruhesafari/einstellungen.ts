/**
 * Ruhe-Safari: Einstellungen mit Vorgaben, Speichern im Browser und
 * Export/Import als JSON (Einstellungen auf ein anderes Gerät mitnehmen).
 */
import type { Einstellungen, Phase, PhasenVorlage, Ziel } from "./typen";

export const DAUER_VORGABEN = [5, 10, 15, 20, 30, 45] as const;

export const STANDARD_VORLAGEN: PhasenVorlage[] = [
  {
    name: "Still – Partner – Still",
    phasen: [
      { name: "Stillarbeit", minuten: 5, ziel: "stumm" },
      { name: "Partnerarbeit", minuten: 10, ziel: "partner" },
      { name: "Stillarbeit", minuten: 5, ziel: "stumm" },
    ],
  },
  {
    name: "Einzel – Partner",
    phasen: [
      { name: "Einzelarbeit", minuten: 15, ziel: "einzel" },
      { name: "Partnerarbeit", minuten: 15, ziel: "partner" },
    ],
  },
];

export function standard(): Einstellungen {
  return {
    version: 1,
    szene: "savanne",
    stil: "svg",
    pixelStufe: 4,
    minuten: 15,
    ziel: "einzel",
    phasenAn: false,
    phasen: STANDARD_VORLAGEN[0].phasen.map(p => ({ ...p })),
    vorlagen: STANDARD_VORLAGEN.map(v => ({ ...v, phasen: v.phasen.map(p => ({ ...p })) })),
    empfindlichkeit: 0,
    kalibrierung: null,
    karenzS: 3,
    erholungS: 15,
    ersteTierMinS: 10,
    ersteTierMaxS: 20,
    tierAbstandS: 300,
    chancen: { ungewoehnlich: 0.25, selten: 0.08, episch: 0.02 },
    zuLaut: "pause",
    nachsicht: { an: false, anzahl: 2, fensterMin: 5 },
    zeitModus: "uhr",
    zeitAnzeige: "himmel",
    digitaleZeit: false,
    endTon: { an: false, lautstaerke: 0.3 },
    nacht: false,
    sammlung: true,
    pegelAnzeige: false,
    beamerModus: true,
    startInMin: 0,
    mikrofonId: null,
    rauschfilter: { band: "sprache", grundrauschen: true, browser: false },
    tt: { erfolge: false, verlauf: false, punkte: { an: false, abMinuten: 20, punkte: 5 } },
  };
}

// ── Prüfen ─────────────────────────────────────────────────────────────────

const zahl = (v: unknown, sonst: number, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : sonst;
const ja = (v: unknown, sonst: boolean) => (typeof v === "boolean" ? v : sonst);
const eins = <T extends string>(v: unknown, erlaubt: readonly T[], sonst: T): T =>
  erlaubt.includes(v as T) ? (v as T) : sonst;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});

function ziel(v: unknown, sonst: Ziel): Ziel {
  if (typeof v === "number" && Number.isFinite(v)) return Math.min(100, Math.max(0, v));
  return eins(v, ["stumm", "einzel", "partner"] as const, typeof sonst === "number" ? "einzel" : sonst);
}

function minuten(v: unknown, sonst: number | null): number | null {
  if (v === null) return null;
  return zahl(v, sonst ?? 15, 1, 240);
}

function phasen(v: unknown, sonst: Phase[]): Phase[] {
  if (!Array.isArray(v)) return sonst;
  const aus = v.slice(0, 12).map(p => {
    const o = obj(p);
    return {
      name: typeof o.name === "string" && o.name.trim() ? o.name.slice(0, 40) : "Phase",
      minuten: minuten(o.minuten, 10),
      ziel: ziel(o.ziel, "einzel"),
    };
  });
  return aus.length > 0 ? aus : sonst;
}

/** Macht aus beliebigem JSON gültige Einstellungen; Fehlendes kommt aus den Vorgaben. */
export function bereinigen(roh: unknown): Einstellungen {
  const s = standard();
  const o = obj(roh);
  const nachsicht = obj(o.nachsicht);
  const endTon = obj(o.endTon);
  const tt = obj(o.tt);
  const punkte = obj(tt.punkte);
  const vorlagen = Array.isArray(o.vorlagen)
    ? o.vorlagen.slice(0, 20).map(v => obj(v)).filter(v => typeof v.name === "string")
      .map(v => ({ name: String(v.name).slice(0, 40), phasen: phasen(v.phasen, []) }))
      .filter(v => v.phasen.length > 0)
    : s.vorlagen;
  const ersteMin = zahl(o.ersteTierMinS, s.ersteTierMinS, 1, 600);
  return {
    version: 1,
    szene: typeof o.szene === "string" ? o.szene : s.szene,
    stil: eins(o.stil, ["svg", "pixel"] as const, s.stil),
    pixelStufe: o.pixelStufe === 1 || o.pixelStufe === 2 || o.pixelStufe === 4 ? o.pixelStufe : s.pixelStufe,
    minuten: o.minuten === undefined ? s.minuten : minuten(o.minuten, s.minuten),
    ziel: ziel(o.ziel, s.ziel),
    phasenAn: ja(o.phasenAn, s.phasenAn),
    phasen: phasen(o.phasen, s.phasen),
    vorlagen,
    empfindlichkeit: zahl(o.empfindlichkeit, s.empfindlichkeit, -20, 20),
    kalibrierung: o.kalibrierung === null || o.kalibrierung === undefined ? null : zahl(o.kalibrierung, 35, 0, 100),
    karenzS: zahl(o.karenzS, s.karenzS, 0, 30),
    erholungS: zahl(o.erholungS, s.erholungS, 0, 300),
    ersteTierMinS: ersteMin,
    ersteTierMaxS: zahl(o.ersteTierMaxS, s.ersteTierMaxS, ersteMin, 900),
    tierAbstandS: zahl(o.tierAbstandS, s.tierAbstandS, 10, 1800),
    chancen: (() => {
      const c = obj(o.chancen);
      // ältere Dateien kannten nur »selteneChance«
      const alt = typeof o.selteneChance === "number" ? o.selteneChance : undefined;
      return {
        ungewoehnlich: zahl(c.ungewoehnlich, s.chancen.ungewoehnlich, 0, 0.6),
        selten: zahl(c.selten ?? alt, s.chancen.selten, 0, 0.3),
        episch: zahl(c.episch, s.chancen.episch, 0, 0.1),
      };
    })(),
    zuLaut: eins(o.zuLaut, ["weglaufen", "pause"] as const, s.zuLaut),
    nachsicht: {
      an: ja(nachsicht.an, s.nachsicht.an),
      anzahl: zahl(nachsicht.anzahl, s.nachsicht.anzahl, 1, 10),
      fensterMin: zahl(nachsicht.fensterMin, s.nachsicht.fensterMin, 1, 60),
    },
    zeitModus: eins(o.zeitModus, ["uhr", "ruhe"] as const, s.zeitModus),
    zeitAnzeige: eins(o.zeitAnzeige, ["bogen", "himmel"] as const, s.zeitAnzeige),
    digitaleZeit: ja(o.digitaleZeit, s.digitaleZeit),
    endTon: { an: ja(endTon.an, s.endTon.an), lautstaerke: zahl(endTon.lautstaerke, s.endTon.lautstaerke, 0, 1) },
    nacht: ja(o.nacht, s.nacht),
    sammlung: ja(o.sammlung, s.sammlung),
    pegelAnzeige: ja(o.pegelAnzeige, s.pegelAnzeige),
    beamerModus: ja(o.beamerModus, s.beamerModus),
    startInMin: zahl(o.startInMin, s.startInMin, 0, 60),
    mikrofonId: typeof o.mikrofonId === "string" ? o.mikrofonId : null,
    rauschfilter: (() => {
      const r = obj(o.rauschfilter);
      return {
        band: eins(r.band, ["aus", "brummen", "sprache"] as const, s.rauschfilter.band),
        grundrauschen: ja(r.grundrauschen, s.rauschfilter.grundrauschen),
        browser: ja(r.browser, s.rauschfilter.browser),
      };
    })(),
    tt: {
      erfolge: ja(tt.erfolge, s.tt.erfolge),
      verlauf: ja(tt.verlauf, s.tt.verlauf),
      punkte: {
        an: ja(punkte.an, s.tt.punkte.an),
        abMinuten: zahl(punkte.abMinuten, s.tt.punkte.abMinuten, 1, 240),
        punkte: zahl(punkte.punkte, s.tt.punkte.punkte, 1, 50),
      },
    },
  };
}

// ── Speichern, Export, Import ──────────────────────────────────────────────

export const schluessel = (konto: string) => `hp_ruhesafari_${konto}`;

export function laden(konto: string): Einstellungen {
  try {
    const roh = localStorage.getItem(schluessel(konto));
    return roh ? bereinigen(JSON.parse(roh)) : standard();
  } catch {
    return standard();
  }
}

export function speichern(konto: string, e: Einstellungen) {
  try { localStorage.setItem(schluessel(konto), JSON.stringify(e)); } catch { /* voll oder gesperrt */ }
}

/** Ohne die Mikrofon-Wahl: die gilt nur für dieses Gerät. */
export function exportieren(e: Einstellungen): string {
  return JSON.stringify({ ...e, mikrofonId: null, art: "ruhe-safari" }, null, 2);
}

/** Wirft mit einer deutschen Meldung, wenn die Datei nicht passt. Mikrofon bleibt das dieses Geräts. */
export function importieren(text: string, aktuell: Einstellungen): Einstellungen {
  let roh: unknown;
  try { roh = JSON.parse(text); } catch { throw new Error("Die Datei ist kein gültiges JSON."); }
  if (obj(roh).art !== "ruhe-safari") throw new Error("Das sind keine Einstellungen der Ruhe-Safari.");
  return { ...bereinigen(roh), mikrofonId: aktuell.mikrofonId };
}
