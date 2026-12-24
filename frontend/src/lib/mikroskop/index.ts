/** Das Mikroskop auf einem Canvas: ein Zoom vom Baum bis in den Chloroplasten. */
import { abbildung, ladeFotos, SCHNITTLINIE } from "./foto";
import { brutto, neuerHaushalt, oeffnung, schritt, type Haushalt, type Umwelt } from "./modell";
import { lut } from "./palette";
import { BREIT, HOCH, neuesBild } from "./raster";
import { B_ANFANG, B_ENDE, fortschritt, fuelleTextur, neueTextur, zeichneSchnitt } from "./schnitt";
import { TEIL_NR, teilNachNr, type Teil } from "./teile";
import { neueWelt, umrande, type WeltZustand } from "./welt";
import { breiteBei, sichtBei, stationBei, stelleFuer, STATIONEN, Z_SCHNITT, type Sicht, type Station, type StationId } from "./zoom";

export interface Optionen {
  umwelt: Umwelt; geschnitten?: boolean; start?: StationId; bilder?: string;
  aufSicht?(s: { sicht: Sicht; z: number; station: Station }): void;
  /** `ort` in CSS-Pixeln des Canvas. */
  aufTeil?(t: Teil | null, ort: { x: number; y: number } | null): void;
  aufSchnitt?(): void;
  /** Jemand will tiefer zoomen, hat aber noch nicht geschnitten. */
  aufSperre?(): void;
  aufHaushalt?(h: Haushalt, u: Umwelt): void;
  bereit?(g: Griff): void;
  /** Die Aufnahmen ließen sich nicht laden (Offline-Datei): Es geht beim Gewebe los, ohne Schnitt. */
  aufOhneFotos?(): void;
}
export interface Griff {
  setzeUmwelt(u: Umwelt): void; setzeZ(z: number, sofort?: boolean): void; fahreZu(id: StationId): void;
  schneide(): void; waehle(id: string | null): void;
}

/** Ganzer Weg im Zoom in e-Fachen. */
const SPANNE = Math.log(STATIONEN[0].b / STATIONEN[STATIONEN.length - 1].b);
const KNOEPFE = STATIONEN.filter(s => s.knopf);
const begrenzt = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const weich = (v: number) => { const t = begrenzt(v); return t * t * (3 - 2 * t); };
const tagFuer = (licht: number) => licht <= 60 ? .35 * licht / 60 : .35 + .65 * weich((licht - 60) / 840);

/** Fahrt mit gleichem Tempo, sanft an beiden Enden. */
function verlauf(u: number, r: number): number {
  const v = 1 / (1 - r);
  return u < r ? v * u * u / (2 * r) : u > 1 - r ? 1 - v * (1 - u) * (1 - u) / (2 * r) : v * (u - r / 2);
}

function blattFlaeche(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Ersatz, solange klinge.webp fehlt: Rasierklinge mit Langloch, Schneide unten. */
function klingeZeichnen(ctx: CanvasRenderingContext2D, x: number, y: number, b: number, h: number) {
  const stahl = ctx.createLinearGradient(x, y, x + b * .3, y + h);
  stahl.addColorStop(0, "#f4f7fb");
  stahl.addColorStop(.5, "#9aa4b5");
  stahl.addColorStop(1, "#d5dbe6");
  ctx.fillStyle = stahl;
  ctx.beginPath();
  ctx.roundRect?.(x, y, b, h, h * .12);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#eef3fa";
  ctx.fillRect(x + b * .02, y + h * .84, b * .96, h * .12);
  ctx.fillStyle = "#3b4356";
  ctx.beginPath();
  ctx.roundRect?.(x + b * .16, y + h * .4, b * .68, h * .2, h * .1);
  for (const m of [.3, .5, .7]) ctx.roundRect?.(x + b * m - h * .16, y + h * .34, h * .32, h * .32, h * .16);
  ctx.fill();
}

export function mount(canvas: HTMLCanvasElement, o: Optionen): () => void {
  const ruhig = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ctx = canvas.getContext("2d") ?? null;
  const welt = neueWelt();
  const bild = neuesBild();
  const textur = neueTextur();
  const klein = blattFlaeche(BREIT, HOCH), mittel = blattFlaeche(BREIT, HOCH);
  const kleinCtx = ctx && klein.getContext("2d"), mittelCtx = ctx && mittel.getContext("2d");
  const daten = kleinCtx?.createImageData(BREIT, HOCH);
  const klinge = new Image();
  klinge.src = (o.bilder ?? "/mikroskop/") + "klinge.webp";

  let u = o.umwelt, h = neuerHaushalt(), tag = tagFuer(u.licht), tabelle = lut(tag), tabTag = tag;
  let geschnitten = !!o.geschnitten;
  let z = stelleFuer(STATIONEN.find(s => s.id === o.start)?.b ?? STATIONEN[0].b);
  if (!geschnitten) z = Math.min(z, Z_SCHNITT);
  let ziel = z, gemeldet = -1;
  let fahrt: { von: number; nach: number; t: number; dauer: number } | null = null;
  let danach: number | null = null;
  /** Fortschritt der Klinge, ob sie von selbst läuft, und ihr Abflug. */
  let zug = geschnitten ? 1 : 0, selbst = false, flug = geschnitten ? 1 : 0;
  let t = 0, seitHaushalt = 1, gesperrt = -1e9;
  let gewaehlt = 0, ort: { x: number; y: number } | null = null, ortZ = -1;
  let w = 0, hoehe = 0, dpr = 1, sichtbar = true, lebt = true;

  const fotos = ladeFotos(o.bilder ?? "/mikroskop/", () => {
    if (!lebt) return;
    // Ohne Fotos beginnt es beim Gewebe, gezoomt wird nur vom Schnitt aus nach innen.
    geschnitten = true; zug = 1; flug = 1; fahrt = null; danach = null;
    z = ziel = Math.max(z, stelleFuer(250e-6));
    o.aufOhneFotos?.();
    gemeldet = -1;
    melde();
  });
  const zMin = () => (fotos.fehlen() ? Z_SCHNITT : 0);
  const zMax = () => (geschnitten ? 1 : Z_SCHNITT);
  const zustand = (): WeltZustand => ({ u, h, t, gewaehlt, ruhig });

  function melde() {
    if (z === gemeldet) return;
    gemeldet = z;
    const b = breiteBei(z);
    o.aufSicht?.({ sicht: sichtBei(b), z, station: stationBei(b) });
  }

  function sperre() {
    const jetzt = performance.now();
    if (jetzt - gesperrt < 900) return;
    gesperrt = jetzt;
    o.aufSperre?.();
  }

  function abbrechen() {
    if (fahrt) ziel = z;
    fahrt = null;
    danach = null;
  }

  function setzeZ(neu: number, sofort?: boolean) {
    abbrechen();
    if (neu > zMax() + 1e-9 && !geschnitten) sperre();
    ziel = begrenzt(neu, zMin(), zMax());
    if (sofort || ruhig) { z = ziel; melde(); }
  }

  function fahre(nach: number) {
    if (ruhig) { z = ziel = nach; fahrt = null; melde(); return; }
    fahrt = { von: z, nach, t: 0, dauer: Math.max(.8, 9 * Math.abs(nach - z)) };
    ziel = nach;
  }

  function fertigGeschnitten() {
    const weiter = danach ?? stelleFuer(250e-6);
    geschnitten = true; zug = 1; selbst = false; danach = null;
    flug = ruhig ? 1 : 0;
    o.aufSchnitt?.();
    fahre(weiter);
  }

  function fahreZu(id: StationId) {
    const s = STATIONEN.find(x => x.id === id);
    if (!s) return;
    abbrechen();
    selbst = false;
    const nach = Math.max(zMin(), stelleFuer(s.b));
    if (geschnitten || nach <= Z_SCHNITT + 1e-9) { fahre(nach); return; }
    danach = nach;
    if (ruhig) { fertigGeschnitten(); return; }
    if (z < Z_SCHNITT - 1e-3) fahre(Z_SCHNITT);
    else { z = ziel = Z_SCHNITT; selbst = true; }
  }

  function schneide() {
    if (geschnitten) return;
    if (ruhig) { z = ziel = Z_SCHNITT; fertigGeschnitten(); }
    else if (z < Z_SCHNITT - 1e-3) fahreZu("gewebe");
    else selbst = true;
  }

  /* ---- Teile ---- */
  /** Stelle für das Namensschild: der Punkt des Teils, der seiner Mitte am nächsten liegt. */
  function teilOrt(): { x: number; y: number } | null {
    let n = 0, mx = 0, my = 0;
    bild.teil.forEach((v, i) => { if (v === gewaehlt) { n++; mx += i % BREIT; my += (i / BREIT) | 0; } });
    if (!n) return null;
    mx /= n; my /= n;
    let best = 0, weit = Infinity;
    bild.teil.forEach((v, i) => {
      if (v !== gewaehlt) return;
      const d = (i % BREIT - mx) ** 2 + (((i / BREIT) | 0) - my) ** 2;
      if (d < weit) { weit = d; best = i; }
    });
    const k = Math.max(w / BREIT, hoehe / HOCH);
    return {
      x: begrenzt(((w - BREIT * k) / 2 + (best % BREIT + .5) * k) / dpr, 0, w / dpr),
      y: begrenzt(((hoehe - HOCH * k) / 2 + (((best / BREIT) | 0) + .5) * k) / dpr, 0, hoehe / dpr),
    };
  }

  function waehle(id: string | null, beimKlick: { x: number; y: number } | null = null) {
    gewaehlt = id ? TEIL_NR[id] ?? 0 : 0;
    ort = beimKlick;
    ortZ = beimKlick ? z : -1;
    o.aufTeil?.(teilNachNr(gewaehlt), ort);
  }

  /* ---- Zeichnen ---- */
  function pixelbild(deckung: number) {
    if (!ctx || !kleinCtx || !mittelCtx || !daten) return;
    if (Math.abs(tag - tabTag) > .002) { tabTag = tag; tabelle = lut(tag); }
    const rgba = new Uint32Array(daten.data.buffer);
    for (let i = 0; i < rgba.length; i++) rgba[i] = tabelle[bild.farbe[i]];
    kleinCtx.putImageData(daten, 0, 0);
    // erst hart auf ein ganzes Vielfaches, dann weich auf die Zielgröße: keine ungleichen Pixel
    const k = Math.max(w / BREIT, hoehe / HOCH), n = Math.max(1, Math.ceil(k));
    if (mittel.width !== BREIT * n) { mittel.width = BREIT * n; mittel.height = HOCH * n; }
    mittelCtx.imageSmoothingEnabled = false;
    mittelCtx.drawImage(klein, 0, 0, mittel.width, mittel.height);
    ctx.globalAlpha = deckung;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mittel, (w - BREIT * k) / 2, (hoehe - HOCH * k) / 2, BREIT * k, HOCH * k);
    ctx.globalAlpha = 1;
  }

  /** Ort der Klinge auf der Schnittlinie in Canvas-Pixeln. */
  function klingenOrt(sicht: Sicht) {
    const a = abbildung(w, hoehe, sicht);
    const [[x0, y0], [x1, y1]] = SCHNITTLINIE;
    const ax = a.x(x0), ay = a.y(y0), bx = a.x(x1), by = a.y(y1);
    const breit = begrenzt(w / dpr * .2, 96, 220) * dpr;
    const wippen = zug === 0 && !selbst && !ruhig ? Math.sin(t * 3) * 4 * dpr : 0;
    return { ax, ay, bx, by, x: ax + (bx - ax) * zug, y: ay + (by - ay) * zug + wippen, breit };
  }

  function linie(sicht: Sicht, deckung: number) {
    if (!ctx || deckung <= 0) return;
    const k = klingenOrt(sicht);
    const strich = (bis: number, farbe: string, dick: number, versatz: number, muster: number[]) => {
      ctx.strokeStyle = farbe;
      ctx.lineWidth = dick * dpr;
      ctx.setLineDash(muster.map(m => m * dpr));
      ctx.beginPath();
      ctx.moveTo(k.ax, k.ay + versatz * dpr);
      ctx.lineTo(k.ax + (k.bx - k.ax) * bis, k.ay + (k.by - k.ay) * bis + versatz * dpr);
      ctx.stroke();
    };
    ctx.save();
    ctx.globalAlpha = deckung;
    if (!geschnitten) {
      strich(1, "rgba(10,22,34,.55)", 3.5, 0, [7, 6]);
      strich(1, "#fff8d0", 1.5, 0, [7, 6]);
    }
    if (zug > 0) {
      strich(zug, "rgba(10,22,34,.85)", 2.5, 0, []);
      strich(zug, "rgba(255,248,208,.85)", 1, 2, []);
    }
    ctx.restore();
    if (flug >= 1) return;
    // Schneide unten in der Bildmitte; nach dem Schnitt hebt die Klinge nach oben ab
    const gross = k.breit, hoch = klinge.naturalWidth ? gross * klinge.naturalHeight / klinge.naturalWidth : gross * .5;
    const y = k.y - weich(flug) * (k.y + hoch);
    ctx.save();
    ctx.globalAlpha = deckung;
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = 10 * dpr;
    ctx.shadowOffsetY = 6 * dpr;
    ctx.filter = `brightness(${.5 + .5 * tag})`;
    if (klinge.naturalWidth) ctx.drawImage(klinge, k.x - gross / 2, y - hoch * .85, gross, hoch);
    else klingeZeichnen(ctx, k.x - gross / 2, y - hoch * .85, gross, hoch * .85);
    ctx.restore();
  }

  function zeichne() {
    const b = breiteBei(z), sicht = sichtBei(b);
    const um = { x: sicht.x * 1e6, y: sicht.y * 1e6, b: sicht.b * 1e6 };
    const fz = { tag, t, oeffnung: oeffnung(u), brutto: brutto(u) };
    if (b <= B_ENDE * (1 + 1e-9)) {
      welt.zeichne(bild, um, zustand());
      pixelbild(1);
    } else if (geschnitten && b < B_ANFANG * (1 - 1e-9)) {
      const p = fortschritt(b);
      if (ctx) {
        fuelleTextur(textur, welt, { ...zustand(), gewaehlt: 0 });
        zeichneSchnitt(bild, um, textur, fotos.abtaster(), [SCHNITTLINIE[0][0] * 1e6, SCHNITTLINIE[1][0] * 1e6]);
        if (gewaehlt) umrande(bild, gewaehlt);
        if (p < .18) fotos.bild(ctx, w, hoehe, sicht, fz);
        pixelbild(weich(p / .18));
        fotos.schmuck(ctx, w, hoehe, sicht, fz, 1 - p / .25);
        linie(sicht, 1 - p / .15);
      }
    } else if (ctx) {
      bild.teil.fill(0);
      fotos.bild(ctx, w, hoehe, sicht, fz);
      fotos.schmuck(ctx, w, hoehe, sicht, fz, 1);
      if (!fotos.fehlen()) linie(sicht, begrenzt((.11 - b) / .025));
    }
  }

  function bildschritt(dt: number) {
    if (!ruhig) t += dt;
    const r = schritt(h, u, dt);
    h = r.h;
    const b = breiteBei(z), sicht = sichtBei(b);
    welt.schritt(dt, { x: sicht.x * 1e6, y: sicht.y * 1e6, b: b * 1e6 }, r.ereignisse, zustand());
    seitHaushalt += dt;
    if (seitHaushalt >= .25) { seitHaushalt = 0; o.aufHaushalt?.(h, u); }
    tag += (tagFuer(u.licht) - tag) * (1 - Math.exp(-dt / .5));
    if (fahrt) {
      fahrt.t += dt;
      const anteil = begrenzt(fahrt.t / fahrt.dauer);
      z = fahrt.von + (fahrt.nach - fahrt.von) * verlauf(anteil, Math.min(.45, .6 / fahrt.dauer));
      if (anteil >= 1) {
        z = fahrt.nach;
        fahrt = null;
        if (danach !== null && !geschnitten) selbst = true;
      }
    } else if (z !== ziel) {
      z += (ziel - z) * (1 - Math.exp(-dt / .12));
      if (Math.abs(ziel - z) < 1e-4) z = ziel;
    }
    if (selbst) {
      zug = Math.min(1, zug + dt / 1.4);
      if (zug >= 1) fertigGeschnitten();
    }
    if (geschnitten) flug = Math.min(1, flug + dt / .6);
    melde();
    zeichne();
    if (gewaehlt && z !== ortZ && seitHaushalt === 0) {
      ortZ = z;
      ort = teilOrt();
      o.aufTeil?.(teilNachNr(gewaehlt), ort);
    } else if (gewaehlt && z !== ortZ && ort) {
      ort = null;
      o.aufTeil?.(teilNachNr(gewaehlt), null);
    }
  }

  /* ---- Eingaben ---- */
  const zeiger = new Map<number, { x: number; y: number; x0: number; y0: number }>();
  let griffAb: number | null = null, kneifen: { abstand: number; z: number } | null = null, mehrere = false;
  const stelle = (e: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const aufLinie = (p: { x: number; y: number }) => {
    const k = klingenOrt(sichtBei(breiteBei(z)));
    const dx = k.bx - k.ax, dy = k.by - k.ay;
    return ((p.x * dpr - k.ax) * dx + (p.y * dpr - k.ay) * dy) / (dx * dx + dy * dy || 1);
  };
  const paar = () => {
    const [a, b] = [...zeiger.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };

  function runter(e: PointerEvent) {
    const p = stelle(e);
    zeiger.set(e.pointerId, { ...p, x0: p.x, y0: p.y });
    canvas.setPointerCapture?.(e.pointerId);
    abbrechen();
    if (zeiger.size === 2) { kneifen = { abstand: paar(), z: ziel }; griffAb = null; mehrere = true; return; }
    if (geschnitten || breiteBei(z) > .11) return;
    const k = klingenOrt(sichtBei(breiteBei(z)));
    if (Math.hypot(p.x - k.x / dpr, p.y - (k.y - k.breit * .2) / dpr) <= Math.max(44, k.breit / 2 / dpr)) {
      selbst = false;
      griffAb = aufLinie(p) - zug;
    }
  }
  function bewegt(e: PointerEvent) {
    const alt = zeiger.get(e.pointerId);
    if (!alt) return;
    Object.assign(alt, stelle(e));
    if (kneifen && zeiger.size === 2) setzeZ(kneifen.z + 2 * Math.log(paar() / kneifen.abstand) / SPANNE);
    else if (griffAb !== null && !geschnitten) {
      zug = Math.max(zug, Math.min(1, aufLinie(alt) - griffAb));
      if (zug >= .97) { griffAb = null; fertigGeschnitten(); }
    }
  }
  function hoch(e: PointerEvent) {
    const p = zeiger.get(e.pointerId);
    zeiger.delete(e.pointerId);
    if (zeiger.size < 2) kneifen = null;
    const klick = p && !mehrere && griffAb === null && e.type === "pointerup" && Math.hypot(p.x - p.x0, p.y - p.y0) < 6;
    if (zeiger.size === 0) { mehrere = false; griffAb = null; }
    if (klick) tippe(p);
  }
  function tippe(p: { x: number; y: number }) {
    const b = breiteBei(z);
    if (b > B_ENDE * (1 + 1e-9) && !(geschnitten && b < B_ANFANG * .99)) {
      const naechste = KNOEPFE.find(s => s.b < b / 1.05);
      if (!naechste) return;
      if (!geschnitten && naechste.b < B_ANFANG) sperre();
      else fahreZu(naechste.id);
      return;
    }
    const k = Math.max(w / BREIT, hoehe / HOCH);
    const sx = Math.floor((p.x * dpr - (w - BREIT * k) / 2) / k), sy = Math.floor((p.y * dpr - (hoehe - HOCH * k) / 2) / k);
    let nr = 0, weit = 10;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = sx + dx, y = sy + dy, d = dx * dx + dy * dy;
        if (d >= weit || x < 0 || y < 0 || x >= BREIT || y >= HOCH || !bild.teil[y * BREIT + x]) continue;
        weit = d;
        nr = bild.teil[y * BREIT + x];
      }
    }
    waehle(teilNachNr(nr)?.id ?? null, nr ? p : null);
  }
  function rad(e: WheelEvent) {
    const dz = -e.deltaY * (e.deltaMode === 1 ? 33 : 1) * (e.ctrlKey ? 8 : 1) * .00028;
    const anSperre = dz > 0 && !geschnitten && ziel >= Z_SCHNITT - 1e-6;
    const kann = dz > 0 ? ziel < zMax() - 1e-6 : ziel > zMin() + 1e-6;
    // An der Sperre nicht weiterscrollen: dort soll man die Klinge sehen.
    if (kann || anSperre) e.preventDefault();
    if (anSperre) sperre();
    else if (kann) setzeZ(ziel + dz);
  }
  function taste(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const b = breiteBei(ziel);
    const tu: Record<string, () => void> = {
      "+": () => setzeZ(ziel + .03), "=": () => setzeZ(ziel + .03), ArrowUp: () => setzeZ(ziel + .03),
      "-": () => setzeZ(ziel - .03), ArrowDown: () => setzeZ(ziel - .03),
      PageDown: () => { const s = KNOEPFE.find(k => k.b < b / 1.05); if (s) fahreZu(s.id); },
      PageUp: () => { const s = [...KNOEPFE].reverse().find(k => k.b > b * 1.05); if (s) fahreZu(s.id); },
      Home: () => fahreZu("baum"), End: () => fahreZu("chloroplast"),
      Enter: () => { if (breiteBei(z) <= .11) schneide(); }, " ": () => { if (breiteBei(z) <= .11) schneide(); },
    };
    if (!tu[e.key]) return;
    e.preventDefault();
    tu[e.key]();
  }

  function groesse() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.width = Math.round((canvas.clientWidth || BREIT) * dpr);
    hoehe = canvas.height = Math.round((canvas.clientHeight || HOCH) * dpr);
    ortZ = -1;
    zeichne();
  }

  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", runter);
  canvas.addEventListener("pointermove", bewegt);
  canvas.addEventListener("pointerup", hoch);
  canvas.addEventListener("pointercancel", hoch);
  canvas.addEventListener("wheel", rad, { passive: false });
  canvas.addEventListener("keydown", taste);
  const groesseB = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(groesse);
  groesseB?.observe(canvas);
  const sichtB = typeof IntersectionObserver === "undefined" ? null
    : new IntersectionObserver(e => { sichtbar = e[e.length - 1].isIntersecting; });
  sichtB?.observe(canvas);

  let letzte = 0;
  let raf = requestAnimationFrame(function lauf(jetzt) {
    const dt = Math.min(.1, letzte ? (jetzt - letzte) / 1000 : 0);
    letzte = jetzt;
    if (sichtbar && !document.hidden) bildschritt(dt);
    raf = requestAnimationFrame(lauf);
  });

  groesse();
  melde();
  o.aufHaushalt?.(h, u);
  o.bereit?.({
    setzeUmwelt(neu) { u = neu; o.aufHaushalt?.(h, u); },
    setzeZ, fahreZu, schneide, waehle,
  });

  return () => {
    lebt = false;
    cancelAnimationFrame(raf);
    groesseB?.disconnect();
    sichtB?.disconnect();
    canvas.removeEventListener("pointerdown", runter);
    canvas.removeEventListener("pointermove", bewegt);
    canvas.removeEventListener("pointerup", hoch);
    canvas.removeEventListener("pointercancel", hoch);
    canvas.removeEventListener("wheel", rad);
    canvas.removeEventListener("keydown", taste);
  };
}
