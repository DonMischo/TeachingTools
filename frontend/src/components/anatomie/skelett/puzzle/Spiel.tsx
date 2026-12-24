"use client";
/** Eine Puzzle-Runde: Brett, Haufen, Ziehen, Tippen und Tasten, Rückmeldung und Ergebnis. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { versuch, zusammensetzen, type Puzzle } from "@/lib/anatomie/puzzle/brett";
import { stueckName, type Kit } from "@/lib/anatomie/puzzle/kits";
import { anfang, bilanz, zug } from "@/lib/anatomie/puzzle/runde";
import { GRUPPEN } from "@/lib/anatomie/skelett/ansichten";
import type { PixelBild } from "@/lib/anatomie/typen";
import { useEinstellungen } from "../../Einstellungen";
import { male } from "../../Leinwand";
import { usePixelMass } from "../../usePixelMass";

/** Kantenlänge eines Daumenbilds, Abstand über dem Finger, ab hier ist es Ziehen (CSS-Pixel). */
const DAUMEN = 72, UEBER_FINGER = 48, ZIEHEN = 6;
/** Schmal brauchen Haufen und Rückmeldung so viel vom Fenster. */
const HAUFEN = 230;
const SCHRITTE: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Größte Vergrößerung, bei der das Bild in `frei` Pixel Höhe passt, möglichst auf ganze Gerätepunkte. */
function hoehenStufe(hoehe: number, frei: number) {
  const dpr = window.devicePixelRatio || 1;
  const passt = (Math.max(200, frei) / hoehe) * dpr;
  const n = Math.floor(passt);
  return Math.min(4, (n < 0.85 * passt ? passt : n) / dpr);
}

function Daumenbild({ bild }: { bild: PixelBild }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => male(canvas.current, bild.farben, bild.breite, bild.hoehe), [bild]);
  const passt = Math.min(DAUMEN / bild.breite, DAUMEN / bild.hoehe, 3);
  const mass = passt >= 1 ? Math.floor(passt) : passt;
  return <canvas ref={canvas} width={bild.breite} height={bild.hoehe} aria-hidden className="pointer-events-none"
    style={{ width: bild.breite * mass, height: bild.hoehe * mass, imageRendering: mass >= 1 ? "pixelated" : "auto" }} />;
}

/** Das gezogene Stück in der Größe des Bretts. */
function Schwebt({ bild, x, y, stufe }: { bild: PixelBild; x: number; y: number; stufe: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => male(canvas.current, bild.farben, bild.breite, bild.hoehe), [bild]);
  const b = bild.breite * stufe, h = bild.hoehe * stufe;
  return <canvas ref={canvas} width={bild.breite} height={bild.hoehe} aria-hidden className="fixed z-50 pointer-events-none"
    style={{ left: x - b / 2, top: y - h / 2, width: b, height: h, imageRendering: "pixelated" }} />;
}

export function Spiel({ kit, puzzle, schwer, weiter }: { kit: Kit; puzzle: Puzzle; schwer: boolean; weiter?: () => void }) {
  const { namen } = useEinstellungen();
  const melden = useSimMelden();
  const { brett, stuecke } = puzzle;
  const neu = () => anfang([...stuecke.keys()], schwer ? kit.start : undefined);
  const [runde, setRunde] = useState(neu);
  const [wahl, setWahl] = useState<string | null>(null);
  const [zuletzt, setZuletzt] = useState<{ id: string; text: string; gut: boolean } | null>(null);
  /** Mitte des mit den Tasten geführten Stücks, in Brettpunkten. */
  const [tasten, setTasten] = useState<{ x: number; y: number } | null>(null);
  const [zieht, setZieht] = useState<{ id: string; x: number; y: number; stufe: number } | null>(null);
  const fertig = runde.haufen.length === 0;

  const { ref, cssBreite: platzBreite, platz } = usePixelMass(brett.breite, 4);
  const breit = window.innerWidth >= 1024;
  const cssBreite = platz ? Math.min(platzBreite, brett.breite * hoehenStufe(brett.hoehe, breit ? 0.85 * window.innerHeight : window.innerHeight - HAUFEN)) : brett.breite;
  const canvas = useRef<HTMLCanvasElement>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const ablage = useRef<HTMLDivElement>(null);
  const knoepfe = useRef(new Map<string, HTMLButtonElement>());
  const griff = useRef<{ id: string; x: number; y: number; gezogen: boolean } | null>(null);
  const warGezogen = useRef(false);
  /** Nach diesem Rendern bekommt der Knopf dieses Stücks den Fokus. */
  const fokus = useRef<string | null>(null);
  useEffect(() => {
    if (!fokus.current) return;
    knoepfe.current.get(fokus.current)?.focus();
    fokus.current = null;
  });

  const nenne = (id: string) => {
    const n = stueckName(id, namen);
    return !schwer && n.seite ? `${n.name}, ${n.seite}` : n.name;
  };

  /** Mit Seite, auch in der schweren Stufe: für die Rückmeldung danach. */
  const mitSeite = (id: string) => {
    const n = stueckName(id, namen);
    return n.seite ? `${n.name}, ${n.seite}` : n.name;
  };

  const hilfe = zieht?.id ?? wahl ?? (zuletzt && !zuletzt.gut ? zuletzt.id : null);
  const ziel = hilfe && (runde.fehler[hilfe] ?? 0) >= 3 ? hilfe : undefined;
  const letzter = runde.gesetzt.at(-1);
  const farben = useMemo(() => zusammensetzen(puzzle, new Set(runde.gesetzt), {
    vorlage: !schwer, ziel, // Nur ein Umriss zugleich: gesucht geht vor zuletzt gelegt.
    letztes: ziel || fertig || letzter === runde.start ? undefined : letzter,
  }), [puzzle, runde, schwer, ziel, letzter, fertig]);
  useEffect(() => {
    let bild = farben;
    if (tasten && wahl) {
      const s = stuecke.get(wahl)!.bild;
      bild = farben.slice();
      s.ids.forEach((an, i) => {
        const x = Math.round(tasten.x - s.breite / 2) + (i % s.breite), y = Math.round(tasten.y - s.hoehe / 2) + Math.floor(i / s.breite);
        if (an && x >= 0 && y >= 0 && x < brett.breite && y < brett.hoehe) bild.set(s.farben.subarray(i * 4, i * 4 + 4), (y * brett.breite + x) * 4);
      });
    }
    male(canvas.current, bild, brett.breite, brett.hoehe);
  }, [farben, tasten, wahl, stuecke, brett]);

  const lege = (id: string, x: number, y: number, getippt: boolean) => {
    const urteil = versuch(puzzle, id, x, y, schwer, getippt);
    const gut = urteil.art === "richtig";
    const danach = zug(runde, id, gut);
    let text = gut ? `✓ ${mitSeite(id)}. ${stueckName(id, namen).text}`
      : urteil.art === "spiegel"
        ? `Fast: ${nenne(id)} gehört auf die andere Bildseite. Du siehst das Skelett von vorn, seine linke Seite liegt rechts im Bild.`
        : `Noch nicht: ${nenne(id)} liegt ${urteil.art === "daneben" ? urteil.richtung : ""}.`;
    if (!gut && danach.fehler[id] >= 3) text += " Der richtige Platz ist jetzt umrandet.";
    setRunde(danach);
    setZuletzt({ id, text, gut });
    setWahl(null);
    setTasten(null);
    if (gut && !danach.haufen.length) {
      const b = bilanz(danach);
      melden.geloest("puzzle", b.erste >= 0.7 * b.gesamt, `${kit.titel}, ${schwer ? "schwer" : "mit Umriss"}: ${b.erste} von ${b.gesamt} Teilen beim ersten Versuch`);
    }
    return gut ? danach.haufen[0] : id;
  };

  /** Brettpunkt zu einer Stelle im Fenster. */
  const brettPunkt = (x: number, y: number) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((x - r.left) / r.width) * brett.breite, y: ((y - r.top) / r.height) * brett.hoehe };
  };

  const runter = (e: PointerEvent, id: string) => {
    if (e.button > 0) return;
    warGezogen.current = false;
    griff.current = { id, x: e.clientX, y: e.clientY, gezogen: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const hoeher = (e: PointerEvent) => (e.pointerType === "touch" ? UEBER_FINGER : 0);
  const bewegt = (e: PointerEvent) => {
    const g = griff.current;
    if (!g) return;
    g.gezogen ||= Math.hypot(e.clientX - g.x, e.clientY - g.y) >= ZIEHEN;
    if (!g.gezogen) return;
    setWahl(null);
    setTasten(null);
    setZieht({ id: g.id, x: e.clientX, y: e.clientY - hoeher(e), stufe: cssBreite / brett.breite });
  };
  const hoch = (e: PointerEvent) => {
    const g = griff.current;
    griff.current = null;
    setZieht(null);
    if (!g?.gezogen) return;
    warGezogen.current = true;
    const x = e.clientX, y = e.clientY - hoeher(e);
    // Über dem Haufen losgelassen oder neben dem Brett: kein Versuch.
    const h = ablage.current!.getBoundingClientRect();
    if (x > h.left && x < h.right && y > h.top && y < h.bottom) return;
    const p = brettPunkt(x, y);
    if (p.x >= 0 && p.y >= 0 && p.x <= brett.breite && p.y <= brett.hoehe) lege(g.id, p.x, p.y, false);
  };
  const abbruch = () => { griff.current = null; setZieht(null); };

  const waehle = (e: MouseEvent, id: string) => {
    // detail 0: mit der Tastatur ausgelöst, dann gleich aufs Brett.
    if (e.detail === 0) {
      setWahl(id);
      setTasten({ x: Math.round(brett.breite / 2), y: Math.round(brett.hoehe / 2) });
      flaeche.current!.focus();
    } else if (warGezogen.current) warGezogen.current = false;
    else {
      setWahl(wahl === id ? null : id);
      setTasten(null);
    }
  };

  const tippe = (e: MouseEvent) => {
    if (!wahl) return;
    const p = brettPunkt(e.clientX, e.clientY);
    lege(wahl, p.x, p.y, true);
  };

  const taste = (e: KeyboardEvent) => {
    if (!wahl || !tasten) return;
    const s = SCHRITTE[e.key];
    if (s) {
      const weit = e.shiftKey ? 1 : 8;
      setTasten({
        x: Math.max(0, Math.min(brett.breite, tasten.x + s[0] * weit)),
        y: Math.max(0, Math.min(brett.hoehe, tasten.y + s[1] * weit)),
      });
    } else if (e.key === "Enter") fokus.current = lege(wahl, tasten.x, tasten.y, false);
    else if (e.key === "Escape") {
      fokus.current = wahl;
      setWahl(null);
      setTasten(null);
    } else return;
    e.preventDefault();
  };

  const b = bilanz(runde);
  const blick = GRUPPEN.flatMap(g => g.ansichten).find(a => a.id === kit.ansicht)!.hinweis;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">{blick}</p>
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div ref={ref} className="w-full min-w-0 lg:sticky lg:top-2">
          <div className="rounded-2xl overflow-hidden flex justify-center" style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.07), rgba(0,0,0,0.35) 100%), #1b2233" }}>
            <div ref={flaeche} role="application" tabIndex={0} onKeyDown={taste}
              aria-label="Brett. Ein Teil im Haufen mit der Eingabetaste wählen, hier mit den Pfeiltasten um 8 Punkte schieben, mit Umschalttaste um 1. Eingabetaste legt es ab, Escape legt es zurück.">
              <canvas ref={canvas} width={brett.breite} height={brett.hoehe} onClick={tippe} data-testid="brett"
                className={`block select-none ${wahl ? "cursor-crosshair" : ""}`}
                style={{ width: cssBreite, height: (cssBreite * brett.hoehe) / brett.breite, imageRendering: "pixelated", touchAction: "manipulation" }} />
            </div>
          </div>
        </div>

        <div ref={ablage} className={`min-w-0 flex flex-col gap-2 ${fertig ? "" : "bg-page py-2 sticky bottom-0 z-10 lg:static lg:bg-transparent lg:py-0"}`}>
          <p role="status" className={`text-sm ${zuletzt ? (zuletzt.gut ? "text-ok" : "text-bad") : ""}`}>
            {zuletzt?.text ?? "Ziehe ein Teil auf seinen Platz. Oder tippe erst das Teil und dann den Platz an."}
          </p>
          {fertig ? (
            <section aria-label="Ergebnis" className="card p-4 flex flex-col gap-2 items-start">
              <h3 className="font-black">Geschafft: {b.erste} von {b.gesamt} beim ersten Versuch</h3>
              {b.muehsam.length > 0 && (
                <>
                  <p className="text-sm">Mehr Versuche haben gebraucht:</p>
                  <ul className="list-disc pl-5 text-sm">
                    {b.muehsam.map(id => <li key={id}>{mitSeite(id)}</li>)}
                  </ul>
                </>
              )}
              {kit.id === "schaedel" && <p className="text-sm">Siebbein, Tränenbein und Gaumenbein in der Augenhöhle sind jetzt von selbst dazugekommen.</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary min-h-10" onClick={() => { setRunde(neu()); setZuletzt(null); }}>Noch einmal</button>
                {weiter && <button type="button" className="btn-primary min-h-10" onClick={weiter}>Nächster Bausatz</button>}
              </div>
            </section>
          ) : (
            <>
              <p className="text-xs text-muted">Noch {runde.haufen.length} Teile. Der Haufen ist nicht maßstäblich.</p>
              <ul aria-label="Haufen" className="flex gap-2 overflow-x-auto p-1 lg:grid lg:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] lg:overflow-visible">
                {runde.haufen.map(id => (
                  <li key={id} className="shrink-0 w-28 lg:w-auto flex">
                    <button type="button" aria-pressed={wahl === id} onClick={e => waehle(e, id)}
                      ref={el => { if (el) knoepfe.current.set(id, el); else knoepfe.current.delete(id); }}
                      onPointerDown={e => runter(e, id)} onPointerMove={bewegt} onPointerUp={hoch} onPointerCancel={abbruch}
                      className={`card w-full min-h-10 p-1 flex flex-col items-center gap-1 select-none cursor-grab touch-pan-x lg:touch-pan-y ${wahl === id ? "ring-2 ring-accent" : ""}`}>
                      <span className="flex items-center justify-center" style={{ width: DAUMEN, height: DAUMEN }}>
                        <Daumenbild bild={stuecke.get(id)!.bild} />
                      </span>
                      <span className="text-xs font-bold leading-tight text-center break-words hyphens-auto w-full">{wahl === id ? "✓ " : ""}{nenne(id)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <p className="text-xs text-muted">{kit.hinweis}</p>
      {zieht && <Schwebt bild={stuecke.get(zieht.id)!.bild} x={zieht.x} y={zieht.y} stufe={zieht.stufe} />}
    </div>
  );
}
