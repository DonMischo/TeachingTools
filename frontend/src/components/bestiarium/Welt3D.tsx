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
import { baueSzene, type Person3D, type Welt3DSzene } from "./drei/szene";
import type { Detail } from "./drei/leicht";

export default function Welt3D(props: WeltProps & { ort: string; detail: Detail; hinweis?: { laden: string; fehler: string } }) {
  const { karte, objekte, pausiert, ort, detail } = props;
  const { pos, nah, ruhig, lage, begleiterLage, schleicht, schritt, ansprechen, zuObjekt, schleichen, maus } = useLauf(props);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const szene = useRef<Welt3DSzene | null>(null);
  const marken = useRef(new Map<string, HTMLElement>());
  const liste = useRef(objekte);
  liste.current = objekte;
  const [zustand, setZustand] = useState<"laden" | "bereit" | "fehler">("laden");
  // Leute als 3D-Figuren: neu bauen nur, wenn sich jemand ändert
  const personen: Person3D[] = objekte.filter(o => o.figur3d).map(o => ({ id: o.id, p: o.p, figur: o.figur3d! }));
  const personenSchluessel = personen.map(p => `${p.id}@${p.p}`).join("|");
  const personenRef = useRef(personen);
  personenRef.current = personen;

  useEffect(() => {
    let weg = false;
    let s: Welt3DSzene | null = null;
    setZustand("laden");
    baueSzene(leinwand.current!, ort, karte, { detail, ruhig, lage: () => lage.current, personen: personenRef.current, saat: props.saat }).then(neu => {
      if (weg) { neu.ende(); return; }
      s = szene.current = neu;
      let bildNr = 0;
      const verdeckt = new Map<string, boolean>();
      neu.beiBild(() => {
        bildNr++;
        const L = lage.current;
        const ich = neu.aufSchirm(L.x, L.y, 0.7);
        const sicht = neu.durchsicht();
        for (const [i, o] of liste.current.entries()) {
          const el = marken.current.get(o.id);
          if (!el) continue;
          const a = neu.aufSchirm(o.p[0] + 0.5, o.p[1] + 0.62);
          el.style.display = a.sichtbar ? "" : "none";
          el.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%) scale(${(a.feld / 32).toFixed(3)})`;
          el.style.zIndex = String(Math.round(a.y));
          // Verdeckung: reihum prüfen (jedes Objekt etwa viermal je Sekunde); nah an der Figur zeigt die Durchsicht alles
          if ((bildNr + i) % 14 === 0 && a.sichtbar) verdeckt.set(o.id, !o.durchgang && neu.verdeckt(o.p[0] + 0.5, o.p[1] + 0.5));
          const inSicht = Math.hypot(a.x - ich.x, a.y - 0.3 * a.feld - ich.y) < sicht * 1.05;
          el.classList.toggle("be-verdeckt", !!verdeckt.get(o.id) && !inSicht);
        }
        const gefaehrte = marken.current.get("#begleiter");
        if (gefaehrte) {
          const B = begleiterLage.current;
          const a = neu.aufSchirm(B.x, B.y + 0.1);
          gefaehrte.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%) scale(${(a.feld / 32).toFixed(3)})`;
          gefaehrte.style.zIndex = String(Math.round(a.y));
        }
        const zeiger = marken.current.get("#figur");
        if (zeiger) {
          const a = neu.aufSchirm(L.x, L.y, 1.55);
          zeiger.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%)`;
        }
      });
      setZustand("bereit");
    }).catch(() => { if (!weg) setZustand("fehler"); });
    return () => { weg = true; s?.ende(); szene.current = null; };
  }, [karte, ort, detail, ruhig, lage, begleiterLage, personenSchluessel, props.saat]);

  const merke = (id: string) => (el: HTMLElement | null) => { if (el) marken.current.set(id, el); else marken.current.delete(id); };
  const punkt = (e: React.PointerEvent) => szene.current?.punktBei(e.clientX, e.clientY) ?? null;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative w-full overflow-hidden rounded-xl border border-line select-none" style={{ aspectRatio: "21 / 13", maxHeight: "72vh", background: "#1b2a1e", isolation: "isolate", touchAction: "none" }}
        role="application" aria-label="Karte"
        onPointerDown={e => { if ((e.target as HTMLElement).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); maus.runter(punkt(e)); }}
        onPointerMove={e => maus.bewegt(punkt(e))} onPointerUp={e => maus.hoch(punkt(e))} onPointerCancel={() => maus.weg()}>
        <canvas ref={leinwand} className="absolute inset-0 h-full w-full" style={{ cursor: "pointer" }} />
        {zustand === "bereit" && objekte.map(o => {
          const istNah = nah?.id === o.id;
          return (
            <button key={o.id} ref={merke(o.id)} type="button" aria-label={o.label} title={o.label} data-nah={istNah || undefined}
              onClick={e => { e.stopPropagation(); zuObjekt(o); }}
              className={`absolute left-0 top-0 flex items-end justify-center focus-visible:outline-2 focus-visible:outline-accent ${o.figur3d ? "be-figur3d" : ""}`}
              style={{ width: 64, height: 64, transformOrigin: "50% 100%" }}>
              {!o.figur3d && <span className="be-inhalt flex items-end justify-center">{o.render(istNah)}</span>}
              <span className="be-anzeiger" aria-hidden />
              {istNah && <span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded bg-surface/90 px-1.5 text-[11px] font-semibold text-fg shadow whitespace-nowrap">{o.label} · ⏎</span>}
            </button>
          );
        })}
        {zustand === "bereit" && props.begleiter && (
          <span ref={merke("#begleiter")} className="pointer-events-none absolute left-0 top-0" style={{ transformOrigin: "50% 100%" }} aria-label="Begleiter" role="img">{props.begleiter.bild}</span>
        )}
        {zustand === "bereit" && (
          <span ref={merke("#figur")} className="pointer-events-none absolute left-0 top-0 text-[13px] leading-none" style={{ color: "#fff3b0", textShadow: "0 0 4px #000, 0 0 2px #000", zIndex: 9999, opacity: schleicht ? 0.5 : 1 }}
            aria-label="Spielfigur" role="img" data-feld={`${pos[0]},${pos[1]}`}>▼</span>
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
