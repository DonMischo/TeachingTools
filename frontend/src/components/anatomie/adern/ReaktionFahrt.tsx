"use client";
/** Zeitlupen-Fahrt: die gemessene Zeit Station für Station, als leuchtender Impuls durch Kopf- und Körperbild. */
import { useEffect, useState } from "react";
import { Schieber } from "@/components/anatomie/auge/bedienung";
import { useAngesehen } from "@/components/anatomie/Einstellungen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { fenster, punkt } from "@/components/anatomie/ohr/fahrt";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { ADERN_SAMMLUNG, NERVEN_SAMMLUNG } from "@/lib/anatomie/adern/ansichten";
import type { Sinn } from "@/lib/anatomie/reaktion/messen";
import { aufLinie, etappeBei, etappen, INNENOHR, NETZHAUT, SEHNE, stelle, type Blick, type Etappe, type Punkt } from "@/lib/anatomie/reaktion/strecke";
import { tupfe } from "@/lib/anatomie/stil";
import { teil } from "@/lib/anatomie/teile";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

/** Fahrt 60-mal langsamer als in echt */
const LANGSAM = 60;
const SEITE = 240;
const FARBE: Record<Sinn, readonly number[]> = { sehen: [255, 214, 40], hoeren: [90, 195, 255] };
const WEISS = [255, 255, 255];

type Bilder = Record<Blick, PixelBild>;

/** Der Grund der Bühne, damit der Schein auch neben dem Körper weich ausläuft. */
const GRUND = [27, 34, 51];

/** Etwas abgedunkelt, damit der Impuls auch auf den gelben Nerven auffällt. */
function gedimmt(bild: PixelBild): PixelBild {
  const farben = bild.farben.slice();
  for (let i = 0; i < farben.length; i += 4) {
    if (farben[i + 3]) for (let k = 0; k < 3; k++) farben[i + k] *= 0.62;
    else farben.set([...GRUND, 255], i);
  }
  return { ...bild, farben };
}

/** Stellt das Skelett aus der Aderansicht (gleiche Kamera) schwach hinter die Nerven, sonst fehlten Arm und Hand. */
function mitKnochen(nerven: PixelBild, adern: PixelBild): PixelBild {
  const knochen = adern.teile.map(t => teil(t.teil).system === "skelett");
  const istKnochen = (i: number) => adern.ids[i] > 0 && knochen[adern.ids[i] - 1];
  const farben = nerven.farben.slice(), ids = nerven.ids.slice();
  for (let i = 0; i < ids.length; i++) {
    if (ids[i] || !adern.ids[i]) continue;
    // Wo eine Ader davor liegt, geht der Knochen daneben weiter.
    const q = [i, i - 1, i + 1, i - 2, i + 2].find(istKnochen);
    if (q === undefined) continue;
    for (let k = 0; k < 3; k++) farben[i * 4 + k] = GRUND[k] + (adern.farben[q * 4 + k] - GRUND[k]) * 0.5;
    farben[i * 4 + 3] = 255;
    ids[i] = nerven.teile.length + adern.ids[q];
  }
  return { ...nerven, teile: [...nerven.teile, ...adern.teile], farben, ids };
}

export async function ladeBilder(): Promise<Bilder> {
  const [kopf, nerven, adern] = await Promise.all([
    NERVEN_SAMMLUNG.lade("nerven-kopf"), NERVEN_SAMMLUNG.lade("nerven-koerper-vorn"), ADERN_SAMMLUNG.lade("adern-koerper-vorn"),
  ]);
  return { kopf: kopf[1].bild, koerper: mitKnochen(nerven[1].bild, adern[2].bild) };
}

/** Ein runder Fleck, nach außen durchsichtiger */
function schein(f: Uint8ClampedArray, b: number, [x, y]: Punkt, rgb: readonly number[], radius: number, deckung: number) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const r = Math.hypot(dx, dy) / (radius + 0.5);
      if (r < 1) punkt(f, b, x + dx, y + dy, rgb, 1, deckung * (1 - r));
    }
  }
}

/** Spindelförmiger Muskelbauch im Unterarm, unten geht er in die Sehne über; `an` = angespannt (kürzer und dicker) */
function muskelbauch(f: Uint8ClampedArray, b: number, an: number) {
  const [ux, uy] = SEHNE[0], oben = 9 - 3 * an, unten = 23 - 3 * an, dick = 3 + 2.5 * an;
  for (let i = 0; i <= (oben + unten) * 2; i++) {
    const t = i / ((oben + unten) * 2), r = Math.max(0.6, dick * Math.sin(Math.PI * t));
    const y = uy - oben + t * (oben + unten), x = ux - (y - uy) * 0.18;
    for (let q = -Math.round(r); q <= Math.round(r); q++) {
      const ton = Math.abs(q) >= r - 0.5 ? 0 : q < -r * 0.3 ? 4 : q > r * 0.4 ? 2 : 3;
      tupfe(f, Math.round(y) * b + Math.round(x + q), "muskel", ton);
    }
  }
}

/** Kopf des Impulses mit verblassendem Schweif, `v` = wie weit auf der Linie */
function impuls(f: Uint8ClampedArray, b: number, linie: Punkt[], v: number, rgb: readonly number[]) {
  const laenge = linie.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - linie[i][0], p[1] - linie[i][1]), 0);
  for (let d = 30; d > 0; d--) {
    if (v * laenge < d) continue;
    const [x, y] = aufLinie(linie, v - d / laenge);
    punkt(f, b, x - 0.5, y - 0.5, rgb, 2, 1 - d / 32);
  }
  const kopf = aufLinie(linie, v);
  schein(f, b, kopf, rgb, 7, 1);
  schein(f, b, kopf, WEISS, 3, 1.4);
}

/** Die Linie vorab: durchgezogen blass, im Verborgenen gestrichelt */
function spur(f: Uint8ClampedArray, b: number, linie: Punkt[], rgb: readonly number[], innen: boolean, deckung: number) {
  const schritte = Math.ceil(linie.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - linie[i][0], p[1] - linie[i][1]), 0));
  for (let i = 0; i <= schritte; i++) {
    if (innen && i % 7 > 3) continue;
    const [x, y] = aufLinie(linie, i / schritte);
    punkt(f, b, x, y, rgb, 1, deckung);
  }
}

/** Das Fenster zur Station `e` bei Anteil `u` */
export function fahrtbild(bilder: Bilder, sinn: Sinn, e: Etappe, u: number): PixelBild {
  const { stueck, v } = stelle(e, u);
  const grund = gemerkt(`reaktion-${stueck.bild}`, () => gedimmt(bilder[stueck.bild]));
  const bild = { ...grund, farben: grund.farben.slice() };
  const f = bild.farben, b = bild.breite, rgb = FARBE[sinn];
  const hier = aufLinie(stueck.punkte, v);

  if (e.id === "muskel") {
    // Der Muskelbauch wird dicker, die Sehne hell, die Punkte wandern zum Muskel hin (Zug).
    spur(f, b, SEHNE, WEISS, false, Math.min(1, u * 2));
    for (let k = 0; k < 5; k++) schein(f, b, aufLinie(SEHNE, (k + 1 - ((u * 3) % 1)) / 5), rgb, 2, 1.5);
    muskelbauch(f, b, Math.min(1, u * 2));
    if (u > 0.6) {
      const [x, y] = SEHNE[SEHNE.length - 1];
      const r = 2 + Math.round((u - 0.6) * 7);
      for (let w = 0; w < 32; w++) punkt(f, b, x + r * Math.cos(w * Math.PI / 16), y + r * Math.sin(w * Math.PI / 16), WEISS);
    }
    return fenster(bild, SEITE, SEITE, 2, 60, 310);
  }

  for (const s of e.stuecke) if (s.bild === stueck.bild) spur(f, b, s.punkte, rgb, !!s.innen, 0.6);

  if (e.id === "sinn" && sinn === "sehen") {
    // Lichtstrahlen von vorn bis zur Netzhaut
    for (const dy of [-7, 0, 7]) spur(f, b, [[52, 164 + dy * 1.6], [73, 164 + dy], NETZHAUT], rgb, true, 1);
    schein(f, b, NETZHAUT, rgb, 9, Math.min(1, 0.3 + u));
  }
  if (e.id === "sinn" && sinn === "hoeren") {
    // Schallbögen und eine kleine Schnecke als Zeichen für das Innenohr
    const [x, y] = INNENOHR;
    for (const r of [9, 14, 19]) for (let w = -6; w <= 6; w++) punkt(f, b, x - r * Math.cos(w / 8), y + r * Math.sin(w / 8), rgb, 1, 0.9);
    for (let w = 0; w < 60; w++) punkt(f, b, x + (w / 11) * Math.cos(w / 5), y + (w / 11) * Math.sin(w / 5), WEISS);
  }

  if (e.neben) {
    // Viele Signale gleichzeitig; am Ende leuchtet das Handfeld.
    for (const linie of e.neben) {
      spur(f, b, linie, rgb, true, 0.35);
      impuls(f, b, linie, Math.min(1, v * 1.08), rgb);
    }
    spur(f, b, stueck.punkte, rgb, true, 0.35);
    const ziel = stueck.punkte[stueck.punkte.length - 1];
    if (v > 0.75) schein(f, b, ziel, WEISS, 13, (v - 0.75) * 3);
    impuls(f, b, stueck.punkte, v, rgb);
    return fenster(bild, SEITE, SEITE, 1, 188, 115);
  }

  impuls(f, b, stueck.punkte, v, rgb);
  return fenster(bild, SEITE, SEITE, 2, hier[0], hier[1]);
}

export function ReaktionFahrt({ sinn, gesamt, beispiel }: { sinn: Sinn; gesamt: number; beispiel: boolean }) {
  const angesehen = useAngesehen();
  const [bilder, setBilder] = useState<Bilder | null>(null);
  const [zeit, setZeit] = useState(0);
  const [laeuft, setLaeuft] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  useEffect(() => { void ladeBilder().then(setBilder); }, []);

  const liste = etappen(sinn, gesamt);
  const nr = etappeBei(liste, zeit);
  const e = liste[nr];
  const ref = useTakt(s => {
    const neu = Math.min(gesamt, zeit + (s * 1000) / LANGSAM);
    setZeit(neu);
    if (neu >= gesamt) setLaeuft(false);
  }, laeuft);

  /** Mitten in die Station: Dort ist am meisten zu sehen. */
  const springe = (i: number) => {
    setLaeuft(false);
    setZeit(Math.round(liste[i].ab + liste[i].ms / 2));
  };
  const spiele = () => {
    if (zeit >= gesamt) setZeit(0);
    setLaeuft(!laeuft);
  };

  return (
    <section ref={ref} aria-label="Zeitlupe" className="card p-3 sm:p-4 flex flex-col gap-3">
      <h3 className="font-black">Was in diesen {gesamt} ms passiert</h3>
      <p className="text-sm">
        {beispiel
          ? <><strong className="chip mr-1">Beispiel</strong> {sinn === "sehen" ? "Sehen" : "Hören"} mit {gesamt} ms. Nach fünf Versuchen läuft hier deine eigene Zeit.</>
          : <>Deine mittlere Zeit beim {sinn === "sehen" ? "Sehen" : "Hören"}: {gesamt} ms, etwa 60-mal langsamer gezeigt.</>}
      </p>
      <div className="grid gap-4 items-start lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          {bilder
            ? <Buehne bild={fahrtbild(bilder, sinn, e, (zeit - e.ab) / e.ms)} name={`Weg des Signals: ${e.name}`}
              onTipp={t => { setGewaehlt(t); if (t) angesehen(t.teil); }} />
            : <p className="text-sm text-muted">Die Bilder werden geladen …</p>}
          <div className="flex flex-wrap gap-2">
            {!wenigBewegung() && (
              <button type="button" className="btn-primary min-h-10" onClick={spiele}>{laeuft ? "⏸ Pause" : "▶ Abspielen"}</button>
            )}
            <button type="button" className="btn-secondary min-h-10" onClick={() => springe((nr + 1) % liste.length)}>⏭ Schritt</button>
          </div>
          <Schieber name="Zeit" anzeige={`${Math.round(zeit)} ms von ${gesamt} ms`} wert={Math.round(zeit)}
            setze={n => { setLaeuft(false); setZeit(n); }} min={0} max={gesamt} />
        </div>
        <div className="min-w-0 space-y-3">
          <p role="status" className="text-sm"><strong>{e.name} ({e.ms} ms).</strong> {e.text}</p>
          <ol aria-label="Stationen" className="flex flex-col gap-1">
            {liste.map((x, i) => (
              <li key={x.id}>
                <button type="button" aria-current={i === nr ? "step" : undefined} onClick={() => springe(i)}
                  className={`chip rounded-xl w-full min-h-10 flex flex-col items-stretch gap-1 text-left ${i === nr ? "chip-on" : ""}`}>
                  <span className="flex justify-between gap-2"><span>{i === nr ? "▶ " : ""}{x.name}</span><span className="shrink-0">{x.ms} ms</span></span>
                  <span aria-hidden className="block h-1.5 w-full rounded bg-line">
                    <span className="block h-full rounded bg-accent"
                      style={{ marginLeft: `${(100 * x.ab) / gesamt}%`, width: `${(100 * x.ms) / gesamt}%` }} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {liste.every(x => x.id === "gehirn" || x.ms < liste[2].ms) && <p className="text-sm font-bold">Der längste Teil ist das Gehirn.</p>}
          <p className="text-xs text-muted">
            Vereinfacht: Die Stationen haben typische Modellzeiten aus Lehrbüchern. Das Gehirn bekommt den Rest deiner Zeit.
            In Wirklichkeit laufen viele Signale über viele Nervenzellen gleichzeitig.
          </p>
        </div>
      </div>
      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}
    </section>
  );
}
