/** Die bewegte Pixelwelt: ruhendes Bild im Speicher, darüber alles, was lebt. */
import { GRANA, zeichneChloroplast } from "./chloroplast";
import { erzeugeGewebe, zeichneGewebe, zeichneSpalt, type Chloroplast, type Gewebe } from "./gewebe";
import { oeffnung, STAERKE_MAX, type EreignisArt, type Haushalt, type Umwelt } from "./modell";
import { DUNKLER, F, HELLER } from "./palette";
import { BREIT, HOCH, neuesBild, hash2, schwelle, Stift, type PixelBild, type SichtUm } from "./raster";
import { ChloroplastStufe, BAU } from "./stromChloroplast";
import { GewebeStufe } from "./stromGewebe";
import { ZellStufe } from "./stromZelle";
import { stemple, zeichen } from "./symbole";
import { vorlauf, type Stufe, type TeilchenOrt } from "./teilchen";
import { TEIL_NR } from "./teile";
import { INNEN_AB, zeichneSzene } from "./zelle";

export interface WeltZustand { u: Umwelt; h: Haushalt; t: number; gewaehlt: number; ruhig: boolean }
export interface Welt {
  zeichne(bild: PixelBild, sicht: SichtUm, z: WeltZustand): void;
  schritt(dt: number, sicht: SichtUm, e: EreignisArt[], z: WeltZustand): void;
}

/** Ab diesem Maßstab (µm je Pixel) ist das Blatt nur noch Bänder: nichts bewegt sich. */
const FERN = 2.6;

/** Zeichenart bei der Bildbreite b: ferne Bänder, Gewebe oder das Innere der Zellen. */
const art = (b: number) => (b / BREIT > FERN ? 0 : b / BREIT >= INNEN_AB ? 1 : 2);

const begrenzt = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Anteil jeder Stufe bei der Bildbreite b (µm). */
export function gewichte(b: number): [number, number, number] {
  return [
    begrenzt((600 - b) / 120) * begrenzt((b - 110) / 40),
    begrenzt((160 - b) / 50) * begrenzt((b - 18) / 8),
    begrenzt((26 - b) / 8),
  ];
}

/** Heller Rand um das gewählte Teil; mit `takt` wandert er. */
export function umrande(bild: PixelBild, teil: number, takt?: number): void {
  const t = bild.teil;
  for (let y = 1; y < HOCH - 1; y++) {
    for (let x = 1, i = y * BREIT + 1; x < BREIT - 1; x++, i++) {
      if (t[i] === teil && (t[i - 1] !== teil || t[i + 1] !== teil || t[i - BREIT] !== teil || t[i + BREIT] !== teil)) {
        bild.farbe[i] = takt === undefined || (((x + y) >> 2) + takt) % 2 === 0 ? F.glanz : F.licht;
      }
    }
  }
}

/** Palisaden-Chloroplasten weichen dem grellen Licht an die Seiten aus (f = 1) oder sammeln sich an den Enden (f = -1). */
function verschoben(g: Gewebe, f: number): Gewebe {
  if (!f) return g;
  const palisaden = new Map(g.palisaden.map((z) => [z.id, z]));
  const chloroplasten = g.chloroplasten.map((c, i): Chloroplast => {
    const z = palisaden.get(c.zelle);
    // der Ziel-Chloroplast bleibt, wo er ist
    if (!z || i === 0) return c;
    const mitte = (z.oben + z.unten) / 2;
    const seite = c.x < z.cx ? -1 : 1;
    const anDerWand = Math.abs(c.x - z.cx) > z.breite * 0.22 && c.y > z.oben + 6 && c.y < z.unten - 6;
    if (f > 0) {
      if (anDerWand) return c;
      const y = begrenzt(c.y, z.oben + 7, z.unten - 7);
      const x = (seite < 0 ? z.links(y) : z.rechts(y)) - seite * 1.8;
      return { ...c, x: c.x + (x - c.x) * f, y: c.y + (y - c.y) * f, winkel: c.winkel + (Math.PI / 2 - c.winkel) * f };
    }
    if (!anDerWand) return c;
    const ende = c.y < mitte ? z.oben + 6.5 : z.unten - 6.5;
    const y = c.y + (ende - c.y) * -f * 0.45;
    return { ...c, y, x: c.x + (seite < 0 ? z.links(y) - z.links(c.y) : z.rechts(y) - z.rechts(c.y)) };
  });
  const jeZelle = new Map<number, Chloroplast[]>();
  for (const c of chloroplasten) {
    const l = jeZelle.get(c.zelle);
    if (l) l.push(c);
    else jeZelle.set(c.zelle, [c]);
  }
  return { ...g, chloroplasten, jeZelle };
}

/** Zusammenhängende Flecken eines Teils: ihre Nummer je Pixel und die Pixel je Fleck. */
function flecken(teil: Uint8Array, nr: number): { karte: Int16Array; liste: number[][] } {
  const karte = new Int16Array(teil.length).fill(-1);
  const liste: number[][] = [];
  for (let i = 0; i < teil.length; i++) {
    if (teil[i] !== nr || karte[i] >= 0) continue;
    const n = liste.length, pixel = [i];
    karte[i] = n;
    for (let k = 0; k < pixel.length; k++) {
      const p = pixel[k], x = p % BREIT;
      for (const q of [x > 0 ? p - 1 : -1, x < BREIT - 1 ? p + 1 : -1, p - BREIT, p + BREIT]) {
        if (q >= 0 && q < teil.length && teil[q] === nr && karte[q] < 0) { karte[q] = n; pixel.push(q); }
      }
    }
    liste.push(pixel);
  }
  return { karte, liste };
}

interface Perle { pixel: number[]; dx: number; dy: number; phase: number }

export function neueWelt(): Welt & { teilchen(): (TeilchenOrt & { stufe: number })[] } {
  const g = erzeugeGewebe(1);
  const ruhe = neuesBild();
  let stand = "", letzte = "", letzteB = 0, dauer = 0, ausgelassen = 0;
  let cache: SichtUm = { x: 0, y: 0, b: 1 };
  let perlen: Perle[] = [], perlenKarte: Int16Array | null = null;
  const spalte = new Int32Array(BREIT);

  /* ---- langsame Größen ---- */
  let uhr = 0, offen = -1, verschiebung = 0, korn = -1, phloemBis = 0;
  const blitze = new Map<string, number>();
  const chlName = (c: { zelle: number; x: number }) => `${c.zelle} ${Math.round(c.x * 4)}`;
  const blitz = (c: Chloroplast) => blitze.set(chlName(c), uhr + 0.5);
  let gewebeJetzt = g, verschobenFuer = 0;

  /* ---- Mitochondrien aus dem gezeichneten Zellbild ---- */
  let mito: { x: number; y: number }[] | null = null;
  const mitoOrte = () => {
    if (mito) return mito;
    const bild = neuesBild(), stift = new Stift(bild, { x: 8, y: -25.5, b: 72 });
    zeichneSzene(stift, g, { t: 0, staerke: 0.3 });
    const z = g.palisaden.find((p) => p.id === g.chloroplasten[0].zelle)!;
    mito = flecken(bild.teil, TEIL_NR.mit).liste.filter((p) => p.length > 12).map((p) => ({
      x: stift.xUm(p.reduce((s, i) => s + (i % BREIT), 0) / p.length),
      y: stift.yUm(p.reduce((s, i) => s + ((i / BREIT) | 0), 0) / p.length),
    })).filter((m) => m.x > z.links(m.y) && m.x < z.rechts(m.y));
    return mito;
  };

  const bauStufen = () => {
    const chl = new ChloroplastStufe();
    const gew = new GewebeStufe(g, blitz, () => { phloemBis = uhr + 0.6; });
    const zelle = new ZellStufe(g, blitz, mitoOrte);
    return { alle: [gew, zelle, chl] as Stufe[], chl };
  };
  const lebend = bauStufen();
  const aktiv = [false, false, false];
  // Standbild für »weniger Bewegung«: einmal vorlaufen, dann bleibt es stehen
  const still = bauStufen(), stillFuer = ["", "", ""];

  const bereite = (i: number, z: WeltZustand) => {
    if (z.ruhig) {
      const key = `${z.u.licht} ${z.u.co2} ${z.u.temp}`;
      if (stillFuer[i] !== key) {
        stillFuer[i] = key;
        still.alle[i].leeren();
        vorlauf(still.alle[i], z.u, z.h, 14);
      }
      return still.alle[i];
    }
    if (!aktiv[i]) {
      aktiv[i] = true;
      lebend.alle[i].leeren();
      vorlauf(lebend.alle[i], z.u, z.h, 6);
    }
    return lebend.alle[i];
  };

  /* ---- ruhendes Bild ---- */
  function male(sicht: SichtUm, z: WeltZustand) {
    ruhe.farbe.fill(0);
    ruhe.teil.fill(0);
    const stift = new Stift(ruhe, sicht);
    if (stift.px >= INNEN_AB) zeichneGewebe(stift, gewebeJetzt, { chloroplasten: false, spalt: stift.px > FERN });
    else zeichneSzene(stift, gewebeJetzt, { t: 0, staerke: Math.max(0, korn) });
    perlen = [];
    perlenKarte = null;
    if (stift.px < INNEN_AB) {
      const f = flecken(ruhe.teil, TEIL_NR.chl);
      perlenKarte = f.karte;
      const ziel = g.chloroplasten[0];
      const zx = stift.sx(ziel.x), zy = stift.sy(ziel.y);
      const zielFleck = zx >= 0 && zy >= 0 && zx < BREIT && zy < HOCH ? f.karte[zy * BREIT + zx] : -1;
      perlen = f.liste.map((pixel, n) => {
        let x0 = BREIT, x1 = 0, y0 = HOCH, y1 = 0;
        for (const i of pixel) {
          const x = i % BREIT, y = (i / BREIT) | 0;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        const hoch = y1 - y0 > x1 - x0, fest = n === zielFleck || pixel.length > 9000;
        return { pixel, dx: fest || hoch ? 0 : 1, dy: fest || !hoch ? 0 : 1, phase: hash2(Math.round(stift.xUm(x0)), Math.round(stift.yUm(y0)), 5) };
      });
    }
    cache = { ...sicht };
  }

  /** Lässt sich der Ausschnitt aus dem alten Bild nehmen, ohne dass Rand oder Zeichenart fehlen? */
  function reicht(sicht: SichtUm): boolean {
    const q = sicht.b / cache.b, luft = (cache.b * 1.02 - sicht.b) / 2;
    return art(cache.b) === art(sicht.b) && q > 0.6
      && Math.abs(sicht.x - cache.x) <= luft && Math.abs(sicht.y - cache.y) <= (luft * HOCH) / BREIT;
  }

  /** Das alte ruhende Bild auf den neuen Ausschnitt umrechnen (nächster Nachbar). */
  function umrechnen(bild: PixelBild, sicht: SichtUm) {
    const px = sicht.b / BREIT, alt = cache.b / BREIT;
    const ax = (sicht.x - sicht.b / 2 - (cache.x - cache.b / 2)) / alt;
    const ay = (sicht.y - (px * HOCH) / 2 - (cache.y - (alt * HOCH) / 2)) / alt;
    const q = px / alt;
    for (let x = 0; x < BREIT; x++) spalte[x] = begrenzt(Math.floor(ax + (x + 0.5) * q), 0, BREIT - 1);
    for (let y = 0; y < HOCH; y++) {
      const von = begrenzt(Math.floor(ay + (y + 0.5) * q), 0, HOCH - 1) * BREIT;
      for (let x = 0; x < BREIT; x++) {
        bild.farbe[y * BREIT + x] = ruhe.farbe[von + spalte[x]];
        bild.teil[y * BREIT + x] = ruhe.teil[von + spalte[x]];
      }
    }
  }

  function grund(bild: PixelBild, sicht: SichtUm, z: WeltZustand) {
    const ansicht = `${sicht.x} ${sicht.y} ${sicht.b}`;
    const nah = sicht.b / BREIT < INNEN_AB;
    const neu = `${ansicht} ${sicht.b / BREIT > FERN ? 0 : verschobenFuer} ${nah ? korn : 0}`;
    const bewegtSich = ansicht !== letzte, hinaus = sicht.b > letzteB;
    letzte = ansicht;
    letzteB = sicht.b;
    if (neu !== stand) {
      // Beim Zoomen auf langsamen Geräten nur jedes paar Bild scharf zeichnen
      const jedes = dauer > 50 ? 4 : dauer > 30 ? 3 : dauer > 12 ? 2 : 1;
      if (!stand || !bewegtSich || ++ausgelassen >= jedes || !reicht(sicht)) {
        const anfang = performance.now();
        // beim Herauszoomen etwas mehr zeichnen, damit auch die nächsten Bilder hineinpassen
        const weit = bewegtSich && hinaus && jedes > 1 && art(sicht.b * 1.2) === art(sicht.b);
        male(weit ? { ...sicht, b: sicht.b * 1.2 } : sicht, z);
        dauer = performance.now() - anfang;
        stand = weit ? "weit" : neu;
        ausgelassen = 0;
      }
    }
    if (cache.x === sicht.x && cache.y === sicht.y && cache.b === sicht.b) {
      bild.farbe.set(ruhe.farbe);
      bild.teil.set(ruhe.teil);
      return true;
    }
    umrechnen(bild, sicht);
    return false;
  }

  /* ---- Chloroplasten ---- */
  const wackel = (phase: number, T: number) => [-1, 0, 1, 0][Math.floor(T * (2 + phase) + phase * 4) & 3];

  function perlenWackeln(bild: PixelBild, T: number) {
    const { farbe, teil } = bild;
    for (const p of perlen) {
      const w = wackel(p.phase, T);
      const d = w * (p.dx + p.dy * BREIT);
      if (!d) continue;
      for (const i of p.pixel) {
        const q = i + d;
        if (q < 0 || q >= farbe.length) continue;
        farbe[q] = ruhe.farbe[i];
        teil[q] = ruhe.teil[i];
        // die frei werdende Stelle bekommt, was dahinter liegt
        const h = i - d;
        if (h >= 0 && h < farbe.length && perlenKarte![h] !== perlenKarte![i]) {
          farbe[i] = ruhe.farbe[h];
          teil[i] = ruhe.teil[h];
        }
      }
    }
  }

  function perlenBlitzen(bild: PixelBild, stift: Stift) {
    if (!perlenKarte) return;
    for (const c of g.jeZelle.get(g.chloroplasten[0].zelle) ?? []) {
      if ((blitze.get(chlName(c)) ?? 0) <= uhr) continue;
      const x = stift.sx(c.x), y = stift.sy(c.y);
      if (x < 0 || y < 0 || x >= BREIT || y >= HOCH) continue;
      const n = perlenKarte[y * BREIT + x];
      if (n < 0 || !perlen[n].dx && !perlen[n].dy) continue;
      for (const i of perlen[n].pixel) bild.farbe[i] = HELLER[bild.farbe[i]];
      stift.setze(x - 2, y - 2, F.glanz);
    }
  }

  function gewebeChloroplasten(stift: Stift, T: number) {
    const [a, b] = g.stoma.ids;
    const px = stift.px;
    for (const c of gewebeJetzt.chloroplasten) {
      if (c.zelle === a || c.zelle === b) continue;
      const phase = hash2(c.zelle, Math.round(c.y * 3), 3);
      const w = T ? wackel(phase, T) * px : 0;
      const x = c.x + Math.cos(c.winkel) * w, y = c.y + Math.sin(c.winkel) * w;
      if (x < stift.x0 - 6 || x > stift.x0 + stift.sicht.b + 6) continue;
      const teil = stift.bild.teil[begrenzt(stift.sy(c.y), 0, HOCH - 1) * BREIT + begrenzt(stift.sx(c.x), 0, BREIT - 1)];
      zeichneChloroplast(stift, x, y, c.laenge, c.dicke, c.winkel, teil, c.hell);
      if (!T || (blitze.get(chlName(c)) ?? 0) <= uhr) continue;
      const r = c.laenge / 2, cos = Math.cos(c.winkel), sin = Math.sin(c.winkel);
      stift.feld({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, (qx, qy, sx, sy) => {
        const u = ((qx - x) * cos + (qy - y) * sin) / r, v = ((qy - y) * cos - (qx - x) * sin) / (c.dicke / 2);
        const i = sy * BREIT + sx;
        if (u * u + v * v < 1.1) stift.bild.farbe[i] = HELLER[HELLER[stift.bild.farbe[i]]];
      });
      stift.punkt(x - px, y - px, F.glanz);
    }
  }

  /* ---- Licht, Saft, Glitzern ---- */
  function lichtschaechte(bild: PixelBild, stift: Stift, licht: number, T: number) {
    const n = Math.min(5, Math.round(licht / 400));
    const px = stift.px;
    const stark = begrenzt((px - 0.05) / 0.1);
    if (!n || !stark) return;
    const bahnen = [22, -40, 70, -88, 114].slice(0, n).map((u, k) => ({
      u: u + Math.sin(Math.floor(T * 8) / 8 * 0.17 + k * 2.1) * 6, halb: 4 + (k % 3) * 1.6,
    }));
    const { farbe, teil } = bild;
    for (let sy = 0; sy < HOCH; sy++) {
      const y = stift.yUm(sy);
      const tief = begrenzt(1 - (y + 62) / 105) * stark;
      if (tief <= 0 || y < -74) continue;
      for (const b of bahnen) {
        const mitte = b.u + y * 0.44;
        const a = Math.max(0, stift.sx(mitte - b.halb)), e = Math.min(BREIT - 1, stift.sx(mitte + b.halb));
        for (let sx = a; sx <= e; sx++) {
          const i = sy * BREIT + sx;
          const rand = 1 - Math.abs(stift.x0 + (sx + 0.5) * px - mitte) / b.halb;
          // Körper davor fangen mehr Licht als die Luft dahinter
          const luft = teil[i] === 0 || teil[i] === TEIL_NR.ic;
          if (Math.min(1, rand * 2.5) * tief * (luft ? 0.5 : 1.15) > schwelle(sx, sy)) farbe[i] = HELLER[farbe[i]];
        }
      }
    }
  }

  function saefte(bild: PixelBild, T: number) {
    const { farbe, teil } = bild;
    const t6 = Math.floor(T * 6), t3 = Math.floor(T * 3);
    const leuchtet = phloemBis > uhr && T > 0;
    for (let i = 0; i < teil.length; i++) {
      const t = teil[i];
      if (t === TEIL_NR.xy) {
        if (farbe[i] >= F.wasser0 && farbe[i] <= F.wasser2 && hash2(i, t6, 8) < 0.06) farbe[i] = F.wasser3;
      } else if (t === TEIL_NR.ph) {
        const x = i % BREIT, y = (i / BREIT) | 0;
        if (leuchtet) farbe[i] = HELLER[HELLER[farbe[i]]];
        else if ((x * 5 + ((y - t3) % 11) * 3 + 11 * 3) % 23 === 0) farbe[i] = F.zucker2;
      }
    }
  }

  /** Plasmaströmung rund um die Vakuole, wandernder Glanz und atmende Mitochondrien. */
  function zellLeben(bild: PixelBild, stift: Stift, T: number) {
    const z = g.palisaden.find((p) => p.id === g.chloroplasten[0].zelle)!;
    const { farbe, teil } = bild;
    const takt = Math.floor(T * 9) / 9;
    const innen = 1.9, hoch = z.unten - z.oben - 2 * 4, breit = z.breite - 2 * innen, umfang = 2 * (hoch + breit);
    const setze = (x: number, y: number, hell: number) => {
      const sx = stift.sx(x), sy = stift.sy(y);
      if (sx < 0 || sy < 0 || sx >= BREIT || sy >= HOCH) return;
      const i = sy * BREIT + sx;
      if (teil[i] === TEIL_NR.cp || teil[i] === TEIL_NR.vak) farbe[i] = hell === 2 ? HELLER[HELLER[farbe[i]]] : HELLER[farbe[i]];
    };
    for (let k = 0; k < 44; k++) {
      let s = (hash2(k, 1, 77) * umfang + takt * 6) % umfang;
      const quer = (hash2(k, 2, 77) - 0.5) * 1.1;
      for (let j = 0; j < 4; j++, s = (s + stift.px) % umfang) {
        // rechts hinunter, unten nach links, links hinauf, oben nach rechts
        const y = s < hoch ? z.oben + 4 + s : s < hoch + breit ? z.unten - innen + quer : s < 2 * hoch + breit ? z.unten - 4 - (s - hoch - breit) : z.oben + innen + quer;
        const x = s < hoch ? z.rechts(y) - innen + quer : s < hoch + breit ? z.cx + breit / 2 - (s - hoch) : s < 2 * hoch + breit ? z.links(y) + innen + quer : z.cx - breit / 2 + (s - 2 * hoch - breit);
        setze(x, y, j === 3 ? 2 : 1);
      }
    }
    const gx = z.cx - 2 + Math.sin(takt * 0.4) * 1.4, gy = z.oben + 14 + Math.sin(takt * 0.23) * 4;
    for (let j = 0; j < 5; j++) setze(gx + (j > 2 ? (j - 2) * stift.px : 0), gy + Math.min(j, 2) * stift.px, 2);
    const puls = Math.floor(T * 5);
    for (let i = 0; i < teil.length; i++) {
      if (teil[i] === TEIL_NR.mit && Math.sin(puls * 0.9 + (i % BREIT) * 0.02 + ((i / BREIT) | 0) * 0.015) > 0.75) farbe[i] = HELLER[farbe[i]];
    }
  }

  /** Grana blitzen oder ruhen; am Bauplatz füllt sich der Sechsring. */
  function chloroplastLeben(bild: PixelBild, stift: Stift, stufe: ChloroplastStufe, z: WeltZustand, w: number) {
    const { farbe, teil } = bild;
    const ziel = g.chloroplasten[0];
    const dunkel = z.u.licht < 40;
    const an = GRANA.map((_, i) => !z.ruhig && (stufe.leuchtet.get(i) ?? 0) > stufe.uhr);
    if (dunkel || an.some(Boolean)) {
      for (let sy = 0, i = 0; sy < HOCH; sy++) {
        for (let sx = 0; sx < BREIT; sx++, i++) {
          if (teil[i] !== TEIL_NR.gr) continue;
          if (dunkel) { farbe[i] = DUNKLER[farbe[i]]; continue; }
          const u = stift.xUm(sx) - ziel.x, v = stift.yUm(sy) - ziel.y;
          const n = GRANA.findIndex((gr, k) => an[k] && !gr.hinten && Math.abs(u - gr.u) < gr.breite / 2 + 0.06 && Math.abs(v - gr.v) < gr.hoehe / 2 + 0.06);
          if (n >= 0) farbe[i] = HELLER[HELLER[farbe[i]]];
        }
      }
    }
    if (stift.px > 0.035 || w < 0.5) return;
    const cx = stift.sx(BAU.x), cy = stift.sy(BAU.y);
    const r = Math.round(0.31 / stift.px);
    const voll = Math.max(0, Math.min(6, Math.floor(z.h.baustein)));
    const hell = !z.ruhig && stufe.bauBlitz > stufe.uhr;
    const ecke = (k: number): [number, number] => [cx + Math.round(Math.cos(((k - 2) * Math.PI) / 3) * r), cy + Math.round(Math.sin(((k - 2) * Math.PI) / 3) * r)];
    // gepunkteter Grundriss, zwischen belegten Plätzen fest verbunden
    for (let k = 0; k < 6; k++) {
      const [ax, ay] = ecke(k), [bx, by] = ecke(k + 1);
      const fest = k + 1 < voll || voll === 6;
      for (let s = 0; s <= r; s++) {
        if (!fest && s % 4 > 1) continue;
        const x = Math.round(ax + ((bx - ax) * s) / r), y = Math.round(ay + ((by - ay) * s) / r);
        stift.setze(x, y + 1, F.nacht);
        stift.setze(x, y, hell ? F.glanz : fest ? F.zucker2 : F.haut2);
      }
    }
    const groesse = stift.px < 0.025 ? 2 : 1;
    for (let k = 0; k < 6; k++) {
      const [x, y] = ecke(k);
      if (k < voll) { stemple(bild, zeichen("c", groesse), x, y); continue; }
      // freier Platz: kleiner dunkler Napf mit hellem Rand
      for (let j = -3; j <= 3; j++) {
        for (let i = -3; i <= 3; i++) {
          const d = i * i + j * j;
          if (d <= 11) stift.setze(x + i, y + j, d > 5 ? F.haut2 : F.nacht);
        }
      }
    }
    if (hell) for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]) stift.setze(cx + dx, cy + dy, F.glanz);
  }

  return {
    zeichne(bild, sicht, z) {
      const T = z.ruhig ? 0 : z.t;
      const px = sicht.b / BREIT;
      const o = oeffnung(z.u);
      const f = z.u.licht > 1400 ? begrenzt((z.u.licht - 1400) / 300) : -begrenzt((250 - z.u.licht) / 250);
      const staerke = begrenzt(z.h.staerke / STAERKE_MAX);
      if (z.ruhig || offen < 0) { offen = o; verschiebung = f; }
      if (z.ruhig || korn < 0 || Math.abs(korn - staerke) > 0.07) korn = Math.round(staerke * 16) / 16;
      const fq = Math.round(verschiebung * 8) / 8;
      if (fq !== verschobenFuer) { verschobenFuer = fq; gewebeJetzt = verschoben(g, fq); }

      const scharf = grund(bild, sicht, z);
      const stift = new Stift(bild, sicht);
      const gew = gewichte(sicht.b);
      if (px <= FERN) {
        if (px >= INNEN_AB) {
          gewebeChloroplasten(stift, T);
          zeichneSpalt(stift, g, offen + (z.ruhig ? 0 : 0.02 * Math.sin(Math.floor(T * 8) * 0.25)));
        } else {
          if (scharf && !z.ruhig) { perlenWackeln(bild, T); perlenBlitzen(bild, stift); }
        }
        if (!z.ruhig) lichtschaechte(bild, stift, z.u.licht, T);
        saefte(bild, T);
        if (px < 0.27 && !z.ruhig) zellLeben(bild, stift, T);
      }
      const stufen = gew.map((w, i) => (w > 0 && px <= FERN ? bereite(i, z) : null));
      if (stufen[2]) chloroplastLeben(bild, stift, stufen[2] as ChloroplastStufe, z, gew[2]);
      if (z.gewaehlt) umrande(bild, z.gewaehlt, Math.floor(T / 0.4));
      stufen.forEach((s, i) => {
        if (!s) return;
        const groesse = i === 0 ? 0 : i === 1 ? (px < 0.09 ? 2 : 1) : px < 0.025 ? 2 : px < 0.04 ? 1 : 0;
        s.schwarm.zeichne(stift, gew[i], groesse, T, z.ruhig);
      });
    },

    schritt(dt, sicht, ereignisse, z) {
      if (z.ruhig) return;
      uhr += dt;
      const zu = 1 - Math.exp(-dt / 0.5);
      offen = offen < 0 ? oeffnung(z.u) : offen + (oeffnung(z.u) - offen) * zu;
      const f = z.u.licht > 1400 ? begrenzt((z.u.licht - 1400) / 300) : -begrenzt((250 - z.u.licht) / 250);
      verschiebung += begrenzt(f - verschiebung, -dt / 4, dt / 4);
      const gew = gewichte(sicht.b);
      gew.forEach((w, i) => {
        if (w <= 0 || sicht.b / BREIT > FERN) { aktiv[i] = false; return; }
        const s = bereite(i, z);
        for (const e of ereignisse) s.ereignis(e, z.u);
        s.schritt(dt, z.u);
      });
    },

    teilchen() {
      return lebend.alle.flatMap((s, i) => (aktiv[i] ? s.schwarm.orte().map((o) => ({ ...o, stufe: i })) : []));
    },
  };
}
