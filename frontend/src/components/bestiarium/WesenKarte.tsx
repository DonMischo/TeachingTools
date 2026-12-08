"use client";
/**
 * Spielkarte eines Wesens. Stufen: unbekannt (Rückseite), Gerücht (Umriss + Spur), getroffen (Werte),
 * studiert (goldener Rahmen mit Glanz). Neigt sich unter der Maus, dreht sich beim ersten Aufdecken um.
 */
import { useRef, useState, type CSSProperties } from "react";
import { KLASSEN, WERTE, REGIONEN, t, type Karte, type Sprache, type Text } from "@/lib/bestiarium/daten";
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
@media (prefers-reduced-motion: reduce){.be-aufdecken,.be-glanz::after,.be-schweben,.be-atmen,.be-funkeln{animation:none}.be-karte{transition:none}}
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
  const breite = gross ? 280 : 168;
  const offen = stufe === "getroffen" || stufe === "studiert";
  const gold = stufe === "studiert";

  const bewegen = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setNeigung([((e.clientY - r.top) / r.height - 0.5) * -14, ((e.clientX - r.left) / r.width - 0.5) * 14]);
  };
  const stil: CSSProperties = {
    width: breite, aspectRatio: "5 / 7",
    transform: `perspective(700px) rotateX(${neigung[0]}deg) rotateY(${neigung[1]}deg)`,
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
        <div className={`relative h-full rounded-xl overflow-hidden flex flex-col bg-surface text-fg ${gold ? "be-glanz" : ""}`}>
          {/* Kopf: Name, Sterne */}
          <div className="flex items-center gap-1 px-2 pt-1.5" style={{ fontSize: gross ? 16 : 12 }}>
            <span className="font-bold truncate flex-1" title={name}>{offen ? name : "???"}</span>
            <span aria-hidden className="tracking-tighter" style={{ color: "#f59e0b" }}>{"★".repeat(karte.sterne)}</span>
          </div>
          {/* Bildfenster mit Hintergrund in Klassenfarbe */}
          <div className="relative mx-2 mt-1 rounded-lg flex items-end justify-center overflow-hidden"
            style={{ flex: gross ? "0 0 42%" : "0 0 38%", background: `radial-gradient(circle at 50% 70%, ${k.farbe}55, ${k.farbe}11 70%), linear-gradient(#0000, #0001)` }}>
            <span className={offen ? "be-schweben" : ""}><WesenBild karte={karte} groesse={gross ? 128 : 72} schatten={!offen} /></span>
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
                    <span className="w-3 text-right tabular-nums font-semibold">{karte.werte[w.key]}</span>
                  </div>
                ))}
              </div>
              {gross && hintergrund && <p className="px-2 mt-1.5 text-xs text-muted leading-snug line-clamp-3">{t(hintergrund, sprache)}</p>}
              {gross && (
                <div className="mt-auto px-2 pb-1.5 pt-1 text-[10px] text-muted leading-tight">
                  <span className="font-semibold" style={{ color: k.farbe }}>{t(k.faehigkeit, sprache)}</span>: {t(k.regel, sprache)}
                </div>
              )}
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
