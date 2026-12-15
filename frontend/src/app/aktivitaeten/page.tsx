"use client";
import { useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { KartenRaster, WerkzeugKarte, type Werkzeug } from "@/components/WerkzeugKarte";
import { ToolSuche, passtZurSuche } from "@/components/ToolSuche";

const ALL_CARDS: Werkzeug[] = [
  {
    slug: "caputh",
    href: "/aktivitaeten/caputh",
    icon: "🎲",
    title: "Caputh",
    description: "Quiz-System mit Klassisch, TÜ, Test, Wettbewerb und mehr — Schüler treten via Code bei.",
    color: "#a78bfa",
  },
  {
    slug: "wissenswand",
    href: "/aktivitaeten/wissenswand",
    icon: "🧱",
    title: "Wissenswand",
    description: "Kategorien × Punktwerte am Beamer: ein Feld wählen, alle antworten auf dem eigenen Gerät. Joker, Minuspunkte, Teams, Werkzeuge (Simulationen) je Frage; Wand im Raster bearbeiten oder als JSON importieren.",
    color: "#f97316",
  },
  {
    slug: "bingo",
    href: "/aktivitaeten/bingo",
    icon: "🎰",
    title: "Bingo",
    description: "Lehrer erstellt Bingo-Karten mit Caller/Antwort-Paaren — Schüler erhalten individuelle Karten.",
    color: "#f59e0b",
  },
  {
    slug: "exitgame",
    href: "/aktivitaeten/taskcrawler",
    icon: "🗝️",
    title: "TaskCrawler",
    description: "Der TaskCrawler: Schüler lösen Aufgaben in ihrem eigenen Tempo, Lehrer sehen live den Fortschritt.",
    color: "#16a34a",
  },
  {
    slug: "challenge",
    href: "/aktivitaeten/challenge",
    icon: "⚔️",
    title: "Challenge",
    description: "Leistungsüberprüfung als Minispiel: Fakten den passenden Aufgaben zuordnen, Kombos, Stufen",
    color: "#e11d48",
  },
  {
    slug: "lueckentext",
    href: "/aktivitaeten/lueckentexte",
    icon: "🧩",
    title: "Lückentext",
    description: "Lückentexte mit Wortbank, Freitext und Multiple Choice — Schüler treten via Code bei, live Rangliste.",
    color: "#c084fc",
  },
  {
    slug: "karten",
    href: "/aktivitaeten/karten",
    icon: "🗺️",
    title: "Karten",
    description: "Atlas für Deutschland, Europa und die Welt: politisch, topographisch, Wirtschaft — Objekte nummerieren, Arbeitsblätter exportieren, Kartenquiz per Code.",
    color: "#0d9488",
  },
  {
    slug: "zeitstrahl",
    href: "/aktivitaeten/zeitstrahl",
    icon: "📏",
    title: "Zeitstrahl",
    description: "Zeitleisten mit parallelen Spuren und Zahlenstrahlen — anzeigen, einsortieren, Fehler finden.",
    color: "#f472b6",
  },
  {
    slug: "elemon",
    href: "/aktivitaeten/elemon",
    icon: "🐾",
    title: "Elemon",
    description: "Monster-Sammelspiel aus Klikk als eigenes Spiel: Elemon im Käfig fangen, Arenen besiegen, die Klasse zum Duell fordern — per Liste oder QR-Code. Gedruckte QR-Karten verstecken wilde Elemon im Schulhaus. Energie, Werbevideos und Kaufangebote zeigen, wie solche Spiele zurückholen.",
    color: "#16a34a",
  },
  {
    slug: "bestiarium",
    href: "/aktivitaeten/bestiarium",
    icon: "📖",
    title: "Das zerstreute Bestiarium",
    description: "Fabelwesen aus aller Welt auf einer Pixelkarte treffen: helfen, Rätsel lösen, zuhören. Jede Begegnung bringt eine animierte Karte, Studieren holt die geprüfte Wiki-Seite (mit Quellen) zurück. Deutsch und Englisch.",
    color: "#7c3aed",
  },
  {
    slug: "knallduell",
    href: "/aktivitaeten/knallduell",
    icon: "💥",
    title: "Knall-Duell",
    description: "Zu zweit auf dem Spielfeld Knaller legen und Kisten sprengen — alle 20 Sekunden eine Frage der Lehrkraft, wer zuerst richtig antwortet, bekommt ein Power-up. Eigene Fragensätze, JSON-Import/-Export, Caputh übernehmen.",
    color: "#f97316",
  },
  {
    slug: "zettelbombe",
    href: "/aktivitaeten/zettelbombe",
    icon: "💣",
    title: "Zettelbombe",
    description: "Ein Ball aus Fragen: eine Frage wird ausgewickelt, wer die passende Antwort auf dem Zettel hat, meldet sich und liest vor. Die Klasse flaggt Falsches, die Lehrkraft greift ein. Eigene Vorlagen mit JSON-Import, -Export und Editor — ein guter Stundeneinstieg.",
    color: "#e11d48",
  },
  {
    slug: "vokabeln",
    href: "/aktivitaeten/vokabeln",
    icon: "🔤",
    title: "Vokabeltrainer",
    description: "Wörter und Sätze mit Lücken üben, kapitelweise nach Lehrwerk. Was schwerfällt, kommt öfter dran, was sitzt, seltener; das Wörterbuch wächst mit. Mit Klassenübersicht, Import, Export und KI-Wörterbuch.",
    color: "#0d9488",
  },
  {
    slug: "karteikarten",
    href: "/aktivitaeten/karteikarten",
    icon: "🗂️",
    title: "Karteikarten-Builder",
    description: "Lernkarten mit Thema und Fakten bauen: im Editor oder per JSON (Import, Export, Bearbeiten), sechs Karten je A4-Seite als PDF oder Word zum Ausdrucken.",
    color: "#0891b2",
  },
  {
    slug: "uebung",
    href: "/simulationen/uebung",
    icon: "📚",
    title: "Übung",
    description: "Aufgaben zum Trainieren: Thema auswählen, rechnen, prüfen lassen. Die Schwierigkeit passt sich automatisch dem Können an, der Fortschritt wird gezählt.",
    color: "#0ea5e9",
  },
  {
    slug: "minenquiz",
    href: "/simulationen/minenquiz",
    icon: "💣",
    title: "Minen-Quiz",
    description: "Minesweeper mit Fragen: Jede Mine wird mit einer richtigen Antwort entschärft, wer auf eine tritt, fängt von vorn an. Die Fragenauswahl passt sich an, das Feld legt die Lehrkraft fest. Auch als schlichtes Textquiz.",
    color: "#dc2626",
  },
];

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
