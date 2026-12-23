"use client";
/** Blatt »Weg des Schalls«: eine Fahrt in Zeitlupe durch sieben Stationen, mit Tongenerator. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { druckverstaerkung, huelle, impulse, ort, schall, staerke, welle, type Ton } from "@/lib/anatomie/ohr/hoeren";
import { useKlang } from "@/lib/anatomie/ohr/klang";
import { name, teil } from "@/lib/anatomie/teile";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";
import { HOERBAHN, xAusOrt, zeichneAusgerollt, zeichneCorti, zeichneGehirn, zeichneLuft, zeichneMittelohr, zeichneOhr } from "./bilder";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "./buehne";
import { aufBuehne, ausschnitt, B, mischen, mitte, punkt } from "./fahrt";
import { Reihenfolge } from "./Reihenfolge";
import { STATIONEN } from "./stationen";
import { hzText, Tongenerator, type Einstellton } from "./Tongenerator";

/** Sekunden je Station. */
export const DAUER = 7;
const ENDE = DAUER * STATIONEN.length;
/** So lange dauert die Anfahrt zu einer Station; die Schnecke bleibt erst eingerollt stehen. */
const ANFAHRT = [0, 1.2, 1.8, 1.8, 3.8, 1.8, 1.8];
const ZIEL: string[][] = [[], [], ["membrana-tympanica"], ["incus", "malleus", "stapes"], ["cochlea"], ["cochlea"], ["nervus-cochlearis", "cochlea"]];
const FAKTOREN = [200, 1000, 5000] as const;
const BLAU = [190, 225, 255], HELL = [255, 255, 255], DUNKEL = [30, 27, 75];

type Lage = { uhr: number; knoechel: boolean; kanaele: boolean };

/** Auslenkung in 11 Stufen (−1 … 1), damit sich die Bilder merken lassen. */
const stufe = (a: number) => Math.max(-5, Math.min(5, Math.round(a * 5))) || 0;

function auslenkung(toene: Ton[], t: number) {
  const s = Math.max(...toene.map(x => staerke(x.db)));
  return s ? (schall(toene, t) / s) * (0.3 + 0.7 * s) : 0;
}

const ohr = () => gemerkt("ohr", zeichneOhr);
const mittelohr = (a: number, knoechel: boolean) =>
  gemerkt(`mittel${stufe(a)}${knoechel}`, () => zeichneMittelohr({ auslenkung: stufe(a) / 5, knoechel }));
const corti = (a: number, kanaele: boolean) =>
  gemerkt(`corti${stufe(a)}${kanaele}`, () => zeichneCorti({ auslenkung: stufe(a) / 5, haare: "gesund", kanaele }));
const gehirn = () => gemerkt("gehirn", zeichneGehirn);

/**
 * Diese Bilder brauchen beim ersten Mal je etwa 0,1 s. Sie entstehen vorab eins nach dem anderen,
 * sonst ruckelt die erste Fahrt.
 */
function useVorzeichnen(kanaele: boolean) {
  useEffect(() => {
    const stufen = Array.from({ length: 11 }, (_, k) => (k - 5) / 5);
    const liste = [ohr, ...stufen.map(a => () => mittelohr(a, true)), ...stufen.map(a => () => corti(a, kanaele)), gehirn];
    let uhr = setTimeout(function weiter() {
      liste.shift()!();
      if (liste.length) uhr = setTimeout(weiter, 50);
    }, 300);
    return () => clearTimeout(uhr);
  }, [kanaele]);
}

/** Wellenfronten: außen Bögen, im Gehörgang Striche bis zum Trommelfell. */
function fronten(toene: Ton[], uhr: number): PixelBild {
  const bild = ohr(), farben = bild.farben.slice();
  const [ax, ay] = mitte(bild, "auricula"), [gx, gy] = mitte(bild, "meatus-acusticus-externus"), [tx, ty] = mitte(bild, "membrana-tympanica");
  const weg = [[Math.max(2, ax - 90), ay], [ax, ay], [gx, gy], [tx, ty]];
  const laengen = weg.slice(1).map((p, i) => Math.hypot(p[0] - weg[i][0], p[1] - weg[i][1]));
  const gesamt = laengen.reduce((a, b) => a + b, 0) || 1;
  // Höher = dichter gepackt.
  const zahl = Math.round(3 + 5 * Math.log(toene[0].hz / 60) / Math.log(200));
  const deckung = 0.35 + 0.6 * staerke(toene[0].db);
  for (let k = 0; k < zahl; k++) {
    let s = ((uhr * 0.2 + k / zahl) % 1) * gesamt, i = 0;
    while (i < 2 && s > laengen[i]) s -= laengen[i++];
    const p = weg[i], q = weg[i + 1], f = s / (laengen[i] || 1);
    const [x, y] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const [ex, ey] = [(q[0] - p[0]) / (laengen[i] || 1), (q[1] - p[1]) / (laengen[i] || 1)];
    // Draußen breit und gebogen, im Gang schmal und gerade.
    const halb = i === 0 ? 52 - 44 * f : 7;
    for (let d = -halb; d <= halb; d++) {
      const bogen = i === 0 ? ((d * d) / 130) * (1 - f) : 0;
      punkt(farben, B, x - ey * d - ex * bogen, y + ex * d - ey * bogen, BLAU, i === 0 ? 3 : 2, deckung);
    }
  }
  return { ...bild, farben };
}

/** Punkt bei Anteil `f` eines Linienzugs. */
function entlang(punkte: [number, number][], f: number): [number, number] {
  const l = punkte.slice(1).map((p, i) => Math.hypot(p[0] - punkte[i][0], p[1] - punkte[i][1]));
  let s = f * l.reduce((a, b) => a + b, 0), i = 0;
  while (i < l.length - 1 && s > l[i]) s -= l[i++];
  const p = punkte[i], q = punkte[i + 1] ?? p, t = s / (l[i] || 1);
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

/** Impulse auf der Hörbahn: lauter = mehr je Sekunde, die Tonhöhe bestimmt die Faser am Anfang. */
function nervenbild(toene: Ton[], uhr: number): PixelBild {
  const bild = gehirn(), farben = bild.farben.slice();
  toene.forEach((ton, nr) => {
    const jeSekunde = impulse(ton.db) / 80;
    const versatz = (ort(ton.hz) - 0.5) * 8;
    // Die Reise folgt dem rechten Ohr.
    HOERBAHN.filter(b => !b.name.startsWith("linkes")).forEach(bahn => {
      const n = Math.max(1, Math.round(jeSekunde * 2));
      for (let k = 0; k < n; k++) {
        const f = (uhr / 2 + (k + nr / 2) / n) % 1;
        const [x, y] = entlang(bahn.punkte, f);
        const oben = y + versatz * Math.max(0, 1 - f * 4);
        // Dunkler Rand, sonst verschwindet der Impuls auf dem gelben Nerv.
        punkt(farben, B, x - 2, oben - 2, DUNKEL, 5);
        punkt(farben, B, x - 1, oben - 1, HELL, 3);
      }
    });
  });
  return { ...bild, farben };
}

/** Das Bild der Station selbst, ohne Anfahrt. */
function ansicht(i: number, toene: Ton[], l: Lage, faktor: number): PixelBild {
  const t = l.uhr / faktor;
  switch (i) {
    case 0: return aufBuehne(zeichneLuft({ t, hz: toene[0].hz, staerke: staerke(toene[0].db) }));
    case 1: return fronten(toene, l.uhr);
    case 2: {
      const [x, y] = mitte(mittelohr(0, true), "membrana-tympanica");
      return ausschnitt(mittelohr(auslenkung(toene, t), true), 2, x, y);
    }
    case 3: return mittelohr(auslenkung(toene, t), l.knoechel);
    case 4: return aufBuehne(zeichneAusgerollt({ welle: welle(toene, 160, t), huelle: huelle(toene, 160) }));
    case 5: return corti(auslenkung(toene, t), l.kanaele);
    default: return nervenbild(toene, l.uhr);
  }
}

/** Bild zur Zeit `u` innerhalb der Station: erst an die Stelle im Überblick heranfahren, dann überblenden. */
function fahrtbild(i: number, u: number, toene: Ton[], l: Lage, faktor: number, ruhig: boolean): PixelBild {
  const bis = ANFAHRT[i];
  if (u >= bis || (ruhig && i !== 4)) return ansicht(i, toene, l, faktor);
  const blende = (u - (bis - 0.8)) / 0.8;
  if (i === 1) return mischen(ansicht(0, toene, l, faktor), ansicht(1, toene, l, faktor), u / bis);
  const [zx, zy] = mitte(ohr(), ...ZIEL[i]);
  const p = ruhig ? 1 : Math.min(1, u);
  const nah = ausschnitt(ohr(), p < 1 / 3 ? 1 : p < 2 / 3 ? 2 : 3, B / 2 + (zx - B / 2) * p, 120 + (zy - 120) * p);
  return ruhig || blende <= 0 ? nah : mischen(nah, ansicht(i, toene, l, faktor), blende);
}

/** Impulse einer Nervenfaser in einer Zehntelsekunde. */
function Faser({ db }: { db: number }) {
  const zahl = Math.round(impulse(db) / 10);
  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox="0 0 320 30" className="w-full h-8" role="img" aria-label={`Eine Nervenfaser: etwa ${Math.round(impulse(db))} Impulse je Sekunde`}>
        <line x1="0" y1="26" x2="320" y2="26" style={{ stroke: "var(--muted)" }} />
        {Array.from({ length: zahl }, (_, i) => {
          const x = ((i + 0.5 + 0.3 * Math.sin(i * 7)) / zahl) * 320;
          return <line key={i} x1={x} y1="26" x2={x} y2="4" strokeWidth="2" style={{ stroke: "var(--accent)" }} />;
        })}
      </svg>
      <figcaption className="text-xs text-muted">Eine Nervenfaser, 0,1 Sekunden lang: etwa {Math.round(impulse(db))} Impulse je Sekunde.</figcaption>
    </figure>
  );
}

/** Tonhöhen unter der ausgerollten Schnecke. */
function Skala() {
  return (
    <div aria-label="Tonhöhen entlang der Schnecke" role="img" className="relative h-5 text-xs text-muted">
      {[20000, 5000, 1000, 200, 20].map(hz => (
        <span key={hz} className="absolute -translate-x-1/2 whitespace-nowrap"
          style={{ left: `${Math.max(7, Math.min(93, (xAusOrt(ort(hz)) / B) * 100))}%` }}>
          {hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`}
        </span>
      ))}
    </div>
  );
}

export default function Hoerreise() {
  const { klasse, namen } = useEinstellungen();
  const melden = useSimMelden();
  const angesehen = useAngesehen();
  const klang = useKlang();
  const [ton, setTon] = useState<Einstellton>({ hz: 440, db: 65, zweit: null });
  const [wunsch, setWunsch] = useState<number>(1000);
  const [fahrt, setFahrt] = useState({ zeit: 0, uhr: 0, laeuft: false });
  const [fertig, setFertig] = useState(false);
  const [knoechel, setKnoechel] = useState(true);
  const [eingerollt, setEingerollt] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const gemeldet = useRef(false);
  useVorzeichnen(klasse === 10);

  const toene = useMemo<Ton[]>(() => [{ hz: ton.hz, db: ton.db }, ...(ton.zweit === null ? [] : [{ hz: ton.zweit, db: ton.db }])], [ton]);
  const hoch = Math.max(...toene.map(t => t.hz));
  // Mehr als 5 Schwingungen je Sekunde kann man bei 15 Bildern nicht zeigen.
  const faktor = hoch / wunsch > 5 ? FAKTOREN.find(f => hoch / f <= 5) ?? 5000 : wunsch;

  // Der Lautsprecher folgt den Reglern, solange er an ist.
  const { an, toene: spiele } = klang;
  useEffect(() => { if (an) spiele(toene); }, [an, spiele, toene]);

  const ref = useTakt(dt => setFahrt(f => ({
    uhr: f.uhr + dt,
    zeit: f.laeuft ? Math.min(ENDE, f.zeit + dt) : f.zeit,
    laeuft: f.laeuft && f.zeit + dt < ENDE,
  })));

  const i = Math.min(STATIONEN.length - 1, Math.floor(fahrt.zeit / DAUER));
  const u = fahrt.zeit - i * DAUER;
  const station = STATIONEN[i];
  const gerollt = i === 4 && (eingerollt || u < ANFAHRT[4] - 0.4);

  useEffect(() => {
    if (fahrt.zeit < ENDE || gemeldet.current) return;
    gemeldet.current = true;
    setFertig(true);
    melden.erkundet("Weg des Schalls angesehen", "hoerreise");
  }, [fahrt.zeit, melden]);

  const springe = (nr: number) => {
    const n = Math.max(0, Math.min(STATIONEN.length - 1, nr));
    setEingerollt(false);
    setGewaehlt(null);
    // Steht die Reise, gleich das fertige Bild; die Schnecke zeigt sich erst eingerollt.
    setFahrt(f => ({ ...f, zeit: n * DAUER + (f.laeuft ? 0 : n === 4 ? 1 : ANFAHRT[n]) }));
  };
  const start = () => setFahrt(f => ({ ...f, laeuft: !f.laeuft, zeit: f.zeit >= ENDE ? 0 : f.zeit }));
  const rollen = () => {
    if (!gerollt) { setEingerollt(true); return; }
    setEingerollt(false);
    setFahrt(f => ({ ...f, zeit: 4 * DAUER + Math.max(f.zeit - 4 * DAUER, ANFAHRT[4]) }));
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (!t) return;
    angesehen(t.teil);
    setFahrt(f => ({ ...f, laeuft: false }));
  };

  const lage: Lage = { uhr: fahrt.uhr, knoechel, kanaele: klasse === 10 };
  const ruhig = wenigBewegung();
  const [zx, zy] = gerollt ? mitte(ohr(), "cochlea") : [0, 0];
  const bild = gerollt && u >= ANFAHRT[4] - 0.4 ? ausschnitt(ohr(), 3, zx, zy) : fahrtbild(i, u, toene, lage, faktor, ruhig);

  const anzahl = (ton.hz / faktor).toLocaleString("de-DE", { maximumFractionDigits: 2 });
  const d = druckverstaerkung();

  // Breit steht der Text neben der Bühne, schmal gleich darunter; danach erst Ton und Zeitlupe.
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] items-start">
      <div ref={ref} className="flex flex-col gap-3 min-w-0">
        <div role="group" aria-label="Stationen" className="flex flex-wrap gap-2">
          {STATIONEN.map((s, n) => (
            <button key={s.kurz} type="button" aria-label={`${n + 1} ${s.kurz}`} aria-pressed={n === i} onClick={() => springe(n)}
              className={`chip min-h-10 ${n === i ? "chip-on" : ""}`}>
              {n + 1}<span className={n === i ? "" : "hidden sm:inline"}>&nbsp;{s.kurz}</span>
            </button>
          ))}
        </div>

        <Buehne bild={bild} name={`Station ${i + 1}: ${station.titel}`} onTipp={waehle}>
          {i === 4 && !gerollt && <Skala />}
        </Buehne>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Station zurück" disabled={i === 0} onClick={() => springe(i - 1)}>⏮</button>
          <button type="button" className="btn-primary min-h-10" onClick={start}>{fahrt.laeuft ? "⏸ Anhalten" : "▶ Reise starten"}</button>
          <button type="button" className="btn-secondary min-h-10 min-w-10" aria-label="Station weiter" disabled={i === STATIONEN.length - 1} onClick={() => springe(i + 1)}>⏭</button>
          <div role="progressbar" aria-label="Fortschritt der Reise" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((fahrt.zeit / ENDE) * 100)}
            className="flex-1 min-w-24 h-2 rounded-full bg-surface border border-line overflow-hidden">
            <div className="h-full bg-accent" style={{ width: `${(fahrt.zeit / ENDE) * 100}%` }} />
          </div>
        </div>

        {fertig && (
          <>
            <p className="text-sm">Luft, Ohrmuschel und Gehörgang, Trommelfell, drei Knöchelchen, Schnecke, Haarzellen, Nerv: Aus Druckwellen sind elektrische Signale geworden.</p>
            <Reihenfolge namen={STATIONEN.map(s => s.kurz)} />
          </>
        )}
      </div>

      <div className="flex flex-col gap-3 min-w-0">
        <section aria-label="Station" className="card p-4 flex flex-col gap-2">
          <h3 className="text-lg font-black">{i + 1}. {station.titel}</h3>
          <p className="text-sm">{klasse === 10 ? station.genau : station.einfach}</p>

          {i === 3 && (
            <>
              <button type="button" aria-pressed={!knoechel} onClick={() => setKnoechel(!knoechel)}
                className={`chip min-h-10 self-start ${knoechel ? "" : "chip-on"}`}>
                Ohne Gehörknöchelchen
              </button>
              <p className={`text-sm font-bold ${knoechel ? "text-ok" : "text-warn"}`}>
                {knoechel
                  ? `Mit den Knöchelchen: etwa 20-mal so viel Druck auf das Innenohr (rund ${Math.round(d.db)} dB mehr).`
                  : `Ohne Knöchelchen prallt fast alles ab: Nur etwa ein Tausendstel der Energie kommt an (rund ${Math.round(d.ohneDb)} dB weniger).`}
              </p>
            </>
          )}
          {i === 4 && (
            <>
              <button type="button" onClick={rollen} className="btn-secondary min-h-10 self-start">
                {gerollt ? "Schnecke ausrollen" : "Schnecke wieder aufrollen"}
              </button>
              <p className="text-sm text-muted">Dein Ton ({hzText(ton.hz)}) hat seinen Gipfel {Math.round(ort(ton.hz) * 100)} % vom Eingang entfernt.</p>
            </>
          )}
          {i === 5 && <p className="text-sm text-muted">Querschnitt an der Stelle, an der dein Ton die Membran am stärksten bewegt.</p>}
          {i === 6 && <Faser db={ton.db} />}

          {station.teile.length > 0 && (
            <div className="flex flex-wrap gap-2" aria-label="Zu sehen">
              {station.teile.map(id => (
                <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
                  className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>
                  {name(teil(id), namen)}
                </button>
              ))}
            </div>
          )}
        </section>

        {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

        <Tongenerator ton={ton} setze={setTon} an={an} onAn={() => spiele(an ? [] : toene)} />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Zeitlupe</span>
          {FAKTOREN.map(f => (
            <button key={f} type="button" aria-pressed={f === faktor} onClick={() => setWunsch(f)}
              className={`chip min-h-10 ${f === faktor ? "chip-on" : ""}`}>
              1 : {f}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">
          In Wirklichkeit schwingt es {Math.round(ton.hz)}-mal in der Sekunde{i === 1 || i === 6
            ? ". Hier ist das Tempo nur angedeutet."
            : `, hier ${anzahl}-mal.`}
          {faktor !== wunsch && ` Für 1 : ${wunsch} ist der Ton zu hoch, deshalb läuft es jetzt 1 : ${faktor}.`}
          {(i === 2 || i === 3 || i === 5) && " Bewegungen stark übertrieben."}
          {i === 4 && " Ausschlag stark übertrieben."}
        </p>
      </div>
    </div>
  );
}
