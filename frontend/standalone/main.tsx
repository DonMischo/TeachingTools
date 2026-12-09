/**
 * Die Simulationen als eine Datei zum Mitnehmen.
 *
 * Genau dieselben Komponenten wie in der App — sie kennen weder Server noch
 * Anmeldung, deshalb läuft hier alles im Browser. Was fehlt, ist der
 * Beitritts-Code samt QR: dafür bräuchte es die App. Gebaut wird das über
 * `npm run build:standalone`.
 */
import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { WaageStyles } from "@/components/waage/Balance";
import Gleichungswaage from "@/components/waage/Gleichungswaage";
import Abakus from "@/components/simulationen/Abakus";
import DigitaleBilder from "@/components/bilder/DigitaleBilder";
import Vierecke from "@/components/simulationen/Vierecke";
import Geometrie from "@/components/grundbegriffe/Geometrie";
import Binaerrechner from "@/components/simulationen/Binaerrechner";
import FunktionenWerkzeug from "@/components/simulationen/FunktionenWerkzeug";
import Rechenregeln from "@/components/simulationen/Rechenregeln";
import Groessen from "@/components/groessen/Groessen";
import Rechenzeichen from "@/components/rechenzeichen/Rechenzeichen";
import Prozent from "@/components/prozent/Prozent";
import Trigonometrie from "@/components/trigonometrie/Trigonometrie";
import Quadratisch from "@/components/quadratisch/Quadratisch";
import Dreiecke from "@/components/dreiecke/Dreiecke";
import Kreis from "@/components/kreis/Kreis";
import Koerper from "@/components/koerper/Koerper";
import Stellenwert from "@/components/stellenwert/Stellenwert";
import Schriftlich from "@/components/schriftlich/Schriftlich";
import Aehnlichkeit from "@/components/aehnlichkeit/Aehnlichkeit";
import Strahlensaetze from "@/components/strahlensaetze/Strahlensaetze";
import Lgs from "@/components/lgs/Lgs";
import Brueche from "@/components/brueche/Brueche";
import Zahlenbereiche from "@/components/zahlenbereiche/Zahlenbereiche";
import Markieren from "@/components/markieren/Markieren";
import PcWerkstatt from "@/components/pcbau/PcWerkstatt";
import Medien from "@/components/medien/Medien";
import Klikk from "@/components/klikk/Klikk";
import ElemonSpiel from "@/components/elemon/ElemonSpiel";
import KiWerkstatt from "@/components/ki/KiWerkstatt";
import RockYourLife from "@/components/leben/RockYourLife";
import Leviathan from "@/components/leviathan/Leviathan";
import Kueste from "@/components/kueste/Kueste";
import ErdAufbau from "@/components/erde/ErdAufbau";
import WilsonZyklus from "@/components/wilson/WilsonZyklus";
import RegelLabor from "@/components/regeln/RegelLabor";
import Wellenkollaps from "@/components/wfc/Wellenkollaps";
import Algorithmen from "@/components/algo/Algorithmen";
import Wachstum from "@/components/dla/Wachstum";
import Spielalgorithmen from "@/components/spielalgo/Spielalgorithmen";
import Stadtentwicklung from "@/components/stadt/Stadtentwicklung";
import Erosion from "@/components/erosion/Erosion";
import Vulkan from "@/components/vulkan/Vulkan";
import Baumleben from "@/components/baum/Baumleben";
import Stromkreis from "@/components/stromkreis/Stromkreis";
import Stroemung from "@/components/stroemung/Stroemung";
import Periodensystem from "@/components/pse/Periodensystem";
import Atomwerkstatt from "@/components/atome/Atomwerkstatt";
import Strukturformeln from "@/components/struktur/Strukturformeln";
import Schichtenmodell from "@/components/schichten/Schichtenmodell";

const TOOLS: { id: string; icon: string; label: string; node: ReactNode }[] = [
  { id: "waage", icon: "⚖️", label: "Gleichungswaage", node: <Gleichungswaage /> },
  { id: "abakus", icon: "🧮", label: "Abakus", node: <Abakus /> },
  { id: "bildformate", icon: "🖼️", label: "Digitale Bilder", node: <DigitaleBilder /> },
  { id: "vierecke", icon: "📐", label: "Vierecke", node: <Vierecke /> },
  { id: "geometrie", icon: "📏", label: "Geometrie", node: <Geometrie /> },
  { id: "binaer", icon: "◈", label: "Binär-Rechner", node: <Binaerrechner /> },
  { id: "funktionen", icon: "📈", label: "Funktionen und Koordinatensystem", node: <FunktionenWerkzeug /> },
  { id: "rechenregeln", icon: "🍎", label: "Rechenregeln", node: <Rechenregeln /> },
  { id: "groessen", icon: "🪜", label: "Größen & Einheiten", node: <Groessen /> },
  { id: "rechenzeichen", icon: "➗", label: "Rechenzeichen", node: <Rechenzeichen /> },
  { id: "prozent", icon: "💯", label: "Prozent- und Zinsrechnung", node: <Prozent /> },
  { id: "dreiecke", icon: "△", label: "Dreiecke", node: <Dreiecke /> },
  { id: "trigonometrie", icon: "🔺", label: "Trigonometrie", node: <Trigonometrie /> },
  { id: "quadratisch", icon: "⛲", label: "Quadratische Funktionen", node: <Quadratisch /> },
  { id: "kreis", icon: "⭕", label: "Kreis", node: <Kreis /> },
  { id: "koerper", icon: "🧊", label: "Körper", node: <Koerper /> },
  { id: "stellenwert", icon: "🔢", label: "Stellenwerttafeln", node: <Stellenwert /> },
  { id: "schriftlich", icon: "✏️", label: "Schriftliche Rechenverfahren", node: <Schriftlich /> },
  { id: "aehnlichkeit", icon: "🔍", label: "Ähnlichkeit und Maßstab", node: <Aehnlichkeit /> },
  { id: "strahlensaetze", icon: "📏", label: "Strahlensätze", node: <Strahlensaetze /> },
  { id: "lgs", icon: "🔀", label: "Lineare Gleichungssysteme", node: <Lgs /> },
  { id: "brueche", icon: "🍕", label: "Brüche", node: <Brueche /> },
  { id: "zahlenbereiche", icon: "🪆", label: "Zahlenbereiche", node: <Zahlenbereiche /> },
  { id: "markieren", icon: "🖍️", label: "Markieren & Bearbeiten", node: <Markieren /> },
  { id: "pcbau", icon: "🪛", label: "PC-Werkstatt", node: <PcWerkstatt /> },
  { id: "medien", icon: "📜", label: "Geschichte der Medien", node: <Medien /> },
  { id: "klikk", icon: "📱", label: "Klikk", node: <Klikk /> },
  // Ohne Sitzung keine Duelle; QR-Karten scannen geht trotzdem.
  { id: "elemon", icon: "🐾", label: "Elemon", node: <ElemonSpiel /> },
  // Ohne Sitzung: der Vergleich mit der Klasse bleibt aus, alles andere rechnet im Browser.
  { id: "ki", icon: "🤖", label: "KI-Werkstatt", node: <KiWerkstatt /> },
  // Ohne Sitzung keine Lehrer-Übersicht; Spielstand im Browser bzw. als JSON-Datei.
  { id: "leben", icon: "🎸", label: "Rock your Life", node: <RockYourLife speicherSchluessel="standalone" /> },
  // Ohne Sitzung keine Vorgabe der Lehrkraft; die Krisenstufe ist frei wählbar.
  { id: "leviathan", icon: "🐋", label: "Leviathan", node: <Leviathan speicherSchluessel="standalone" /> },
  { id: "kueste", icon: "🌊", label: "Küstendynamik", node: <Kueste /> },
  { id: "erdaufbau", icon: "🌍", label: "Aufbau der Erde", node: <ErdAufbau /> },
  { id: "wilson", icon: "🌋", label: "Wilson-Zyklus", node: <WilsonZyklus /> },
  { id: "regeln", icon: "🧬", label: "Regel-Labor", node: <RegelLabor /> },
  { id: "wfc", icon: "🧩", label: "Wellenfunktionskollaps", node: <Wellenkollaps /> },
  { id: "algo", icon: "🔀", label: "Algorithmen", node: <Algorithmen /> },
  { id: "dla", icon: "🪸", label: "Fraktales Wachstum", node: <Wachstum /> },
  { id: "spielalgo", icon: "🎲", label: "Spielalgorithmen", node: <Spielalgorithmen /> },
  { id: "stadt", icon: "🏘️", label: "Stadtentwicklung", node: <Stadtentwicklung /> },
  { id: "erosion", icon: "🌧️", label: "Erosion", node: <Erosion /> },
  { id: "vulkan", icon: "🌋", label: "Vulkane", node: <Vulkan /> },
  { id: "baum", icon: "🌳", label: "Baumleben", node: <Baumleben /> },
  // Ohne Sitzung keine Vorgabe der Lehrkraft; Speichern und Öffnen als JSON-Datei gehen.
  { id: "stromkreis", icon: "💡", label: "Stromkreise", node: <Stromkreis /> },
  { id: "stroemung", icon: "💧", label: "Druck & Strömung", node: <Stroemung /> },
  { id: "pse", icon: "🧪", label: "Periodensystem", node: <Periodensystem /> },
  { id: "atommodelle", icon: "⚛️", label: "Atommodelle", node: <Atomwerkstatt /> },
  { id: "strukturformeln", icon: "⬡", label: "Strukturformeln", node: <Strukturformeln /> },
  { id: "schichten", icon: "📶", label: "Schichtenmodell", node: <Schichtenmodell /> },
];

function App() {
  const [active, setActive] = useState(TOOLS[0].id);
  const [hell, setHell] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = hell ? "ege" : "default";
  }, [hell]);

  return (
    <div className="min-h-screen flex flex-col">
      <WaageStyles />

      <header className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-3 border-b border-line bg-surface">
        <span className="font-black tracking-tight mr-2">🔬 Simulationen</span>
        <div className="inline-flex flex-wrap max-w-full rounded-xl border border-line p-1">
          {TOOLS.map(t => (
            <button
              key={t.id}
              onClick={() => setActive(t.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${
                active === t.id
                  ? "bg-accent text-accent-fg"
                  : "text-muted hover:text-fg"
              }`}
            >
              {t.icon} <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <button
          onClick={() => setHell(v => !v)}
          title="Zwischen hell und dunkel wechseln"
          className="text-sm border border-line rounded-lg px-3 py-1.5 hover:border-accent"
        >
          {hell ? "🌙 Dunkel" : "☀️ Hell"}
        </button>
      </header>

      <main className="flex-1">
        {TOOLS.map(t => (
          // Alle Werkzeuge bleiben im Baum: wer zwischendurch umschaltet,
          // findet seine Gleichung hinterher noch vor.
          <div key={t.id} hidden={active !== t.id}>
            {t.node}
          </div>
        ))}
      </main>

      <footer className="px-4 sm:px-6 py-3 text-xs text-muted border-t border-line">
        Offline-Fassung der Simulationen aus TT - Teaching Tools — läuft ohne Internet und ohne Anmeldung.
        Nichts wird gespeichert oder verschickt.
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
