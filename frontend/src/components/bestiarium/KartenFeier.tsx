"use client";
/**
 * Feier für eine neu gewonnene Karte: Der Bildschirm dunkelt ab, Strahlen drehen sich hinter der Karte, Ringe laufen
 * nach außen, Funken und Konfetti sprühen, die Karte wirbelt heran und bekommt einen Glanzstreifen. Je mehr Sterne,
 * desto mehr Funken und Strahlen. Ein Klick (oder Enter, Esc) schließt.
 */
import { useEffect, useMemo } from "react";
import { KLASSEN, t, type Karte, type Sprache, type Text } from "@/lib/bestiarium/daten";
import { WesenKarte } from "./WesenKarte";

export const FEIER_CSS = `
@keyframes be-f-dunkel{from{opacity:0}to{opacity:1}}
@keyframes be-f-strahl{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes be-f-ring{0%{transform:translate(-50%,-50%) scale(.1);opacity:.95}100%{transform:translate(-50%,-50%) scale(3.2);opacity:0}}
@keyframes be-f-karte{0%{transform:perspective(900px) translateY(60px) rotateY(540deg) rotateZ(-14deg) scale(.15);opacity:0;filter:blur(6px) brightness(3)}
  55%{transform:perspective(900px) translateY(-14px) rotateY(-14deg) rotateZ(3deg) scale(1.12);opacity:1;filter:blur(0) brightness(1.6)}
  75%{transform:perspective(900px) translateY(4px) rotateY(5deg) scale(.98);filter:brightness(1.15)}
  100%{transform:perspective(900px) translateY(0) rotateY(0) scale(1);opacity:1;filter:none}}
@keyframes be-f-schweben{0%,100%{transform:translateY(0) rotate(-.6deg)}50%{transform:translateY(-8px) rotate(.6deg)}}
@keyframes be-f-glanz{0%,45%{transform:translateX(-160%) skewX(-20deg)}75%,100%{transform:translateX(260%) skewX(-20deg)}}
@keyframes be-f-blitz{0%{opacity:0}12%{opacity:.95}100%{opacity:0}}
@keyframes be-f-titel{0%{opacity:0;transform:translateY(24px) scale(.6);letter-spacing:.6em}60%{opacity:1;transform:translateY(-4px) scale(1.08)}100%{opacity:1;transform:none;letter-spacing:.08em}}
@keyframes be-f-stern{0%{opacity:0;transform:scale(0) rotate(-120deg)}70%{opacity:1;transform:scale(1.5) rotate(15deg)}100%{opacity:1;transform:scale(1) rotate(0)}}
@keyframes be-f-funke{0%{opacity:0;transform:translate(0,0) rotate(0) scale(.2)}12%{opacity:1}
  100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + var(--fall))) rotate(var(--rot)) scale(var(--gr))}}
@keyframes be-f-glimm{0%,100%{opacity:0;transform:scale(.3) rotate(0)}50%{opacity:1;transform:scale(1) rotate(90deg)}}
.be-f{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;overflow:hidden;cursor:pointer;
  background:radial-gradient(circle at 50% 46%,var(--be-f-farbe) -40%,rgba(8,6,20,.9) 62%);animation:be-f-dunkel .35s ease-out}
.be-f-blitz{position:absolute;inset:0;background:#fff;animation:be-f-blitz .7s ease-out forwards;pointer-events:none}
.be-f-strahlen{position:absolute;left:50%;top:46%;width:150vmax;height:150vmax;pointer-events:none;
  background:repeating-conic-gradient(from 0deg,rgba(255,236,160,.55) 0 5deg,transparent 5deg 16deg);
  mask-image:radial-gradient(circle,#000 4%,transparent 52%);-webkit-mask-image:radial-gradient(circle,#000 4%,transparent 52%);
  transform:translate(-50%,-50%);animation:be-f-strahl 26s linear infinite}
.be-f-strahlen.be-f-gegen{animation-duration:40s;animation-direction:reverse;opacity:.6;
  background:repeating-conic-gradient(from 7deg,var(--be-f-farbe) 0 3deg,transparent 3deg 11deg)}
.be-f-ring{position:absolute;left:50%;top:46%;width:300px;height:300px;border-radius:50%;pointer-events:none;border:3px solid #fff3b0;
  box-shadow:0 0 30px 6px var(--be-f-farbe),inset 0 0 30px 4px var(--be-f-farbe);transform:translate(-50%,-50%) scale(.1);opacity:0;animation:be-f-ring 1.8s cubic-bezier(.1,.6,.3,1) forwards}
.be-f-kartenfeld{position:relative;animation:be-f-karte 1.1s cubic-bezier(.2,.9,.3,1.1) both;filter:drop-shadow(0 0 28px var(--be-f-farbe)) drop-shadow(0 0 60px rgba(255,220,120,.55))}
.be-f-schwebe{animation:be-f-schweben 4s ease-in-out 1.2s infinite}
.be-f-glanz{position:absolute;inset:0;overflow:hidden;border-radius:18px;pointer-events:none;mix-blend-mode:screen}
.be-f-glanz::after{content:"";position:absolute;top:-20%;bottom:-20%;left:0;width:38%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.85),transparent);animation:be-f-glanz 2.8s ease-in-out 1s infinite}
.be-f-titel{font-weight:800;text-transform:uppercase;font-size:clamp(22px,4.6vw,40px);color:#fff7cc;text-shadow:0 0 14px #f59e0b,0 0 30px #f59e0b,0 2px 0 #92400e;animation:be-f-titel .9s cubic-bezier(.2,.9,.3,1.2) .55s both;text-align:center}
.be-f-sterne{display:flex;gap:6px;font-size:30px;color:#fbbf24;text-shadow:0 0 12px #f59e0b}
.be-f-sterne span{display:inline-block;animation:be-f-stern .5s cubic-bezier(.2,.9,.3,1.4) both}
.be-f-teil{position:absolute;left:50%;top:46%;pointer-events:none;line-height:1;opacity:0;animation:be-f-funke var(--dauer) cubic-bezier(.15,.7,.3,1) var(--verz) forwards}
.be-f-glimm{position:absolute;pointer-events:none;color:#fff8d0;text-shadow:0 0 8px #fde68a,0 0 16px #f59e0b;opacity:0;animation:be-f-glimm 1.6s ease-in-out var(--verz) infinite}
.be-f-hinweis{color:#ffffffaa;font-size:12px;animation:be-f-dunkel 1s ease-out 2.2s both}
@media (prefers-reduced-motion: reduce){.be-f-strahlen,.be-f-ring,.be-f-teil,.be-f-glimm,.be-f-blitz,.be-f-glanz::after,.be-f-schwebe{animation:none}.be-f-teil,.be-f-glimm,.be-f-ring,.be-f-blitz{display:none}.be-f-kartenfeld,.be-f-titel{animation:be-f-dunkel .3s both}}
`;

const FARBEN = ["#fde68a", "#f59e0b", "#fb7185", "#60a5fa", "#4ade80", "#c084fc", "#ffffff"];
const ZEICHEN = ["✦", "✧", "★", "●", "◆", "✨"];
/** Pseudozufall aus einem Index: gleiche Feier sieht bei jedem Rendern gleich aus (kein Math.random im Render) */
const z = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

export function KartenFeier({ karte, sprache, hintergrund, doppelt, onFertig, onStudieren }: { karte: Karte; sprache: Sprache; hintergrund?: Text; /** schon im Buch: eine weitere Kopie zum Tauschen */ doppelt?: boolean; /** Knopf »Jetzt studieren« (nur wenn die Karte noch nicht studiert ist) */ onStudieren?(): void; onFertig(): void }) {
  const klasse = KLASSEN[karte.klasse];
  const de = sprache === "de";
  const menge = 34 + karte.sterne * 14;
  const teile = useMemo(() => Array.from({ length: menge }, (_, i) => {
    const w = z(i, 1) * Math.PI * 2, weite = 140 + z(i, 2) * (260 + karte.sterne * 60);
    return {
      dx: Math.cos(w) * weite, dy: Math.sin(w) * weite * 0.8 - 30, fall: 120 + z(i, 3) * 220, rot: (z(i, 4) - 0.5) * 900,
      gr: 0.7 + z(i, 5) * 1.5, dauer: 1.6 + z(i, 6) * 1.6, verz: 0.5 + z(i, 7) * 0.6, zeichen: ZEICHEN[Math.floor(z(i, 8) * ZEICHEN.length)],
      farbe: FARBEN[Math.floor(z(i, 9) * FARBEN.length)], gross: 10 + z(i, 10) * 18,
    };
  }), [menge, karte.sterne]);
  const glimmer = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: 8 + z(i, 11) * 84, y: 8 + z(i, 12) * 80, g: 12 + z(i, 13) * 16, verz: z(i, 14) * 1.6 })), []);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); onFertig(); } };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onFertig]);

  return (
    <div className="be-f" role="dialog" aria-label={de ? "Neue Karte" : "New card"} onClick={onFertig} style={{ ["--be-f-farbe" as string]: klasse.farbe }}>
      <style>{FEIER_CSS}</style>
      <div className="be-f-blitz" aria-hidden />
      <div className="be-f-strahlen" aria-hidden />
      <div className="be-f-strahlen be-f-gegen" aria-hidden />
      {[0, 0.35, 0.7].map(v => <div key={v} className="be-f-ring" aria-hidden style={{ animationDelay: `${0.3 + v}s` }} />)}
      {glimmer.map((g, i) => <span key={i} className="be-f-glimm" aria-hidden style={{ left: `${g.x}%`, top: `${g.y}%`, fontSize: g.g, ["--verz" as string]: `${1 + g.verz}s` }}>✦</span>)}
      {teile.map((p, i) => (
        <span key={i} className="be-f-teil" aria-hidden style={{
          fontSize: p.gross, color: p.farbe, textShadow: `0 0 8px ${p.farbe}`,
          ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, ["--fall" as string]: `${p.fall}px`, ["--rot" as string]: `${p.rot}deg`,
          ["--gr" as string]: p.gr, ["--dauer" as string]: `${p.dauer}s`, ["--verz" as string]: `${p.verz}s`,
        }}>{p.zeichen}</span>
      ))}
      <p className="be-f-titel relative">{doppelt ? (de ? "Doppelte Karte!" : "Spare card!") : (de ? "Neue Karte!" : "New card!")}</p>
      {doppelt && <p className="relative text-sm font-semibold text-white/90">{de ? "Eine Kopie mehr: Tausche sie im Reiter »Tausch«." : "One more copy: trade it in the “Trade” tab."}</p>}
      <div className="be-f-sterne relative" aria-hidden>
        {Array.from({ length: karte.sterne }, (_, i) => <span key={i} style={{ animationDelay: `${1 + i * 0.22}s` }}>★</span>)}
      </div>
      <div className="be-f-kartenfeld relative">
        <div className="be-f-schwebe">
          <WesenKarte karte={karte} stufe="getroffen" sprache={sprache} hintergrund={hintergrund} gross />
          <div className="be-f-glanz" aria-hidden />
        </div>
      </div>
      {onStudieren && (
        <button type="button" className="btn-primary relative" style={{ animation: "be-f-dunkel 1s ease-out 1.4s both" }}
          onClick={e => { e.stopPropagation(); onStudieren(); }}>
          ⭐ {de ? "Jetzt studieren" : "Study now"}
        </button>
      )}
      <p className="be-f-hinweis relative">{de ? "Klicken zum Weiter" : "Click to continue"}</p>
      <span className="sr-only">{t(karte.name, sprache)}</span>
    </div>
  );
}
