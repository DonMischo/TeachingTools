"use client";
/**
 * Dieselbe begehbare Karte wie Welt.tsx, aber als 3D-Bühne im Bilderbuch-Stil (drei/szene.ts).
 * Laufen, Ansprechen und Aufheben kommen aus lauf.ts — beide Ansichten spielen sich gleich.
 * Leute stehen als 3D-Figuren in der Szene. Wesen und Gegenstände liegen als Bilder über der Szene und folgen
 * ihrem Feld; steht ein Haus oder Baum davor, bleibt nur ein kleiner Anzeiger — bis man nah genug herankommt,
 * dann öffnet sich um die Spielfigur eine Durchsicht.
 */
import { useEffect, useRef, useState } from "react";
import { useLauf, type WeltProps } from "./lauf";
import { Leiste } from "./Welt";
import { FIGUR_MASS, holeSzene, verwerfeBuehne, type KameraArt, type Person3D, type Welt3DSzene } from "./drei/szene";
import type { Detail } from "./drei/leicht";
import { STREIF_MS } from "@/lib/bestiarium/weltbau";
import { gangSpur, setzeGang } from "./WesenBewegt";
import { istFinster, LEUCHTEND } from "@/lib/bestiarium/licht";
import { regionVon } from "@/lib/bestiarium/welt";
import type { Avatar } from "@/components/gebaeude/avatar";

/** Gegenstände verblassen mit der Entfernung zur Spielfigur (in Feldern): bis DINGE_NAH voll zu sehen, ab DINGE_WEIT gar nicht */
const DINGE_NAH = 9, DINGE_WEIT = 14;

/** Wie viele Welt-Ansichten gerade eingehängt sind; ist keine mehr da, gibt die Bühne nach einer Weile ihren Speicher frei */
let eingehaengt = 0;
const FREIGABE_NACH_MS = 20000;

export default function Welt3D(props: WeltProps & {
  ort: string; detail: Detail; avatar?: Avatar; kamera?: KameraArt; hinweis?: { laden: string; fehler: string };
  /** Taste V: zwischen der Kamera über der Schulter und der Draufsicht wechseln (wie im TaskCrawler) */
  onKamera?: (art: KameraArt) => void;
  /** Teleportstein dieser Karte berührt: Sein Wirbel leuchtet hell (sonst dunkel und träge) */
  steinAn?: boolean;
  /** Wirbel in Ruinenbögen, die in ein Verlies führen: Mitte des Bogens in Feldern, an = hell (sonst ruhend) */
  wirbel?: { x: number; y: number; an: boolean }[];
}) {
  const { karte, objekte, pausiert, ort, detail } = props;
  /** Finsteres Gebiet (Höhlen, licht.ts): Die Zeichen der Wesen und Dinge liegen ohne Fackel im Dunkeln */
  const finster = !karte.innen && istFinster(karte.region ?? regionVon(ort));
  const szene = useRef<Welt3DSzene | null>(null);
  const kamera = props.kamera ?? "schraeg";
  const kameraRef = useRef(kamera);
  kameraRef.current = kamera;
  const { pos, nah, ruhig, lage, begleiterLage, schleicht, schritt, ansprechen, zuObjekt, schleichen, maus } = useLauf({
    ...props, kameraWinkel: () => szene.current?.kameraWinkel() ?? 0, schulter: () => szene.current?.schulter() ?? null,
  });
  const onKameraRef = useRef(props.onKamera);
  onKameraRef.current = props.onKamera;
  /** rechte Maustaste gehalten: Kamera drehen und neigen wie im TaskCrawler (letzter Zeigerort) */
  const dreh = useRef<{ id: number; x: number; y: number } | null>(null);
  const huelle = useRef<HTMLDivElement>(null);
  const fackelRef = useRef(props.fackel);
  fackelRef.current = props.fackel;
  const steinRef = useRef(props.steinAn);
  steinRef.current = props.steinAn;
  const wirbelRef = useRef(props.wirbel);
  wirbelRef.current = props.wirbel;
  const wirbelSchluessel = JSON.stringify(props.wirbel ?? []);
  const lagerRef = useRef(props.lager);
  lagerRef.current = props.lager;
  const nachtRef = useRef(props.nacht);
  nachtRef.current = props.nacht;
  const marken = useRef(new Map<string, HTMLElement>());
  const gezeigt = useRef(new Map<string, [number, number]>());
  const letzteMs = useRef(0);
  const liste = useRef(objekte);
  liste.current = objekte;
  const [zustand, setZustand] = useState<"laden" | "bereit" | "fehler">("laden");
  // Leute als 3D-Figuren: neu bauen nur, wenn sich jemand ändert
  const personen: Person3D[] = objekte.filter(o => o.figur3d).map(o => ({ id: o.id, p: o.p, figur: o.figur3d! }));
  // Der Schlüssel enthält nur, WER da ist (nicht wo): Gehende Leute bauen die Szene nicht neu, sie schreiten dorthin (setzeLeute)
  const personenSchluessel = personen.map(p => `${p.id}:${typeof p.figur === "string" ? p.figur : "m"}`).join("|");
  const personenRef = useRef(personen);
  personenRef.current = personen;
  const avatarRef = useRef(props.avatar);
  avatarRef.current = props.avatar;

  useEffect(() => {
    eingehaengt++;
    return () => {
      eingehaengt--;
      setTimeout(() => { if (eingehaengt === 0) verwerfeBuehne(); }, FREIGABE_NACH_MS);
    };
  }, []);
  // Figurwechsel: nur die Spielfigur tauschen, die Welt bleibt stehen
  useEffect(() => { szene.current?.setzeFigur(props.avatar); }, [props.avatar]);
  useEffect(() => { szene.current?.setzeNacht(props.nacht ?? 0); }, [props.nacht]);
  useEffect(() => { szene.current?.setzeKamera(kamera); }, [kamera]);
  // Q und R drehen die Hinter-Kamera um die Figur (halten); mit gedrückter rechter Maustaste ziehen geht auch
  useEffect(() => {
    const runter = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "q") szene.current?.dreheKamera(1); else if (k === "r") szene.current?.dreheKamera(-1);
      else if (k === "v" && !e.repeat && onKameraRef.current && kameraRef.current !== "iso") { e.preventDefault(); onKameraRef.current(kameraRef.current === "hinter" ? "schraeg" : "hinter"); }
    };
    const hoch = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (k === "q" || k === "r") szene.current?.dreheKamera(0); };
    window.addEventListener("keydown", runter); window.addEventListener("keyup", hoch);
    return () => { window.removeEventListener("keydown", runter); window.removeEventListener("keyup", hoch); szene.current?.dreheKamera(0); };
  }, []);
  useEffect(() => { szene.current?.setzeFackel(!!props.fackel); }, [props.fackel]);
  useEffect(() => { szene.current?.setzeStein(!!props.steinAn); }, [props.steinAn]);
  useEffect(() => { szene.current?.setzeWirbel(wirbelRef.current ?? []); }, [wirbelSchluessel]);
  // Mausrad zoomt die Kamera (nicht die Seite): darum ein eigener Zuhörer, der das Blättern verhindern darf
  useEffect(() => {
    const el = huelle.current?.parentElement;
    if (!el) return;
    const rad = (e: WheelEvent) => { if (!szene.current) return; e.preventDefault(); szene.current.zoome(e.deltaY); };
    el.addEventListener("wheel", rad, { passive: false });
    return () => el.removeEventListener("wheel", rad);
  }, []);
  const lagerKey = props.lager ? props.lager.join() : "";
  useEffect(() => { szene.current?.setzeLager(props.lager ?? null); }, [lagerKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const orteKey = personen.map(p => `${p.id}@${p.p}`).join("|");
  useEffect(() => { szene.current?.setzeLeute(personenRef.current); }, [orteKey]);

  useEffect(() => {
    let weg = false;
    let s: Welt3DSzene | null = null;
    setZustand("laden");
    holeSzene(huelle.current!, ort, karte, { detail, ruhig, lage: () => lage.current, personen: personenRef.current, saat: props.saat, avatar: avatarRef.current, kamera: kameraRef.current }).then(neu => {
      if (weg) { neu.pause(); return; }
      s = szene.current = neu;
      let bildNr = 0;
      const begleiterGang = gangSpur();
      const verdeckt = new Map<string, boolean>();
      neu.beiBild(() => {
        bildNr++;
        const jetztMs = performance.now();
        const dtS = Math.min(0.1, (jetztMs - letzteMs.current) / 1000);
        letzteMs.current = jetztMs;
        const L = lage.current;
        const ich = neu.aufSchirm(L.x, L.y, 0.7 * FIGUR_MASS);
        const sicht = neu.durchsicht();
        for (const [i, o] of liste.current.entries()) {
          const el = marken.current.get(o.id);
          if (!el) continue;
          // Wesen schreiten von Feld zu Feld, statt zu springen: Die angezeigte Lage folgt der echten Lage weich
          const z = gezeigt.current.get(o.id) ?? [o.p[0], o.p[1]];
          const dx = o.p[0] - z[0], dy = o.p[1] - z[1];
          const lang = Math.hypot(dx, dy);
          if (lang > 3) { z[0] = o.p[0]; z[1] = o.p[1]; }   // weiter weg (Ortswechsel): gleich dort
          else if (lang > 0.001) {
            // gleichmäßig wie die Spielfigur: gleiche Geschwindigkeit bis zum Ziel, kein Anlaufen und Abbremsen
            const schritt = Math.min(lang, (1000 / STREIF_MS) * 1.1 * dtS);
            z[0] += (dx / lang) * schritt; z[1] += (dy / lang) * schritt;
          }
          gezeigt.current.set(o.id, z);
          const a = neu.aufSchirm(z[0] + 0.5, z[1] + 0.62);
          // Wer unterwegs ist, geht in seine Richtung auf dem Schirm; wer steht, schaut zur Spielfigur
          if (o.id.startsWith("w:")) {
            const unterwegs = lang > 0.001 && lang <= 3;
            const wohin = unterwegs ? neu.aufSchirm(o.p[0] + 0.5, o.p[1] + 0.62).x - a.x : ich.x - a.x;
            setzeGang(el, unterwegs, Math.abs(wohin) > 0.15 * a.feld ? wohin < 0 : undefined);
          }
          // Fundsachen (d:), Holz (h:), Truhen (k:) und die Zeichen der Verstecke (v:) weit weg ausblenden; Wege, Türen, Leute und Wesen
          // bleiben. Als CSS-Wert, damit die Dunkelheit weiter mitwirkt
          const naehe = /^[dhkv]:/.test(o.id) ? Math.max(0, Math.min(1, (DINGE_WEIT - Math.hypot(z[0] + 0.5 - L.x, z[1] + 0.5 - L.y)) / (DINGE_WEIT - DINGE_NAH))) : 1;
          // Steht dort ein Modell in der Szene (Truhe, Höhleneingang), bleibt die Marke als Klickfläche; weit weg fehlt nur ihr Anzeiger
          const fern = o.figur3d || o.modell ? 1 : naehe;
          el.style.setProperty("--fern", fern.toFixed(2));
          el.style.display = a.sichtbar && fern > 0 ? "" : "none";
          el.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%) scale(${(a.feld / 32).toFixed(3)})`;
          el.style.zIndex = String(Math.round(a.y));
          // Verdeckung: reihum prüfen (jedes Objekt etwa viermal je Sekunde); nah an der Figur zeigt die Durchsicht alles
          if ((bildNr + i) % 14 === 0 && a.sichtbar) verdeckt.set(o.id, !o.durchgang && neu.verdeckt(o.p[0] + 0.5, o.p[1] + 0.5));
          const inSicht = Math.hypot(a.x - ich.x, a.y - 0.3 * a.feld - ich.y) < sicht * 1.05;
          el.classList.toggle("be-verdeckt", !!verdeckt.get(o.id) && !inSicht && naehe > 0);
        }
        const gefaehrte = marken.current.get("#begleiter");
        if (gefaehrte) {
          const B = begleiterLage.current;
          const a = neu.aufSchirm(B.x, B.y + 0.1);
          gefaehrte.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%) scale(${(a.feld / 32).toFixed(3)})`;
          gefaehrte.style.zIndex = String(Math.round(a.y));
          begleiterGang(gefaehrte, B.x, B.y, (dx, dy) => (neu.aufSchirm(B.x + dx, B.y + 0.1 + dy).x - a.x) / Math.max(1, a.feld));
          // Die Bilder liegen immer über der 3D-Bühne: Steht der Begleiter hinter der Figur und überdeckt sie, wird er durchscheinend,
          // statt ihr auf dem Kopf zu sitzen (Figur: Füße bei ich.y + 0.7, Kopf bei ich.y − 0.85 Figurenhöhen-Einheiten)
          const fuss = ich.y + 0.7 * FIGUR_MASS * ich.feld, kopf = ich.y - 0.85 * FIGUR_MASS * ich.feld;
          const dahinter = a.feld < ich.feld * 0.97 && Math.abs(a.x - ich.x) < 0.6 * a.feld + 0.3 * ich.feld && a.y > kopf && a.y - 1.25 * a.feld < fuss;
          gefaehrte.style.opacity = dahinter ? "0.4" : "1";
        }
        const zeiger = marken.current.get("#figur");
        if (zeiger) {
          const a = neu.aufSchirm(L.x, L.y, 1.55 * FIGUR_MASS);
          zeiger.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%)`;
        }
      });
      neu.setzeKamera(kameraRef.current);
      neu.setzeNacht(nachtRef.current ?? 0);
      neu.setzeLager(lagerRef.current ?? null);
      neu.setzeFackel(!!fackelRef.current);
      neu.setzeStein(!!steinRef.current);
      neu.setzeWirbel(wirbelRef.current ?? []);
      setZustand("bereit");
    }).catch(() => { if (!weg) setZustand("fehler"); });
    return () => { weg = true; s?.beiBild(null); s?.pause(); szene.current = null; };
  }, [karte, ort, detail, ruhig, lage, begleiterLage, personenSchluessel, props.saat]);

  const merke = (id: string) => (el: HTMLElement | null) => { if (el) marken.current.set(id, el); else marken.current.delete(id); };
  const punkt = (e: React.PointerEvent) => szene.current?.punktBei(e.clientX, e.clientY) ?? null;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative w-full overflow-hidden rounded-xl border border-line select-none" style={{ aspectRatio: "21 / 13", maxHeight: "72vh", background: "#1b2a1e", isolation: "isolate", touchAction: "none" }}
        role="application" aria-label="Karte" onContextMenu={e => e.preventDefault()}
        onPointerDown={e => {
          if ((e.target as HTMLElement).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          if (e.button === 2) { dreh.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
          maus.runter(punkt(e));
        }}
        onPointerMove={e => {
          const d = dreh.current;
          if (d && d.id === e.pointerId) { szene.current?.ziehe(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; return; }
          maus.bewegt(punkt(e));
        }}
        onPointerUp={e => { if (dreh.current?.id === e.pointerId) { dreh.current = null; return; } maus.hoch(punkt(e)); }}
        onPointerCancel={() => { dreh.current = null; maus.weg(); }}>
        <div ref={huelle} className="absolute inset-0" />
        {zustand === "bereit" && objekte.map(o => {
          const istNah = nah?.id === o.id;
          // Höhle ohne Fackel: Man sieht nichts. Nur Leute in der Nähe und leuchtende Wesen bleiben zu erkennen
          const imDunkeln = finster && !props.fackel && !o.figur3d && !istNah && !(o.id.startsWith("w:") && LEUCHTEND[o.id.slice(2)]);
          return (
            <button key={o.id} ref={merke(o.id)} type="button" aria-label={o.label} title={o.label} data-nah={istNah || undefined} data-wesenmarke={o.id.startsWith("w:") ? o.id : undefined}
              onClick={e => { e.stopPropagation(); zuObjekt(o); }}
              className={`absolute left-0 top-0 flex items-end justify-center focus-visible:outline-2 focus-visible:outline-accent ${o.figur3d ? "be-figur3d" : ""}`}
              style={{ width: 64, height: o.figur3d ? Math.round(64 * FIGUR_MASS) : 64, transformOrigin: "50% 100%", opacity: imDunkeln ? "calc(var(--fern, 1) * 0.35)" : "var(--fern, 1)", ...(imDunkeln ? { filter: "brightness(0.06)" } : {}) }}>
              {!o.figur3d && <span className="be-inhalt flex items-end justify-center">{o.render(istNah)}</span>}
              <span className="be-anzeiger" aria-hidden />
              {istNah && <span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded bg-surface/90 px-1.5 text-[11px] font-semibold text-fg shadow whitespace-nowrap">{o.label} · E</span>}
            </button>
          );
        })}
        {zustand === "bereit" && props.begleiter && (
          <span ref={merke("#begleiter")} data-wesenmarke="" className="pointer-events-none absolute left-0 top-0 flex items-end" style={{ transformOrigin: "50% 100%", transition: "opacity .25s" }} aria-label="Begleiter" role="img">
            {/* Schatten am Boden: Er schwebt nicht mit und zeigt, wo der Begleiter steht */}
            <span aria-hidden className="absolute left-1/2 -translate-x-1/2" style={{ bottom: -2, width: "75%", height: 7, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(0,0,0,.38), rgba(0,0,0,0))" }} />
            {props.begleiter.bild}
          </span>
        )}
        {zustand === "bereit" && (
          <span ref={merke("#figur")} className="pointer-events-none absolute left-0 top-0 text-[13px] leading-none" style={{ color: "#fff3b0", textShadow: "0 0 4px #000, 0 0 2px #000", zIndex: 9999, opacity: schleicht ? 0.5 : 1 }}
            aria-label="Spielfigur" role="img" data-feld={`${pos[0]},${pos[1]}`}>▼</span>
        )}
        {zustand === "bereit" && kamera === "hinter" && (
          <div className="absolute left-2 top-2 flex gap-1" style={{ zIndex: 10000 }}>
            {([["↶", 1, "Kamera nach links drehen (Q, A oder rechte Maustaste ziehen)"], ["↷", -1, "Kamera nach rechts drehen (R, D oder rechte Maustaste ziehen)"]] as const).map(([z, r, t]) => (
              <button key={r} type="button" title={t} aria-label={t} className="btn-secondary w-8 !px-0 !py-0.5 opacity-80"
                onPointerDown={e => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); szene.current?.dreheKamera(r); }}
                onPointerUp={() => szene.current?.dreheKamera(0)} onPointerCancel={() => szene.current?.dreheKamera(0)}>{z}</button>
            ))}
          </div>
        )}
        {zustand !== "bereit" && (
          <div className="absolute inset-0 flex items-center justify-center text-sm" style={{ color: "#f4ecd8" }} role="status">
            {zustand === "laden" ? props.hinweis?.laden ?? "Die Welt wird aufgebaut …" : props.hinweis?.fehler ?? "Die 3D-Ansicht lässt sich hier nicht starten."}
          </div>
        )}
      </div>
      <Leiste pausiert={pausiert} nahLabel={nah?.label} schleicht={schleicht} schritt={schritt} ansprechen={ansprechen} schleichen={schleichen} />
    </div>
  );
}
