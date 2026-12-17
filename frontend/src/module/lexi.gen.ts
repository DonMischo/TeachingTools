// Erzeugt von scripts/module-index.mjs — nicht von Hand ändern.
/** Lexis Rundgänge je Sim (lexi.json), erst beim Öffnen von Lexi geladen. */
export const LEXI_LADEN: Record<string, () => Promise<{ default: unknown }>> = {
  "bildformate": () => import("./bildformate/lexi.json"),
  "brueche": () => import("./brueche/lexi.json"),
  "kreis": () => import("./kreis/lexi.json"),
  "uhrzeit": () => import("./uhrzeit/lexi.json"),
};
