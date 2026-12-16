"use client";
/**
 * Weltkarte: Alle Regionen nach der Stufe der Leute dort sortiert, je Stufe eine Zeile (weltLayout). Was man gesehen hat, ist aufgedeckt, der Rest
 * liegt im Nebel. Markiert sind Händler, Truhen, entlarvte Mimiken, gesehene Wesen und Teleportsteine (lib/bestiarium/weltkarte.ts).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { REGIONEN, t, type Sprache } from "@/lib/bestiarium/daten";
import { HIMMELSTORE } from "@/lib/bestiarium/himmel";
import { STADT, STADT_NAME, WEGE, type Punkt } from "@/lib/bestiarium/welt";
import type { Welt } from "@/lib/bestiarium/weltbau";
import type { Stand } from "@/lib/bestiarium/stand";
import { kacheln } from "./umlandBild";
import { aufgedeckt, BLOCK, markierungen, weltLayout, type Marke, type MarkeArt } from "@/lib/bestiarium/weltkarte";
import { gebietStufe, stufeNr } from "@/lib/bestiarium/stufen";
import { kartenBild, usePixelLook } from "./pixelLook";

const PX = 6;   // Pixel je Feld im Kartenbild (klein), groß aufgeklappt feiner
const PX_GROSS = 12;
const WELTKARTE_CSS = `
@keyframes be-wk-auf{0%{opacity:0;transform:scale(.55) translateY(30px) rotate(-1.5deg)}65%{opacity:1;transform:scale(1.04) rotate(.4deg)}100%{opacity:1;transform:none}}
@keyframes be-wk-dunkel{from{opacity:0}to{opacity:1}}
.be-wk-hinten{animation:be-wk-dunkel .25s ease-out}
.be-wk-gross{animation:be-wk-auf .38s cubic-bezier(.2,.9,.3,1.1)}
.be-wk-kachel{transition:transform .18s ease,box-shadow .18s ease,opacity .18s ease;border-radius:14px}
.be-wk-kachel:hover{transform:translateY(-3px) scale(1.025);box-shadow:0 10px 24px -8px rgba(0,0,0,.55)}
.be-wk-blass{opacity:.45}
.be-wk-nachbar{box-shadow:0 0 0 3px var(--accent),0 8px 20px -8px rgba(0,0,0,.5)}
.be-wk-blatt{border:2px solid var(--border);box-shadow:0 3px 0 rgba(0,0,0,.35)}
.be-wk-nebel{background:radial-gradient(60% 55% at 30% 35%,rgba(150,165,200,.30),transparent 70%),radial-gradient(55% 60% at 72% 68%,rgba(120,135,175,.26),transparent 70%),radial-gradient(40% 40% at 62% 22%,rgba(170,180,210,.18),transparent 70%),#171b29;background-size:140% 140%,150% 150%,130% 130%;animation:be-wk-zieht 26s ease-in-out infinite alternate}
@keyframes be-wk-zieht{from{background-position:0% 0%,100% 100%,30% 0%}to{background-position:100% 30%,0% 60%,70% 100%}}
@media (prefers-reduced-motion: reduce){.be-wk-hinten,.be-wk-gross{animation:none}.be-wk-kachel{transition:none}.be-wk-kachel:hover{transform:none}.be-wk-nebel{animation:none}}
`;
const ZEICHEN: Record<MarkeArt, { icon: string; name: { de: string; en: string } }> = {
  haendler: { icon: "🛒", name: { de: "Händler", en: "Trader" } },
  truhe: { icon: "📦", name: { de: "Truhe", en: "Chest" } },
  mimik: { icon: "😈", name: { de: "Mimik", en: "Mimic" } },
  wesen: { icon: "❔", name: { de: "Wesen", en: "Creature" } },
  stein: { icon: "🔷", name: { de: "Teleportstein", en: "Teleport stone" } },
  kaempfer: { icon: "⚔️", name: { de: "Fordert zum Duell", en: "Wants a duel" } },
  koeder: { icon: "🪤", name: { de: "Lockplatz", en: "Lure spot" } },
  nachtgast: { icon: "🗿", name: { de: "Nachtgast", en: "Night guest" } },
  sarg: { icon: "⚰️", name: { de: "Sarg", en: "Coffin" } },
  wache: { icon: "🐕", name: { de: "Wächter", en: "Guardian" } },
  auftauchen: { icon: "✨", name: { de: "Erscheinung", en: "Apparition" } },
  portal: { icon: "🌀", name: { de: "Portal ins Verlies", en: "Dungeon portal" } },
  ausgang: { icon: "🚪", name: { de: "Übergang ins Nachbargebiet", en: "Area exit" } },
};
const GRUND: Record<string, string> = { caves: "#2a2230", underworld: "#2a1418", graveyard: "#4a4a54", mountains: "#7b7d86", moor: "#4f5c3c", dark_forest: "#2f4a35", [STADT]: "#6a8f58" };

/** Das ganze Kartenbild mit Umland (wie im Spiel, aus der Saat der Welt), einmal je Welt und Region gemalt */
const UMLAND = new Map<string, Promise<{ unten: HTMLCanvasElement; oben: HTMLCanvasElement } | null>>();
function umlandBilder(welt: Welt, ort: string, k: Welt["orte"][string] | undefined) {
  const key = `${welt.saat}:${ort}:${k?.bild}`;
  let p = UMLAND.get(key);
  if (!p) {
    p = k?.kern ? kacheln(k, ort, welt.saat).catch(() => null) : Promise.resolve(null);
    UMLAND.set(key, p);
    if (UMLAND.size > 24) UMLAND.delete(UMLAND.keys().next().value as string);
  }
  return p;
}

function ladeBild(src: string): Promise<HTMLImageElement | null> {
  return new Promise(ok => { const b = new Image(); b.onload = () => ok(b); b.onerror = () => ok(null); b.src = src; });
}

function Kachel({ ort, welt, stand, sprache, hier, gross, onGehe, geruecht }: { /** unbekannt, aber vom erkundeten Nachbarland führt ein Weg hin: Der Name steht schon am Wegweiser */ geruecht?: boolean; ort: string; welt: Welt; stand: Stand; sprache: Sprache; hier: { ort: string; pos: Punkt | null }; gross?: boolean;
  /** Klick auf eine Markierung: dorthin gehen (nur in der großen Ansicht) */ onGehe?(ort: string, p: Punkt): void }) {
  const PX_ = gross ? PX_GROSS : PX;
  const look = usePixelLook();
  const k = useMemo(() => { const roh = welt.orte[ort]; return roh && { ...roh, bild: kartenBild(roh.bild, look) }; }, [welt, ort, look]);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const anteil = aufgedeckt(stand, welt, ort);
  const bloecke = stand.entdeckt?.[ort];
  /** ganz erkundet (ab VOLL_AB): kein Nebel mehr, auch nicht über unerreichbaren Ecken */
  const ganz = anteil >= 1;
  const marken = useMemo(() => markierungen(welt, stand, ort), [welt, stand, ort]);
  const de = sprache === "de";
  // Rahmen beim Daraufzeigen: Was ist das, und was will es?
  const [tipp, setTipp] = useState<Marke | null>(null);
  const name = ort === STADT ? t(STADT_NAME, sprache) : t(REGIONEN[ort]?.name, sprache);

  useEffect(() => {
    const c = leinwand.current;
    if (!c || !k || !bloecke) return;
    let an = true;
    (async () => {
      const voll = await umlandBilder(welt, ort, k);
      const [boden, oben] = voll ? [null, null] : await Promise.all([ladeBild(k.bild), ladeBild(k.bild.replace(/\.png$/, "_oben.png"))]);
      if (!an) return;
      const x = c.getContext("2d")!;
      x.imageSmoothingEnabled = true;
      x.fillStyle = GRUND[ort] ?? "#4a7a42";
      x.fillRect(0, 0, c.width, c.height);
      if (voll) {
        // Kern und Umland, wie man sie im Spiel sieht: der Rand der Karte ist nicht mehr leer
        for (const b of [voll.unten, voll.oben]) x.drawImage(b, 0, 0, c.width, c.height);
      } else {
        const [kx, ky, kb, kh] = k.kern ?? [0, 0, k.breite, k.hoehe];
        for (const b of [boden, oben]) if (b) x.drawImage(b, kx * PX_, ky * PX_, kb * PX_, kh * PX_);
      }
      if (ganz) return;
      // Nebel: ein Pixel je Block, beim Hochskalieren weich verlaufen
      const bw = Math.ceil(k.breite / BLOCK), bh = Math.ceil(k.hoehe / BLOCK);
      const nebel = document.createElement("canvas");
      nebel.width = bw; nebel.height = bh;
      const n = nebel.getContext("2d")!;
      n.fillStyle = "#0a0e14"; n.fillRect(0, 0, bw, bh);
      for (const key of bloecke) { const [bx, by] = key.split(",").map(Number); n.clearRect(bx, by, 1, 1); }
      x.save();
      x.filter = `blur(${BLOCK * PX_ * 0.45}px)`;
      x.globalAlpha = 0.93;
      x.drawImage(nebel, -BLOCK * PX_ / 2, -BLOCK * PX_ / 2, c.width + BLOCK * PX_, c.height + BLOCK * PX_);
      x.restore();
    })();
    return () => { an = false; };
  }, [k, ort, bloecke, ganz, PX_, welt]);

  if (!k) return null;
  const seitenverhaeltnis = `${k.breite} / ${k.hoehe}`;
  const jetzt = hier.ort === ort;
  return (
    <figure className={`be-wk-blatt m-0 rounded-xl ${jetzt ? "ring-2 ring-accent" : ""} bg-surface relative`} style={tipp ? { zIndex: 30 } : undefined}>
      <div className="relative" style={{ aspectRatio: seitenverhaeltnis }}>
        {anteil > 0 ? (
          <>
            <div className="absolute inset-0 overflow-hidden rounded-t-xl">
              <canvas ref={leinwand} width={k.breite * PX_} height={k.hoehe * PX_} className="absolute inset-0 w-full h-full" style={{ imageRendering: "auto" }} />
            </div>
            {marken.map((m, i) => (
              <span key={`${m.art}${m.id ?? i}`} className={`absolute -translate-x-1/2 -translate-y-1/2 grid place-items-center rounded-full bg-white/90 shadow text-[11px] leading-none ${gross && onGehe ? "cursor-pointer hover:ring-2 hover:ring-accent" : "cursor-help"}`}
                style={{ left: `${((m.p[0] + 0.5) / k.breite) * 100}%`, top: `${((m.p[1] + 0.5) / k.hoehe) * 100}%`, width: gross ? 30 : 13, height: gross ? 30 : 13, fontSize: gross ? 17 : 8, zIndex: tipp === m ? 5 : 1 }}
                tabIndex={0} role={gross && onGehe ? "button" : "img"} aria-label={gross && onGehe ? `${t(m.text, sprache)}: ${de ? "dorthin gehen" : "walk there"}` : t(m.text, sprache)}
                onClick={gross && onGehe ? e => { e.stopPropagation(); onGehe(ort, m.p); } : undefined}
                onKeyDown={gross && onGehe ? e => { if (e.key === " ") { e.preventDefault(); e.stopPropagation(); onGehe(ort, m.p); } } : undefined}
                onMouseEnter={() => setTipp(m)} onMouseLeave={() => setTipp(x => (x === m ? null : x))} onFocus={() => setTipp(m)} onBlur={() => setTipp(x => (x === m ? null : x))}>
                {m.icon ?? ZEICHEN[m.art].icon}
              </span>
            ))}
            {tipp && (() => {
              const links = (tipp.p[0] + 0.5) / k.breite, oben = (tipp.p[1] + 0.5) / k.hoehe;
              // am Rand umklappen, damit der Rahmen im Bild bleibt
              const x = links > 0.6 ? "-100%" : links < 0.4 ? "0%" : "-50%", y = oben > 0.55 ? "calc(-100% - 14px)" : "14px";
              const zeilen = tipp.info ?? [tipp.text];
              return (
                <div role="tooltip" className="pointer-events-none absolute z-10 w-52 rounded-lg border border-line bg-surface/95 p-2 text-left text-xs text-fg shadow-lg"
                  style={{ left: `${links * 100}%`, top: `${oben * 100}%`, transform: `translate(${x}, ${y})` }}>
                  <div className="flex items-center gap-1 font-bold"><span aria-hidden>{tipp.icon ?? ZEICHEN[tipp.art].icon}</span>{t(zeilen[0], sprache)}</div>
                  <div className="font-semibold">{t(tipp.text, sprache)}</div>
                  {zeilen.slice(1).map((z, i) => <div key={i} className="text-muted">{t(z, sprache)}</div>)}
                  {gross && onGehe && <div className="mt-0.5 font-semibold text-accent">👣 {de ? "Klick: dorthin gehen" : "Click: walk there"}</div>}
                </div>
              );
            })()}
            {jetzt && hier.pos && (
              <span className="absolute -translate-x-1/2 -translate-y-1/2 size-3 rounded-full bg-red-500 ring-2 ring-white animate-pulse" aria-label={de ? "Du bist hier" : "You are here"}
                style={{ left: `${((hier.pos[0] + 0.5) / k.breite) * 100}%`, top: `${((hier.pos[1] + 0.5) / k.hoehe) * 100}%` }} />
            )}
          </>
        ) : (
          <div className="be-wk-nebel absolute inset-0 grid place-items-center text-2xl rounded-t-xl opacity-95" aria-hidden><span className="opacity-60">{geruecht ? "🪧" : "🧭"}</span></div>
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-2 px-2 pt-1 pb-0.5 text-xs">
        <b className={`truncate ${anteil > 0 ? "" : "text-muted"}`}>{anteil > 0 || geruecht ? name : de ? "Unbekanntes Land" : "Unknown land"}</b>
        <span className="shrink-0 whitespace-nowrap text-muted tabular-nums">{Math.floor(anteil * 100)} %</span>
      </figcaption>
      <div className="mx-2 mb-1.5 h-1 overflow-hidden rounded-full bg-surface-hover" aria-hidden><div className="h-full rounded-full" style={{ width: `${Math.floor(anteil * 100)}%`, background: anteil >= 1 ? "var(--green)" : "var(--accent)" }} /></div>
    </figure>
  );
}

/** Eine Region groß, aufgeklappt über der Karte: mit allen Markierungen als Liste. Klick, Esc oder Enter schließt. */
function Gross({ ort, welt, stand, sprache, hier, onZu, onGehe, wege, onWeg }: { /** Nachbarländer mit Namen (nur wenn bekannt) */ wege: { ort: string; name: string }[]; onWeg(ort: string): void; ort: string; welt: Welt; stand: Stand; sprache: Sprache; hier: { ort: string; pos: Punkt | null }; onZu(): void; onGehe?(ort: string, p: Punkt): void }) {
  const de = sprache === "de";
  const marken = useMemo(() => markierungen(welt, stand, ort), [welt, stand, ort]);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); onZu(); } };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onZu]);
  const k = welt.orte[ort];
  const name = ort === STADT ? t(STADT_NAME, sprache) : t(REGIONEN[ort]?.name, sprache);
  const zaehl = (a: MarkeArt) => marken.filter(m => m.art === a).length;
  return (
    <div className="be-wk-hinten fixed inset-0 z-[70] grid place-items-center bg-black/70 p-3 cursor-zoom-out" role="dialog" aria-modal="true" aria-label={name} onClick={onZu}>
      <div className="be-wk-gross flex max-h-full w-full max-w-4xl flex-col gap-2 overflow-auto rounded-2xl bg-surface p-3 shadow-2xl cursor-default" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-lg font-bold">🧭 {name}</h2>
          <button type="button" className="btn-secondary" autoFocus onClick={onZu}>← {de ? "Zur Kartenauswahl" : "Back to map select"}</button>
        </div>
        {k && <div style={{ width: `min(100%, calc(60vh * ${k.breite / k.hoehe}))` }} className="mx-auto"><Kachel ort={ort} welt={welt} stand={stand} sprache={sprache} hier={hier} gross onGehe={onGehe} /></div>}
        {wege.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="text-muted">🪧 {de ? "Wege führen nach" : "Paths lead to"}</span>
            {wege.map(w => <button key={w.ort} type="button" className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold hover:bg-surface-hover" onClick={() => onWeg(w.ort)}>{w.name}</button>)}
          </div>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {(Object.keys(ZEICHEN) as MarkeArt[]).filter(a => zaehl(a) > 0).map(a => <span key={a}>{ZEICHEN[a].icon} {zaehl(a)} {t(ZEICHEN[a].name, sprache)}</span>)}
          {marken.length === 0 && <span className="text-muted">{de ? "Noch nichts Besonderes entdeckt. Geh los und sieh dich um!" : "Nothing special found yet. Go and look around!"}</span>}
        </div>
        {marken.length > 0 && <ul className="grid gap-x-6 gap-y-0.5 text-xs text-muted sm:grid-cols-2">{marken.map((m, i) => <li key={i}>{ZEICHEN[m.art].icon} {t(m.text, sprache)}</li>)}</ul>}
      </div>
    </div>
  );
}

export function WeltKarte({ welt, stand, sprache, ort, pos, onGehe }: { welt: Welt; stand: Stand; sprache: Sprache; ort: string; pos: Punkt | null; /** Klick auf eine Markierung der großen Ansicht: dorthin gehen */ onGehe?(ort: string, p: Punkt): void }) {
  const layout = useMemo(() => weltLayout(welt), [welt]);
  const de = sprache === "de";
  const eintraege = Object.entries(layout);
  const xs = eintraege.map(([, p]) => p[0]), ys = eintraege.map(([, p]) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), spalten = Math.max(...xs) - x0 + 1;
  // je Zeile eine Stufe: darüber steht, wie stark die Leute dort spielen
  const zeilen = [...new Map(eintraege.map(([r, [, y]]) => [y, gebietStufe(r)] as const)).entries()];
  const region = welt.orte[ort]?.region ?? ort;
  // Beim Öffnen (M) steht gleich der Teil da, in dem man ist; »Zur Kartenauswahl« führt zurück zu allen Regionen
  const [offen, setOffen] = useState<string | null>(region in layout ? region : null);
  // Nachbarschaft in beide Richtungen; unter dem Zeiger leuchten die Länder, zu denen Wege führen
  const nachbarn = (r: string) => Object.keys(layout).filter(x => x !== r && (WEGE[r]?.includes(x) || HIMMELSTORE.some(tor => tor.ort === r && tor.ziel === x)));
  const [zeigt, setZeigt] = useState<string | null>(null);
  const bekannt = (r: string) => aufgedeckt(stand, welt, r) > 0 || nachbarn(r).some(n => aufgedeckt(stand, welt, n) > 0);
  const landName = (r: string) => (r === STADT ? t(STADT_NAME, sprache) : t(REGIONEN[r]?.name, sprache));
  return (
    <div className="flex flex-col gap-2">
      <style>{WELTKARTE_CSS}</style>
      {offen && <Gross ort={offen} welt={welt} stand={stand} sprache={sprache} hier={{ ort: region, pos: ort === region ? pos : null }} onZu={() => setOffen(null)} onGehe={onGehe}
        wege={nachbarn(offen).filter(bekannt).map(r => ({ ort: r, name: landName(r) }))} onWeg={setOffen} />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <b className="text-fg text-sm">🧭 {de ? "Weltkarte" : "World map"}</b>
        {(Object.keys(ZEICHEN) as MarkeArt[]).map(a => <span key={a}>{ZEICHEN[a].icon} {t(ZEICHEN[a].name, sprache)}</span>)}
        <span>🔴 {de ? "Du" : "You"}</span>
      </div>
      <p className="text-xs text-muted">{de ? "Die Karte wächst, wenn du dich umsiehst. Mimiken sind erst markiert, wenn sie sich gezeigt haben." : "The map grows as you look around. Mimics are only marked once they have shown themselves."}</p>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${spalten}, minmax(0, 1fr))`, maxWidth: spalten * 280 }}>
        {zeilen.map(([y, stufe]) => (
          <h3 key={`stufe${stufe}`} className="m-0 mt-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted" style={{ gridColumn: "1 / -1", gridRow: 2 * (y - y0) + 1 }}>
            <span>{de ? `Stufe ${stufe} · ${stufeNr(stufe).name.de}` : `Level ${stufe} · ${stufeNr(stufe).name.en}`}</span>
            <span className="h-px flex-1 bg-line" aria-hidden />
          </h3>
        ))}
        {eintraege.map(([r, [x, y]]) => (
          <button key={r} type="button" className={`be-wk-kachel block w-full text-left cursor-zoom-in ${zeigt && zeigt !== r ? (nachbarn(zeigt).includes(r) ? "be-wk-nachbar" : "be-wk-blass") : ""}`} style={{ gridColumn: x - x0 + 1, gridRow: 2 * (y - y0) + 2 }}
            onMouseEnter={() => setZeigt(r)} onMouseLeave={() => setZeigt(null)} onFocus={() => setZeigt(r)} onBlur={() => setZeigt(null)}
            onClick={() => setOffen(r)} aria-label={de ? `${r === STADT ? t(STADT_NAME, sprache) : t(REGIONEN[r]?.name, sprache)} groß anzeigen` : `Show ${r === STADT ? t(STADT_NAME, sprache) : t(REGIONEN[r]?.name, sprache)} large`}>
            <Kachel ort={r} welt={welt} stand={stand} sprache={sprache} hier={{ ort: region, pos: ort === region ? pos : null }} geruecht={bekannt(r)} />
          </button>
        ))}
      </div>
    </div>
  );
}
