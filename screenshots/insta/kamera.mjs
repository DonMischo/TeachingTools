/**
 * Rohbilder für Instagram-Folien. Jedes Werkzeug hat ein eigenes Rezept insta/<slug>.mjs:
 *
 *   await aufnehmen("vulkan", { innen: async ({ seite, schuss }) => { … } });
 *
 * Usage: TEACHER_USERNAME=… TEACHER_PASSWORD=… node insta/<slug>.mjs [szene …]
 * Es gibt nur Aufnahmen einzelner Elemente, nie der ganzen Seite: Kopf, Seitenleiste
 * und Sitzungen können echte Namen und das Schullogo zeigen.
 */
import { chromium } from "playwright";
import path from "path";
import { fileURLToPath } from "url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL ?? "http://localhost:1339";
const GLEICHZEITIG = 5;

export async function aufnehmen(slug, szenen) {
  if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("Nur gegen das lokale TT");
  const { TEACHER_USERNAME: username, TEACHER_PASSWORD: password } = process.env;
  if (!username || !password) throw new Error("TEACHER_USERNAME und TEACHER_PASSWORD fehlen");
  const namen = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(szenen);
  const fremd = namen.filter(n => !szenen[n]);
  if (fremd.length) throw new Error(`Unbekannte Szene: ${fremd.join(", ")}. Es gibt: ${Object.keys(szenen).join(", ")}`);

  const browser = await chromium.launch({ headless: true, channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 1500 }, deviceScaleFactor: 1.6 });
    await ctx.addInitScript(() => localStorage.setItem("hp_color_theme", "default")); // dunkles Standard-Theme wie die Folien
    const login = await ctx.request.post(`${BASE}/api/auth/login`, { data: { username, password } });
    if (!login.ok()) throw new Error(`Login ${login.status()}`);

    /** Seite öffnen, auf `warte` (Selektor) warten, Hilfefenster und Lexi ausblenden */
    const seite = async (pfad, { warte, css = "" }) => {
      const page = await ctx.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(BASE + pfad);
      await page.locator(warte).first().waitFor({ timeout: 45000 });
      await page.addStyleTag({ content: `.fixed{display:none!important}${css}` });
      return page;
    };
    const schuss = async (element, name) => {
      await element.screenshot({ path: path.join(HIER, "..", "out", "insta", slug, "roh", `${name}.png`) });
      console.log(name);
    };

    const offen = [...namen], fehler = [];
    await Promise.all(Array.from({ length: GLEICHZEITIG }, async () => {
      for (let n; (n = offen.shift());) {
        try { await szenen[n]({ seite, schuss }); }
        catch (e) { fehler.push(n); console.error(`FEHLER ${n}: ${e.message.split("\n")[0]}`); }
      }
    }));
    if (fehler.length) process.exitCode = 1;
  } finally { await browser.close(); }
}
