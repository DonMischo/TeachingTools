"use client";
/**
 * Übungen mit Rechenweg (Abschnitte in $…$ als Formel). Standard: die Aufgaben
 * von »Ähnlichkeit und Maßstab«. Die Strahlensätze-Sim gibt eigene Arten,
 * Erzeuger und eine Skizze je Aufgabe hinein.
 */
import { useState, type ReactNode } from "react";
import { aufgabe, AUFGABEN_ARTEN, type Aufgabe } from "@/lib/aehnlichkeit";
import { useMelden } from "@/components/mathe/MatheStand";
import { Tex } from "@/components/Tex";

/** Eine Rechenweg-Zeile: Text, Abschnitte in $…$ werden als Formel gesetzt */
function WegZeile({ zeile }: { zeile: string }) {
  return <>{zeile.split("$").map((t, i) => (i % 2 ? <span key={i} className="text-lg"><Tex tex={t} /></span> : <span key={i}>{t}</span>))}</>;
}

type Art = { id: string; label: string };

export default function Ueben<A extends Aufgabe = Aufgabe>({ arten = AUFGABEN_ARTEN, erzeuge = aufgabe as unknown as (id: string) => A, bild }: {
  arten?: readonly Art[];
  erzeuge?: (id: string) => A;
  /** Skizze zur Aufgabe, z. B. die Strahlensatzfigur */
  bild?: (a: A) => ReactNode;
}) {
  const [art, setArt] = useState(arten[0].id);
  const [a, setA] = useState(() => erzeuge(arten[0].id));
  const [eingabe, setEingabe] = useState("");
  const [ok, setOk] = useState<null | boolean>(null);
  const [weg, setWeg] = useState(false);
  const [stand, setStand] = useState({ r: 0, g: 0 });
  const melden = useMelden();
  const neu = (x: string = art) => { setA(erzeuge(x)); setEingabe(""); setOk(null); setWeg(false); };
  const pruefe = () => {
    const t = eingabe.replace(/\s/g, "");
    // 25.000 = Tausenderpunkt, 2,5 und 2.5 = Komma
    const v = Number(/,/.test(t) ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t);
    if (!eingabe.trim() || !Number.isFinite(v)) return;
    const r = Math.abs(v - a.loesung) <= Math.max(0.01, Math.abs(a.loesung) * 0.01);
    if (ok === null) setStand(s => ({ r: s.r + (r ? 1 : 0), g: s.g + 1 }));
    setOk(r);
    melden.geprueft(art, r, `${arten.find(x => x.id === art)!.label}: ${eingabe.trim()}${a.einheit ? " " + a.einheit : ""}${weg ? " (mit Rechenweg)" : ""}`);
  };
  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5 items-center">
        {arten.map(x => <button key={x.id} className={`chip ${art === x.id ? "chip-on" : ""}`} onClick={() => { setArt(x.id); neu(x.id); }}>{x.label}</button>)}
        {stand.g > 0 && <span className="text-sm font-bold ml-3">{stand.r} / {stand.g} richtig</span>}
      </div>
      <p className="text-lg">{a.frage}</p>
      {bild?.(a)}
      <div className="flex flex-wrap items-center gap-2">
        <input className="input w-36" value={eingabe} onChange={e => setEingabe(e.target.value)} onKeyDown={e => { if (e.key === "Enter") pruefe(); }} aria-label="Antwort" />
        {a.einheit && <span className="font-bold">{a.einheit}</span>}
        <button className="btn-primary" onClick={pruefe}>Prüfen</button>
        <button className="btn-secondary" onClick={() => setWeg(w => !w)}>Rechenweg</button>
        <button className="btn-secondary" onClick={() => neu()}>Neue Aufgabe</button>
      </div>
      {ok !== null && <p className={`font-bold ${ok ? "text-ok" : "text-bad"}`}>{ok ? "✔ Richtig!" : "✘ Noch nicht."}</p>}
      {weg && <ol className="list-decimal pl-5 text-sm flex flex-col gap-2">{a.weg.map(s => <li key={s}><WegZeile zeile={s} /></li>)}</ol>}
    </div>
  );
}
