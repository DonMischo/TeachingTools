/** Rohbilder »Vulkane«: nur die 3D-Bühne, ohne den Streifen mit Commons-Fotos. Aufruf: siehe kamera.mjs */
import { aufnehmen } from "./kamera.mjs";

const knopf = (p, name) => p.getByRole("button", { name }).first();

/** Typ wählen, Bühne auf das Seitenverhältnis bringen, `mal` × 10 Ausbrüche rechnen, Schilder aus */
const wachsen = async (seite, typ, format, mal) => {
  const p = await seite("/simulationen/vulkan?guete=2", {
    warte: ".bb-knoepfe",
    css: `.bb-rahmen{aspect-ratio:${format}!important;max-height:none!important;border:0!important;border-radius:0!important}.bb-schild,.bb-knoepfe{display:none!important}`,
  });
  await knopf(p, typ).click();
  for (let i = 0; i < mal; i++) {
    await knopf(p, "⏩ 10 Ausbrüche").click();
    await p.waitForTimeout(500);
    await p.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.includes("10 Ausbrüche")); return b && !b.disabled; }, null, { timeout: 50000 });
  }
  const schilder = p.locator("button.chip", { hasText: "Beschriften" });
  if ((await schilder.getAttribute("class")).includes("chip-on")) await schilder.click();
  return p;
};

/** Reihe während eines Ausbruchs, das beste Bild kommt in vulkan.json */
const ausbruch = zeit => async ({ seite, schuss }) => {
  const p = await wachsen(seite, "Schichtvulkan", "4 / 5", 3);
  await knopf(p, zeit).click();
  await knopf(p, "💥 Ein Ausbruch").click();
  for (let i = 0; i < 8; i++) { await p.waitForTimeout(700); await schuss(p.locator(".bb-rahmen"), `ausbruch-${zeit}-${i}`); }
};
/** Ruhender Vulkan; 12 s, bis die Aschewolke abgezogen ist */
const ruhe = (typ, format, mal, name) => async ({ seite, schuss }) => {
  const p = await wachsen(seite, typ, format, mal);
  await p.waitForTimeout(12000);
  await schuss(p.locator(".bb-rahmen"), name);
  console.log(name, (await p.locator("aside").first().innerText()).replace(/\n/g, " | ").slice(120, 700));
};

await aufnehmen("vulkan", {
  Nacht: ausbruch("Nacht"),
  Abend: ausbruch("Abend"),
  schild: ruhe("Schildvulkan", "2.35 / 1", 3, "vergleich-schild"),
  schicht: ruhe("Schichtvulkan", "2.35 / 1", 3, "vergleich-schicht"),
  innen: ruhe("Schichtvulkan", "1 / 0.82", 3, "innen"),
  hotspot: ruhe("Hotspot", "1 / 0.82", 2, "hotspot"),
});
