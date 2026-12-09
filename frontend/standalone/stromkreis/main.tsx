/**
 * Nur die Stromkreis-Simulation (samt Wassermodell) als eine Datei zum Mitnehmen.
 * Dieselbe Komponente wie in der App, ohne Sitzung und Anmeldung.
 * Gebaut wird das über `npm run build:standalone -- stromkreis`.
 */
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import Stromkreis from "@/components/stromkreis/Stromkreis";

function App() {
  const [hell, setHell] = useState(false);
  useEffect(() => { document.documentElement.dataset.theme = hell ? "ege" : "default"; }, [hell]);
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center gap-2 px-4 sm:px-6 py-3 border-b border-line bg-surface">
        <span className="font-black tracking-tight">💡 Stromkreise</span>
        <div className="flex-1" />
        <button onClick={() => setHell(v => !v)} title="Zwischen hell und dunkel wechseln" className="text-sm border border-line rounded-lg px-3 py-1.5 hover:border-accent">
          {hell ? "🌙 Dunkel" : "☀️ Hell"}
        </button>
      </header>
      <main className="flex-1"><Stromkreis /></main>
      <footer className="px-4 sm:px-6 py-3 text-xs text-muted border-t border-line">
        Offline-Fassung aus TT - Teaching Tools — läuft ohne Internet und ohne Anmeldung. Nichts wird gespeichert oder verschickt.
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
