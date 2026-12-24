"use client";
/** Experiment »Farbsehen«: mit der Lupe durch eine Farbsehschwäche schauen, Punktetafel, Zapfenkurven. */
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { useSimMelden } from "@/hooks/useSimStand";
import { simuliere, type Sehart } from "@/lib/anatomie/auge/farbsehen";
import { FORMEN, LUPE, marktSzene, mitLupe, punkteTafel, type Form } from "@/lib/anatomie/auge/farbbilder";
import { Blatt, Chips } from "./bedienung";

const ARTEN = [["deutan", "Grünschwäche/-blindheit (Deuteranopie)"], ["protan", "Rotblindheit (Protanopie)"],
  ["tritan", "Blaublindheit (Tritanopie, sehr selten)"]] as const;
/** Zapfen: Name, Wellenlänge der höchsten Empfindlichkeit, Breite, Farbe, bei welcher Sehart er fehlt. */
const ZAPFEN = [["S", 420, 30, "#5b7cfa", "tritan"], ["M", 534, 45, "#2fa85a", "deutan"], ["L", 564, 50, "#e0524a", "protan"]] as const;
const FORM_NAME: Record<Form, string> = { herz: "ein Herz", dreieck: "ein Dreieck", quadrat: "ein Quadrat", stern: "ein Stern" };

const kurve = (spitze: number, breite: number) => Array.from({ length: 61 }, (_, i) => {
  const nm = 380 + i * 5.5;
  return `${i * 5},${(100 - 90 * Math.exp(-(((nm - spitze) / breite) ** 2))).toFixed(1)}`;
}).join(" ");

export default function Farbsehen() {
  const melden = useSimMelden();
  const [art, setArt] = useState<Sehart>("deutan");
  const [ganz, setGanz] = useState(false);
  const [ort, setOrt] = useState({ x: 62, y: 52 });
  const [form, setForm] = useState<Form>("herz");
  const [gefiltert, setGefiltert] = useState(false);
  const [verraten, setVerraten] = useState(false);
  const gemeldet = useRef(false);

  const szene = useMemo(() => marktSzene(), []);
  const andere = useMemo(() => simuliere(szene.farben, art), [szene, art]);
  const ansicht = useMemo(() => (ganz ? { ...szene, farben: andere } : mitLupe(szene, andere, ort.x, ort.y)), [szene, andere, ganz, ort]);
  const tafel = useMemo(() => punkteTafel(form), [form]);
  const tafelAnsicht = useMemo(() => (gefiltert ? { ...tafel, farben: simuliere(tafel.farben, art) } : tafel), [tafel, gefiltert, art]);

  const erkunde = () => {
    if (!gemeldet.current) { gemeldet.current = true; melden.erkundet("Farbsehschwäche nachgestellt", "farben"); }
  };
  const schiebe = (x: number, y: number) => {
    setOrt({ x: Math.min(szene.breite, Math.max(0, x)), y: Math.min(szene.hoehe, Math.max(0, y)) });
    erkunde();
  };
  const zeige = (e: PointerEvent<HTMLDivElement>) => {
    // Maus: folgt schon beim Überfahren; Finger: beim Berühren und Ziehen.
    const k = e.currentTarget.querySelector("canvas")?.getBoundingClientRect();
    if (k?.width) schiebe((e.clientX - k.left) / k.width * szene.breite, (e.clientY - k.top) / k.height * szene.hoehe);
  };
  const taste = (e: KeyboardEvent) => {
    const weg = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
    if (!weg) return;
    e.preventDefault();
    schiebe(ort.x + weg[0], ort.y + weg[1]);
  };

  return (
    <Blatt bild={<>
      <div tabIndex={0} role="application" aria-label={`Lupe (Radius ${LUPE}), mit den Pfeiltasten verschieben`}
        className="touch-none cursor-crosshair" onPointerDown={zeige} onPointerMove={zeige} onKeyDown={taste}>
        <Leinwand bild={ansicht} name="Marktstand mit Tomaten, Erdbeeren, Ampel und Buntstiften" className="w-full" />
      </div>
      <p className="text-xs text-muted">{ganz ? "Das ganze Bild ist gefiltert." : "Im Kreis siehst du so, wie es mit der gewählten Sehart ankommt."}</p>
      <div className="grid gap-3 sm:grid-cols-2 items-start">
        <figure className="max-w-64">
          <Leinwand bild={tafelAnsicht} name="Punktetafel mit versteckter Form" className="w-full" />
          <figcaption className="text-xs text-muted">Welche Form steckt in den Punkten?</figcaption>
        </figure>
        <div className="space-y-2">
          <label className="flex items-center gap-2 min-h-10">
            <input type="checkbox" className="w-5 h-5 accent-accent" checked={gefiltert} onChange={e => { setGefiltert(e.target.checked); erkunde(); }} />
            Tafel mit Filter ansehen
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary min-h-10" onClick={() => setVerraten(true)}>Auflösen</button>
            <button type="button" className="btn-secondary min-h-10"
              onClick={() => { setForm(FORMEN[(FORMEN.indexOf(form) + 1) % FORMEN.length]); setVerraten(false); }}>Neue Tafel</button>
          </div>
          {verraten && <p className="text-sm">Versteckt ist {FORM_NAME[form]}.</p>}
          <p className="text-sm font-bold text-warn">Das ist kein Sehtest. Bildschirme zeigen Farben verschieden. Wer unsicher ist, fragt die Augenärztin oder den Augenarzt.</p>
        </div>
      </div>
    </>}>
      <Chips wahl={ARTEN} gewaehlt={art} setze={a => { setArt(a); erkunde(); }} />
      <label className="flex items-center gap-2 min-h-10">
        <input type="checkbox" className="w-5 h-5 accent-accent" checked={ganz} onChange={e => { setGanz(e.target.checked); erkunde(); }} />
        Ganzes Bild filtern
      </label>
      <figure>
        <svg viewBox="0 0 300 118" className="w-full max-w-sm" role="img" aria-label="Empfindlichkeit der drei Zapfenarten (schematisch)">
          <path d="M0 101H300" style={{ stroke: "var(--text-muted)" }} />
          {ZAPFEN.map(([name, spitze, weite, farbe, fehlt]) => (
            <g key={name} style={{ stroke: art === fehlt ? "var(--text-muted)" : farbe }}>
              <polyline points={kurve(spitze, weite)} fill="none" strokeWidth="2.5" strokeDasharray={art === fehlt ? "4 4" : undefined} opacity={art === fehlt ? 0.5 : 1} />
              <text x={(spitze - 380) / 330 * 300 + (name === "M" ? -8 : 8)} y="9" fontSize="10" textAnchor="middle" style={{ fill: "var(--text)", stroke: "none" }}>
                {name}{art === fehlt ? " fehlt" : ""}
              </text>
            </g>
          ))}
          <text x="0" y="114" fontSize="9" style={{ fill: "var(--text-muted)" }}>blau (kurze Wellen)</text>
          <text x="300" y="114" fontSize="9" textAnchor="end" style={{ fill: "var(--text-muted)" }}>rot (lange Wellen)</text>
        </svg>
        <figcaption className="text-xs text-muted">Drei Zapfenarten S, M und L (vereinfacht). Bei einer Blindheit fehlt eine davon.</figcaption>
      </figure>
      <p className="text-sm">
        Etwa 8 von 100 Jungen und Männern, aber weniger als 1 von 100 Mädchen und Frauen sehen Rot und Grün anders. Meist ist
        es eine Schwäche und keine Blindheit. Vererbt wird sie auf dem X-Chromosom.
      </p>
      <p className="text-sm text-muted">
        Im Alltag hilft: Bei der Ampel liegt Rot immer oben. Beschriftungen, Muster und Symbole statt nur Farben. Und einfach nachfragen.
      </p>
    </Blatt>
  );
}
