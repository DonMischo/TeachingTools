// Erzeugt von scripts/module-index.mjs — nicht von Hand ändern.
/** Lexis Rundgänge je Sim (lexi.json), erst beim Öffnen von Lexi geladen. */
export const LEXI_LADEN: Record<string, () => Promise<{ default: unknown }>> = {
  "aehnlichkeit": () => import("./aehnlichkeit/lexi.json"),
  "bildformate": () => import("./bildformate/lexi.json"),
  "brueche": () => import("./brueche/lexi.json"),
  "dreiecke": () => import("./dreiecke/lexi.json"),
  "geometrie": () => import("./geometrie/lexi.json"),
  "koerper": () => import("./koerper/lexi.json"),
  "kreis": () => import("./kreis/lexi.json"),
  "nachbarzahlen": () => import("./nachbarzahlen/lexi.json"),
  "quadratisch": () => import("./quadratisch/lexi.json"),
  "rechenregeln": () => import("./rechenregeln/lexi.json"),
  "schriftlich": () => import("./schriftlich/lexi.json"),
  "strahlensaetze": () => import("./strahlensaetze/lexi.json"),
  "trigonometrie": () => import("./trigonometrie/lexi.json"),
  "uhrzeit": () => import("./uhrzeit/lexi.json"),
  "vierecke": () => import("./vierecke/lexi.json"),
  "zahlenbereiche": () => import("./zahlenbereiche/lexi.json"),
};
