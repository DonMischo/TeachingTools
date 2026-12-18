// Erzeugt von scripts/module-index.mjs — nicht von Hand ändern.
/** Lexis Rundgänge je Sim (lexi.json), erst beim Öffnen von Lexi geladen. */
export const LEXI_LADEN: Record<string, () => Promise<{ default: unknown }>> = {
  "algo": () => import("./algo/lexi.json"),
  "bildformate": () => import("./bildformate/lexi.json"),
  "diagramme": () => import("./diagramme/lexi.json"),
  "ki": () => import("./ki/lexi.json"),
  "kikompass": () => import("./kikompass/lexi.json"),
  "markieren": () => import("./markieren/lexi.json"),
  "maus": () => import("./maus/lexi.json"),
  "medien": () => import("./medien/lexi.json"),
  "pcbau": () => import("./pcbau/lexi.json"),
  "schichten": () => import("./schichten/lexi.json"),
  "schreibwerkstatt": () => import("./schreibwerkstatt/lexi.json"),
  "spielalgo": () => import("./spielalgo/lexi.json"),
  "stellenwert": () => import("./stellenwert/lexi.json"),
  "tippen": () => import("./tippen/lexi.json"),
  "uhrzeit": () => import("./uhrzeit/lexi.json"),
};
