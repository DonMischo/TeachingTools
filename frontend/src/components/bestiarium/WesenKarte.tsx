"use client";
/**
 * Spielkarte eines Wesens. Stufen: unbekannt (Rückseite), Gerücht (Umriss + Spur), getroffen (Werte),
 * studiert (goldener Rahmen mit Glanz). Neigt sich unter der Maus, dreht sich beim ersten Aufdecken um.
 */
import { useRef, useState, type CSSProperties } from "react";
import { KLASSEN, WERTE, REGIONEN, t, type Karte, type Sprache, type Text } from "@/lib/bestiarium/daten";
import { besterWert } from "@/lib/bestiarium/duell";
import type { Stufe } from "@/lib/bestiarium/stand";
import { WesenBild } from "./WesenBild";
import NACHWEISE from "@/lib/bestiarium/nachweise.json";

export const KARTEN_CSS = `
@keyframes be-aufdecken{0%{transform:perspective(700px) rotateY(180deg) scale(.9)}60%{transform:perspective(700px) rotateY(-12deg) scale(1.04)}100%{transform:perspective(700px) rotateY(0) scale(1)}}
@keyframes be-glanz{0%{transform:translateX(-130%) rotate(20deg)}55%,100%{transform:translateX(230%) rotate(20deg)}}
@keyframes be-schweben{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes be-atmen{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes be-funkeln{0%,100%{opacity:.2;transform:scale(.6)}50%{opacity:1;transform:scale(1)}}
.be-aufdecken{animation:be-aufdecken .7s cubic-bezier(.2,.8,.3,1.2)}
.be-glanz::after{content:"";position:absolute;inset:-40% auto -40% 0;width:35%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:be-glanz var(--be-d,3.6s) ease-in-out var(--be-v,0s) infinite;pointer-events:none}
/* Leuchten: je Karte ein anderer Effekt, eigene Dauer und Startphase (negative Verzögerung), damit nichts im Gleichtakt pulsiert */
@property --be-w2{syntax:"<angle>";initial-value:0deg;inherits:false}
@keyframes be-g-puls{0%,100%{box-shadow:0 0 0 1px var(--gs),0 4px 14px -4px var(--gc)}50%{box-shadow:0 0 0 2px var(--gc),0 0 28px 5px var(--gc)}}
@keyframes be-g-flacker{0%,100%{box-shadow:0 0 0 1px var(--gs),0 0 12px 1px var(--gc)}9%{box-shadow:0 0 0 1px var(--gs),0 0 24px 4px var(--gc)}21%{box-shadow:0 0 0 1px var(--gs),0 0 9px 0 var(--gc)}37%{box-shadow:0 0 0 2px var(--gc),0 0 30px 6px var(--gc)}52%{box-shadow:0 0 0 1px var(--gs),0 0 14px 2px var(--gc)}71%{box-shadow:0 0 0 1px var(--gs),0 0 26px 5px var(--gc)}86%{box-shadow:0 0 0 1px var(--gs),0 0 10px 1px var(--gc)}}
@keyframes be-g-schimmer{0%,100%{box-shadow:0 0 0 2px var(--gc),0 0 22px 3px var(--gc)}33%{box-shadow:0 0 0 2px #f0abfc,0 0 22px 3px #f0abfc}66%{box-shadow:0 0 0 2px #67e8f9,0 0 22px 3px #67e8f9}}
@keyframes be-g-dreh{to{--be-w2:360deg}}
.be-g{--gs:color-mix(in srgb,var(--gc) 35%,transparent);isolation:isolate}
.be-g-puls{animation:be-g-puls var(--be-d,3s) ease-in-out var(--be-v,0s) infinite}
.be-g-flacker{animation:be-g-flacker var(--be-d,4s) linear var(--be-v,0s) infinite}
.be-g-schimmer{animation:be-g-schimmer calc(var(--be-d,3s) * 2) ease-in-out var(--be-v,0s) infinite}
.be-g-funken{animation:be-g-puls calc(var(--be-d,3s) * 1.3) ease-in-out var(--be-v,0s) infinite}
.be-g-kreis{box-shadow:0 0 0 1px var(--gs),0 4px 18px -4px var(--gc)}
.be-g-kreis::before{content:"";position:absolute;inset:-3px;border-radius:19px;z-index:-1;pointer-events:none;filter:blur(4px);
  background:conic-gradient(from var(--be-w2),var(--gc),transparent 28%,#ffffffcc 42%,transparent 58%,var(--gc));animation:be-g-dreh calc(var(--be-d,3s) * 2.2) linear var(--be-v,0s) infinite}
.be-g-funke{position:absolute;pointer-events:none;z-index:3;color:#fff8d0;text-shadow:0 0 6px var(--gc),0 0 12px var(--gc);animation:be-funkeln var(--fd,1.6s) ease-in-out var(--fv,0s) infinite}
/* Glanz beim Neigen: Das Licht liegt dort, wo der Zeiger ist; Regenbogenfolie läuft gegen die Neigung mit */
.be-schein,.be-folie{position:absolute;inset:0;pointer-events:none;border-radius:inherit;opacity:0;transition:opacity .25s}
.be-neigt .be-schein,.be-neigt .be-folie{opacity:1}
.be-schein{mix-blend-mode:soft-light;background:radial-gradient(circle at var(--be-mx,50%) var(--be-my,50%),rgba(255,255,255,.95) 0%,rgba(255,255,255,.35) 22%,transparent 52%)}
.be-schein::after{content:"";position:absolute;inset:0;mix-blend-mode:screen;opacity:.55;background:radial-gradient(circle at var(--be-mx,50%) var(--be-my,50%),rgba(255,255,255,.7) 0%,transparent 26%)}
.be-folie{mix-blend-mode:color-dodge;filter:saturate(1.3);opacity:0;
  background:linear-gradient(var(--be-wi,115deg),transparent 18%,rgba(255,110,200,.55) 32%,rgba(110,220,255,.6) 43%,rgba(255,240,130,.55) 54%,rgba(140,255,170,.55) 65%,transparent 80%);
  background-size:240% 240%;background-position:var(--be-bx,50%) var(--be-by,50%)}
.be-neigt .be-folie{opacity:var(--be-fo,.32)}
.be-schweben{animation:be-schweben 3s ease-in-out infinite}
.be-schweben:has(canvas[data-bewegt]){animation:none}   /* steht auf eigenen Füßen */
.be-atmen{animation:be-atmen 2.6s ease-in-out infinite}
/* Pixelfiguren (public/bestiarium/pixel): scharfe Pixel, zwei Bilder Wippen wie eine Ruhefigur */
@keyframes be-wippen{0%,49%{transform:translateY(0)}50%,100%{transform:translateY(-3%)}}
.be-pixel{image-rendering:pixelated;animation:be-wippen 1.1s steps(1,end) infinite}
.be-funkeln{animation:be-funkeln 1.4s ease-in-out infinite}
.be-karte{transition:transform .15s ease-out, box-shadow .2s}
@keyframes be-dreh{to{transform:rotate(360deg)}}
@keyframes be-puls{0%,100%{opacity:.55;transform:scale(.92)}50%{opacity:1;transform:scale(1.06)}}
@keyframes be-flackern{0%,100%{opacity:.5}18%{opacity:.95}36%{opacity:.6}62%{opacity:1}80%{opacity:.7}}
@keyframes be-wogen{0%,100%{transform:translateY(4%) scale(1)}50%{transform:translateY(-6%) scale(1.08)}}
.be-aura{position:absolute;inset:-18%;pointer-events:none;border-radius:50%}
.be-aura-beast{background:radial-gradient(circle,#fbbf24aa 0%,#f9731655 38%,transparent 66%);animation:be-puls 2.8s ease-in-out infinite}
.be-aura-wild{background:conic-gradient(from 0deg,#86efac00,#4ade80aa,#86efac00,#22c55e88,#86efac00,#a3e63588,#86efac00);animation:be-dreh 14s linear infinite;filter:blur(5px)}
.be-aura-folk{background:radial-gradient(circle,#93c5fd99 0%,#3b82f644 42%,transparent 68%),radial-gradient(circle at 24% 30%,#fff 0 2px,transparent 3px),radial-gradient(circle at 76% 22%,#fff 0 1.5px,transparent 3px),radial-gradient(circle at 68% 74%,#fff 0 2px,transparent 3px);animation:be-flackern 3.6s ease-in-out infinite}
.be-aura-spirit{background:radial-gradient(ellipse at 50% 68%,#c4b5fdaa 0%,#8b5cf655 36%,transparent 64%);animation:be-wogen 4.2s ease-in-out infinite;filter:blur(3px)}
.be-aura-shadow{background:radial-gradient(circle,#0f172acc 0%,#33415599 34%,#7c3aed44 52%,transparent 70%);animation:be-puls 3.4s ease-in-out infinite}
.be-aura-divine{background:repeating-conic-gradient(from 0deg,#fde68acc 0 8deg,transparent 8deg 22deg);animation:be-dreh 20s linear infinite;mask-image:radial-gradient(circle,#000 22%,transparent 68%);-webkit-mask-image:radial-gradient(circle,#000 22%,transparent 68%)}
@keyframes be-dingglanz{0%,100%{box-shadow:0 0 4px 0 var(--be-ding)}50%{box-shadow:0 0 12px 3px var(--be-ding)}}
.be-ding-glanz{animation:be-dingglanz 2.2s ease-in-out infinite;border-radius:10px}
@keyframes be-stein{0%,100%{box-shadow:0 0 10px 3px rgba(104,192,255,.55)}50%{box-shadow:0 0 18px 8px rgba(104,192,255,.85)}}
.be-stein{display:block;width:26px;height:14px;border-radius:50%;margin-bottom:6px}
.be-stein-an{animation:be-stein 2.4s ease-in-out infinite;background:rgba(200,240,255,.35)}
/* Der Nexus des Teleportsteins: ein stehender Wirbel zwischen den Pfeilern. Aus: dunkel und träge; berührt: hell und schnell. */
/* Große Scheibe: dreht sich um die senkrechte Achse (rotateY), mit ungleichmäßigen Tempi statt gleichmäßigem Kreisen */
/* Große Scheibe: liegt um 90° gedreht, die lange Achse ist senkrecht; sie dreht sich um diese senkrechte Achse */
@keyframes be-nexus-y{0%{transform:perspective(70px) rotateY(0deg) rotate(90deg)}22%{transform:perspective(70px) rotateY(96deg) rotate(90deg)}48%{transform:perspective(70px) rotateY(150deg) rotate(90deg)}71%{transform:perspective(70px) rotateY(232deg) rotate(90deg)}100%{transform:perspective(70px) rotateY(360deg) rotate(90deg)}}
/* Wirbelbänder: schräge Streifen steigen langsam an der Scheibe hoch, im Gegenlauf zu einander */
@keyframes be-nexus-hose{0%{background-position:0 0}100%{background-position:0 -40px}}
@keyframes be-nexus-hose2{0%{background-position:0 0}100%{background-position:0 40px}}
/* Kleine Scheibe: Achse auf der Linie y = 2x (63°), die Achse schwingt zwischen y = 2x und y = −2x und dreht dabei */
@keyframes be-nexus-welle{0%{transform:perspective(70px) rotate(63deg) rotateX(0deg) rotate(-63deg)}31%{transform:perspective(70px) rotate(-63deg) rotateX(140deg) rotate(63deg)}58%{transform:perspective(70px) rotate(-18deg) rotateX(215deg) rotate(18deg)}79%{transform:perspective(70px) rotate(58deg) rotateX(300deg) rotate(-58deg)}100%{transform:perspective(70px) rotate(63deg) rotateX(360deg) rotate(-63deg)}}
/* Dritte Schicht, Gegenlauf auf der Linie y = −2x */
@keyframes be-nexus-gegenwelle{0%{transform:perspective(70px) rotate(-63deg) rotateX(0deg) rotate(63deg)}40%{transform:perspective(70px) rotate(-30deg) rotateX(-170deg) rotate(30deg)}73%{transform:perspective(70px) rotate(-70deg) rotateX(-250deg) rotate(70deg)}100%{transform:perspective(70px) rotate(-63deg) rotateX(-360deg) rotate(63deg)}}
@keyframes be-nexus-puls{0%,100%{opacity:.8;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
@keyframes be-nexus-funke{0%{transform:translate(0,6px) scale(.4);opacity:0}30%{opacity:1}100%{transform:translate(var(--dx),-14px) scale(.1);opacity:0}}
.be-nexus{position:relative;display:block;width:50px;height:20px;margin-bottom:50px;pointer-events:none;
  filter:drop-shadow(0 0 5px rgba(104,192,255,.6));animation:be-nexus-puls 3.2s ease-in-out infinite}
.be-nexus>i{position:absolute;inset:0;border-radius:50%;-webkit-mask-image:radial-gradient(ellipse at center,transparent 10%,#000 26%,#000 68%,transparent 80%);mask-image:radial-gradient(ellipse at center,transparent 10%,#000 26%,#000 68%,transparent 80%)}
.be-nexus>i:nth-child(1){background:conic-gradient(from 0deg,transparent 0,#68c0ff 14%,#e8f8ff 22%,transparent 36%,#8a6cff 56%,transparent 72%,#68c0ff 90%,transparent 100%);animation:be-nexus-y 5.3s cubic-bezier(.45,.05,.55,.95) infinite}
.be-nexus>i:nth-child(2){inset:18%;background:conic-gradient(from 90deg,transparent 0,#c8b8ff 18%,transparent 40%,#68c0ff 62%,#ffffff 70%,transparent 86%);animation:be-nexus-welle 3.7s cubic-bezier(.35,.1,.6,.9) infinite}
.be-nexus>i:nth-child(5),.be-nexus>i:nth-child(6){left:9px;right:9px;top:-34px;height:54px;-webkit-mask-image:radial-gradient(ellipse at center,transparent 38%,#000 58%,#000 74%,transparent 90%);mask-image:radial-gradient(ellipse at center,transparent 38%,#000 58%,#000 74%,transparent 90%)}
.be-nexus>i:nth-child(5){background:repeating-linear-gradient(158deg,transparent 0 5px,#bfe6ff 5px 7px,transparent 7px 13px);animation:be-nexus-hose 5.2s linear infinite;opacity:.75}
.be-nexus>i:nth-child(6){left:14px;right:14px;top:-20px;height:40px;background:repeating-linear-gradient(-158deg,transparent 0 4px,#c8b8ff 4px 6px,transparent 6px 11px);animation:be-nexus-hose2 7.4s linear infinite;opacity:.6}
.be-nexus>i:nth-child(4){inset:30%;background:conic-gradient(from 0deg,transparent 0,#98e8f8 25%,transparent 45%,#8a6cff 70%,transparent 90%);animation:be-nexus-gegenwelle 6.1s cubic-bezier(.5,0,.5,1) infinite;opacity:.8}
.be-nexus>i:nth-child(3){inset:38%;background:radial-gradient(circle,#ffffff 0,#bfe6ff 34%,rgba(104,192,255,0) 72%);-webkit-mask-image:none;mask-image:none;animation:be-nexus-puls 1.6s ease-in-out infinite}
.be-nexus>b{position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1px;border-radius:50%;background:#e8f8ff;box-shadow:0 0 4px #68c0ff;opacity:0;animation:be-nexus-funke 2.6s ease-out infinite}
/* im Ruinenbogen: kleiner und tiefer, er steht im Durchgang */
.be-nexus-bogen{width:40px;height:16px;margin-bottom:18px}
.be-nexus-aus{filter:drop-shadow(0 0 3px rgba(120,100,220,.45)) saturate(.55) brightness(.75)}
.be-nexus-aus>i:nth-child(1){animation-duration:11s}.be-nexus-aus>i:nth-child(2){animation-duration:9s}.be-nexus-aus>i:nth-child(4){animation-duration:12s}
.be-nexus-an{filter:drop-shadow(0 0 9px rgba(104,192,255,.95)) brightness(1.2)}
.be-nexus-an>i:nth-child(1){animation-duration:2.4s}.be-nexus-an>i:nth-child(2){animation-duration:1.6s}.be-nexus-an>i:nth-child(4){animation-duration:2.9s}
.be-tuer{font-size:13px;line-height:1;color:#fff3b0;text-shadow:0 0 4px #000,0 0 2px #000;margin-bottom:8px}
.be-ausgang{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-size:15px;line-height:1;color:#fff;background:rgba(32,96,200,.85);border-radius:8px;padding:4px 6px;margin-bottom:4px;box-shadow:0 1px 3px rgba(0,0,0,.5)}
.be-ausgang-name{font-size:12px;font-weight:700}
.be-ausgang.be-zu{background:rgba(70,70,80,.85)}
.be-inhalt{transition:opacity .25s, filter .25s}
.be-verdeckt .be-inhalt{opacity:.55;filter:brightness(.16) saturate(0) drop-shadow(0 0 1px #fff3b0) drop-shadow(0 0 1px #fff3b0) drop-shadow(0 0 3px rgba(255,243,176,.5))}
.be-verdeckt .be-inhalt *{animation:none !important}
.be-anzeiger{display:none;width:16px;height:22px;border-radius:9px 9px 6px 6px;border:1.5px solid rgba(255,243,176,.85);background:rgba(20,16,30,.35);box-shadow:0 0 4px rgba(255,243,176,.45);margin-bottom:14px;position:absolute;bottom:0}
.be-verdeckt.be-figur3d .be-anzeiger{display:block}
@media (prefers-reduced-motion: reduce){.be-g,.be-g-kreis::before,.be-g-funke,.be-schein,.be-folie{animation:none !important;transition:none}.be-aufdecken,.be-glanz::after,.be-schweben,.be-atmen,.be-pixel,.be-funkeln,.be-stein-an,.be-aura,.be-ding-glanz{animation:none}.be-ding-glanz{box-shadow:0 0 8px 2px var(--be-ding)}.be-stein-an{box-shadow:0 0 14px 5px rgba(104,192,255,.7)}.be-karte{transition:none}.be-nexus,.be-nexus>i,.be-nexus>b{animation:none}.be-nexus>b{display:none}}
`;

const GLUEHEN = ["puls", "kreis", "flacker", "schimmer", "funken"] as const;
/** Kleiner fester Hash aus der Kennung: gleiche Karte, gleicher Effekt; Nachbarn verschieden */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

const GOLD = "linear-gradient(135deg,#fde68a,#f59e0b 30%,#fef3c7 50%,#d97706 70%,#fde68a)";

export function WesenKarte({ karte, stufe, sprache, hintergrund, spur, neu, gross, kopien, hinweis, onClick }: {
  karte: Karte; stufe?: Stufe; sprache: Sprache; hintergrund?: Text; spur?: Text;
  /** frisch gewonnen: dreht sich auf */
  neu?: boolean; gross?: boolean; onClick?: () => void;
  /** doppelte Karten über die erste hinaus (Abzeichen »×2«) */
  kopien?: number;
  /** Gerücht: worauf das Wesen im Duell setzt, damit man sein Deck darauf abstimmen kann */
  hinweis?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [neigung, setNeigung] = useState<[number, number]>([0, 0]);
  const k = KLASSEN[karte.klasse];
  // Seitenverhältnis Höhe : Breite = 3 : 2 (Alternative 4 : 3: Breite 234, Höhe 312). Breiter, damit der Text auf der Karte bleibt.
  const breite = gross ? 280 : 208;
  const offen = stufe === "getroffen" || stufe === "studiert";
  const gold = stufe === "studiert";

  const h = hash(karte.id);
  const effekt = GLUEHEN[h % GLUEHEN.length];
  // eigene Dauer und Startphase je Karte: 2,4 bis 4,6 s, Start irgendwo mitten im Takt
  const dauer = 2.4 + ((h >>> 4) % 23) / 10, phase = -(((h >>> 9) % 46) / 10);
  const bewegen = (e: React.PointerEvent) => {
    const el = ref.current;
    const r = el?.getBoundingClientRect();
    if (!el || !r) return;
    const mx = (e.clientX - r.left) / r.width, my = (e.clientY - r.top) / r.height;
    setNeigung([(my - 0.5) * -14, (mx - 0.5) * 14]);
    // Lichtlage: Glanzfleck am Zeiger, Folie verschiebt sich gegenläufig und ihr Winkel folgt der Neigung
    el.style.setProperty("--be-mx", `${(mx * 100).toFixed(1)}%`);
    el.style.setProperty("--be-my", `${(my * 100).toFixed(1)}%`);
    el.style.setProperty("--be-bx", `${(100 - mx * 100).toFixed(1)}%`);
    el.style.setProperty("--be-by", `${(100 - my * 100).toFixed(1)}%`);
    el.style.setProperty("--be-wi", `${(105 + (mx - 0.5) * 70 + (my - 0.5) * 40).toFixed(1)}deg`);
    el.style.setProperty("--be-fo", String(Math.min(0.55, (gold ? 0.36 : 0.22) + Math.hypot(mx - 0.5, my - 0.5) * 0.5 + karte.sterne * 0.04)));
    el.classList.add("be-neigt");
  };
  const loslassen = () => { setNeigung([0, 0]); ref.current?.classList.remove("be-neigt"); };
  const stil: CSSProperties = {
    // Kleine Karten haben eine feste Höhe (sie wachsen nicht mit dem Text daneben); die große wächst mit ihrem eigenen Text,
    // damit die ganze Beschreibung zu lesen ist
    width: breite, ...(gross ? { minHeight: Math.round(breite * 1.4) } : { height: Math.round(breite * 1.5) }), alignSelf: "flex-start", flex: "none",
    boxShadow: offen ? `0 0 0 1px ${k.farbe}55, 0 6px 22px -6px ${k.farbe}` : undefined,
    ...(offen ? { ["--gc" as string]: gold ? "#fbbf24" : k.farbe, ["--be-d" as string]: `${dauer.toFixed(1)}s`, ["--be-v" as string]: `${phase.toFixed(1)}s` } : {}),
    // ohne Neigung keine Verwandlung: Sonst rechnet der Browser die Karte als Bild und die Schrift wird unscharf
    transform: neigung[0] || neigung[1] ? `perspective(700px) rotateX(${neigung[0].toFixed(1)}deg) rotateY(${neigung[1].toFixed(1)}deg)` : undefined,
    background: gold ? GOLD : stufe ? k.farbe : "#1f2937",
    padding: gross ? 8 : 5,
  };
  const name = t(karte.name, sprache) || karte.id;
  const foto = (NACHWEISE as Record<string, { titel: string; urheber: string; lizenz: string }>)[karte.id];

  return (
    <button ref={ref} type="button" onClick={onClick} onPointerMove={bewegen} onPointerLeave={loslassen}
      aria-label={stufe ? `${name}, ${karte.sterne} ★` : sprache === "de" ? "Unbekannte Karte" : "Unknown card"}
      className={`be-karte relative rounded-2xl shadow-lg hover:shadow-2xl text-left shrink-0 ${neu ? "be-aufdecken" : ""} ${offen ? `be-g be-g-${effekt}` : ""}`} style={stil}>
      {offen && effekt === "funken" && [0, 1, 2, 3].map(i => {
        const q = hash(karte.id + i);
        return <span key={i} aria-hidden className="be-g-funke" style={{ left: `${(i % 2 ? 78 : 2) + (q % 14)}%`, top: `${(i < 2 ? 4 : 70) + ((q >>> 5) % 22)}%`, fontSize: 9 + (q % 7),
          ["--fd" as string]: `${1.2 + ((q >>> 8) % 18) / 10}s`, ["--fv" as string]: `-${((q >>> 12) % 20) / 10}s` }}>✦</span>;
      })}
      {offen && !!kopien && <span className="absolute -top-2 -left-2 z-10 rounded-full bg-accent text-accent-fg px-2 text-xs font-bold shadow" title={sprache === "de" ? "Doppelte Karten zum Tauschen" : "Spare cards to trade"}>×{kopien + 1}</span>}
      {!stufe ? (
        <div className="h-full rounded-xl flex items-center justify-center" style={{ background: "repeating-linear-gradient(45deg,#111827 0 8px,#1f2937 8px 16px)" }}>
          <span className="text-4xl opacity-50">📖</span>
        </div>
      ) : (
        <div className={`relative rounded-xl overflow-hidden flex flex-col bg-surface text-fg ${gold ? "be-glanz" : ""}`} style={gross ? { minHeight: Math.round(breite * 1.4) - 16 } : { height: "100%" }}>
          {/* Kopf: Name, Sterne */}
          <div className="flex items-center gap-1.5 px-2 pt-1.5" style={{ fontSize: gross ? 16 : 12 }}>
            {/* Klasse vor dem Namen, als Zeichen im farbigen Kreis */}
            <span aria-hidden title={t(k.name, sprache)} className="shrink-0 grid place-items-center rounded-full text-white shadow-sm"
              style={{ background: k.farbe, width: gross ? 24 : 18, height: gross ? 24 : 18, fontSize: gross ? 13 : 10, lineHeight: 1 }}>{k.icon}</span>
            <span className="font-bold truncate flex-1" title={name}>{offen ? name : "???"}</span>
            <span aria-hidden className="tracking-tighter" style={{ color: "#f59e0b" }}>{"★".repeat(karte.sterne)}</span>
          </div>
          {/* Bildfenster mit Hintergrund in Klassenfarbe */}
          {/* Bildrahmen: quadratisch, das Bild ist darin eingepasst */}
          <div className="relative mx-auto mt-1 rounded-lg overflow-hidden"
            style={{ flex: "none", height: gross ? 204 : "41%", aspectRatio: "1 / 1", background: `radial-gradient(circle at 50% 70%, ${k.farbe}55, ${k.farbe}11 70%), linear-gradient(#0000, #0001)` }}>
            {offen && <span className={`be-aura be-aura-${karte.klasse}`} aria-hidden />}
            <span className="relative block w-full h-full"><WesenBild karte={karte} groesse={gross ? 128 : 72} schatten={!offen} art="karte" /></span>
          </div>
          {/* Fremdes Foto (CC): Urheber und Lizenz stehen dort, wo es zu sehen ist */}
          {offen && foto && (
            <p className="px-2 mt-0.5 text-center text-muted leading-tight truncate" style={{ fontSize: gross ? 10 : 7.5 }} title={`${foto.titel} — ${foto.urheber}, ${foto.lizenz}`}>
              📷 {foto.urheber} · {foto.lizenz}
            </p>
          )}
          {offen ? (
            <>
              <div className="px-2 mt-1 grid gap-0.5" style={{ fontSize: gross ? 12 : 9.5 }}>
                {WERTE.map(w => {
                  // Studiert: +1 auf den besten Wert. Die Zahl zeigt die Summe (in Gold), der Balken ein goldenes Stück dahinter.
                  // Alle Zeilen reservieren dieselbe Breite für die Zahl (zwei Stellen, auch bei 10 oder 11), damit die Balken gleich lang bleiben.
                  const wert = karte.werte[w.key], bonus = gold && besterWert(karte) === w.key ? 1 : 0;
                  return (
                    <div key={w.key} className="flex items-center gap-1" title={bonus ? `${t(w.name, sprache)}: ${wert} + 1 (${sprache === "de" ? "studiert: +1 im Duell" : "studied: +1 in duels"})` : t(w.name, sprache)}>
                      <span aria-hidden className="w-4 shrink-0 text-center">{w.icon}</span>
                      <span className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-hover">
                        <span className="block h-full" style={{ width: `${Math.min(100, (wert / 10) * 100)}%`, background: k.farbe }} />
                        {bonus > 0 && <span className="block h-full" style={{ width: `${(bonus / 10) * 100}%`, background: "#f59e0b" }} />}
                      </span>
                      <span className="w-[1.5em] shrink-0 text-right tabular-nums font-semibold" style={bonus ? { color: "#d97706" } : undefined}>{wert + bonus}</span>
                    </div>
                  );
                })}
              </div>
              {hintergrund && <p className={`px-2 mt-1.5 text-muted leading-snug ${gross ? "text-xs shrink-0" : "text-[9.5px] line-clamp-3 min-h-0 overflow-hidden"}`} title={gross ? undefined : t(hintergrund, sprache)}>{t(hintergrund, sprache)}</p>}
              <div className={`mt-auto shrink-0 px-2 pb-1.5 pt-1.5 text-muted leading-tight ${gross ? "text-[10px]" : "text-[9px]"}`} title={t(k.regel, sprache)}>
                <span className="font-semibold" style={{ color: k.farbe }}>{t(k.faehigkeit, sprache)}</span>{gross ? `: ${t(k.regel, sprache)}` : ` · ${t(k.regel, sprache)}`}
              </div>
            </>
          ) : (
            <p className="px-2 mt-2 text-[11px] text-muted italic leading-snug">
              {spur ? `„${t(spur, sprache)}“` : sprache === "de" ? "Man erzählt sich von einem Wesen …" : "People tell of a creature …"}
              <span className="block not-italic mt-1">📍 {t(REGIONEN[karte.region]?.gebiete[karte.gebiet], sprache)}</span>
              {hinweis && <span className="block not-italic mt-1 font-semibold">🎯 {hinweis}</span>}
            </p>
          )}
          {offen && <><span className="be-folie" aria-hidden /><span className="be-schein" aria-hidden /></>}
        </div>
      )}
    </button>
  );
}
