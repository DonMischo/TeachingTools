/** Die Bedienoberfläche rund um das Mikroskop, für die Sim und für »Baumleben«. */
import { mount, type Griff } from "./index";
import { engpass, gasstrom, GRENZEN, lageText, STANDARD, STAERKE_MAX, symbolWert, type Haushalt, type Umwelt } from "./modell";
import { F, FARBEN } from "./palette";
import { TEILE, type Teil } from "./teile";
import { laenge, massstab, stationBei, stelleFuer, STATIONEN, B_MAX, B_MIN, type StationId } from "./zoom";

export type Meldung = { art: "station"; id: StationId } | { art: "schnitt" } | { art: "teil"; id: string };
export type BlattZiel = "Pigmente und Licht" | "Lichtreaktion" | "Calvin-Zyklus" | "Einflussfaktoren";
export interface Anschluss { start?: StationId; melde?(e: Meldung): void; blatt?(ziel: BlattZiel): void }

/** Nur für die laufende Seite: Wer einmal geschnitten hat, muss es nicht wieder tun. */
let schonGeschnitten = false;

/* Die Leiter reicht von 20 m bis 100 nm. */
const OBEN = 20, UNTEN = 1e-7;
const lage = (b: number) => Math.log(OBEN / b) / Math.log(OBEN / UNTEN);
const breiteAn = (p: number) => OBEN * Math.pow(UNTEN / OBEN, p);
const MARKEN: [number, string][] = [[1, "m"], [1e-2, "cm"], [1e-3, "mm"], [1e-6, "µm"], [1e-7, "100 nm"]];
const KNOEPFE = STATIONEN.filter(s => s.knopf);

const BLAETTER: [BlattZiel, string][] = [
  ["Pigmente und Licht", "🍃"], ["Lichtreaktion", "⚡"], ["Calvin-Zyklus", "🔁"], ["Einflussfaktoren", "📈"],
];

const REGLER: { k: keyof Umwelt; name: string; einheit: string }[] = [
  { k: "licht", name: "☀️ Licht", einheit: "µmol/m²s" },
  { k: "co2", name: "CO₂", einheit: "ppm" },
  { k: "temp", name: "🌡️ Temperatur", einheit: "°C" },
];
const lichtWort = (v: number) => v === 0 ? "Nacht" : v < 80 ? "Dämmerung" : v < 600 ? "bewölkt" : "volle Sonne";

const c = (n: number) => FARBEN[n];
const kugel = (x: number, y: number, r: number, farbe: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c(farbe)}" stroke="${c(F.nacht)}"/>`;
const zeichen = (inhalt: string) => `<svg viewBox="0 0 24 16" width="30" height="20" aria-hidden="true">${inhalt}</svg>`;
const ZEICHEN: [string, string][] = [
  ["Kohlenstoffdioxid (CO₂)", zeichen(kugel(5, 8, 4, F.sauer) + kugel(19, 8, 4, F.sauer) + kugel(12, 8, 4.5, F.kohle1))],
  ["Sauerstoff (O₂)", zeichen(kugel(8.5, 8, 4.5, F.sauer) + kugel(15.5, 8, 4.5, F.sauer))],
  ["Wasser (H₂O)", zeichen(`<path d="M12 1C16 7 17 9 17 11a5 5 0 0 1-10 0C7 9 8 7 12 1z" fill="${c(F.wasser1)}" stroke="${c(F.nacht)}"/>`)],
  ["Zucker", zeichen(`<path d="M12 1l6 3.5v7L12 15l-6-3.5v-7z" fill="${c(F.zucker2)}" stroke="${c(F.nacht)}"/>`)],
  ["Licht", zeichen(`<path d="M3 11q3-9 6-3t6 0t6-3" fill="none" stroke="${c(F.licht)}" stroke-width="3" stroke-dasharray="7 2"/>`)],
];

function anzahlWorte(n: number): string {
  const [teiler, wort] = n >= 1e12 ? [1e12, "Billionen"] : [1e9, "Milliarden"];
  return `${Number((n / teiler).toPrecision(1)).toLocaleString("de-DE")} ${wort}`;
}

const PLATTE = "background:rgba(8,18,26,.66);color:#fff8d0;border-radius:8px";
const CSS = `
.mk.mk { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; color:var(--text); min-width:0; text-align:left }
.mk.mk * { box-sizing:border-box; margin:0 }
.mk.mk [hidden] { display:none }
.mk.mk button { font:inherit; color:inherit; cursor:pointer; background:var(--surface); border:1px solid var(--border); border-radius:8px; padding:4px 10px; min-height:32px; line-height:1.2 }
.mk.mk button:hover { background:var(--surface-hover) }
.mk.mk button:disabled { opacity:.4; cursor:default }
.mk.mk button[aria-pressed="true"], .mk.mk button[aria-current="true"] { background:var(--accent); color:var(--accent-text); border-color:var(--accent) }
.mk.mk :focus-visible { outline:2px solid var(--border-selected); outline-offset:2px }
.mk.mk input[type=range] { width:100%; accent-color:var(--accent); min-height:24px; padding:0 }
.mk.mk .mk-links { display:grid; gap:8px; min-width:0; align-content:start }
.mk.mk .mk-wrap { display:grid; grid-template-columns:minmax(0,1fr) 144px; gap:8px; min-width:0 }
.mk.mk .mk-buehne { position:relative; aspect-ratio:16/9; border:1px solid var(--border); border-radius:12px; overflow:hidden; background:var(--bg) }
.mk.mk canvas { position:absolute; inset:0; width:100%; height:100%; max-width:none; display:block; cursor:crosshair }
.mk.mk .mk-platte { position:absolute; left:8px; top:8px; padding:4px 10px; font-size:13px; pointer-events:none; ${PLATTE} }
.mk.mk .mk-platte b { display:block; font-size:16px }
.mk.mk .mk-mass { position:absolute; left:8px; bottom:8px; padding:4px 8px; font-size:12px; text-align:center; pointer-events:none; ${PLATTE} }
.mk.mk .mk-mass i { display:block; height:6px; border:2px solid; border-top:0 }
.mk.mk .mk-zoom { position:absolute; right:8px; bottom:8px; display:flex; gap:6px }
.mk.mk .mk-zoom button { width:44px; height:44px; font-size:24px; border:0; ${PLATTE} }
.mk.mk .mk-hinweis { position:absolute; left:50%; bottom:8px; transform:translateX(-50%); width:max-content; max-width:60%; padding:6px 12px; font-size:14px; text-align:center; display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:center; ${PLATTE} }
.mk.mk .mk-hinweis button { background:var(--accent); color:var(--accent-text); border:0; font-weight:700; min-height:44px }
.mk.mk .mk-ruettel { animation:mk-ruettel .4s }
@keyframes mk-ruettel { 20%,60% { margin-left:-10px } 40%,80% { margin-left:10px } }
.mk.mk .mk-schild { position:absolute; transform:translate(-50%,-130%); padding:3px 8px; font-size:13px; font-weight:700; white-space:nowrap; pointer-events:none; ${PLATTE} }
.mk.mk .mk-leiter { position:relative; min-width:0; background:var(--surface); border:1px solid var(--border); border-radius:12px }
.mk.mk .mk-skala { position:absolute; top:12px; bottom:12px; left:4px; width:136px }
.mk.mk .mk-skala input { position:absolute; left:34px; top:0; width:22px; height:100%; min-height:0; writing-mode:vertical-lr; direction:ltr; margin:0 }
.mk.mk .mk-marke { position:absolute; left:0; top:calc(var(--p) * 100%); transform:translateY(-50%); font-size:10px; width:32px; text-align:right; white-space:nowrap }
.mk.mk .mk-grenze { position:absolute; left:36px; width:18px; bottom:0; height:calc((1 - var(--p)) * 100%); background:repeating-linear-gradient(45deg,var(--text) 0 2px,transparent 2px 5px); opacity:.6; pointer-events:none }
.mk.mk .mk-leiter small { display:none }
.mk.mk .mk-stationen button { position:absolute; left:60px; width:74px; min-height:24px; height:24px; padding:0 2px; font-size:11px; transform:translateY(-50%); white-space:nowrap }
.mk.mk .mk-stationen button[aria-current="true"] { background:var(--accent); color:var(--accent-text) }
.mk.mk .mk-blaetter, .mk.mk .mk-chips { display:flex; flex-wrap:wrap; gap:6px; align-items:center }
.mk.mk .mk-seite { display:grid; gap:10px; align-content:start; min-width:0 }
.mk.mk .mk-karte { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:12px; display:grid; gap:8px; min-width:0 }
.mk.mk h3 { font-size:15px; font-weight:800 }
.mk.mk .mk-regler { display:grid; gap:2px; font-size:14px }
.mk.mk .mk-regler span { display:flex; justify-content:space-between; gap:8px }
.mk.mk .mk-leise { color:var(--text-muted); font-size:13px }
.mk.mk .mk-waage { position:relative; height:10px; border-radius:5px; background:linear-gradient(90deg,var(--red-text),var(--border) 50%,var(--green-text)) }
.mk.mk .mk-waage i { position:absolute; top:-3px; width:6px; height:16px; margin-left:-3px; border-radius:3px; background:var(--text) }
.mk.mk .mk-paar { display:flex; justify-content:space-between; gap:8px }
.mk.mk .mk-meter { height:8px; border-radius:4px; background:var(--border); overflow:hidden }
.mk.mk .mk-meter i { display:block; height:100%; background:var(--green-text) }
.mk.mk .mk-punkte { display:flex; gap:4px }
.mk.mk .mk-punkte i { width:12px; height:12px; border-radius:50%; border:1px solid var(--text-muted) }
.mk.mk .mk-punkte i.an { background:var(--accent); border-color:var(--accent) }
.mk.mk summary { cursor:pointer; font-weight:700; min-height:28px }
.mk.mk li { display:flex; gap:8px; align-items:center; list-style:none }
.mk.mk ul { padding:0 }
@media (min-width:1100px) { .mk.mk { grid-template-columns:minmax(0,5fr) minmax(0,2fr); align-items:start } }
@media (pointer:coarse) {
  .mk.mk button { min-height:44px }
  .mk.mk input[type=range], .mk.mk summary { min-height:44px }
  .mk.mk .mk-stationen button { height:44px; min-height:44px }
}
@media (max-width:639px) {
  .mk.mk .mk-buehne { aspect-ratio:4/3 }
  .mk.mk .mk-hinweis { bottom:60px; max-width:92%; font-size:13px }
  .mk.mk .mk-hinweis.mk-klinge { left:auto; right:8px; bottom:8px; transform:none; max-width:70%; padding:4px 8px 8px }
  .mk.mk .mk-zoom { top:8px; bottom:auto }
  .mk.mk .mk-wrap { grid-template-columns:minmax(0,1fr) }
  .mk.mk .mk-leiter { padding:8px }
  .mk.mk .mk-skala { position:relative; inset:auto; width:auto; height:60px }
  .mk.mk .mk-skala input { left:0; top:14px; width:100%; height:44px; writing-mode:horizontal-tb }
  .mk.mk .mk-marke { top:0; left:calc(var(--p) * 100%); transform:translateX(-50%); width:auto }
  .mk.mk .mk-marke:last-of-type { display:none }
  .mk.mk .mk-grenze { left:auto; right:0; top:30px; bottom:auto; height:12px; width:calc((1 - var(--p)) * 100%) }
  .mk.mk .mk-leiter small { display:block; font-size:11px; text-align:right }
  .mk.mk .mk-stationen { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px }
  .mk.mk .mk-stationen button { position:static; transform:none; width:auto; height:44px; font-size:13px }
}
@media (prefers-reduced-motion:reduce) { .mk.mk * { animation:none } }
`;

const HTML = `
<div class="mk-links">
  <div class="mk-wrap">
    <div class="mk-buehne">
      <canvas tabindex="0" role="img" aria-label="Mikroskopbild. Plus und Minus zoomen, Bild auf und ab wechseln die Station, Eingabetaste schneidet."></canvas>
      <div class="mk-platte" aria-live="polite"><b></b><span></span></div>
      <div class="mk-mass"><span></span><i></i></div>
      <div class="mk-schild" hidden></div>
      <div class="mk-hinweis" hidden><span></span><button type="button">🪒 Für mich schneiden</button></div>
      <div class="mk-zoom"><button type="button" aria-label="Herauszoomen">−</button><button type="button" aria-label="Hineinzoomen">+</button></div>
    </div>
    <div class="mk-leiter">
      <div class="mk-skala">
        ${MARKEN.map(([b, t]) => `<span class="mk-marke" style="--p:${lage(b)}">${t}</span>`).join("")}
        <div class="mk-grenze" style="--p:${lage(2e-7)}" title="Grenze des Lichtmikroskops: 200 nm"></div>
        <input type="range" min="0" max="1000" step="1" aria-label="Zoom">
      </div>
      <small>Schraffiert: Grenze des Lichtmikroskops, 200 nm</small>
      <div class="mk-stationen">${KNOEPFE.map(s => `<button type="button" data-station="${s.id}">${s.name}</button>`).join("")}</div>
    </div>
  </div>
  <div class="mk-karte">
    <h3>Was ist zu sehen?</h3>
    <div class="mk-chips"></div>
    <div class="mk-text" aria-live="polite"></div>
  </div>
  <div class="mk-blaetter" hidden><span class="mk-leise">Weiter im Blatt:</span>${BLAETTER.map(([z, i]) => `<button type="button" data-blatt="${z}">${i} ${z}</button>`).join("")}</div>
</div>
<div class="mk-seite">
  <div class="mk-karte">
    ${REGLER.map(r => `<label class="mk-regler"><span>${r.name}<output data-aus="${r.k}"></output></span><input type="range" data-regler="${r.k}" aria-label="${r.name.replace(/^\W+ /u, "")}" min="${GRENZEN[r.k].min}" max="${GRENZEN[r.k].max}" step="${GRENZEN[r.k].step}" value="${STANDARD[r.k]}"></label>`).join("")}
    <p class="mk-lage"></p>
    <div class="mk-paar mk-leise"><span>◂ Atmung</span><span>Fotosynthese ▸</span></div>
    <div class="mk-waage"><i></i></div>
    <p>Es fehlt vor allem: <b class="mk-fehlt"></b></p>
  </div>
  <div class="mk-karte">
    <h3>Bilanz</h3>
    <div class="mk-paar"><span>CO₂ <b class="mk-co2"></b></span><span class="mk-leise mk-co2n"></span></div>
    <div class="mk-paar"><span>O₂ <b class="mk-o2"></b></span><span class="mk-leise mk-o2n"></span></div>
    <div class="mk-paar"><span>Zucker gebaut</span><b class="mk-zucker"></b></div>
    <div class="mk-paar"><span>Stärke im Blatt</span><b class="mk-staerke"></b></div>
    <div class="mk-meter"><i></i></div>
    <p>6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂</p>
    <div class="mk-paar mk-leise"><span>Bausteine für den nächsten Zucker</span><span class="mk-punkte">${"<i></i>".repeat(6)}</span></div>
  </div>
  <p class="mk-leise mk-elektronen" hidden>So fein zeigt es nur ein Elektronenmikroskop. Dort sind die Bilder schwarz-weiß; die Farben hier sind gewählt.</p>
  <details class="mk-karte">
    <summary>Legende: die Zeichen im Bild</summary>
    <ul>${ZEICHEN.map(([name, svg]) => `<li>${svg}<span>${name}</span></li>`).join("")}</ul>
    <p class="mk-leise">Moleküle sind viel zu groß gezeichnet. Ein Zeichen steht für etwa ${anzahlWorte(symbolWert(250e-6 ** 2))} Moleküle (bei einem Blattstück von 250 × 250 µm).</p>
    <p class="mk-leise">Zeitraffer: 1 Sekunde hier sind 10 Minuten im Blatt.</p>
  </details>
</div>`;

export function baueMikroskop(wurzel: HTMLElement, o: Anschluss = {}): () => void {
  const stil = document.createElement("style");
  stil.textContent = CSS;
  const box = document.createElement("div");
  box.className = "mk";
  box.innerHTML = HTML;
  wurzel.append(stil, box);

  const $ = <T extends HTMLElement = HTMLElement>(s: string) => box.querySelector<T>(s)!;
  const $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...box.querySelectorAll<T>(s)];
  const text = (s: string, t: string | number) => { const el = $(s); if (el.textContent !== String(t)) el.textContent = String(t); };
  const canvas = $<HTMLCanvasElement>("canvas");
  const schieber = $<HTMLInputElement>(".mk-skala input");
  const hinweis = $(".mk-hinweis"), schild = $(".mk-schild");
  const u: Umwelt = { ...STANDARD };
  let griff: Griff | null = null;
  let z = 0, anfang: number | null = null, bewegt = false, b = B_MAX;
  let station: StationId | null = null, ebene = "", gewaehlt: Teil | null = null;
  let geschnitten = schonGeschnitten;

  function zeigeTeil() {
    $$(".mk-chips button").forEach(k => k.setAttribute("aria-pressed", String(k.dataset.teil === gewaehlt?.id)));
    const feld = $(".mk-text");
    feld.textContent = "";
    if (!gewaehlt) return;
    const name = document.createElement("h3"), satz = document.createElement("p");
    name.textContent = gewaehlt.name;
    satz.textContent = gewaehlt.einfach ?? gewaehlt.text;
    feld.append(name, satz);
  }

  function zeigeTeile() {
    const chips = $(".mk-chips");
    chips.textContent = "";
    const teile = TEILE.filter(t => t.ebene === ebene);
    if (!teile.length) chips.textContent = "Hier gibt es noch nichts anzuklicken. Zoome weiter hinein.";
    for (const t of teile) {
      const k = document.createElement("button");
      k.type = "button";
      k.dataset.teil = t.id;
      k.textContent = t.name;
      k.setAttribute("aria-pressed", "false");
      k.onclick = () => griff?.waehle(gewaehlt?.id === t.id ? null : t.id);
      chips.append(k);
    }
  }

  function zeigeHinweis() {
    const anKlinge = !geschnitten && b <= .1;
    const start = !geschnitten && !bewegt && !anKlinge;
    hinweis.hidden = !anKlinge && !start;
    text(".mk-hinweis span", anKlinge ? "Zieh die Rasierklinge über das Blatt" : "Zoome in das Blatt: Mausrad, zwei Finger oder +");
    // auf dem Handy in die Ecke, sonst liegt der Hinweis auf Klinge und Schnittlinie
    hinweis.classList.toggle("mk-klinge", anKlinge);
    $(".mk-hinweis button").hidden = !anKlinge;
  }

  function breitenText() {
    // Maßstab am Nennbild 16:9; schmalere Bühnen schneiden nur die Seiten ab
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 360;
    const m = massstab(b, Math.max(w, h * 16 / 9), Math.min(120, w / 4));
    text(".mk-mass span", m.text);
    $(".mk-mass i").style.width = `${m.px}px`;
  }

  function sicht(s: { z: number; sicht: { b: number } }) {
    z = s.z;
    anfang ??= z;
    if (Math.abs(z - anfang) > .005) bewegt = true;
    b = s.sicht.b;
    const naechste = stationBei(b);
    const imSchnitt = geschnitten && b < .03 && b > 7e-4;
    const id: StationId = imSchnitt ? "schnitt" : naechste.id;
    text(".mk-platte b", imSchnitt ? "Schnitt" : naechste.name);
    text(".mk-platte span", `Bildbreite ${laenge(b)}`);
    breitenText();
    schieber.value = String(Math.round(lage(b) * 1000));
    schieber.setAttribute("aria-valuetext", `Bildbreite ${laenge(b)}`);
    $$(".mk-stationen button").forEach(k => k.setAttribute("aria-current", String(k.dataset.station === naechste.id)));
    // ab hier sind Grana zu sehen, die ein Lichtmikroskop nicht mehr trennt
    $(".mk-elektronen").hidden = b >= 25e-6;
    zeigeHinweis();
    if (id !== station) {
      station = id;
      o.melde?.({ art: "station", id });
    }
    const neu = b > 6e-3 ? "" : b > 7e-4 ? "schnitt" : naechste.id;
    if (neu !== ebene || !$(".mk-chips").hasChildNodes()) {
      ebene = neu;
      if (gewaehlt && gewaehlt.ebene !== ebene) griff?.waehle(null);
      zeigeTeile();
      zeigeTeil();
    }
  }

  function haushalt(h: Haushalt) {
    const r = gasstrom(u);
    const wohin = (positiv: string, negativ: string) => Math.abs(r) < .3 ? "⇄ kaum" : r > 0 ? positiv : negativ;
    const summe = (n: number) => n === 0 ? "Bilanz bisher: 0" : `insgesamt ${Math.abs(n)} ${n > 0 ? "hinein" : "hinaus"}`;
    text(".mk-co2", wohin("➜ hinein", "⬅ hinaus"));
    text(".mk-o2", wohin("⬅ hinaus", "➜ hinein"));
    text(".mk-co2n", summe(h.netto.co2));
    text(".mk-o2n", summe(h.netto.o2));
    text(".mk-zucker", h.gebaut);
    text(".mk-staerke", `${h.staerke} von ${STAERKE_MAX}`);
    $(".mk-meter i").style.width = `${h.staerke / STAERKE_MAX * 100}%`;
    $$(".mk-punkte i").forEach((p, i) => p.classList.toggle("an", i < h.baustein));
  }

  function umwelt() {
    for (const r of REGLER) text(`[data-aus="${r.k}"]`, r.k === "licht" ? `${u.licht} ${r.einheit} · ${lichtWort(u.licht)}` : `${u[r.k]} ${r.einheit}`);
    text(".mk-lage", lageText(u));
    $(".mk-waage i").style.left = `${50 + Math.max(-1, Math.min(1, gasstrom(u) / 12)) * 50}%`;
    text(".mk-fehlt", { licht: "Licht", co2: "CO₂", temp: "Wärme (die passende Temperatur)" }[engpass(u)]);
  }

  /** Die Knöpfe stehen an ihrer Stelle der Leiter, aber nie übereinander. */
  function ordne() {
    const knoepfe = $$(".mk-stationen button");
    const skala = $(".mk-skala"), hoch = skala.clientHeight, abstand = knoepfe[0].offsetHeight + 2;
    const y = KNOEPFE.map(s => lage(s.b) * hoch);
    y.forEach((v, i) => { y[i] = Math.max(v, i ? y[i - 1] + abstand : abstand / 2); });
    for (let i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], i < y.length - 1 ? y[i + 1] - abstand : hoch - abstand / 2);
    const schmal = getComputedStyle(knoepfe[0]).position === "static";
    knoepfe.forEach((k, i) => { k.style.top = schmal ? "" : `${y[i] + skala.offsetTop}px`; });
  }

  $(".mk-blaetter").hidden = !o.blatt;
  $$("[data-blatt]").forEach(k => { k.onclick = () => o.blatt?.(k.dataset.blatt as BlattZiel); });
  const [raus, rein] = $$(".mk-zoom button");
  // ein Schritt ist etwa die halbe oder doppelte Bildbreite
  const stufe = Math.log(2) / Math.log(B_MAX / B_MIN);
  raus.onclick = () => griff?.setzeZ(z - stufe);
  rein.onclick = () => griff?.setzeZ(z + stufe);
  $(".mk-hinweis button").onclick = () => griff?.schneide();
  schieber.oninput = () => griff?.setzeZ(stelleFuer(breiteAn(Number(schieber.value) / 1000)));
  $$("[data-station]").forEach(k => { k.onclick = () => griff?.fahreZu(k.dataset.station as StationId); });
  $$<HTMLInputElement>("[data-regler]").forEach(r => {
    r.oninput = () => {
      u[r.dataset.regler as keyof Umwelt] = Number(r.value);
      griff?.setzeUmwelt({ ...u });
      umwelt();
    };
  });
  umwelt();

  const aus = mount(canvas, {
    umwelt: { ...u },
    geschnitten: schonGeschnitten,
    start: o.start,
    bereit: g => { griff = g; },
    aufSicht: sicht,
    aufHaushalt: haushalt,
    aufTeil(t, ort) {
      const anders = t?.id !== gewaehlt?.id;
      gewaehlt = t;
      schild.hidden = !t || !ort;
      if (t && ort) {
        schild.textContent = t.name;
        const halb = schild.offsetWidth / 2;
        schild.style.left = `${Math.max(halb, Math.min(canvas.clientWidth - halb, ort.x))}px`;
        schild.style.top = `${Math.max(32, ort.y)}px`;
      }
      if (anders) {
        zeigeTeil();
        if (t) o.melde?.({ art: "teil", id: t.id });
      }
    },
    aufSchnitt() {
      const neu = !geschnitten;
      geschnitten = schonGeschnitten = true;
      zeigeHinweis();
      if (neu) o.melde?.({ art: "schnitt" });
    },
    aufOhneFotos() {
      geschnitten = true;
      $$<HTMLButtonElement>('[data-station="baum"], [data-station="zweig"]').forEach(k => { k.disabled = true; });
    },
    aufSperre() {
      hinweis.classList.remove("mk-ruettel");
      void hinweis.offsetWidth;
      hinweis.classList.add("mk-ruettel");
    },
  });
  const groesse = () => { ordne(); breitenText(); };
  const beobachter = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(groesse);
  beobachter?.observe(box);
  groesse();

  return () => {
    beobachter?.disconnect();
    aus();
    stil.remove();
    box.remove();
  };
}
