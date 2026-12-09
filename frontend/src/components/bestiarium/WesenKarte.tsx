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

export const KARTEN_CSS = `
@keyframes be-aufdecken{0%{transform:perspective(700px) rotateY(180deg) scale(.9)}60%{transform:perspective(700px) rotateY(-12deg) scale(1.04)}100%{transform:perspective(700px) rotateY(0) scale(1)}}
@keyframes be-glanz{0%{transform:translateX(-130%) rotate(20deg)}55%,100%{transform:translateX(230%) rotate(20deg)}}
@keyframes be-schweben{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes be-atmen{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes be-funkeln{0%,100%{opacity:.2;transform:scale(.6)}50%{opacity:1;transform:scale(1)}}
.be-aufdecken{animation:be-aufdecken .7s cubic-bezier(.2,.8,.3,1.2)}
.be-glanz::after{content:"";position:absolute;inset:-40% auto -40% 0;width:35%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:be-glanz 3.6s ease-in-out infinite;pointer-events:none}
.be-schweben{animation:be-schweben 3s ease-in-out infinite}
.be-atmen{animation:be-atmen 2.6s ease-in-out infinite}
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
.be-tuer{font-size:13px;line-height:1;color:#fff3b0;text-shadow:0 0 4px #000,0 0 2px #000;margin-bottom:8px}
.be-ausgang{font-size:15px;line-height:1;color:#fff;background:rgba(32,96,200,.85);border-radius:8px;padding:4px 6px;margin-bottom:4px;box-shadow:0 1px 3px rgba(0,0,0,.5)}
.be-ausgang.be-zu{background:rgba(70,70,80,.85)}
.be-inhalt{transition:opacity .25s, filter .25s}
.be-verdeckt .be-inhalt{opacity:.55;filter:brightness(.16) saturate(0) drop-shadow(0 0 1px #fff3b0) drop-shadow(0 0 1px #fff3b0) drop-shadow(0 0 3px rgba(255,243,176,.5))}
.be-verdeckt .be-inhalt *{animation:none !important}
.be-anzeiger{display:none;width:16px;height:22px;border-radius:9px 9px 6px 6px;border:1.5px solid rgba(255,243,176,.85);background:rgba(20,16,30,.35);box-shadow:0 0 4px rgba(255,243,176,.45);margin-bottom:14px;position:absolute;bottom:0}
.be-verdeckt.be-figur3d .be-anzeiger{display:block}
@media (prefers-reduced-motion: reduce){.be-aufdecken,.be-glanz::after,.be-schweben,.be-atmen,.be-funkeln,.be-stein-an,.be-aura,.be-ding-glanz{animation:none}.be-ding-glanz{box-shadow:0 0 8px 2px var(--be-ding)}.be-stein-an{box-shadow:0 0 14px 5px rgba(104,192,255,.7)}.be-karte{transition:none}}
`;

const GOLD = "linear-gradient(135deg,#fde68a,#f59e0b 30%,#fef3c7 50%,#d97706 70%,#fde68a)";

export function WesenKarte({ karte, stufe, sprache, hintergrund, spur, neu, gross, onClick }: {
  karte: Karte; stufe?: Stufe; sprache: Sprache; hintergrund?: Text; spur?: Text;
  /** frisch gewonnen: dreht sich auf */
  neu?: boolean; gross?: boolean; onClick?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [neigung, setNeigung] = useState<[number, number]>([0, 0]);
  const k = KLASSEN[karte.klasse];
  const breite = gross ? 280 : 188;
  const offen = stufe === "getroffen" || stufe === "studiert";
  const gold = stufe === "studiert";

  const bewegen = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setNeigung([((e.clientY - r.top) / r.height - 0.5) * -14, ((e.clientX - r.left) / r.width - 0.5) * 14]);
  };
  const stil: CSSProperties = {
    // Kleine Karten haben eine feste Höhe (sie wachsen nicht mit dem Text daneben); die große wächst mit ihrem eigenen Text,
    // damit die ganze Beschreibung zu lesen ist
    width: breite, ...(gross ? { minHeight: Math.round(breite * 1.4) } : { height: Math.round(breite * 1.66) }), alignSelf: "flex-start", flex: "none",
    boxShadow: offen ? `0 0 0 1px ${k.farbe}55, 0 6px 22px -6px ${k.farbe}` : undefined,
    // ohne Neigung keine Verwandlung: Sonst rechnet der Browser die Karte als Bild und die Schrift wird unscharf
    transform: neigung[0] || neigung[1] ? `perspective(700px) rotateX(${neigung[0].toFixed(1)}deg) rotateY(${neigung[1].toFixed(1)}deg)` : undefined,
    background: gold ? GOLD : stufe ? k.farbe : "#1f2937",
    padding: gross ? 8 : 5,
  };
  const name = t(karte.name, sprache) || karte.id;

  return (
    <button ref={ref} type="button" onClick={onClick} onPointerMove={bewegen} onPointerLeave={() => setNeigung([0, 0])}
      aria-label={stufe ? `${name}, ${karte.sterne} ★` : sprache === "de" ? "Unbekannte Karte" : "Unknown card"}
      className={`be-karte relative rounded-2xl shadow-lg hover:shadow-2xl text-left shrink-0 ${neu ? "be-aufdecken" : ""}`} style={stil}>
      {!stufe ? (
        <div className="h-full rounded-xl flex items-center justify-center" style={{ background: "repeating-linear-gradient(45deg,#111827 0 8px,#1f2937 8px 16px)" }}>
          <span className="text-4xl opacity-50">📖</span>
        </div>
      ) : (
        <div className={`relative rounded-xl overflow-hidden flex flex-col bg-surface text-fg ${gold ? "be-glanz" : ""}`} style={gross ? { minHeight: Math.round(breite * 1.4) - 16 } : { height: "100%" }}>
          {/* Kopf: Name, Sterne */}
          <div className="flex items-center gap-1 px-2 pt-1.5" style={{ fontSize: gross ? 16 : 12 }}>
            <span className="font-bold truncate flex-1" title={name}>{offen ? name : "???"}</span>
            <span aria-hidden className="tracking-tighter" style={{ color: "#f59e0b" }}>{"★".repeat(karte.sterne)}</span>
          </div>
          {/* Bildfenster mit Hintergrund in Klassenfarbe */}
          <div className="relative mx-2 mt-1 rounded-lg flex items-end justify-center overflow-hidden"
            style={{ flex: gross ? "0 0 160px" : "0 0 34%", background: `radial-gradient(circle at 50% 70%, ${k.farbe}55, ${k.farbe}11 70%), linear-gradient(#0000, #0001)` }}>
            {offen && <span className={`be-aura be-aura-${karte.klasse}`} aria-hidden />}
            <span className="relative"><WesenBild karte={karte} groesse={gross ? 128 : 72} schatten={!offen} /></span>
            <span className="absolute left-1 top-1 rounded-full px-1.5 text-[10px] font-semibold text-white" style={{ background: k.farbe }}>
              {k.icon} {t(k.name, sprache)}
            </span>
          </div>
          {offen ? (
            <>
              <div className="px-2 mt-1 grid gap-0.5" style={{ fontSize: gross ? 12 : 9.5 }}>
                {WERTE.map(w => (
                  <div key={w.key} className="flex items-center gap-1" title={t(w.name, sprache)}>
                    <span aria-hidden className="w-4 text-center">{w.icon}</span>
                    <span className="flex-1 h-1.5 rounded-full bg-surface-hover overflow-hidden">
                      <span className="block h-full rounded-full" style={{ width: `${(karte.werte[w.key] / 9) * 100}%`, background: k.farbe }} />
                    </span>
                    <span className="text-right tabular-nums font-semibold" style={{ minWidth: gold && besterWert(karte) === w.key ? "2.2em" : "0.8em" }}>
                      {karte.werte[w.key]}{gold && besterWert(karte) === w.key && <span style={{ color: "#d97706" }} title={sprache === "de" ? "Studiert: +1 im Duell" : "Studied: +1 in duels"}>+1</span>}
                    </span>
                  </div>
                ))}
              </div>
              {hintergrund && <p className={`px-2 mt-1.5 text-muted leading-snug shrink-0 ${gross ? "text-xs" : "text-[9.5px] line-clamp-3"}`} title={gross ? undefined : t(hintergrund, sprache)}>{t(hintergrund, sprache)}</p>}
              <div className={`mt-auto px-2 pb-1.5 pt-1.5 text-muted leading-tight ${gross ? "text-[10px]" : "text-[9px] truncate"}`} title={t(k.regel, sprache)}>
                <span className="font-semibold" style={{ color: k.farbe }}>{t(k.faehigkeit, sprache)}</span>{gross ? `: ${t(k.regel, sprache)}` : ` · ${t(k.regel, sprache)}`}
              </div>
            </>
          ) : (
            <p className="px-2 mt-2 text-[11px] text-muted italic leading-snug">
              {spur ? `„${t(spur, sprache)}“` : sprache === "de" ? "Man erzählt sich von einem Wesen …" : "People tell of a creature …"}
              <span className="block not-italic mt-1">📍 {t(REGIONEN[karte.region]?.gebiete[karte.gebiet], sprache)}</span>
            </p>
          )}
        </div>
      )}
    </button>
  );
}
