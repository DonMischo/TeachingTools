"use client";
/**
 * Bühne mit der Menge. Wählt Quer- oder Hochformat, lädt den 3D-Hof erst, wenn er zu sehen ist, und zeigt ohne
 * WebGL 2 den flachen Plan. Prüfen: `?guete=0|1|2`, `?takt` hält die Uhr an, `window.hpAkte.takt(n, dt)` rückt vor.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { kann3D, startGuete } from "@/components/blockbild/Buehne3D";
import { choreo as rechneChoreo, GAESTE, HOCH, QUER, ringeMoeglich, type Choreo, type Hof, type Leute } from "@/lib/akte/choreo";
import { PAPIER, TINTE } from "@/lib/akte/farben";
import type { HofBuehne, Lage, Person } from "@/lib/akte/hof";
import type { Datenbank, Ergebnis, Zeile } from "@/lib/akte/sql/typen";
import { Plan } from "./Plan";

declare global { interface Window { hpAkte?: { takt: (n?: number, dt?: number) => void; buehne: HofBuehne } } }
const merke = (k: string, w: string) => { try { sessionStorage.setItem(k, w); } catch { /* privates Fenster */ } };
const lies = (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const NIEMAND: readonly number[] = [];

export function Schulhof({ db, ergebnis, leute = GAESTE, fest, gewaehlt = null, onWaehle, falsch = NIEMAND, ich = null, stiefel = false, schild, children }: {
  db: Datenbank; ergebnis: Ergebnis | null; leute?: Leute;
  /** Eigene Aufstellung statt der aus dem Ergebnis */ fest?: (hof: Hof) => Choreo;
  gewaehlt?: number | null; onWaehle?: (id: number | null) => void; falsch?: readonly number[]; ich?: number | null; stiefel?: boolean;
  /** Name über der Person unter der Maus oder der gewählten */ schild?: (z: Zeile) => string; children?: ReactNode;
}) {
  const rahmen = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), tafel = useRef<HTMLDivElement>(null), buehne = useRef<HofBuehne | null>(null), sichtbar = useRef(false);
  const [quer, setQuer] = useState(true), [geht, setGeht] = useState<boolean | null>(null), [ansicht, setAnsicht] = useState<"3d" | "plan">("3d"), [ringe, setRinge] = useState(false), [nah, setNah] = useState(false), [fertig, setFertig] = useState(false), [guete, setGuete] = useState<0 | 1 | 2>(1), [unter, setUnter] = useState<number | null>(null);
  const hof = quer ? QUER : HOCH, koennenRinge = !fest && ringeMoeglich(ergebnis);
  const c = useMemo(() => (fest ? fest(hof) : rechneChoreo(db, ergebnis, hof, { leute, ringe })), [db, ergebnis, hof, leute, ringe, fest]);
  const personen = useMemo<Person[]>(() => {
    const t = db.tabellen.find(t => t.name === leute.tabelle)!; return t.zeilen.map(z => (leute === GAESTE ? { id: Number(z.gast_id), groesse: Number(z.groesse), shirt: String(z.shirt), kopf: String(z.kopf) } : { id: Number(z[leute.id]), groesse: 146 + (Number(z[leute.id]) * 37) % 17, shirt: "", kopf: "", blank: true }));
  }, [db, leute]);
  const frei = !fest && c.linien.length === 0 && c.schriften.length === 0 && c.plaetze.every(p => p.drin);
  const lage = useRef<Lage>(null as unknown as Lage), hofJetzt = useRef(hof), rufe = useRef({ onWaehle }), marke = unter ?? gewaehlt;
  const zeile = marke !== null ? db.tabellen.find(t => t.name === leute.tabelle)!.zeilen.find(z => z[leute.id] === marke) : undefined, text = zeile && schild ? schild(zeile) : "", markeRef = useRef<number | null>(null);
  useEffect(() => {
    rufe.current = { onWaehle }; hofJetzt.current = hof; markeRef.current = marke; const l: Lage = { choreo: c, leute: personen, frei, gewaehlt, falsch, ich, stiefel }, alt = lage.current; lage.current = l;
    const b = buehne.current; if (b && (!alt || (Object.keys(l) as (keyof Lage)[]).some(k => l[k] !== alt[k]))) { b.stelleHof(hof); b.setze(alt?.falsch === l.falsch ? { ...l, falsch: NIEMAND } : l); }
  });

  useEffect(() => { const el = rahmen.current; if (!el) return; const k = kann3D(); setGeht(k); if (k) setGuete(startGuete("akte")); if (lies("hp_3d_akte_ansicht") === "plan") setAnsicht("plan"); if (typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(() => { if (el.clientWidth) setQuer(el.clientWidth >= 620); }); ro.observe(el); return () => ro.disconnect(); }, []);
  const in3D = geht === true && ansicht === "3d";
  useEffect(() => {
    const el = rahmen.current; if (!el || !in3D) return; if (new URLSearchParams(location.search).has("takt")) { sichtbar.current = true; setNah(true); return; } let uhr: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => { sichtbar.current = e.isIntersecting; clearTimeout(uhr); if (e.isIntersecting) setNah(true); else uhr = setTimeout(() => setNah(false), 20000); }, { rootMargin: "80px" }); io.observe(el); return () => { io.disconnect(); clearTimeout(uhr); };
  }, [in3D]);
  useEffect(() => {
    if (!nah || !in3D || !box.current) return; const platz = box.current, vonHand = new URLSearchParams(location.search).has("takt"), ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches; let ende = false, id = 0, b: HofBuehne | null = null, letzte = 0;
    const bild = (dt: number) => { b!.schritt(dt); const t = tafel.current, m = markeRef.current; if (!t) return; const o = m === null ? null : b!.ort(m); t.style.visibility = o ? "visible" : "hidden"; if (o) t.style.transform = `translate(${o.x.toFixed(1)}px, ${Math.max(22, o.y).toFixed(1)}px) translate(-50%, -100%)`; };
    const lauf = (jetzt: number) => { id = requestAnimationFrame(lauf); if (!sichtbar.current) { letzte = 0; return; } const dt = letzte ? (jetzt - letzte) / 1000 : .016; letzte = jetzt; bild(dt); };
    (async () => {
      try {
        const { HofBuehne } = await import("@/lib/akte/hof"); if (ende) return; b = new HofBuehne(platz, { guete, vonHand, ruhig }); b.groesse(); b.stelleHof(hofJetzt.current); b.setze(lage.current); b.onTipp = i => rufe.current.onWaehle?.(i); b.onZeig = setUnter; b.onVerloren = () => setGeht(false); b.onLangsam = () => { const g = Math.max(0, guete - 1) as 0 | 1 | 2; merke("hp_3d_akte", String(g)); setGuete(g); };
        buehne.current = b; bild(.016); setFertig(true); if (vonHand) window.hpAkte = { buehne: b, takt: (n = 1, dt = .033) => { for (let i = 0; i < n; i++) bild(dt); } }; else id = requestAnimationFrame(lauf);
      } catch (e) { console.error("Hof in 3D:", e); if (!ende) setGeht(false); }
    })();
    return () => { ende = true; cancelAnimationFrame(id); buehne.current = null; b?.entsorge(); setFertig(false); };
  }, [nah, in3D, guete]);
  const waehleAnsicht = useCallback((a: "3d" | "plan") => { setAnsicht(a); merke("hp_3d_akte_ansicht", a); }, []);

  const drin = c.plaetze.filter(p => p.drin).length, knopf = (an: boolean) => `rounded-md px-2.5 py-1 text-xs font-bold ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <div ref={rahmen} className="relative w-full select-none overflow-hidden rounded-2xl border border-line" style={{ aspectRatio: quer ? "2.02" : ".86", background: PAPIER }}>
        {in3D ? <div ref={box} className="absolute inset-0" /> : <Plan choreo={c} leute={personen} hof={hof} gewaehlt={gewaehlt} ich={ich} falsch={falsch} onWaehle={i => onWaehle?.(i)} onZeig={setUnter} />}
        {in3D && !fertig && <p role="status" className="absolute inset-0 grid place-items-center text-sm font-bold" style={{ color: TINTE }}>Die Gäste kommen …</p>}
        {in3D && <div ref={tafel} aria-hidden className="pointer-events-none absolute left-0 top-0 whitespace-nowrap px-2 py-1 text-xs font-black" style={{ background: TINTE, color: PAPIER, visibility: "hidden", display: text ? undefined : "none" }}>{text}</div>}
        {!in3D && text && <div aria-hidden className="pointer-events-none absolute left-2 top-2 px-2 py-1 text-xs font-black" style={{ background: TINTE, color: PAPIER }}>{text}</div>}
        {children}
        {in3D && fertig && <div className="absolute bottom-2 left-2 flex gap-1">{([["+", "Näher heran", () => buehne.current?.naeher(.8)], ["−", "Weiter weg", () => buehne.current?.naeher(1.25)], ["⟲", "Blick zurücksetzen", () => buehne.current?.zurueck()]] as const).map(([z, l, f]) => <button key={z} type="button" aria-label={l} title={l} onClick={f} className="grid h-8 w-8 place-items-center text-base font-black" style={{ background: PAPIER, color: TINTE, border: `2px solid ${TINTE}` }}>{z}</button>)}</div>}
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p aria-live="polite" className="text-sm"><b>{drin} von {personen.length}</b> {ergebnis || fest ? "sind farbig" : stiefel ? "feiern weiter: Der Stiefel ist wieder da" : "warten auf deine Frage"}{fest ? "" : ergebnis && c.karten.length ? ": Die Tabelle kennt nur Nummern, keine Leute." : ergebnis && !drin && c.saeulen.length ? ": Hier zählen die Zettel, nicht die Leute." : ergebnis && drin && ergebnis.zeilen.length !== drin ? `. Im Ergebnis stehen ${ergebnis.zeilen.length} Zeilen.` : "."}</p>
        <div className="ml-auto flex flex-wrap gap-2">
          {koennenRinge && <div role="group" aria-label="Aufstellung" className="inline-flex rounded-lg border border-line bg-surface p-0.5"><button type="button" className={knopf(!ringe)} aria-pressed={!ringe} onClick={() => setRinge(false)}>🚧 Tore</button><button type="button" className={knopf(ringe)} aria-pressed={ringe} onClick={() => setRinge(true)}>⭕ Ringe</button></div>}
          {geht && <div role="group" aria-label="Ansicht" className="inline-flex rounded-lg border border-line bg-surface p-0.5"><button type="button" className={knopf(ansicht === "3d")} aria-pressed={ansicht === "3d"} onClick={() => waehleAnsicht("3d")}>🧍 Hof</button><button type="button" className={knopf(ansicht === "plan")} aria-pressed={ansicht === "plan"} onClick={() => waehleAnsicht("plan")}>📐 Plan</button></div>}
        </div>
      </figcaption>
    </figure>
  );
}
