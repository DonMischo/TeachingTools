/**
 * Baut aus insta/<slug>.json und den Rohbildern einen Entwurf: Folien (JPEG, 1080 × 1350),
 * beschreibung.md und einen Eintrag in log.json. Veröffentlicht nichts.
 * Usage: node insta/render.mjs <slug>
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { liesLog, schreibLog, heute } from "./log.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const slug = process.argv[2];
const post = JSON.parse(readFileSync(path.join(HIER, `${slug}.json`), "utf8"));
const { folien } = post;
const ZIEL = path.join(HIER, "..", "out", "insta", slug);
const bild = n => `data:image/png;base64,${readFileSync(path.join(ZIEL, "roh", n)).toString("base64")}`;

// Grenzen: Instagram erlaubt 2200 Zeichen; bei Hashtags nennen Quellen 5 oder 30, also höchstens 5.
const maengel = [];
const text = `${post.beschreibung}\n\n${post.hashtags.map(h => `#${h}`).join(" ")}`;
if (folien.length < 2 || folien.length > 5) maengel.push(`${folien.length} Folien, erlaubt sind 2 bis 5`);
if (text.length > 2200) maengel.push(`Beschreibung hat ${text.length} Zeichen, erlaubt sind 2200`);
if (post.hashtags.length > 5) maengel.push(`${post.hashtags.length} Hashtags, erlaubt sind 5`);
if (!post.nachweis) maengel.push("nachweis fehlt");
folien.forEach((f, i) => { if (!f.alt) maengel.push(`Folie ${i + 1}: alt fehlt`); });

const CSS = `
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;position:relative;overflow:hidden;background:#1a1a1a;color:#f5f5f5;font-family:"Segoe UI",system-ui,sans-serif}
h1{font-weight:900;letter-spacing:-.02em;line-height:1.06;font-size:78px;text-wrap:balance}
p{font-size:39px;line-height:1.35;text-wrap:pretty}
.voll{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tt{position:absolute;right:64px;bottom:50px;display:flex;align-items:center;gap:14px;font-size:28px;font-weight:700}
.tt b{background:#ffeb3b;color:#111;font-weight:900;padding:3px 12px;border-radius:8px}
.fuss{position:absolute;left:64px;bottom:52px;max-width:610px;font-size:25px;line-height:1.3;color:#b6bcc6}
.kopf{position:absolute;left:64px;right:64px;top:64px}
.kopf p{margin-top:22px;color:#d6d9de}
.titel h1{position:absolute;left:64px;right:64px;bottom:228px;font-size:92px}
.titel p{position:absolute;left:64px;bottom:140px;color:#ffeb3b;font-weight:700}
.titel .schatten{position:absolute;inset:50% 0 0;background:linear-gradient(transparent,rgb(5 9 22/.93) 48%)}
.paar{position:absolute;left:0;right:0}
.paar img{width:1080px;display:block}
.paar .name{position:absolute;left:64px;top:22px;font-size:40px;font-weight:900;background:#ffeb3b;color:#111;padding:4px 20px;border-radius:10px}
.werte{display:grid;grid-template-columns:1fr 1.45fr 1fr;padding:12px 64px 0}
.werte b{display:block;font-size:50px;font-weight:900;line-height:1.1}
.werte span{font-size:29px;color:#d6d9de}
.buehne{position:absolute;left:0;top:400px;width:1080px;height:810px;overflow:hidden}
.buehne img,.buehne svg{position:absolute;left:0;top:0;width:1080px;height:886px;object-fit:cover;object-position:50% 0}
.marke{position:absolute;transform:translate(-50%,-50%);background:#fff;color:#111;font-size:33px;font-weight:700;padding:5px 17px;border-radius:10px;white-space:nowrap}
.schluss .voll{height:620px}
.schluss h1{position:absolute;left:64px;top:672px}
.schluss ul{position:absolute;left:64px;right:64px;top:790px;padding:0;list-style:none;font-size:39px;line-height:1.28}
.schluss li{padding:9px 0 9px 44px;position:relative}
.schluss li::before{content:"";position:absolute;left:0;top:25px;width:20px;height:20px;border-radius:5px;background:#ffeb3b}
.schluss .link{position:absolute;left:64px;bottom:128px;font-size:41px;font-weight:900;color:#ffeb3b}`;

const TT = `<div class="tt"><b>TT</b>Teaching Tools</div>`;
const fuss = f => (f.fuss ? `<div class="fuss">${f.fuss}</div>` : "");
const ARTEN = {
  titel: f => `<img class="voll" style="top:${f.versatz ?? 0}px" src="${bild(f.bild)}"><div class="schatten"></div><h1>${f.titel}</h1><p>${f.text}</p>`,
  vergleich: f => `<div class="kopf"><h1>${f.titel}</h1></div>` + f.paare.map((p, i) =>
    `<div class="paar" style="top:${176 + i * 520}px"><div style="height:372px;overflow:hidden"><img style="margin-top:${p.versatz ?? 0}px" src="${bild(p.bild)}"></div><div class="name">${p.name}</div><div class="werte">${p.werte.map(([w, n]) => `<div><b>${w}</b><span>${n}</span></div>`).join("")}</div></div>`).join("") + fuss(f),
  bild: f => `<div class="kopf"><h1>${f.titel}</h1><p>${f.text}</p></div><div class="buehne"><img src="${bild(f.bild)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${(f.marken ?? []).map(m =>
    `<line x1="${m.lx}" y1="${m.ly}" x2="${m.x}" y2="${m.y}" stroke="#fff" stroke-width="4" vector-effect="non-scaling-stroke"/>`).join("")}</svg>${(f.marken ?? []).map(m =>
    `<div class="marke" style="left:${m.lx * 10.8}px;top:${m.ly * 8.86}px">${m.text}</div>`).join("")}</div>` + fuss(f),
  schluss: f => `<img class="voll" style="object-position:50% ${f.lage ?? 30}%" src="${bild(f.bild)}"><h1>${f.titel}</h1><ul>${f.punkte.map(p => `<li>${p}</li>`).join("")}</ul><div class="link">${f.link}</div>`,
};

const browser = await chromium.launch({ headless: true, channel: "msedge" });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const [i, f] of folien.entries()) {
    await page.setContent(`<!doctype html><html lang="de"><meta charset="utf-8"><style>${CSS}</style><body class="${f.art}">${ARTEN[f.art](f)}${TT}`);
    await page.evaluate(() => Promise.all([...document.images].map(b => b.decode())));
    // Text darf weder aus der Folie laufen noch anderen Text oder die Bühne überdecken
    maengel.push(...(await page.evaluate(() => {
      const r = [...document.querySelectorAll("h1,p,li,.link,.fuss,.tt,.marke,.name,.werte span,.werte b")].map(e => [e.textContent, e.getBoundingClientRect()]);
      const b = document.querySelector(".buehne")?.getBoundingClientRect(), aus = [];
      r.forEach(([t, q], i) => {
        if (q.left < 0 || q.right > 1080 || q.top < 0 || q.bottom > 1350) aus.push(`»${t}« läuft aus dem Bild`);
        if (b && q.top < b.top && q.bottom > b.top) aus.push(`»${t}« ragt in das Bild`);
        for (const [u, p] of r.slice(i + 1)) if (q.left < p.right && p.left < q.right && q.top < p.bottom && p.top < q.bottom) aus.push(`»${t}« überdeckt »${u}«`);
      });
      return aus;
    })).map(m => `Folie ${i + 1}: ${m}`));
    await page.screenshot({ path: path.join(ZIEL, `folie-${i + 1}.jpg`), type: "jpeg", quality: 92 });
  }
} finally { await browser.close(); }

writeFileSync(path.join(ZIEL, "beschreibung.md"), `# Instagram-Beitrag »${post.titel}« (Entwurf)

## Text

${text}

## Alternativtexte

${folien.map((f, i) => `${i + 1}. ${f.alt}`).join("\n")}

## Bildnachweis

${post.nachweis}
${post.vorher?.length ? `\n## Vor dem Veröffentlichen\n\n${post.vorher.map(v => `- ${v}`).join("\n")}\n` : ""}`);

if (maengel.length) {
  console.error(`Entwurf hat Mängel, nicht im Log:\n- ${maengel.join("\n- ")}`);
  process.exitCode = 1;
} else {
  const log = liesLog();
  if (!log.some(e => e.slug === slug)) schreibLog([...log, { slug, werkzeug: post.werkzeug, titel: post.titel, status: "entwurf", entwurf: heute(), gepostet: null }]);
  console.log(`Entwurf fertig: ${path.relative(process.cwd(), ZIEL)}`);
}
