"use client";
/**
 * Parallax-Scrolling: vier gemalte Szenen aus Ebenen, die sich je nach Abstand
 * verschieden schnell bewegen. »Aufklappen« dreht die Ebenen zur Seite, so
 * sieht man, dass alles flach ist. Rechnung und Grafik: lib/spielalgo/parallax.ts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FAKTOR_REGELN, SICHT_B, SICHT_H, SZENEN, baueSzene, faktor as faktorAus, kachelStellen, mitLuft,
  type Ebene, type FaktorRegel, type SzenenId,
} from "@/lib/spielalgo/parallax";
import { heldBilder, schiffBilder } from "@/lib/spielalgo/figuren";
import { PARALLAX_BUEHNE, PARALLAX_HELD, SCRATCH_EBENEN, parallaxEbene, parallaxProjekt } from "@/lib/spielalgo/scratchBeispiele";
import { useSimMelden } from "@/hooks/useSimStand";
import { Frage, Rahmen, Regler, auswahl, knopf } from "./gemeinsam";
import { Hinweis, Vertiefung } from "./Vertiefung";
import { CODE_PARALLAX } from "./code";
import { ScratchKasten } from "./ScratchKasten";
import { alsCanvas } from "./pixelLeinwand";

const ZOOM = 3;
const BREITE = SICHT_B * ZOOM, HOEHE = SICHT_H * ZOOM;
const komma = (v: number, stellen = 2) => (Number.isFinite(v) ? v.toFixed(stellen).replace(".", ",") : "∞");
/** Faktoren unter 0,1 mit einer Stelle mehr: Der Himmel steht mit 0,000 sichtbar ganz still, Nebel zeigt 0,033 statt 0,03 */
const faktorText = (f: number) => komma(f, f < 0.1 ? 3 : 2);

interface Live {
  ebenen: Ebene[];
  bilder: (HTMLCanvasElement | null)[];
  faktoren: number[];
  versteckt: string[];
  aufgeklappt: boolean;
  laeuft: boolean;
  tempo: number;
  ganzePixel: boolean;
  schilder: boolean;
  figur: "laeufer" | "schiff";
  figurY: number;
  held: { stehen: HTMLCanvasElement | null; laufen: (HTMLCanvasElement | null)[]; schiff: (HTMLCanvasElement | null)[] };
}
interface Lauf { kamera: number; zeit: number; klapp: number; links: boolean; rechts: boolean; ziehen: { x: number; kamera: number } | null; weg: number; richtung: 1 | -1; bewegt: boolean }

/** Ebenen plus Spielfigur als eigene Ebene, wenn keine Ebene den Abstand 1 hat (Weltall) */
function ebenenMitFigur(L: Live) {
  const liste: { i: number; figur: boolean }[] = [];
  const hatEins = L.ebenen.some(e => e.tiefe === 1);
  L.ebenen.forEach((e, i) => {
    if (!hatEins && e.tiefe < 1 && !liste.some(x => x.i < 0)) liste.push({ i: -1, figur: true });
    liste.push({ i, figur: e.tiefe === 1 });
  });
  return liste;
}

function zeichneFigur(ctx: CanvasRenderingContext2D, L: Live, z: Lauf) {
  if (L.figur === "schiff") {
    const bild = L.held.schiff[Math.floor(z.zeit * 12) % 2];
    if (bild) ctx.drawImage(bild, 110 - bild.width / 2, Math.round(L.figurY - bild.height / 2 + Math.sin(z.zeit * 2) * 3));
    return;
  }
  const bild = z.bewegt ? L.held.laufen[Math.floor(z.weg / 7) % 4] : L.held.stehen;
  if (!bild) return;
  ctx.save();
  ctx.translate(SICHT_B / 2, 0);
  if (z.richtung < 0) ctx.scale(-1, 1);
  ctx.drawImage(bild, -bild.width / 2, L.figurY - bild.height);
  ctx.restore();
}

function zeichne(ctx: CanvasRenderingContext2D, sicht: HTMLCanvasElement, sctx: CanvasRenderingContext2D, L: Live, z: Lauf) {
  const k = z.klapp;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#14151d";
  ctx.fillRect(0, 0, BREITE, HOEHE);
  const liste = ebenenMitFigur(L);
  const n = liste.length;
  const s = 1 - 0.55 * k, schraeg = 0.25 * k;
  // senkrecht höchstens 155 px auffächern und etwas nach unten rücken: so bleibt oben Platz für das Schild der hintersten Ebene
  const schrittX = Math.min(85, (BREITE - BREITE * s - 30) / Math.max(1, n - 1)), schrittY = Math.min(34, 155 / Math.max(1, n - 1));
  const unten = 11 * k;
  liste.forEach((p, j) => {
    const e = p.i >= 0 ? L.ebenen[p.i] : null;
    const aus = e ? L.versteckt.includes(e.id) : false;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.imageSmoothingEnabled = false;
    sctx.clearRect(0, 0, SICHT_B, SICHT_H);
    if (e && !aus) {
      const bild = L.bilder[p.i];
      if (bild) for (const x of kachelStellen(z.kamera, L.faktoren[p.i], bild.width, SICHT_B, (e.drift ?? 0) * z.zeit)) sctx.drawImage(bild, L.ganzePixel ? Math.round(x) : x, 0);
    }
    if (p.figur) zeichneFigur(sctx, L, z);
    if (k < 0.004) {
      ctx.drawImage(sicht, 0, 0, BREITE, HOEHE);
      return;
    }
    const versatz = j - (n - 1) / 2;
    const cx = BREITE / 2 - versatz * schrittX * k, cy = HOEHE / 2 + unten + versatz * schrittY * k;
    const a = ZOOM * s, b = ZOOM * s * schraeg;
    ctx.setTransform(a, b, 0, a, cx - a * SICHT_B / 2, cy - b * SICHT_B / 2 - a * SICHT_H / 2);
    ctx.drawImage(sicht, 0, 0);
    ctx.lineWidth = 1 / a;
    ctx.strokeStyle = aus ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.75)";
    ctx.strokeRect(0, 0, SICHT_B, SICHT_H);
    if (L.schilder && k > 0.35) {
      const f = e ? L.faktoren[p.i] : 1;
      const text = e ? `${e.name} · ×${komma(f)}` : "Spielfigur · ×1";
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Math.min(1, (k - 0.35) * 3);
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.8)";
      ctx.fillStyle = aus ? "#9aa0ad" : "#ffffff";
      const lx = cx - a * SICHT_B / 2 + 4, ly = cy - b * SICHT_B / 2 - a * SICHT_H / 2 - 5;
      ctx.strokeText(text, lx, ly);
      ctx.fillText(text, lx, ly);
      ctx.globalAlpha = 1;
    }
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export default function Parallax() {
  const [szeneId, setSzeneId] = useState<SzenenId>("dorf");
  const [seed, setSeed] = useState(1);
  const [regel, setRegel] = useState<FaktorRegel>("perspektive");
  const [dunst, setDunst] = useState(0.6);
  const [aufgeklappt, setAufgeklappt] = useState(false);
  const [laeuft, setLaeuft] = useState(true);
  const [tempo, setTempo] = useState(50);
  const [versteckt, setVersteckt] = useState<string[]>([]);
  const [eigene, setEigene] = useState<Record<string, number>>({});
  const [ganzePixel, setGanzePixel] = useState(false);
  const [schilder, setSchilder] = useState(true);
  const [kamera, setKamera] = useState(0);
  const melden = useSimMelden();

  const szene = useMemo(() => baueSzene(szeneId, 640, seed), [szeneId, seed]);
  const bilder = useMemo(() => szene.ebenen.map(e => alsCanvas(mitLuft(e, szene.dunst, dunst))), [szene, dunst]);
  const held = useMemo(() => {
    const h = heldBilder();
    return { stehen: alsCanvas(h.stehen), laufen: h.laufen.map(alsCanvas), schiff: schiffBilder().map(alsCanvas) };
  }, []);
  const faktoren = szene.ebenen.map(e => eigene[`${szeneId}:${e.id}`] ?? faktorAus(e.tiefe, regel));

  const live = useRef<Live | null>(null);
  live.current = { ebenen: szene.ebenen, bilder, faktoren, versteckt, aufgeklappt, laeuft, tempo, ganzePixel, schilder, figur: szene.figur, figurY: szene.figurY, held };
  const lauf = useRef<Lauf>({ kamera: 0, zeit: 0, klapp: 0, links: false, rechts: false, ziehen: null, weg: 0, richtung: 1, bewegt: false });
  const leinwand = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = leinwand.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const sicht = document.createElement("canvas");
    sicht.width = SICHT_B; sicht.height = SICHT_H;
    const sctx = sicht.getContext("2d");
    if (!sctx) return;
    let id = 0, vorher = performance.now(), gemeldet = 0;
    const bild = (t: number) => {
      const dt = Math.min(0.05, Math.max(0, (t - vorher) / 1000));
      vorher = t;
      const L = live.current!, z = lauf.current;
      let richtung = (z.rechts ? 1 : 0) - (z.links ? 1 : 0);
      if (richtung === 0 && L.laeuft && !z.ziehen) richtung = 1;
      const dx = richtung * L.tempo * dt;
      if (!z.ziehen) {
        z.kamera += dx;
        z.bewegt = dx !== 0;
        if (dx !== 0) z.richtung = dx > 0 ? 1 : -1;
      }
      z.weg += Math.abs(z.ziehen ? 0 : dx);
      z.zeit += dt;
      z.klapp += ((L.aufgeklappt ? 1 : 0) - z.klapp) * Math.min(1, dt * 4);
      zeichne(ctx, sicht, sctx, L, z);
      if (t - gemeldet > 250) { gemeldet = t; setKamera(Math.round(z.kamera)); }
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, []);

  const taste = (e: React.KeyboardEvent, an: boolean) => {
    if (e.key === "ArrowLeft" || e.key === "a") { lauf.current.links = an; e.preventDefault(); }
    if (e.key === "ArrowRight" || e.key === "d") { lauf.current.rechts = an; e.preventDefault(); }
  };
  const ziehen = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      lauf.current.ziehen = { x: e.clientX, kamera: lauf.current.kamera };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      const z = lauf.current;
      if (!z.ziehen) return;
      const proPixel = e.currentTarget.getBoundingClientRect().width / SICHT_B || 1;
      const neu = z.ziehen.kamera - (e.clientX - z.ziehen.x) / proPixel;
      z.bewegt = Math.abs(neu - z.kamera) > 0.01;
      if (neu !== z.kamera) z.richtung = neu > z.kamera ? 1 : -1;
      z.weg += Math.abs(neu - z.kamera);
      z.kamera = neu;
    },
    onPointerUp: () => { lauf.current.ziehen = null; lauf.current.bewegt = false; },
  };

  const waehleSzene = (id: SzenenId) => {
    setSzeneId(id);
    setVersteckt([]);
    melden.erkundet(`Szene ${SZENEN.find(s => s.id === id)!.name}`);
  };
  const umschalten = (id: string) => setVersteckt(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]));
  const chip = (an: boolean) => `px-2.5 py-1 rounded-lg text-sm font-bold border ${an ? "bg-accent text-accent-fg border-accent" : "border-line bg-surface hover:border-accent"}`;

  return (
    <div className="flex flex-col gap-3">
      <Rahmen
        einstellungen={<>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Szene">
            {SZENEN.map(s => <button key={s.id} aria-pressed={szeneId === s.id} className={chip(szeneId === s.id)} onClick={() => waehleSzene(s.id)}>{s.icon} {s.name}</button>)}
          </span>
          <label className="flex items-center gap-2">Faktor-Regel
            <select value={regel} className={auswahl} onChange={e => { setRegel(e.target.value as FaktorRegel); setEigene({}); melden.erkundet(`Regel: ${FAKTOR_REGELN.find(r => r[0] === e.target.value)![1]}`); }}>
              {FAKTOR_REGELN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          <Regler label="Dunst" wert={dunst} min={0} max={1} schritt={0.05} setWert={setDunst} anzeige={`${Math.round(dunst * 100)} %`} />
        </>}
        vertiefung={
          <Vertiefung
            code={CODE_PARALLAX}
            hintergrund={<>
              <p>
                Den Trick gab es schon vor Computerspielen: Für Zeichentrickfilme baute man in den 1930er-Jahren Kameras, unter denen bemalte Glasplatten
                in verschiedenen Abständen lagen (Disneys »Multiplan-Kamera«). Fuhr die Kamera seitlich, entstand Tiefe.
              </p>
              <p>
                In Spielhallen kam Parallax-Scrolling Anfang der 1980er auf, zum Beispiel in <i>Moon Patrol</i> (1982). Auf Konsolen wie Super Nintendo und
                Mega Drive wurde es zum Markenzeichen. Manche Konsolen konnten sogar jede Bildzeile einzeln verschieben: So entstehen Böden, die nach vorn
                immer schneller werden.
              </p>
              <p>
                <b>Ganze Pixel:</b> Viele Pixelspiele runden die Verschiebung, damit nichts zwischen zwei Pixeln verschwimmt. Langsame Ebenen springen dann
                nur ab und zu um einen Pixel weiter und ruckeln. Probiere den Schalter bei Tempo 10.
              </p>
            </>}
            stellschrauben={<>
              <label className="flex items-center gap-2"><input type="checkbox" checked={ganzePixel} onChange={e => setGanzePixel(e.target.checked)} /> auf ganze Pixel runden</label>
              <Hinweis>wie die meisten Pixelspiele: scharf, aber langsame Ebenen ruckeln</Hinweis>
              <label className="flex items-center gap-2"><input type="checkbox" checked={schilder} onChange={e => setSchilder(e.target.checked)} /> Namen und Faktoren beim Aufklappen</label>
              <div className="flex flex-col gap-1.5">
                <span className="font-bold text-xs">Faktor je Ebene selbst einstellen</span>
                {szene.ebenen.map((e, i) => (
                  <Regler key={e.id} label={e.name} wert={faktoren[i]} min={0} max={2.5} schritt={0.05}
                    setWert={v => setEigene(x => ({ ...x, [`${szeneId}:${e.id}`]: v }))} anzeige={faktorText(faktoren[i])} />
                ))}
                <button className={knopf + " self-start"} onClick={() => setEigene({})}>↺ zurück zur Regel</button>
              </div>
              <button className={knopf + " self-start"} onClick={() => setSeed(s => s + 1)}>🎲 Szene neu malen</button>
            </>}
          />
        }
        buehne={<>
          <canvas ref={leinwand} width={BREITE} height={HOEHE} tabIndex={0} data-parallax aria-label="Parallax-Szene: Pfeiltasten oder ziehen zum Bewegen"
            onKeyDown={e => taste(e, true)} onKeyUp={e => taste(e, false)} onBlur={() => { lauf.current.links = false; lauf.current.rechts = false; }}
            {...ziehen}
            className="w-full rounded-xl border border-line bg-black self-center touch-none cursor-grab active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-accent"
            style={{ imageRendering: "pixelated" }} />
          <div className="flex flex-wrap items-center gap-2 justify-center" data-spiel>
            <button className="btn-primary px-3 py-1.5 text-sm" onClick={() => setLaeuft(l => !l)}>{laeuft ? "⏸ anhalten" : "▶ laufen"}</button>
            <button className={knopf} aria-pressed={aufgeklappt} onClick={() => { setAufgeklappt(a => !a); if (!aufgeklappt) melden.erkundet(`Ebenen aufgeklappt (${szene.name})`); }}>
              {aufgeklappt ? "🖼️ zusammenklappen" : "🧊 Ebenen aufklappen"}
            </button>
            <Regler label="Tempo" wert={tempo} min={0} max={240} schritt={5} setWert={setTempo} anzeige={`${tempo}`} />
            <span className="text-xs text-muted font-mono">Kamera x = {kamera}</span>
          </div>
          <p className="text-xs text-center text-muted">Ins Bild klicken, dann ← → – oder mit der Maus ziehen.</p>
          <table className="text-xs w-full max-w-xl self-center" data-ebenen>
            <thead className="text-muted"><tr><th className="text-left font-normal">sichtbar · Ebene</th><th className="text-right font-normal">Abstand</th><th className="text-right font-normal">Faktor</th><th className="font-normal w-32">Tempo</th></tr></thead>
            <tbody>
              {szene.ebenen.map((e, i) => (
                <tr key={e.id} className={versteckt.includes(e.id) ? "opacity-40" : ""}>
                  <td><label className="flex items-center gap-1.5"><input type="checkbox" checked={!versteckt.includes(e.id)} onChange={() => umschalten(e.id)} />{e.name}{e.drift ? " (zieht selbst)" : ""}</label></td>
                  <td className="text-right font-mono">{komma(e.tiefe, e.tiefe % 1 ? 2 : 0)}</td>
                  <td className="text-right font-mono">{faktorText(faktoren[i])}</td>
                  <td className="pl-2"><div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(100, (faktoren[i] / 2.5) * 100)}%`, minWidth: 2 }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </>}
        erklaerung={<>
          <h3 className="font-black text-lg">Parallax: Tiefe aus Tempo</h3>
          <p>
            Schau aus dem Zugfenster: Die Bäume am Gleis rasen vorbei, die Berge kriechen, der Mond scheint mitzufahren. Spiele machen es genauso.
            Die Welt besteht aus <b>flachen Ebenen</b> hintereinander, und jede wird beim Laufen verschieden schnell verschoben. »Aufklappen« zeigt sie von der Seite.
          </p>
          <h4 className="font-bold">Die Rechnung</h4>
          <p>
            Jede Ebene rückt um <b>Kamera × Faktor</b>, und wie in echt gilt <b>Faktor = 1 ÷ Abstand</b>. Die Ebene der Figur (Abstand 1) läuft genau mit,
            eine doppelt so ferne halb so schnell, der Himmel (unendlich weit) gar nicht. Der Vordergrund liegt näher als die Figur und rast vorbei.
          </p>
          <h4 className="font-bold">Endlos ohne Riesenbild</h4>
          <p>
            Jede Ebene ist nur 640 Pixel breit und wiederholt sich: Verschiebung <b>mod 640</b>. Damit keine Lücke entsteht, liegt sie zweimal nebeneinander.
            Gemalt ist sie so, dass das Ende an den Anfang passt.
          </p>
          <h4 className="font-bold">Luftperspektive</h4>
          <p>Ferne Dinge wirken blasser, weil mehr Luft dazwischen liegt. »Dunst« mischt jede Ebene je nach Abstand mit der Farbe der Luft.</p>
          <Frage>Stell »alle gleich schnell« ein: Woran merkst du sofort, dass die Welt flach ist? Was passiert »verkehrt herum«? Und warum ist Dunst im Weltall eigentlich geschummelt?</Frage>
          <p className="text-xs text-muted">Alles hier ist im Browser aus Zufall und Regeln gemalt: Häuser, Bäume, Berge, Sterne. »🎲 Szene neu malen« unter »Genauer hinschauen« würfelt neu.</p>
        </>}
      />
      <ScratchKasten
        varianten={[{
          id: "dorf", label: "Dorf", datei: "parallax-dorf.sb3", bauen: () => parallaxProjekt(seed),
          figuren: [
            { name: "Bühne", icon: "🖼️", skripte: PARALLAX_BUEHNE, text: "Die Bühne zählt scrollX hoch oder runter, solange eine Pfeiltaste gedrückt ist. Der Himmel ist ihr Bühnenbild und bewegt sich nie." },
            { name: "Ebene", icon: "🏔️", skripte: parallaxEbene(0.4), text: <>Fünf Ebenen-Figuren haben dasselbe Skript, nur der Faktor ist anders: {SCRATCH_EBENEN.map(e => `${e.name} ${komma(e.faktor, e.faktor % 1 ? 1 : 0)}`).join(" · ")}.</> },
            { name: "Held", icon: "🧍", skripte: PARALLAX_HELD, text: "Der Held bleibt in der Mitte. Er dreht sich nur um und wechselt das Kostüm, damit er läuft." },
          ],
        }]}
        erklaerung={
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li><b>mod 480:</b> Die Bühne ist 480 Schritte breit. Nach 480 Schritten fängt eine Ebene wieder von vorn an.</li>
            <li><b>Klon:</b> Eine Ebene allein ließe beim Verschieben eine Lücke. Ihre Kopie hängt 480 Schritte links daneben (»kopie« = 1).</li>
            <li><b>15 Schritte Rand:</b> Scratch lässt keine Figur ganz von der Bühne. Darum sind die Kostüme 510 statt 480 Schritte breit, die letzten 30 wiederholen den Anfang.</li>
            <li><b>Ebenen-Reihenfolge:</b> Der Held steht vor dem Dorf und hinter dem Vordergrund. Ein Klon entsteht direkt hinter seinem Original.</li>
          </ul>
        }
      />
    </div>
  );
}
