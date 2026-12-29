"use client";
/**
 * Das Netz als lebendes Bild.
 *
 * Gemalt wird auf Canvas, weil bis zu 170 Verbindungen gleichzeitig ihre Farbe
 * und Dicke ändern. Zu sehen ist immer, was wirklich im Netz steht:
 *   ▸ Dicke = Betrag des Gewichts, durchgezogen in der Akzentfarbe = spricht
 *     dafür, gestrichelt in der Hinweisfarbe = spricht dagegen.
 *   ▸ Hell = hier läuft gerade viel durch (Gewicht mal Wert der Quelle).
 *   ▸ Bei Gesichtern ist jedes Neuron der ersten Schicht das Bild, nach dem es
 *     sucht: 100 Gewichte, eines je Kästchen. Volle Kästchen sprechen dafür,
 *     kleine Punkte dagegen.
 *   ▸ Bei Punkten zeigt jedes Neuron, wo in der Ebene es anspringt.
 *
 * Die Neuronen liegen zusätzlich als echte Knöpfe darüber: antippbar, mit der
 * Tastatur erreichbar und mit Namen für Vorleseprogramme.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Durchlauf, Netz } from "@/lib/ki/netzbau";
import { SEITE } from "@/lib/ki/gesichter";

/** Ein Lichtlauf durch Schicht `schicht`; ein neues `nr` startet ihn. */
export type Puls = { nr: string; richtung: "vor" | "zurueck"; schicht: number; staerke?: Float64Array };
export type Wahl = { schicht: number; neuron: number };

const PULS_MS = 1100;

export const wenigerBewegung = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Wo die Knoten liegen: Spalten gleichmäßig, jede Spalte in der Mitte. */
export function lage(form: readonly number[], breite: number, bild: boolean) {
  const verdeckt = form.slice(1, -1);
  const meiste = Math.max(...verdeckt, form[form.length - 1]);
  const eng = breite < 560;
  // Unter jedem Neuron steht noch seine Zahl, die braucht Platz.
  const fach = meiste > 6 || eng ? 58 : 70;
  const hoehe = Math.max(320, meiste * fach + 40);
  const links = bild ? (eng ? 40 : 74) : (eng ? 24 : 40);
  const rechts = eng ? 30 : 56;
  const abstand = (breite - links - rechts) / (form.length - 1);
  const groesse = Math.max(22, Math.min(fach - 20, abstand - (eng ? 16 : 30)));
  const orte = form.map((n, s) => {
    const zahl = s === 0 && bild ? 1 : n;
    const schritt = s === form.length - 1 ? Math.min(92, (hoehe - 40) / zahl) : (hoehe - 40) / Math.max(zahl, s === 0 ? 2.5 : 3);
    return Array.from({ length: zahl }, (_, j) => ({ x: links + s * abstand, y: hoehe / 2 + (j - (zahl - 1) / 2) * schritt + 6 }));
  });
  return { hoehe, groesse, bildGroesse: eng ? 60 : 116, orte };
}

const farben = (el: Element) => {
  const s = getComputedStyle(el);
  const v = (name: string, sonst: string) => s.getPropertyValue(name).trim() || sonst;
  return {
    dafuer: v("--accent", "#ffeb3b"), dagegen: v("--info", "#64b5f6"), fehler: v("--red", "#f44336"),
    text: v("--text", "#fff"), leise: v("--text-muted", "#999"), grund: v("--bg", "#111"), rahmen: v("--border", "#555"),
  };
};

export function Buehne({ netz, durchlauf, bild, karten, ausgaenge, wahl, onWahl, strom, puls }: {
  netz: Netz;
  durchlauf: Durchlauf;
  /** Aufgabe Gesichter: der Eingang ist ein Bild. */
  bild: boolean;
  /** Aufgabe Punkte: `landkarte(netz, kante)`. */
  karten?: { kante: number; bilder: Float64Array[][] } | null;
  ausgaenge: { icon: string; name: string }[];
  wahl: Wahl | null;
  onWahl: (w: Wahl | null) => void;
  /** Läuft das Training, wandern Funken über die stärksten Verbindungen. */
  strom: boolean;
  puls: Puls | null;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const flaeche = useRef<HTMLCanvasElement>(null);
  const [breite, setBreite] = useState(640);
  /** Was gerade auf dem Schirm steht; läuft den echten Werten weich hinterher. */
  const gezeigt = useRef<{ form: string; w: Float64Array[]; a: Float64Array[] } | null>(null);
  const bildlauf = useRef(0);
  const pulsStart = useRef<{ nr: string; t: number } | null>(null);
  const form = netz.form;
  const { hoehe, groesse, bildGroesse, orte } = lage(form, breite, bild);

  useEffect(() => {
    const el = huelle.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(e => { const b = Math.round(e[0].contentRect.width); if (b > 0) setBreite(b); });
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const male = useCallback((jetzt: number): boolean => {
    const c = flaeche.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return false;
    const ruhig = wenigerBewegung();
    const name = form.join("-");
    if (gezeigt.current?.form !== name) {
      // Neuer Bauplan: Die Verbindungen wachsen aus dem Nichts.
      gezeigt.current = { form: name, w: netz.w.map(x => new Float64Array(x.length)), a: durchlauf.werte.map(x => new Float64Array(x.length)) };
    }
    const g = gezeigt.current!;
    let unruhig = false;
    const nach = (ist: Float64Array, soll: Float64Array) => {
      for (let i = 0; i < ist.length; i++) {
        const d = soll[i] - ist[i];
        if (ruhig || Math.abs(d) < 0.004) ist[i] = soll[i];
        else { ist[i] += d * 0.2; unruhig = true; }
      }
    };
    netz.w.forEach((x, s) => nach(g.w[s], x));
    durchlauf.werte.forEach((x, s) => nach(g.a[s], x));

    const f = farben(c);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(breite * dpr) || c.height !== Math.round(hoehe * dpr)) {
      c.width = Math.round(breite * dpr);
      c.height = Math.round(hoehe * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, breite, hoehe);
    ctx.lineCap = "round";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (puls && pulsStart.current?.nr !== puls.nr) pulsStart.current = { nr: puls.nr, t: jetzt };
    const pulsT = puls ? Math.min(1, (jetzt - pulsStart.current!.t) / PULS_MS) : 0;
    if (puls && pulsT < 1 && !ruhig) unruhig = true;
    const letzte = form.length - 1;
    const rand = (s: number) =>
      s === 0 ? (bild ? bildGroesse / 2 + 3 : 15) : s === letzte ? 21 : groesse / 2 + 3;

    // ── Verbindungen ──────────────────────────────────────────────────────
    for (let s = 0; s < letzte; s++) {
      const buendel = s === 0 && bild;
      const von = buendel ? 1 : form[s];
      let groesstes = 1.5;
      if (!buendel) for (const w of g.w[s]) groesstes = Math.max(groesstes, Math.abs(w));
      for (let j = 0; j < form[s + 1]; j++) for (let i = 0; i < von; i++) {
        let w: number;
        let fluss: number;
        if (buendel) {
          // 100 Verbindungen als ein Bündel: Gezeigt wird, was zusammen ankommt.
          let z = 0;
          for (let k = 0; k < form[0]; k++) z += g.w[0][j * form[0] + k] * g.a[0][k];
          w = Math.max(-1, Math.min(1, z / 4));
          fluss = Math.abs(w);
        } else {
          w = g.w[s][j * form[s] + i] / groesstes;
          fluss = Math.min(1, Math.abs(w) * Math.abs(g.a[s][i]));
        }
        const a = orte[s][i];
        const b = orte[s + 1][j];
        const x1 = a.x + rand(s);
        const x2 = b.x - rand(s + 1);
        const biege = (x2 - x1) * 0.45;
        const gewaehlt = !wahl || (wahl.schicht === s + 1 && wahl.neuron === j) || (wahl.schicht === s && wahl.neuron === i && s > 0);
        const dicke = 0.7 + Math.abs(w) * 4.2;
        const hell = (0.16 + fluss * 0.75) * (gewaehlt ? 1 : 0.22);
        const pfad = () => { ctx.beginPath(); ctx.moveTo(x1, a.y); ctx.bezierCurveTo(x1 + biege, a.y, x2 - biege, b.y, x2, b.y); };
        ctx.strokeStyle = w >= 0 ? f.dafuer : f.dagegen;
        ctx.setLineDash([]);
        if (hell > 0.25) {
          // Der Schein: zweimal breit und blass unter der eigentlichen Linie.
          ctx.globalAlpha = hell * 0.1; ctx.lineWidth = dicke + 11; pfad(); ctx.stroke();
          ctx.globalAlpha = hell * 0.2; ctx.lineWidth = dicke + 4.5; pfad(); ctx.stroke();
        }
        ctx.globalAlpha = Math.min(1, hell);
        ctx.lineWidth = dicke;
        ctx.setLineDash(w < 0 ? [dicke + 4, dicke + 4] : []);
        pfad(); ctx.stroke();
        ctx.setLineDash([]);

        const funke = (t: number, farbe: string, r: number, alpha: number) => {
          const u = 1 - t;
          const x = u * u * u * x1 + 3 * u * u * t * (x1 + biege) + 3 * u * t * t * (x2 - biege) + t * t * t * x2;
          const y = u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y;
          ctx.fillStyle = farbe;
          ctx.globalAlpha = alpha * 0.25; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill();
          ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        };
        if (puls?.schicht === s && !ruhig) {
          const zurueck = puls.richtung === "zurueck";
          // Rückwärts zählt, wer in dieser Schicht am meisten Schuld trägt.
          const schuld = zurueck && puls.staerke ? Math.abs(puls.staerke[j]) / Math.max(1e-9, ...puls.staerke.map(Math.abs)) : 0;
          const kraft = zurueck ? 0.25 + 0.75 * schuld : Math.max(0.15, fluss);
          for (const v of [0, 0.09, 0.18]) {
            const t = pulsT * 1.2 - v;
            if (t > 0 && t < 1) funke(zurueck ? 1 - t : t, zurueck ? f.fehler : w >= 0 ? f.dafuer : f.dagegen, 1.6 + kraft * 3, (0.35 + 0.65 * kraft) * (1 - v * 3));
          }
        } else if (strom && !ruhig && gewaehlt && fluss > 0.3) {
          funke(((jetzt / 1500) + ((i * 5 + j * 3 + s) % 11) / 11) % 1, w >= 0 ? f.dafuer : f.dagegen, 1.2 + fluss * 1.6, 0.75);
        }
      }
    }

    // ── Knoten ────────────────────────────────────────────────────────────
    const kasten = (x: number, y: number, k: number, r: number) => { ctx.beginPath(); ctx.roundRect?.(x - k / 2, y - k / 2, k, k, r); };
    const pixelbild = (x: number, y: number, k: number, wert: (i: number) => number, seite: number) => {
      const z = k / seite;
      for (let i = 0; i < seite * seite; i++) {
        const v = wert(i);
        if (Math.abs(v) < 0.06) continue;
        // Dagegen: kleiner Punkt statt vollem Kästchen — auch ohne Farbe zu unterscheiden.
        const m = v > 0 ? 1.02 : 0.55;
        ctx.globalAlpha = Math.min(1, Math.abs(v));
        ctx.fillStyle = v > 0 ? f.dafuer : f.dagegen;
        ctx.fillRect(x - k / 2 + ((i % seite) + (1 - m) / 2) * z, y - k / 2 + (Math.floor(i / seite) + (1 - m) / 2) * z, z * m, z * m);
      }
    };
    const schrift = (t: string, x: number, y: number, px: number, farbe = f.text, alpha = 1, fett = true) => {
      ctx.globalAlpha = alpha; ctx.fillStyle = farbe; ctx.font = `${fett ? 700 : 400} ${px}px system-ui, sans-serif`; ctx.fillText(t, x, y);
    };

    for (let s = 0; s <= letzte; s++) for (let j = 0; j < orte[s].length; j++) {
      const { x, y } = orte[s][j];
      const wert = g.a[s][j];
      const dimm = wahl && s > 0 && s < letzte && !(wahl.schicht === s && wahl.neuron === j) ? 0.45 : 1;
      if (s === 0 && bild) {
        kasten(x, y, bildGroesse, 8);
        ctx.globalAlpha = 1; ctx.fillStyle = f.grund; ctx.fill();
        pixelbild(x, y, bildGroesse - 8, i => g.a[0][i] * 0.95, SEITE);
        kasten(x, y, bildGroesse, 8);
        ctx.globalAlpha = 1; ctx.strokeStyle = f.rahmen; ctx.lineWidth = 1.5; ctx.stroke();
      } else if (s === 0) {
        ctx.beginPath(); ctx.arc(x, y, 14, 0, 7);
        ctx.globalAlpha = 1; ctx.fillStyle = f.grund; ctx.fill();
        ctx.strokeStyle = f.rahmen; ctx.lineWidth = 1.5; ctx.stroke();
        schrift(j ? "↕" : "↔", x, y, 14);
        schrift(wert.toLocaleString("de-DE", { maximumFractionDigits: 1 }), x, y + 25, 11, f.leise);
      } else if (s < letzte) {
        const glut = wert * dimm;
        for (const [mehr, al] of [[16, 0.1], [8, 0.2]] as const) {
          kasten(x, y, groesse + mehr, 13); ctx.globalAlpha = glut * al * 1.6; ctx.fillStyle = f.dafuer; ctx.fill();
        }
        kasten(x, y, groesse, 8);
        ctx.globalAlpha = 1; ctx.fillStyle = f.grund; ctx.fill();
        ctx.save(); ctx.clip();
        if (s === 1 && bild) {
          let max = 0.6;
          for (let i = 0; i < form[0]; i++) max = Math.max(max, Math.abs(g.w[0][j * form[0] + i]));
          pixelbild(x, y, groesse - 4, i => (g.w[0][j * form[0] + i] / max) * dimm, SEITE);
        } else if (karten?.bilder[s - 1]?.[j]) {
          const k = karten.bilder[s - 1][j];
          const z = groesse / karten.kante;
          ctx.fillStyle = f.dafuer;
          for (let i = 0; i < k.length; i++) {
            ctx.globalAlpha = k[i] * 0.9 * dimm;
            ctx.fillRect(x - groesse / 2 + (i % karten.kante) * z, y - groesse / 2 + Math.floor(i / karten.kante) * z, z + 0.5, z + 0.5);
          }
        } else {
          ctx.globalAlpha = wert * 0.75 * dimm; ctx.fillStyle = f.dafuer; ctx.fillRect(x - groesse / 2, y - groesse / 2, groesse, groesse);
        }
        ctx.restore();
        kasten(x, y, groesse, 8);
        ctx.globalAlpha = (0.35 + wert * 0.65) * dimm; ctx.strokeStyle = wert > 0.5 ? f.dafuer : f.rahmen;
        ctx.lineWidth = wahl?.schicht === s && wahl.neuron === j ? 3.5 : 1.8; ctx.stroke();
        schrift(String(Math.round(wert * 100)), x, y + groesse / 2 + 9, 11, f.text, 0.9 * dimm);
      } else {
        // Antwort: der Ring füllt sich mit dem Anteil.
        const vorn = durchlauf.antwort === j;
        if (vorn) { ctx.globalAlpha = 0.16; ctx.fillStyle = f.dafuer; ctx.beginPath(); ctx.arc(x, y, 28, 0, 7); ctx.fill(); }
        ctx.beginPath(); ctx.arc(x, y, 19, 0, 7);
        ctx.globalAlpha = 1; ctx.fillStyle = f.grund; ctx.fill(); ctx.strokeStyle = f.rahmen; ctx.lineWidth = 4; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + wert * 2 * Math.PI);
        ctx.strokeStyle = f.dafuer; ctx.lineWidth = 4; ctx.stroke();
        schrift(ausgaenge[j].icon, x, y + 1, 18);
        schrift(`${Math.round(wert * 100)} %`, x, y + 33, 12, f.text, vorn ? 1 : 0.7, vorn);
      }
    }
    ctx.globalAlpha = 1;
    return unruhig || (strom && !ruhig);
  }, [netz, durchlauf, bild, karten, ausgaenge, wahl, strom, puls, breite, hoehe, groesse, bildGroesse, orte, form]);

  // `male` ist bei jedem neuen Bild eine andere Funktion; die Schleife ruft immer die letzte.
  const aktuell = useRef(male);
  useEffect(() => {
    aktuell.current = male;
    const lauf = (t: number) => { bildlauf.current = aktuell.current(t) ? requestAnimationFrame(lauf) : 0; };
    if (!bildlauf.current) lauf(performance.now());
  }, [male]);
  useEffect(() => () => { cancelAnimationFrame(bildlauf.current); bildlauf.current = 0; }, []);

  const titel = ["Eingang", ...form.slice(1, -1).map((_, i) => `Schicht ${i + 1}`), "Antwort"];
  return (
    <div ref={huelle} className="w-full">
      <div className="relative h-5">
        {titel.map((t, s) => (
          <span key={t} className="absolute -translate-x-1/2 whitespace-nowrap text-[10px] font-bold text-muted sm:text-xs" style={{ left: orte[s][0].x }}>{t}</span>
        ))}
      </div>
      <div className="relative" style={{ height: hoehe }}>
        <canvas
          ref={flaeche} className="absolute inset-0" style={{ width: breite, height: hoehe }} role="img"
          aria-label={`Bauplan: ${form.slice(1, -1).map(n => `${n} Neuronen`).join(", dann ")}. Antwort: ${ausgaenge.map((a, j) => `${a.name} ${Math.round(durchlauf.werte[form.length - 1][j] * 100)} Prozent`).join(", ")}`}
        />
        {orte.slice(1, -1).map((spalte, i) => spalte.map((o, j) => {
          const an = wahl?.schicht === i + 1 && wahl.neuron === j;
          return (
            <button
              key={`${i}-${j}`} type="button" aria-pressed={an}
              aria-label={`Schicht ${i + 1}, Neuron ${j + 1}, Wert ${Math.round(durchlauf.werte[i + 1][j] * 100)}`}
              onClick={() => onWahl(an ? null : { schicht: i + 1, neuron: j })}
              className="absolute rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              style={{ left: o.x - groesse / 2, top: o.y - groesse / 2, width: groesse, height: groesse }}
            />
          );
        }))}
      </div>
    </div>
  );
}
