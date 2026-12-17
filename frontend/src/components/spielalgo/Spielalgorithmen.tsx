"use client";
/**
 * Spielalgorithmen — wie Computerspiele ihre Welten selbst bauen.
 * Je Reiter ein Verfahren mit Erklärung und Schritt-für-Schritt-Ablauf; »Parallax«
 * und »Springen« sind spielbar und haben je ein Scratch-Minimalbeispiel.
 * Rechenkerne in `lib/spielalgo/`, Labyrinth-Erzeuger aus `lib/regeln`.
 */
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import LabyrinthVergleich from "./LabyrinthVergleich";
import BspRaeume from "./BspRaeume";
import Hoehlen from "./Hoehlen";
import Verteilen from "./Verteilen";
import Gelaende from "./Gelaende";
import Wegsuche from "./Wegsuche";
import Zyklisch from "./Zyklisch";
import Parallax from "./Parallax";
import Springen from "./Springen";
import { SimKopf } from "@/components/SimKopf";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";

/** Alle Reiter, vom Leichten zum Schweren; die Stufen dazu stehen in STUFEN. */
export const REITER = [
  { id: "sprung", icon: "🦘", label: "Springen" },
  { id: "parallax", icon: "🏞️", label: "Parallax" },
  { id: "labyrinth", icon: "🌀", label: "Labyrinthe" },
  { id: "hoehle", icon: "🕳️", label: "Höhlen" },
  { id: "bsp", icon: "🏢", label: "BSP-Räume" },
  { id: "verteilen", icon: "🌳", label: "Verteilen" },
  { id: "gelaende", icon: "🏔️", label: "Gelände" },
  { id: "wege", icon: "🧭", label: "Wegsuche" },
  { id: "zyklus", icon: "🔁", label: "Ablauf-Graph" },
  { id: "mehr", icon: "➕", label: "Mehr davon" },
] as const;
type Reiter = (typeof REITER)[number]["id"];

const STUFEN: { label: string; fuer: string; reiter: Reiter[] }[] = [
  { label: "🟢 Einsteiger", fuer: "spielen und in Scratch nachbauen", reiter: ["sprung", "parallax", "labyrinth"] },
  { label: "🟡 Fortgeschrittene", fuer: "Welten bauen lassen", reiter: ["hoehle", "bsp", "verteilen", "gelaende"] },
  { label: "🔴 Profis", fuer: "Wege und Abenteuer berechnen", reiter: ["wege", "zyklus", "mehr"] },
];

const chip = (an: boolean) =>
  `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;

/** `vorgabe` (TaskCrawler-Station): { reiter: "labyrinth" | "bsp" | … } */
export default function Spielalgorithmen({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const fest = wahl(vorgabe, "reiter", REITER.map(r => r.id));
  const [reiter, setReiter] = useState<Reiter>(fest ?? "sprung");
  const r = REITER.find(x => x.id === reiter)!;
  const { melden } = useStandMelden("spielalgo", r.label);
  // Jeder Lauf zählt für seinen Reiter und steht mit dessen Namen im Verlauf.
  useLexiOrt(reiter);
  const lexi = useLexiEreignis();
  const imReiter = useMemo<Melden>(() => ({
    ...melden, erkundet: text => { melden.erkundet(`${r.label}: ${text}`, r.id); lexi(ereignisName("erkundet", r.id)); },
  }), [melden, r, lexi]);
  return (
    <SimMelden.Provider value={imReiter}>
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🎲 Spielalgorithmen" action={action}>
        Wie bauen Spiele ihre Welten selbst, und warum fühlen sie sich gut an? Labyrinthe, Räume, Höhlen, Wälder, Gebirge, Wege, Abenteuer, Parallax und Sprünge – zum Zuschauen, Ausprobieren und Nachbauen in Scratch.
      </SimKopf>
      {!fest && (
        <div className="flex flex-wrap gap-3" role="tablist">
          {STUFEN.map(s => (
            <div key={s.label} role="group" aria-label={s.label} className="flex flex-col gap-1">
              <span className="text-xs text-muted"><b className="text-fg">{s.label}</b> · {s.fuer}</span>
              <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
                {REITER.filter(r => s.reiter.includes(r.id)).map(r => (
                  <button key={r.id} role="tab" aria-selected={reiter === r.id} onClick={() => setReiter(r.id)} className={chip(reiter === r.id)}>{r.icon} {r.label}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      {reiter === "labyrinth" && <LabyrinthVergleich />}
      {reiter === "bsp" && <BspRaeume />}
      {reiter === "hoehle" && <Hoehlen />}
      {reiter === "verteilen" && <Verteilen />}
      {reiter === "gelaende" && <Gelaende />}
      {reiter === "wege" && <Wegsuche />}
      {reiter === "zyklus" && <Zyklisch />}
      {reiter === "parallax" && <Parallax />}
      {reiter === "sprung" && <Springen />}
      {reiter === "mehr" && <Mehr />}
    </div>
    </SimMelden.Provider>
  );
}

const VERWANDTE: { href: string; icon: string; titel: string; text: string }[] = [
  { href: "/simulationen/regeln", icon: "🧬", titel: "Regel-Labor", text: "Markov-Regeln wie MarkovJunior: Aus wenigen Ersetzungsregeln wachsen Labyrinthe, Höhlen und Gebäude. Mit Labyrinth-Lösern in Zeitlupe." },
  { href: "/simulationen/wfc", icon: "🧩", titel: "Wellenfunktionskollaps", text: "Kacheln, die nur zu bestimmten Nachbarn passen: Der Algorithmus legt Stück für Stück eine Welt, die überall die Regeln einhält." },
  { href: "/simulationen/dla", icon: "🪸", titel: "Fraktales Wachstum", text: "Zufällig wandern, dann haften: So wachsen Korallen, Eisblumen – und verzweigte Höhlensysteme." },
  { href: "/simulationen/algo", icon: "🤖", titel: "Algorithmen-Werkstatt", text: "Automaten, Flussdiagramme und ein Code-Abenteuer: die Grundlagen, auf denen alle diese Verfahren aufbauen." },
  { href: "/simulationen/erosion", icon: "🌧️", titel: "Erosion", text: "Regen formt ein Rauschgelände: Täler, Flüsse und Schwemmfächer, wie sie viele Spielwelten nachträglich bekommen." },
  { href: "/simulationen/stadt", icon: "🏘️", titel: "Stadtentwicklung", text: "Städte, die nach Regeln wachsen – vom Römerlager bis zur Eisenbahnstadt." },
];

function Mehr() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted max-w-3xl">
        Diese Verfahren gibt es in TT schon als eigene Simulation. Sie gehören in dieselbe Werkzeugkiste: Echte Spiele kombinieren oft mehrere davon,
        zum Beispiel erst einen Ablauf-Graphen, dann Höhlen per Zellautomat, Wege per A* und zum Schluss Details per Wellenfunktionskollaps.
      </p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
        {VERWANDTE.map(v => (
          <Link key={v.href} href={v.href} className="card p-4 flex flex-col gap-1 hover:border-accent transition-colors">
            <span className="text-2xl">{v.icon}</span>
            <span className="font-black">{v.titel}</span>
            <span className="text-sm text-muted">{v.text}</span>
          </Link>
        ))}
      </div>
      <p className="text-xs text-muted">Später geplant: L-Systeme (Pflanzen aus Wortregeln) und Boids (Schwärme aus drei einfachen Regeln).</p>
    </div>
  );
}
