"use client";
/**
 * Springen: eine kleine Übungsstrecke mit Lücken, Stacheln, Hüpfkette und
 * Stufen. Umschaltbar zwischen der Physik früher Spiele und modernen Hilfen
 * (Coyote-Zeit, Sprungpuffer, schwereres Fallen, Sprunghöhe steuern), dazu
 * ein »Geist« mit alter Physik, die Flugspur und eine Zeitleiste der Eingaben.
 * Physik und Strecke: lib/spielalgo/sprung.ts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ALT, DT, KEINE_EINGABE, MODERN, abschnitt, flugZeit, merkpunktVor, neueFigur, scheitelHoehe, schritt, sprungKurve, sprungLevel, sprungWerte,
  type Figur, type SprungArt, type SprungRegeln,
} from "@/lib/spielalgo/sprung";
import { FAHNE_OBEN, FAHNE_UNTEN, heldBilder, kachelBilder, KACHEL } from "@/lib/spielalgo/figuren";
import { baueSzene, faktor, kachelStellen, mitLuft, SICHT_B, SICHT_H } from "@/lib/spielalgo/parallax";
import { grau } from "@/lib/spielalgo/pixelbild";
import { SPRUNG_EINFACH, SPRUNG_MODERN, sprungProjekt } from "@/lib/spielalgo/scratchBeispiele";
import { useSimMelden } from "@/hooks/useSimStand";
import { Frage, Rahmen, Regler, auswahl, knopf } from "./gemeinsam";
import { Hinweis, Vertiefung } from "./Vertiefung";
import { CODE_SPRUNG } from "./code";
import { ScratchKasten } from "./ScratchKasten";
import { alsCanvas } from "./pixelLeinwand";

const ZOOM = 3;
const BREITE = SICHT_B * ZOOM, HOEHE = SICHT_H * ZOOM;
const OBEN = 4; // Strecke ist 11 Kacheln = 176 px hoch, Rest oben
const LEISTE_H = 168;
const komma = (v: number, s = 2) => v.toFixed(s).replace(".", ",");

type Hilfen = { coyote: boolean; puffer: boolean; fallen: boolean; steuern: boolean };
type Vorlage = "frueher" | "modern" | "eigen";
const ALLE: Hilfen = { coyote: true, puffer: true, fallen: true, steuern: true };
const KEINE: Hilfen = { coyote: false, puffer: false, fallen: false, steuern: false };
const FRUEHER_REGELN: SprungRegeln = { ...MODERN, zeitHoch: ALT.zeitHoch };

/** was wirklich gilt: ausgeschaltete Hilfen auf »wie früher« */
export function wirksam(r: SprungRegeln, h: Hilfen): SprungRegeln {
  return {
    ...r,
    coyote: h.coyote ? r.coyote : 0, puffer: h.puffer ? r.puffer : 0,
    fallFaktor: h.fallen ? r.fallFaktor : 1, maxFall: h.fallen ? r.maxFall : 0,
    abbruch: h.steuern ? r.abbruch : 1, scheitel: h.steuern ? r.scheitel : 1,
  };
}

const FARBE_SPRUNG: Record<SprungArt, string> = { boden: "#ffffff", coyote: "#FFA53D", puffer: "#C084FC" };
const TEXT_SPRUNG: Record<SprungArt, string> = { boden: "Sprung", coyote: "Coyote!", puffer: "Puffer!" };

interface Probe { gehalten: boolean; gedrueckt: boolean; boden: boolean; coyote: boolean; puffer: boolean; sprung?: SprungArt; tod?: boolean }
interface Zaehler { spruenge: number; coyote: number; puffer: number; stuerze: number }
interface Spiel {
  figur: Figur;
  geist: Figur & { tot: boolean };
  tasten: { links: boolean; rechts: boolean; sprung: boolean; neu: boolean };
  akku: number;
  zeit: number;
  kamera: number;
  wackeln: number;
  quetsch: number;
  partikel: { x: number; y: number; vx: number; vy: number; leben: number; farbe: string }[];
  texte: { x: number; y: number; text: string; farbe: string; leben: number }[];
  spur: { x: number; y: number; farbe: string; start?: SprungArt }[];
  proben: Probe[];
  zaehler: Zaehler;
  ziel: boolean;
  /** Spielzeit, zu der die Stange berührt wurde (−1 = noch nicht) */
  zielAb: number;
  /** Fahne unten, gefeiert */
  gefeiert: boolean;
  /** einmaliger Freudensprung nach dem Fahne-Einholen */
  jubel: boolean;
  blitz: number;
  weg: number;
  schritte: number;
}

const neuesSpiel = (x: number, y: number): Spiel => ({
  figur: neueFigur(x, y), geist: { ...neueFigur(x, y), tot: false },
  tasten: { links: false, rechts: false, sprung: false, neu: false },
  akku: 0, zeit: 0, kamera: 0, wackeln: 0, quetsch: 0, partikel: [], texte: [], spur: [], proben: [],
  zaehler: { spruenge: 0, coyote: 0, puffer: 0, stuerze: 0 }, ziel: false, zielAb: -1, gefeiert: false, jubel: false, blitz: 0, weg: 0, schritte: 0,
});

/** Sekunden, bis die Fahne unten ist */
const FAHNE_ZEIT = 0.9;
/** 0 = Fahne oben, 1 = unten; langsam an, langsam aus, wie von Hand gezogen */
function fahneUnten(s: Spiel): number {
  if (s.zielAb < 0) return 0;
  const p = Math.min(1, (s.zeit - s.zielAb) / FAHNE_ZEIT);
  return p * p * (3 - 2 * p);
}
const KONFETTI = ["#E0503A", "#F2C14E", "#4FB0C6", "#7CE38B", "#F4EDE2"];

interface Grafik {
  hintergrund: { bild: HTMLCanvasElement | null; f: number }[];
  kacheln: Record<string, HTMLCanvasElement | null>;
  held: { stehen: HTMLCanvasElement | null; laufen: (HTMLCanvasElement | null)[]; springen: HTMLCanvasElement | null; fallen: HTMLCanvasElement | null };
  geist: { stehen: HTMLCanvasElement | null; laufen: (HTMLCanvasElement | null)[]; springen: HTMLCanvasElement | null; fallen: HTMLCanvasElement | null };
}

function heldCanvas(grau_: boolean) {
  const h = heldBilder();
  const c = (b: Parameters<typeof grau>[0]) => alsCanvas(grau_ ? grau(b, 0.45) : b);
  return { stehen: c(h.stehen), laufen: h.laufen.map(c), springen: c(h.springen), fallen: c(h.fallen) };
}

function bildFuer(set: Grafik["held"], f: Figur, weg: number) {
  if (!f.amBoden) return f.vy < 0 ? set.springen : set.fallen;
  return Math.abs(f.vx) > 0.5 ? set.laufen[Math.floor(weg * 2.2) % 4] : set.stehen;
}

export default function Springen() {
  const level = useMemo(() => sprungLevel(), []);
  const [vorlage, setVorlage] = useState<Vorlage>("modern");
  const [regeln, setRegeln] = useState<SprungRegeln>(MODERN);
  const [hilfen, setHilfen] = useState<Hilfen>(ALLE);
  const [saft, setSaft] = useState(true);
  const [geistAn, setGeistAn] = useState(true);
  const [spurAn, setSpurAn] = useState(true);
  const [zeitlupe, setZeitlupe] = useState(1);
  const [anzeige, setAnzeige] = useState<{ z: Zaehler; nr: number; ziel: boolean }>({ z: { spruenge: 0, coyote: 0, puffer: 0, stuerze: 0 }, nr: 0, ziel: false });
  const melden = useSimMelden();
  const r = wirksam(regeln, hilfen);
  const geistRegeln = wirksam(regeln, KEINE);

  const grafik = useMemo<Grafik>(() => {
    const wald = baueSzene("wald", 640, 2);
    const k = kachelBilder();
    return {
      hintergrund: wald.ebenen.filter(e => ["himmel", "berge", "fern", "mitte"].includes(e.id)).map(e => ({ bild: alsCanvas(mitLuft(e, wald.dunst, 0.6)), f: faktor(e.tiefe) })),
      kacheln: Object.fromEntries(Object.entries(k).map(([n, b]) => [n, alsCanvas(b)])),
      held: heldCanvas(false),
      geist: heldCanvas(true),
    };
  }, []);

  const live = useRef({ r, geistRegeln, saft, geistAn, spurAn, zeitlupe, vorlage });
  live.current = { r, geistRegeln, saft, geistAn, spurAn, zeitlupe, vorlage };
  const spiel = useRef<Spiel>(neuesSpiel(level.start[0], level.start[1]));
  const leinwand = useRef<HTMLCanvasElement>(null);
  const leiste = useRef<HTMLCanvasElement>(null);
  const meldenRef = useRef(melden);
  meldenRef.current = melden;

  useEffect(() => {
    const ctx = leinwand.current?.getContext("2d");
    const lctx = leiste.current?.getContext("2d");
    if (!ctx) return;
    let id = 0, vorher = performance.now(), zuletzt = "";
    const staub = (s: Spiel, x: number, y: number, n: number, farbe = "#d9c7a3") => {
      for (let i = 0; i < n; i++) s.partikel.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 3, leben: 0.4 + Math.random() * 0.3, farbe });
    };
    const rechne = (s: Spiel) => {
      const L = live.current, f = s.figur, t = s.tasten;
      // im Ziel keine Steuerung mehr: Die Fahne wird eingeholt, danach ein Freudensprung
      const e = s.ziel ? { ...KEINE_EINGABE, gedrueckt: s.jubel } : { links: t.links, rechts: t.rechts, sprung: t.sprung, gedrueckt: t.neu };
      t.neu = false;
      s.jubel = false;
      const xVor = f.x;
      const ev = schritt(f, e, L.r, level);
      s.weg += Math.abs(f.x - xVor);
      const probe: Probe = { gehalten: e.sprung, gedrueckt: e.gedrueckt, boden: f.amBoden, coyote: !f.amBoden && !f.gesprungen && L.r.coyote > 0 && f.seitBoden <= L.r.coyote, puffer: f.puffer > 0 };
      // Geist: gleiche Tasten, alte Physik; am Boden zieht er gleich
      if (f.amBoden) Object.assign(s.geist, f, { tot: false });
      else if (!s.geist.tot && L.geistAn) {
        if (schritt(s.geist, e, L.geistRegeln, level).some(x => x.art === "tod")) {
          s.geist.tot = true;
          s.texte.push({ x: s.geist.x, y: Math.min(s.geist.y, level.h) - 1.5, text: "alt: abgestürzt", farbe: "#c9cdd8", leben: 1.2 });
        }
      }
      for (const x of ev) {
        if (x.art === "sprung" && s.ziel) { if (L.saft) { s.quetsch = 0.4; staub(s, f.x, f.y, 5); } continue; }
        if (x.art === "sprung") {
          s.zaehler.spruenge++;
          if (x.wie === "coyote") s.zaehler.coyote++;
          if (x.wie === "puffer") s.zaehler.puffer++;
          probe.sprung = x.wie;
          if (x.wie !== "boden") s.texte.push({ x: f.x, y: f.y - 1.6, text: x.wie === "coyote" ? "Coyote-Zeit!" : "Puffer!", farbe: FARBE_SPRUNG[x.wie], leben: 0.9 });
          s.spur.push({ x: f.x, y: f.y, farbe: FARBE_SPRUNG[x.wie], start: x.wie });
          if (L.saft) { s.quetsch = 0.4; staub(s, f.x, f.y, 5); }
        }
        if (x.art === "landung") {
          const haerte = Math.min(1, x.tempo / 18);
          if (L.saft) {
            s.quetsch = -0.2 - 0.35 * haerte;
            staub(s, f.x, f.y, Math.round(3 + 9 * haerte));
            if (haerte > 0.75) s.wackeln = 0.12;
          }
        }
        if (x.art === "stoss" && L.saft) staub(s, f.x, f.y - 1.15, 4, "#b9b6c6");
        if (x.art === "tod") {
          probe.tod = true;
          s.zaehler.stuerze++;
          const m = merkpunktVor(level, f.x);
          Object.assign(f, neueFigur(m, 9));
          Object.assign(s.geist, neueFigur(m, 9), { tot: false });
          s.blitz = 0.25;
        }
      }
      s.schritte++;
      if (L.spurAn && !s.ziel && !f.amBoden && s.schritte % 4 === 0) s.spur.push({ x: f.x, y: f.y, farbe: probe.coyote ? "#FFA53D" : f.vy < 0 ? "#7CE38B" : "#6FB6FF" });
      if (s.spur.length > 260) s.spur.splice(0, s.spur.length - 260);
      s.proben.push(probe);
      if (s.proben.length > 360) s.proben.shift();
      if (!s.ziel && f.x >= level.ziel[0] - 0.4 && f.y <= level.ziel[1] + 0.01) {
        s.ziel = true;
        s.zielAb = s.zeit;
        f.blick = 1;
        const z = s.zaehler;
        meldenRef.current.erkundet(`Ziel erreicht (${L.vorlage === "frueher" ? "Physik wie früher" : L.vorlage === "modern" ? "modern" : "eigene Regeln"}): ${z.stuerze} Stürze, Coyote ${z.coyote}×, Puffer ${z.puffer}×`);
      }
    };

    const bild = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - vorher) / 1000));
      vorher = t;
      const s = spiel.current, L = live.current, f = s.figur;
      s.akku += dt * L.zeitlupe;
      while (s.akku >= DT) { rechne(s); s.akku -= DT; }
      const echt = dt * L.zeitlupe;
      s.zeit += echt;
      s.quetsch *= Math.exp(-echt * 12);
      s.wackeln = Math.max(0, s.wackeln - echt);
      s.blitz = Math.max(0, s.blitz - dt);
      for (const p of s.partikel) { p.x += p.vx * echt; p.y += p.vy * echt; p.vy += 12 * echt; p.leben -= echt; }
      s.partikel = s.partikel.filter(p => p.leben > 0);
      for (const x of s.texte) { x.y -= echt * 1.2; x.leben -= dt; }
      s.texte = s.texte.filter(x => x.leben > 0);
      if (s.ziel && !s.gefeiert && fahneUnten(s) >= 1) {
        s.gefeiert = true;
        s.jubel = true;
        const [zx, zy] = level.ziel;
        s.texte.push({ x: zx, y: zy - 3.6, text: "Ziel!", farbe: "#F2C14E", leben: 1.6 });
        if (L.saft) for (let i = 0; i < 40; i++) {
          s.partikel.push({ x: zx + 0.35, y: zy - 0.7, vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 6, leben: 1 + Math.random() * 0.8, farbe: KONFETTI[i % KONFETTI.length] });
        }
      }
      const ziel = Math.max(0, Math.min(level.b * KACHEL - SICHT_B, f.x * KACHEL - SICHT_B * 0.42 + f.blick * 24));
      s.kamera += (ziel - s.kamera) * Math.min(1, dt * 5);
      zeichneSpiel(ctx, s, grafik, L, level);
      if (lctx) zeichneLeiste(lctx, s.proben);
      const nr = abschnitt(level, f.x)?.nr ?? 0;
      const neu = JSON.stringify([s.zaehler, nr, s.gefeiert]);
      if (neu !== zuletzt) { zuletzt = neu; setAnzeige({ z: { ...s.zaehler }, nr, ziel: s.gefeiert }); }
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [grafik, level]);

  const druecken = (an: boolean) => {
    const t = spiel.current.tasten;
    if (an && !t.sprung) t.neu = true;
    t.sprung = an;
  };
  const taste = (e: React.KeyboardEvent, an: boolean) => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") spiel.current.tasten.links = an;
    else if (k === "ArrowRight" || k === "d" || k === "D") spiel.current.tasten.rechts = an;
    else if (k === " " || k === "ArrowUp" || k === "w" || k === "W") { if (!e.repeat || !an) druecken(an); }
    else return;
    e.preventDefault();
  };
  const loslassen = () => { const t = spiel.current.tasten; t.links = t.rechts = t.sprung = false; };
  const vonVorn = () => { spiel.current = neuesSpiel(level.start[0], level.start[1]); leinwand.current?.focus(); };
  const waehle = (v: Vorlage) => {
    setVorlage(v);
    if (v === "frueher") { setRegeln(FRUEHER_REGELN); setHilfen(KEINE); }
    if (v === "modern") { setRegeln(MODERN); setHilfen(ALLE); }
    if (v !== "eigen") melden.erkundet(v === "frueher" ? "Physik wie früher" : "Moderne Sprungphysik");
  };
  const hilfe = (k: keyof Hilfen, an: boolean) => { setHilfen(h => ({ ...h, [k]: an })); setVorlage("eigen"); };
  const stelle = (k: keyof SprungRegeln) => (v: number) => { setRegeln(x => ({ ...x, [k]: v })); setVorlage("eigen"); };
  const halteKnopf = (label: string, an: (x: boolean) => void, titel: string) => (
    <button className={knopf + " select-none touch-none min-w-12 text-lg"} title={titel} aria-label={titel}
      onPointerDown={e => { e.preventDefault(); an(true); }} onPointerUp={() => an(false)} onPointerLeave={() => an(false)} onPointerCancel={() => an(false)}>
      {label}
    </button>
  );
  const schild = level.schilder.find(x => x.nr === anzeige.nr);
  const { g, v0 } = sprungWerte(r);

  return (
    <div className="flex flex-col gap-3">
      <Rahmen
        einstellungen={<>
          <label className="flex items-center gap-2">Physik
            <select value={vorlage} onChange={e => waehle(e.target.value as Vorlage)} className={auswahl} aria-label="Physik">
              <option value="frueher">wie früher (ohne Hilfen)</option>
              <option value="modern">modern (alle Hilfen)</option>
              <option value="eigen" disabled={vorlage !== "eigen"}>eigene Mischung</option>
            </select>
          </label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={hilfen.coyote} onChange={e => hilfe("coyote", e.target.checked)} /> 🐺 Coyote-Zeit</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={hilfen.puffer} onChange={e => hilfe("puffer", e.target.checked)} /> 📥 Sprungpuffer</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={hilfen.fallen} onChange={e => hilfe("fallen", e.target.checked)} /> ⬇️ Fallen schwerer</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={hilfen.steuern} onChange={e => hilfe("steuern", e.target.checked)} /> 🎚️ Sprunghöhe steuern</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={saft} onChange={e => setSaft(e.target.checked)} /> ✨ Saft</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={geistAn} onChange={e => setGeistAn(e.target.checked)} /> 👻 Geist ohne Hilfen</label>
          <label className="flex items-center gap-1"><input type="checkbox" checked={spurAn} onChange={e => setSpurAn(e.target.checked)} /> Spur</label>
          <select value={zeitlupe} onChange={e => setZeitlupe(+e.target.value)} className={auswahl} aria-label="Tempo">
            <option value={1}>normal</option>
            <option value={0.5}>halb so schnell</option>
            <option value={0.2}>Zeitlupe</option>
          </select>
        </>}
        vertiefung={
          <Vertiefung
            code={CODE_SPRUNG}
            hintergrund={<>
              <p>
                <b>Höhe und Zeit statt Schwerkraft:</b> Kyle Pittman zeigte 2016 auf der Spieleentwickler-Konferenz GDC, wie man Sprünge vom Ergebnis her baut:
                Erst festlegen, wie hoch und wie lang, dann Schwerkraft und Startgeschwindigkeit ausrechnen. Gerade gilt g = {komma(g, 1)} Kacheln/s² und v0 = {komma(v0, 1)} Kacheln/s.
              </p>
              <p>
                Spiele wie <i>Celeste</i> oder <i>Hollow Knight</i> stecken voller solcher heimlicher Hilfen. Weitere: <b>Ecken-Korrektur</b> (stößt der Kopf knapp an eine
                Kante, schiebt das Spiel die Figur ein Stück zur Seite) und ein <b>fester Rechenschritt</b> (hier 120-mal je Sekunde), damit ein Sprung auf jedem Bildschirm gleich hoch ist.
              </p>
              <p>Spieler merken die Hilfen nicht. Sie merken nur, wenn sie fehlen: »Ich hab doch gedrückt!«</p>
            </>}
            stellschrauben={<>
              <Regler label="Sprunghöhe" wert={regeln.hoehe} min={1.5} max={5} schritt={0.1} setWert={stelle("hoehe")} anzeige={komma(regeln.hoehe, 1)} />
              <Regler label="Zeit bis Scheitel" wert={regeln.zeitHoch} min={0.2} max={0.7} schritt={0.01} setWert={stelle("zeitHoch")} anzeige={`${komma(regeln.zeitHoch)} s`} />
              <Regler label="Fall-Faktor" wert={regeln.fallFaktor} min={1} max={4} schritt={0.1} setWert={stelle("fallFaktor")} anzeige={`×${komma(regeln.fallFaktor, 1)}`} />
              <Regler label="Loslassen" wert={regeln.abbruch} min={1} max={6} schritt={0.1} setWert={stelle("abbruch")} anzeige={`×${komma(regeln.abbruch, 1)}`} />
              <Hinweis>Schwerkraft beim Steigen, wenn die Taste schon los ist</Hinweis>
              <Regler label="Schweben am Scheitel" wert={regeln.scheitel} min={0.2} max={1} schritt={0.05} setWert={stelle("scheitel")} anzeige={`×${komma(regeln.scheitel)}`} />
              <Regler label="max. Fallen" wert={regeln.maxFall} min={6} max={40} schritt={1} setWert={stelle("maxFall")} anzeige={`${regeln.maxFall}`} />
              <Regler label="Coyote-Zeit" wert={regeln.coyote} min={0} max={0.3} schritt={0.01} setWert={stelle("coyote")} anzeige={`${Math.round(regeln.coyote * 1000)} ms`} />
              <Regler label="Sprungpuffer" wert={regeln.puffer} min={0} max={0.3} schritt={0.01} setWert={stelle("puffer")} anzeige={`${Math.round(regeln.puffer * 1000)} ms`} />
              <Regler label="Laufen" wert={regeln.lauf} min={3} max={10} schritt={0.5} setWert={stelle("lauf")} anzeige={komma(regeln.lauf, 1)} />
              <Hinweis>Kacheln je Sekunde; eine Kachel = 16 Pixel</Hinweis>
            </>}
            extra={<SprungKurveBild r={r} />}
          />
        }
        buehne={<>
          <canvas ref={leinwand} width={BREITE} height={HOEHE} tabIndex={0} data-sprung aria-label="Übungsstrecke: Pfeiltasten oder A/D laufen, Leertaste, Pfeil hoch oder W springen"
            onKeyDown={e => taste(e, true)} onKeyUp={e => taste(e, false)} onBlur={loslassen}
            className="w-full rounded-xl border border-line bg-black self-center focus:outline-none focus:ring-2 focus:ring-accent"
            style={{ imageRendering: "pixelated" }} />
          <div className="flex flex-wrap items-center gap-2 justify-center" data-spiel>
            {halteKnopf("◀", an => { spiel.current.tasten.links = an; }, "nach links")}
            {halteKnopf("▶", an => { spiel.current.tasten.rechts = an; }, "nach rechts")}
            {halteKnopf("⤒", druecken, "springen")}
            <button className={knopf} onClick={vonVorn}>↺ von vorn</button>
            <span className="text-xs font-mono text-muted" data-zaehler>
              Sprünge {anzeige.z.spruenge} · 🐺 {anzeige.z.coyote} · 📥 {anzeige.z.puffer} · Stürze {anzeige.z.stuerze}
            </span>
          </div>
          <p className="text-sm text-center min-h-[2.5em]" aria-live="polite">
            {anzeige.ziel ? <b>🏁 Geschafft! {anzeige.z.stuerze} Stürze. Probier dieselbe Strecke mit der anderen Physik.</b>
              : schild ? <><b>{"①②③④"[schild.nr - 1]} {schild.titel}:</b> {schild.text}</> : "Ins Bild klicken, dann ← → zum Laufen und Leertaste (oder ↑) zum Springen."}
          </p>
          <canvas ref={leiste} width={BREITE} height={LEISTE_H} className="w-full rounded-xl border border-line bg-black" aria-label="Zeitleiste der letzten drei Sekunden" data-zeitleiste />
          <p className="text-xs text-muted text-center">
            Zeitleiste der letzten 3 Sekunden: Wann war die Taste gedrückt, wann warst du am Boden, wann war die Coyote-Zeit offen, wann lief der Puffer?
            Spur: <span style={{ color: "#3fb950" }}>steigen</span> · <span style={{ color: "#4b9df0" }}>fallen</span> · <span style={{ color: "#e8902e" }}>Coyote-Zeit</span>
          </p>
        </>}
        erklaerung={<>
          <h3 className="font-black text-lg">Sprünge, die sich gut anfühlen</h3>
          <p>
            Früher war Springen reine Physik: Schwerkraft zieht, die Taste gibt einen Stoß nach oben, immer gleich hoch, Steigen so lang wie Fallen.
            Das wirkt schwammig, und Spieler fühlen sich betrogen, wenn ihr Druck ein paar Millisekunden zu früh oder zu spät kommt.
          </p>
          <h4 className="font-bold">🐺 Coyote-Zeit</h4>
          <p>Benannt nach dem Kojoten aus dem Zeichentrick, der über die Klippe hinausrennt und erst fällt, als er nach unten schaut: Bis {Math.round(regeln.coyote * 1000)} ms nach der Kante gilt der Sprung noch.</p>
          <h4 className="font-bold">📥 Sprungpuffer</h4>
          <p>Kurz vor der Landung gedrückt? Der Sprung wird {Math.round(regeln.puffer * 1000)} ms lang gemerkt und bei der Landung ausgeführt, statt verschluckt zu werden.</p>
          <h4 className="font-bold">⬇️ Bessere Kurve</h4>
          <p>Schnell hoch, kurz schweben, hart runter: Beim Fallen wirkt mehr Schwerkraft, die Landung kommt früher und fühlt sich schwerer an. Wer die Taste früh loslässt, springt niedriger.</p>
          <h4 className="font-bold">✨ Saft</h4>
          <p>Stauchen bei der Landung, Strecken beim Absprung, Staub. An der Physik ändert das nichts, am Gefühl sehr viel.</p>
          <Frage>Lauf die Strecke »wie früher« und »modern«. Wo scheiterst du mit der alten Physik? Was zeigt die Zeitleiste: Wie lange nach der Kante hast du gedrückt?</Frage>
        </>}
      />
      <ScratchKasten
        varianten={[
          { id: "einfach", label: "einfach", datei: "springen-einfach.sb3", bauen: () => sprungProjekt(false),
            figuren: [{ name: "Held", icon: "🧍", skripte: SPRUNG_EINFACH, text: "Die Figur »Boden« (alle Plattformen) hat kein Skript. Es zählt nur, ob der Held sie berührt." }],
            text: <p className="text-xs text-muted">So springen viele erste Scratch-Spiele: eine Schwerkraft, ein fester Sprung, nur vom Boden aus.</p> },
          { id: "modern", label: "modern", datei: "springen-modern.sb3", bauen: () => sprungProjekt(true),
            figuren: [{ name: "Held", icon: "🧍", skripte: SPRUNG_MODERN, text: "Zwei Zähler machen die Hilfen: »luft« zählt die Bilder seit dem Boden (Coyote-Zeit), »puffer« zählt einen Sprungwunsch herunter." }],
            text: <p className="text-xs text-muted">Dieselbe Strecke mit Coyote-Zeit, Sprungpuffer, schwererem Fallen und steuerbarer Höhe. Nur ein paar Blöcke mehr.</p> },
        ]}
        erklaerung={
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li><b>vy</b> ist die Geschwindigkeit nach oben. Jedes Bild zieht die Schwerkraft etwas ab, dann rückt der Held um vy.</li>
            <li><b>Landen:</b> Steckt der Held im Boden, schiebt ihn eine Schleife Pixel für Pixel heraus. Geprüft wird nur beim Fallen, darum springt man von unten durch Plattformen.</li>
            <li><b>Ohne Bildschirmaktualisierung:</b> Die Schleife steckt im eigenen Block »aus dem Boden heraus« (Meine Blöcke → Neuer Block, Häkchen setzen). Ohne das Häkchen zeichnet Scratch nach jedem Pixel neu, und der Held läuft auf dem Boden nur halb so schnell wie in der Luft.</li>
            <li>Scratch rechnet <b>30 Bilder je Sekunde</b>. Das Skript zur Pfeiltaste läuft erst nach der Hauptschleife, darum gilt »luft &lt; 6«: Bis 3 Bilder nach der Kante, also 0,1 s, springt der Held noch.</li>
            <li>Die Anzeigen oben links zeigen vy, luft und puffer beim Spielen.</li>
          </ul>
        }
      />
    </div>
  );
}

// ───────────────────────── Zeichnen ─────────────────────────

function zeichneSpiel(ctx: CanvasRenderingContext2D, s: Spiel, gr: Grafik, L: { saft: boolean; geistAn: boolean; spurAn: boolean }, level: ReturnType<typeof sprungLevel>) {
  const wack = s.wackeln > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
  ctx.setTransform(ZOOM, 0, 0, ZOOM, 0, wack * ZOOM);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#2a3d3a";
  ctx.fillRect(0, -4, SICHT_B, SICHT_H + 8);
  const kam = s.kamera;
  for (const h of gr.hintergrund) if (h.bild) for (const x of kachelStellen(kam, h.f, h.bild.width)) ctx.drawImage(h.bild, x, 0);
  const von = Math.floor(kam / KACHEL), bis = Math.ceil((kam + SICHT_B) / KACHEL);
  // Abgründe: wo ganz unten kein Boden liegt, ein dunkler Schlund statt Waldboden, damit die Lücke nicht wie fester Grund aussieht
  const schlund = ctx.createLinearGradient(0, 9 * KACHEL + OBEN, 0, SICHT_H);
  schlund.addColorStop(0, "#1c2a28");
  schlund.addColorStop(1, "#06090a");
  ctx.fillStyle = schlund;
  for (let x = von; x <= bis && x < level.b; x++) if (level.zeilen[level.h - 1][x] !== "#") ctx.fillRect(Math.round(x * KACHEL - kam), 9 * KACHEL + OBEN, KACHEL, SICHT_H);
  // Kacheln
  for (let y = 0; y < level.h; y++) for (let x = von; x <= bis && x < level.b; x++) {
    const c = level.zeilen[y][x];
    const art = c === "#" ? (y > 0 && level.zeilen[y - 1][x] === "#" ? "erde" : "gras") : c === "=" ? "stein" : c === "^" ? "stachel" : c === "v" ? "stachelOben" : null;
    const bild = art ? gr.kacheln[art] : null;
    if (bild) ctx.drawImage(bild, Math.round(x * KACHEL - kam), y * KACHEL + OBEN);
  }
  const sx = (x: number) => x * KACHEL - kam, sy = (y: number) => y * KACHEL + OBEN;
  ctx.font = "bold 8px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const sch of level.schilder) {
    const b = gr.kacheln.schild;
    if (b) ctx.drawImage(b, Math.round(sx(sch.x)), sy(8));
    ctx.fillStyle = "#3b2a1a";
    ctx.fillText(String(sch.nr), sx(sch.x) + 8, sy(8) + 8);
  }
  for (const m of level.merkpunkte.slice(1)) { const b = gr.kacheln.merk; if (b) ctx.drawImage(b, Math.round(sx(m) - 8), sy(7)); }
  const zielX = Math.round(sx(level.ziel[0]) - 4), zielY = sy(level.ziel[1] - 3);
  if (gr.kacheln.ziel) ctx.drawImage(gr.kacheln.ziel, zielX, zielY);
  if (gr.kacheln.fahne) ctx.drawImage(gr.kacheln.fahne, zielX + 5, zielY + Math.round(FAHNE_OBEN + (FAHNE_UNTEN - FAHNE_OBEN) * fahneUnten(s)));
  // Spur
  if (L.spurAn) {
    for (const p of s.spur) {
      ctx.fillStyle = p.farbe;
      if (p.start) {
        ctx.strokeStyle = p.farbe;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.y) - 1, 3, 0, Math.PI * 2);
        ctx.stroke();
      } else ctx.fillRect(Math.round(sx(p.x)) - 1, Math.round(sy(p.y) - 9), 2, 2);
    }
  }
  // Geist
  const f = s.figur, g = s.geist;
  if (L.geistAn && !g.tot && (Math.abs(g.x - f.x) > 0.05 || Math.abs(g.y - f.y) > 0.05)) {
    const b = bildFuer(gr.geist, g, s.weg);
    if (b) {
      ctx.globalAlpha = 0.55;
      ctx.save();
      ctx.translate(sx(g.x), sy(g.y));
      ctx.scale(g.blick, 1);
      ctx.drawImage(b, -b.width / 2, -b.height);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  // Held mit Stauchen und Strecken
  const b = bildFuer(gr.held, f, s.weg);
  if (b) {
    const q = L.saft ? s.quetsch : 0;
    const hoch = q < 0 ? 1 + q : 1 + q * 0.6, breit = q < 0 ? 1 - q * 0.8 : 1 - q * 0.35;
    ctx.save();
    ctx.translate(sx(f.x), sy(f.y));
    ctx.scale(f.blick * breit, hoch);
    ctx.drawImage(b, -b.width / 2, -b.height);
    ctx.restore();
  }
  for (const p of s.partikel) {
    ctx.globalAlpha = Math.min(1, p.leben * 2.5);
    ctx.fillStyle = p.farbe;
    ctx.fillRect(Math.round(sx(p.x)), Math.round(sy(p.y)) - 1, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.font = "bold 7px system-ui, sans-serif";
  for (const t of s.texte) {
    ctx.globalAlpha = Math.min(1, t.leben * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(0,0,0,0.7)";
    ctx.strokeText(t.text, sx(t.x), sy(t.y));
    ctx.fillStyle = t.farbe;
    ctx.fillText(t.text, sx(t.x), sy(t.y));
  }
  ctx.globalAlpha = 1;
  if (s.blitz > 0) { ctx.fillStyle = `rgba(220,40,40,${s.blitz})`; ctx.fillRect(0, -4, SICHT_B, SICHT_H + 8); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

const ZEILEN: [keyof Probe, string, string][] = [
  ["gehalten", "Sprungtaste", "#e5e7eb"],
  ["boden", "am Boden", "#5DBB63"],
  ["coyote", "Coyote-Zeit offen", "#FFA53D"],
  ["puffer", "Puffer läuft", "#C084FC"],
];

function zeichneLeiste(ctx: CanvasRenderingContext2D, proben: Probe[]) {
  const W = BREITE, links = 170, rechts = W - 12, zeileH = 26, oben = 22;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#14161f";
  ctx.fillRect(0, 0, W, LEISTE_H);
  const n = 360, px = (i: number) => links + ((rechts - links) * (i + n - proben.length)) / n;
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ZEILEN.forEach(([k, text, farbe], z) => {
    const y = oben + z * zeileH;
    ctx.fillStyle = "#c9cdd8";
    ctx.fillText(text, 12, y + zeileH / 2 - 2);
    ctx.fillStyle = "#1f2330";
    ctx.fillRect(links, y + 3, rechts - links, zeileH - 10);
    ctx.fillStyle = farbe;
    let start = -1;
    for (let i = 0; i <= proben.length; i++) {
      const an = i < proben.length && !!proben[i][k];
      if (an && start < 0) start = i;
      if (!an && start >= 0) { ctx.fillRect(px(start), y + 3, Math.max(2, px(i) - px(start)), zeileH - 10); start = -1; }
    }
    if (k === "gehalten") for (let i = 0; i < proben.length; i++) if (proben[i].gedrueckt) { ctx.fillStyle = "#ffffff"; ctx.fillRect(px(i) - 1, y, 3, zeileH - 4); }
  });
  // Sprünge und Stürze als senkrechte Marken
  const unten = oben + ZEILEN.length * zeileH;
  ctx.textAlign = "center";
  ctx.font = "bold 12px system-ui, sans-serif";
  for (let i = 0; i < proben.length; i++) {
    const p = proben[i];
    if (!p.sprung && !p.tod) continue;
    const farbe = p.tod ? "#ef4444" : FARBE_SPRUNG[p.sprung!];
    ctx.fillStyle = farbe;
    ctx.fillRect(px(i) - 1, oben - 4, 2, unten - oben + 4);
    ctx.fillText(p.tod ? "✗" : TEXT_SPRUNG[p.sprung!], px(i), oben - 11);
  }
  // Zeitachse
  ctx.fillStyle = "#8b90a0";
  ctx.font = "11px system-ui, sans-serif";
  for (let s = 0; s <= 3; s += 0.5) {
    const x = rechts - ((rechts - links) * s) / 3;
    ctx.fillRect(x, unten + 2, 1, 5);
    ctx.fillText(s === 0 ? "jetzt" : `−${String(s).replace(".", ",")} s`, x, unten + 16);
  }
}

// ───────────────────────── Sprungkurve ─────────────────────────

function SprungKurveBild({ r }: { r: SprungRegeln }) {
  const kurven = useMemo(() => {
    const alt = sprungKurve({ ...r, fallFaktor: 1, abbruch: 1, scheitel: 1, maxFall: 0 });
    const voll = sprungKurve(r);
    const kurz = sprungKurve(r, 0.06);
    return { alt, voll, kurz };
  }, [r]);
  const W = 360, H = 170, rand = 28;
  // Feste Achsen: Die Regler verformen die Kurve, nicht das Koordinatensystem.
  // Reicht für jeden Regler einzeln; nur Extrem-Mischungen laufen rechts hinaus.
  const tMax = 1.6, hMax = 6;
  const px = (t: number) => rand + (t / tMax) * (W - rand - 14);
  const py = (h: number) => H - 20 - (h / hMax) * (H - 34);
  const linie = (k: { t: number; h: number }[]) => k.map(p => `${px(p.t)},${py(p.h)}`).join(" ");
  const fmt = (k: { t: number; h: number }[]) => `${komma(scheitelHoehe(k), 1)} hoch, ${komma(flugZeit(k))} s`;
  return (
    <figure className="rounded-xl border border-line bg-page p-3 flex flex-col gap-1" data-sprungkurve>
      <h4 className="font-black">📈 Sprungkurve</h4>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Höhe über der Zeit für drei Sprünge">
        <clipPath id="spielalgo-kurve"><rect x={rand} y={0} width={W - rand - 6} height={H - 18} /></clipPath>
        <line x1={rand} y1={H - 20} x2={W - 6} y2={H - 20} style={{ stroke: "var(--color-line)" }} />
        <line x1={rand} y1={8} x2={rand} y2={H - 20} style={{ stroke: "var(--color-line)" }} />
        {Array.from({ length: hMax }, (_, i) => i + 1).map(h => (
          <g key={h}>
            <line x1={rand} y1={py(h)} x2={W - 6} y2={py(h)} strokeOpacity={0.5} style={{ stroke: "var(--color-line)" }} />
            <text x={rand - 6} y={py(h) + 3} fontSize="9" textAnchor="end" style={{ fill: "var(--color-muted)" }}>{h}</text>
          </g>
        ))}
        {Array.from({ length: 8 }, (_, i) => (i + 1) / 5).map(t => (
          <text key={t} x={px(t)} y={H - 6} fontSize="9" textAnchor="middle" style={{ fill: "var(--color-muted)" }}>{komma(t, 1)} s</text>
        ))}
        <g clipPath="url(#spielalgo-kurve)">
          <polyline points={linie(kurven.alt)} fill="none" strokeWidth={2} strokeDasharray="5 4" style={{ stroke: "var(--color-muted)" }} />
          <polyline points={linie(kurven.kurz)} fill="none" strokeWidth={2} strokeDasharray="2 3" style={{ stroke: "var(--color-accent)" }} />
          <polyline points={linie(kurven.voll)} fill="none" strokeWidth={2.5} style={{ stroke: "var(--color-accent)" }} />
        </g>
      </svg>
      <figcaption className="text-xs text-muted flex flex-col">
        <span>— Taste gehalten: {fmt(kurven.voll)}</span>
        <span>··· kurz angetippt: {fmt(kurven.kurz)}</span>
        <span>- - wie früher (eine Schwerkraft): {fmt(kurven.alt)}</span>
        <span>Höhe in Kacheln über der Zeit. Gilt mit den Hilfen, die oben angeschaltet sind.</span>
      </figcaption>
    </figure>
  );
}
