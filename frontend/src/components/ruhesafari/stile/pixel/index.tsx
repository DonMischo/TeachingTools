"use client";
/**
 * Pixel-Stil der Ruhe-Safari: zeichnet 160 × 90 Pixel auf ein Canvas und lässt
 * den Browser scharfkantig hochskalieren (image-rendering: pixelated).
 * Bewegung in ganzen Pixeln, ~12 Bilder je Sekunde; mit reduzierter Bewegung
 * stehen die Tiere still.
 */
import { useEffect, useRef } from "react";
import type { Sichtung } from "@/lib/ruhesafari/typen";
import type { BuehnenProps, StilDef } from "../typen";
import { PB, PH, type Palette, type PixelSzene } from "./typen";
import { kreis, mische, verlauf } from "./werkzeug";
import { hochskalieren } from "./scale2x";
import { ablaufFuer, bildImAblauf, paletteVon, type AnimFigur } from "./animiert";
import { SAVANNE_PIXEL } from "./savanne";
import { RIFF_PIXEL } from "./riff";
import { WALD_PIXEL } from "./wald";
import { ARKTIS_PIXEL } from "./arktis";
import { DSCHUNGEL_PIXEL } from "./dschungel";
import { URZEIT_PIXEL } from "./urzeit";
import { FANTASIE_PIXEL } from "./fantasie";
import { SAGEN_PIXEL } from "../sagen";
import { bogenPixel, figurFuer, kreaturBildJetzt, KreaturStandbild, neuerWandel, spiegeln, type KreaturFigur } from "../kreatur";
import type { Stand, Wandel } from "@/lib/ruhesafari/verhalten";
import { bildOrt, kreaturBild, kreaturBuehne, KREATUR_SEITE } from "@/lib/pixel/kreaturen";

const SAETZE: Record<string, PixelSzene> = {
  savanne: SAVANNE_PIXEL,
  riff: RIFF_PIXEL,
  wald: WALD_PIXEL,
  arktis: ARKTIS_PIXEL,
  dschungel: DSCHUNGEL_PIXEL,
  urzeit: URZEIT_PIXEL,
  fantasie: FANTASIE_PIXEL,
  ...SAGEN_PIXEL,
};

/** Welcher Fabelwesen-Bogen ein Tier zeichnet: in Sagenwelten das Tier selbst, sonst laut `boegen` der Szene */
function bogenVon(szene: string, tier: string): string | null {
  const id = SAGEN_PIXEL[szene] ? tier : SAETZE[szene]?.boegen?.[tier];
  return id && figurFuer(id) ? id : null;
}

// ── Sprites vorbereiten ────────────────────────────────────────────────────

const spriteCache = new Map<string, HTMLCanvasElement>();
const bildCache = new Map<string, HTMLImageElement>();

/** Gerendertes Landschaftsbild laden; null, solange es noch lädt. */
function ladeBild(src: string): HTMLImageElement | null {
  let b = bildCache.get(src);
  if (!b) {
    b = new Image();
    b.src = src;
    bildCache.set(src, b);
  }
  return b.complete && b.naturalWidth > 0 ? b : null;
}

export function spriteMasse(zeilen: string[]) {
  return { b: Math.max(...zeilen.map(z => z.length)), h: zeilen.length };
}

function spriteCanvas(zeilen: string[], palette: Palette, gespiegelt: boolean, schluessel: string): HTMLCanvasElement {
  const k = `${schluessel}:${gespiegelt ? 1 : 0}`;
  const alt = spriteCache.get(k);
  if (alt) return alt;
  const { b, h } = spriteMasse(zeilen);
  const c = document.createElement("canvas");
  c.width = b;
  c.height = h;
  const ctx = c.getContext("2d")!;
  zeilen.forEach((z, y) => {
    for (let x = 0; x < z.length; x++) {
      const f = palette[z[x]];
      if (!f) continue;
      ctx.fillStyle = f;
      ctx.fillRect(gespiegelt ? b - 1 - x : x, y, 1, 1);
    }
  });
  spriteCache.set(k, c);
  return c;
}

// ── Bühne ──────────────────────────────────────────────────────────────────

const STERNE = Array.from({ length: 40 }, (_, i) => ({ x: (i * 37) % PB, y: (i * 23) % 44, d: i % 5 }));

function wolke(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, farbe: string) {
  kreis(ctx, x, y, 6 * s, farbe);
  kreis(ctx, x - 7 * s, y + 2 * s, 4 * s, farbe);
  kreis(ctx, x + 8 * s, y + 2 * s, 5 * s, farbe);
  ctx.fillStyle = farbe;
  ctx.fillRect(Math.round(x - 10 * s), Math.round(y + 2 * s), Math.round(22 * s), Math.round(4 * s));
}

function versatz(s: Sichtung, ruhe: string, t: number, ruhig: boolean): [number, number] {
  if (ruhig) return [0, 0];
  const p = t / 1000 + s.nr * 1.3;
  switch (ruhe) {
    case "wippen": return [0, Math.sin(p * 1.2) > 0.6 ? -1 : 0];
    case "atmen": return [0, Math.sin(p * 1.7) > 0.85 ? -1 : 0];
    case "schwimmen": return [Math.round(Math.sin(p * 0.8) * 2), Math.round(Math.sin(p * 1.3))];
    case "schweben": return [0, Math.round(Math.sin(p * 1.1) * 2)];
    case "flattern": return [0, Math.round(Math.sin(p * 1.6) * 1.5)];
    case "schnuppern": return [0, p % 2.8 < 0.15 ? -1 : 0];
    default: return [0, 0];
  }
}

function PixelBuehne(props: BuehnenProps) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const aktuell = useRef(props);
  aktuell.current = props;
  const trueb = useRef({ wert: props.trueb, seit: 0 });
  const flucht = useRef(new Map<number, number>());
  // Fabelwesen: Ablauf je Sichtung (was es tut, wohin es läuft) und Stand beim Fliehen
  const wandel = useRef(new Map<number, Wandel>());
  const fluchtStand = useRef(new Map<number, Stand>());

  useEffect(() => {
    // Gezeichnet wird auf 160 × 90 Pixel; die sichtbare Fläche bekommt das Bild
    // per Scale2x verdoppelt (Treppen geglättet, keine neuen Farben).
    const c = leinwand.current;
    const sicht = c?.getContext("2d");
    const roh = document.createElement("canvas");
    roh.width = PB;
    roh.height = PH;
    const ctx = roh.getContext("2d", { willReadFrequently: true });
    if (!c || !ctx || !sicht) return;
    const zeigen = () => {
      const rb = roh.width;
      const rh = roh.height;
      // feine Bühnen (480 × 270) höchstens noch verdoppeln
      const wunsch = aktuell.current.aufloesung ?? 4;
      const f: 1 | 2 | 4 = rb > PB ? (wunsch === 1 ? 1 : 2) : wunsch;
      if (c.width !== rb * f || c.height !== rh * f) { c.width = rb * f; c.height = rh * f; }
      const daten = ctx.getImageData(0, 0, rb, rh);
      if (f === 1) { sicht.putImageData(daten, 0, 0); return; }
      const gross = hochskalieren(new Uint32Array(daten.data.buffer), rb, rh, f);
      sicht.putImageData(new ImageData(new Uint8ClampedArray(gross.buffer as ArrayBuffer), rb * f, rh * f), 0, 0);
    };
    let land: { key: string; bild: HTMLCanvasElement } | null = null;
    let laeuft = true;
    let zuletzt = 0;

    const zeichne = (t: number) => {
      const { szene, tiere, geflohen, nacht, himmel, ruhig } = aktuell.current;
      const satz = SAETZE[szene.id] ?? SAVANNE_PIXEL;
      // Auflösung der Szene: Fläche anpassen, gezeichnet wird in 160 × 90-Koordinaten
      const a = satz.aufloesung ?? 1;
      if (roh.width !== PB * a) { roh.width = PB * a; roh.height = PH * a; land = null; }
      ctx.setTransform(a, 0, 0, a, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const jetzt = Date.now();
      if (aktuell.current.trueb !== trueb.current.wert) trueb.current = { wert: aktuell.current.trueb, seit: jetzt };
      const tp = Math.min(1, (jetzt - trueb.current.seit) / 2500);
      const nebel = trueb.current.wert ? tp : 1 - tp;

      // Himmel
      const [oben, unten] = nacht ? satz.himmel.nacht : satz.himmel.tag;
      verlauf(ctx, 0, PH, PB, oben, unten, 6);
      if (nacht && !satz.unterWasser) {
        for (const s of STERNE) {
          ctx.fillStyle = ruhig || Math.sin(t / 900 + s.d) > -0.5 ? "#ffffff" : "#8890b0";
          ctx.fillRect(s.x, s.y, 1, 1);
        }
      }
      if (himmel != null && satz.unterWasser) {
        // Lichtfleck an der Wasseroberfläche wandert mit der Zeit
        const sx = Math.round(12 + himmel * (PB - 24));
        ctx.fillStyle = nacht ? "rgba(200,220,255,0.18)" : "rgba(255,255,255,0.35)";
        for (let y = 0; y < 6; y++) {
          const w = 26 - y * 4;
          for (let x = -w; x <= w; x++) if ((x + y) % 2 === 0 || y < 2) ctx.fillRect(sx + x, y, 1, 1);
        }
      } else if (himmel != null) {
        const sx = 12 + himmel * (PB - 24);
        const sy = satz.bogen.rand - Math.sin(himmel * Math.PI) * (satz.bogen.rand - satz.bogen.scheitel);
        if (nacht) {
          kreis(ctx, sx, sy, 4, "#f1edd6");
          kreis(ctx, sx + 2, sy - 1, 3, mische(oben, unten, 0.2));
        } else {
          kreis(ctx, sx, sy, 6, mische("#ffd970", unten, 0.5));
          kreis(ctx, sx, sy, 5, "#ffd970");
        }
      }

      // Land (einmal je Szene und Tageszeit gezeichnet)
      const key = `${szene.id}:${nacht}`;
      if (!land || land.key !== key) {
        const bild = document.createElement("canvas");
        bild.width = roh.width;
        bild.height = roh.height;
        const bctx = bild.getContext("2d")!;
        let fertig = true;
        if (satz.bild) {
          const vorlage = ladeBild(nacht ? satz.bild.nacht : satz.bild.tag);
          if (vorlage) {
            // fertige Pixel-Art (genau 160 × 90) bleibt scharf, größere Bilder werden weich verkleinert
            const passt = vorlage.naturalWidth === bild.width && vorlage.naturalHeight === bild.height;
            bctx.imageSmoothingEnabled = !passt;
            bctx.imageSmoothingQuality = "high";
            bctx.drawImage(vorlage, 0, 0, bild.width, bild.height);
          } else fertig = false;
        } else {
          bctx.setTransform(bild.width / PB, 0, 0, bild.width / PB, 0, 0);
          satz.hintergrund?.(bctx, nacht);
        }
        if (fertig) land = { key, bild };
        else ctx.drawImage(bild, 0, 0, PB, PH);
      }
      if (land) ctx.drawImage(land.bild, 0, 0, PB, PH);

      // Tiere, hinten zuerst
      const nachTier = new Map(szene.tiere.map(x => [x.id, x]));
      const aufl = satz.aufloesung ?? 1;
      const maleAnimiert = (s: Sichtung, fliehend: boolean, fig: AnimFigur) => {
        const alter = jetzt - s.seit;
        if (fliehend && !flucht.current.has(s.nr)) flucht.current.set(s.nr, jetzt);
        const fluchtMs = fliehend ? jetzt - flucht.current.get(s.nr)! : 0;
        const { name, zeit } = ruhig ? { name: "sitzen", zeit: 0 } : ablaufFuer(fig, alter, s.nr * 7919, fliehend, fluchtMs);
        const { bild, dy } = bildImAblauf(fig, name, zeit);
        const cv = spriteCanvas(fig.bilder[bild], paletteVon(fig), s.gespiegelt, `${szene.id}:${s.tierId}:${bild}`);
        // Figurpixel = Bühnenpixel: in 160 × 90-Koordinaten durch die Auflösung teilen
        const b = cv.width / aufl;
        const h = cv.height / aufl;
        const rund = (v: number) => Math.round(v * aufl) / aufl;
        let x = s.x * PB - b / 2;
        let y = s.y * PH - (fig.fuss + 1) / aufl - dy / aufl;
        let alpha = ruhig ? 1 : Math.min(1, alter / 1200);
        if (fliehend) {
          const fp = fluchtMs / 1800;
          x += fp * fp * 200 * (s.gespiegelt ? -1 : 1);
          y -= fp * fp * 40;
          alpha = Math.max(0, 1 - fp * 0.8);
        }
        ctx.globalAlpha = alpha * 0.2;
        ctx.fillStyle = "#000";
        if (!fliehend) ctx.fillRect(rund(s.x * PB - b * 0.28), rund(s.y * PH), rund(b * 0.56), 1 / aufl * 2);
        ctx.globalAlpha = alpha;
        ctx.drawImage(cv, rund(x), rund(y), b, h);
        ctx.globalAlpha = 1;
      };
      // Fabelwesen aus einem Bogen (64 × 64 je Bild, Figurpixel = Bühnenpixel)
      const maleBogen = (s: Sichtung, fliehend: boolean, id: string, fig: KreaturFigur) => {
        // kleine Wesen: eigener, klein gezeichneter Bühnenbogen 1 : 1
        const klein = fig.buehne != null;
        const quelle = ladeBild(klein ? kreaturBuehne(id) : kreaturBild(id));
        const tier = nachTier.get(s.tierId);
        if (!quelle || !tier) return;
        const alter = jetzt - s.seit;
        if (fliehend && !flucht.current.has(s.nr)) flucht.current.set(s.nr, jetzt);
        const fluchtMs = fliehend ? jetzt - flucht.current.get(s.nr)! : 0;
        // was es gerade tut; beim Fliehen bleibt der letzte Stand und es rennt in Blickrichtung
        let w = wandel.current.get(s.nr);
        if (!w) { w = neuerWandel(s, tier); wandel.current.set(s.nr, w); }
        let stand: Stand | null = null;
        if (!ruhig) {
          stand = fliehend ? (fluchtStand.current.get(s.nr) ?? w.stand(alter)) : w.stand(alter);
          if (fliehend) fluchtStand.current.set(s.nr, stand);
        }
        const { k, dy } = kreaturBildJetzt(fig, stand, fliehend && !ruhig, fluchtMs);
        const o = bildOrt(k);
        // Größe aus der Szene; Fliegendes oben gilt als mittlere Tiefe statt als weit weg
        const hoch = tier.groesse * PH * (0.45 + 0.65 * Math.max(s.y, 0.7)) * aufl;
        const px = (klein ? 1 : bogenPixel(fig, hoch)) / aufl;
        const mass = fig.mass * (fig.buehne ?? 1);
        const b = KREATUR_SEITE * px;
        const rund = (v: number) => Math.round(v * aufl) / aufl;
        const rechts = stand?.rechts ?? !s.gespiegelt;
        const fussX = (s.x + (stand?.dx ?? 0)) * PB;
        const fussY = (s.y + (stand?.dy ?? 0)) * PH;
        let x = fussX - b / 2;
        const y = fussY - ((klein ? fig.buehneFuss : fig.fuss) + 1 + dy) * px;
        let alpha = ruhig ? 1 : Math.min(1, alter / 1200);
        if (fliehend) {
          const fp = fluchtMs / 1800;
          x += fp * fp * 200 * (rechts ? 1 : -1);
          alpha = Math.max(0, 1 - fp * 0.8);
        }
        ctx.globalAlpha = alpha * 0.2;
        ctx.fillStyle = "#000";
        if (!fliehend && !fig.fliegt) ctx.fillRect(rund(fussX - mass * px * 0.3), rund(s.y * PH), rund(mass * px * 0.6), 2 / aufl);
        ctx.globalAlpha = alpha;
        const gespiegelt = spiegeln(fig, rechts);
        ctx.save();
        ctx.translate(rund(x) + (gespiegelt ? b : 0), rund(y));
        if (gespiegelt) ctx.scale(-1, 1);
        ctx.drawImage(quelle, o.x, o.y, KREATUR_SEITE, KREATUR_SEITE, 0, 0, b, b);
        ctx.restore();
        ctx.globalAlpha = 1;
      };
      const male = (s: Sichtung, fliehend: boolean) => {
        const fig = satz.animiert?.[s.tierId];
        if (fig) { maleAnimiert(s, fliehend, fig); return; }
        const bogen = bogenVon(szene.id, s.tierId);
        if (bogen) { maleBogen(s, fliehend, bogen, figurFuer(bogen)!); return; }
        const zeilen = satz.tiere[s.tierId];
        const tier = nachTier.get(s.tierId);
        if (!zeilen || !tier) return;
        const bild = spriteCanvas(zeilen, satz.palette, s.gespiegelt, `${szene.id}:${s.tierId}`);
        let [dx, dy] = versatz(s, tier.ruhe, t, ruhig);
        let alpha = ruhig ? 1 : Math.min(1, (jetzt - s.seit) / 2000);
        if (fliehend) {
          if (!flucht.current.has(s.nr)) flucht.current.set(s.nr, jetzt);
          const fp = (jetzt - flucht.current.get(s.nr)!) / 1600;
          dx += Math.round(fp * fp * 180) * (s.gespiegelt ? -1 : 1);
          dy = 0;
          alpha = Math.max(0, 1 - fp);
        }
        const x = Math.round(s.x * PB - bild.width / 2) + dx;
        const y = Math.round(s.y * PH - bild.height + (satz.fuss?.[s.tierId] ?? 0)) + dy;
        ctx.globalAlpha = alpha * 0.18;
        ctx.fillStyle = "#000";
        if (!satz.fuss?.[s.tierId]) ctx.fillRect(x + 2, Math.round(s.y * PH), bild.width - 4, 1);
        ctx.globalAlpha = alpha;
        ctx.drawImage(bild, x, y);
        ctx.globalAlpha = 1;
      };
      [...tiere].sort((a, b) => a.y - b.y).forEach(s => male(s, false));
      geflohen.forEach(s => male(s, true));
      if (geflohen.length === 0) {
        flucht.current.clear();
        fluchtStand.current.clear();
        const da = new Set(tiere.map(s => s.nr));
        for (const nr of wandel.current.keys()) if (!da.has(nr)) wandel.current.delete(nr);
      }

      satz.vordergrund?.(ctx, nacht);
      if (nacht) {
        ctx.fillStyle = "rgba(27,35,80,0.22)";
        ctx.fillRect(0, 0, PB, PH);
      }

      // Zu laut: grauer Schleier im Schachbrett, Wolken ziehen herein
      if (nebel > 0) {
        ctx.globalAlpha = nebel * 0.55;
        ctx.fillStyle = satz.wolke;
        for (let y = 0; y < PH; y++) for (let x = (y % 2); x < PB; x += 2) ctx.fillRect(x, y, 1, 1);
        if (satz.unterWasser) {
          // trübes Wasser: Schwebeteilchen statt Wolken
          ctx.globalAlpha = Math.min(1, nebel * 1.2);
          ctx.fillStyle = "#c9c2a4";
          for (let i = 0; i < 60; i++) {
            const x = (i * 37 + Math.round(ruhig ? 0 : t / 400)) % PB;
            const y = (i * 23 + Math.round(ruhig ? 0 : Math.sin(t / 900 + i) * 2)) % PH;
            ctx.fillRect(x, (y + PH) % PH, 1, 1);
          }
          ctx.globalAlpha = 1;
          return;
        }
        ctx.globalAlpha = Math.min(1, nebel * 1.4);
        const ab = Math.round((1 - nebel) * -30);
        wolke(ctx, 24, 10 + ab, 1.3, satz.wolke);
        wolke(ctx, 76, 6 + ab, 1.6, mische(satz.wolke, "#ffffff", 0.12));
        wolke(ctx, 132, 12 + ab, 1.4, satz.wolke);
        wolke(ctx, 52, 24 + ab, 1, mische(satz.wolke, "#000000", 0.08));
        wolke(ctx, 108, 26 + ab, 1.1, satz.wolke);
        ctx.globalAlpha = 1;
      }
    };

    const runde = (t: number) => {
      if (!laeuft) return;
      if (t - zuletzt > 80) { zuletzt = t; zeichne(t); zeigen(); }
      requestAnimationFrame(runde);
    };
    requestAnimationFrame(runde);
    return () => { laeuft = false; };
  }, []);

  return (
    <canvas ref={leinwand} width={PB} height={PH} role="img" aria-label={props.szene.name}
      className="block w-full h-full object-cover" style={{ imageRendering: "pixelated" }} />
  );
}

function TierBild({ szene, tier, groesse }: { szene: string; tier: string; groesse: number }) {
  const bogen = bogenVon(szene, tier);
  if (bogen) return <KreaturStandbild id={bogen} groesse={groesse} />;
  return <SpriteBild szene={szene} tier={tier} groesse={groesse} />;
}

function SpriteBild({ szene, tier, groesse }: { szene: string; tier: string; groesse: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const satz = SAETZE[szene];
  const fig = satz?.animiert?.[tier];
  const zeilen = fig ? fig.bilder[fig.animationen.sitzen?.bilder[0] ?? Object.keys(fig.bilder)[0]] : satz?.tiere[tier];
  useEffect(() => {
    const c = ref.current;
    if (!c || !zeilen || !satz) return;
    const bild = spriteCanvas(zeilen, fig ? paletteVon(fig) : satz.palette, false, `${szene}:${tier}:bild`);
    c.width = bild.width;
    c.height = bild.height;
    c.getContext("2d")!.drawImage(bild, 0, 0);
  }, [zeilen, satz, szene, tier]);
  if (!zeilen) return <span style={{ width: groesse, height: groesse, display: "inline-block" }} />;
  const { b, h } = spriteMasse(zeilen);
  const k = groesse / Math.max(b, h);
  return <canvas ref={ref} aria-hidden style={{ width: b * k, height: h * k, imageRendering: "pixelated", display: "block", margin: "auto" }} />;
}

export const PIXEL_STIL: StilDef = {
  id: "pixel",
  name: "Pixel",
  Buehne: PixelBuehne,
  TierBild,
  hatTier: (szene, tier) => !!(SAETZE[szene]?.tiere[tier] || SAETZE[szene]?.animiert?.[tier] || bogenVon(szene, tier)),
};

/** Für Tests: alle Sätze mit Palette, um Zeichen ohne Farbe zu finden. */
export const PIXEL_SAETZE = SAETZE;
