/** Rohbilder »Stromkreise«: Zeichenfläche und Wassermodell. Aufruf: siehe kamera.mjs */
import { aufnehmen } from "./kamera.mjs";

const schaltung = (beispiel, stil, format, name) => async ({ seite, schuss }) => {
  const p = await seite("/simulationen/stromkreis", {
    warte: 'canvas[aria-label="Schaltplan"]',
    css: `div:has(>canvas[aria-label="Schaltplan"]){aspect-ratio:${format};height:auto!important;min-height:0!important;border:0!important;border-radius:0!important}
          div:has(>canvas[aria-label="Schaltplan"])>:not(canvas){display:none!important}`,
  });
  await p.getByRole("button", { name: stil, exact: true }).click();
  await p.getByLabel("Beispiel laden").selectOption({ label: beispiel });
  await p.getByTitle("Ganze Schaltung zeigen").click();
  await p.locator('canvas[aria-label="Schaltplan"]').hover();
  await p.mouse.wheel(0, 60); // »alles zeigen« rechnet die Glaskolben nicht mit
  await p.waitForTimeout(2500); // Strompunkte verteilen sich, Lämpchen werden hell
  await schuss(p.locator('canvas[aria-label="Schaltplan"]'), name);
};

await aufnehmen("stromkreis", {
  titel: schaltung("Parallelschaltung", "Realistisch", "4 / 5", "titel"),
  reihe: schaltung("Reihenschaltung", "Realistisch", "2.35 / 1", "reihe"),
  parallel: schaltung("Parallelschaltung", "Realistisch", "2.35 / 1", "parallel"),
  plan: schaltung("Wechselschaltung (Treppenhaus)", "Schaltplan", "1 / 0.82", "plan"),
  wasser: async ({ seite, schuss }) => {
    const p = await seite("/simulationen/stromkreis", { warte: 'canvas[aria-label="Schaltplan"]' });
    await p.getByRole("button", { name: "Wassermodell" }).click();
    const bild = p.locator('svg[aria-label^="Wassermodell"]');
    await bild.waitFor();
    await p.waitForTimeout(3000);
    await schuss(bild.locator(".."), "wasser");
    await p.getByRole("button", { name: "Elektrik einblenden" }).click();
    await p.waitForTimeout(1500);
    await schuss(bild.locator(".."), "wasser-strom");
  },
});
