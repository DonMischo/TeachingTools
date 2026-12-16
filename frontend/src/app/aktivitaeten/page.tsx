"use client";
import { useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { KartenRaster, WerkzeugKarte } from "@/components/WerkzeugKarte";
import { kartenFuer, nachPlatz, type Karte } from "@/module/register";
import { ToolSuche, passtZurSuche } from "@/components/ToolSuche";

/** Karten ohne Modul (eigene Tabellen bzw. ohne Sitzung). */
const EIGENE: Karte[] = [
  {
    reihenfolge: 10,
    slug: "caputh",
    href: "/aktivitaeten/caputh",
    icon: "🎲",
    title: "Caputh",
    description: "Quiz-System mit Klassisch, TÜ, Test, Wettbewerb und mehr — Schüler treten via Code bei.",
    color: "#a78bfa",
  },
  {
    reihenfolge: 20,
    slug: "wissenswand",
    href: "/aktivitaeten/wissenswand",
    icon: "🧱",
    title: "Wissenswand",
    description: "Kategorien × Punktwerte am Beamer: ein Feld wählen, alle antworten auf dem eigenen Gerät. Joker, Minuspunkte, Teams, Werkzeuge (Simulationen) je Frage; Wand im Raster bearbeiten oder als JSON importieren.",
    color: "#f97316",
  },
  {
    reihenfolge: 30,
    slug: "bingo",
    href: "/aktivitaeten/bingo",
    icon: "🎰",
    title: "Bingo",
    description: "Lehrer erstellt Bingo-Karten mit Caller/Antwort-Paaren — Schüler erhalten individuelle Karten.",
    color: "#f59e0b",
  },
  {
    reihenfolge: 40,
    slug: "exitgame",
    href: "/aktivitaeten/taskcrawler",
    icon: "🗝️",
    title: "TaskCrawler",
    description: "Der TaskCrawler: Schüler lösen Aufgaben in ihrem eigenen Tempo, Lehrer sehen live den Fortschritt.",
    color: "#16a34a",
  },
  {
    reihenfolge: 60,
    slug: "lueckentext",
    href: "/aktivitaeten/lueckentexte",
    icon: "🧩",
    title: "Lückentext",
    description: "Lückentexte mit Wortbank, Freitext und Multiple Choice — Schüler treten via Code bei, live Rangliste.",
    color: "#c084fc",
  },
  {
    reihenfolge: 140,
    slug: "karteikarten",
    href: "/aktivitaeten/karteikarten",
    icon: "🗂️",
    title: "Karteikarten-Builder",
    description: "Lernkarten mit Thema und Fakten bauen: im Editor oder per JSON (Import, Export, Bearbeiten), sechs Karten je A4-Seite als PDF oder Word zum Ausdrucken.",
    color: "#0891b2",
  },
];

const ALL_CARDS = nachPlatz([...EIGENE, ...kartenFuer("aktivitaeten")]);

export default function AktivitaetenPage() {
  const { can, ready } = useAvailability();
  const [suche, setSuche] = useState("");
  const ERLAUBT = ready ? ALL_CARDS.filter(c => can(c.slug, "use")) : [];
  const CARDS = ERLAUBT.filter(c => passtZurSuche(c, suche));
  return (
    <div className="flex flex-col gap-8 p-6 max-w-seite mx-auto w-full">
      <div>
        <h1 className="text-2xl font-black tracking-tight">🎮 Aktivitäten</h1>
        <p className="text-muted text-sm mt-1">
          Spiele, Wettbewerbe und Übungsformate für den Unterricht.
        </p>
      </div>

      <ToolSuche wert={suche} setzen={setSuche} treffer={CARDS.length} gesamt={ERLAUBT.length} />

      <KartenRaster>
        {CARDS.map(card => <WerkzeugKarte key={card.href} karte={card} />)}
      </KartenRaster>
    </div>
  );
}
