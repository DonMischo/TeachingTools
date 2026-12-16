/**
 * Die Simulationen als eine Datei zum Mitnehmen.
 *
 * Welche Sims hineinkommen, sagt ihr Manifest (src/module/<slug>/modul.json →
 * "standalone": true). Genau dieselben Komponenten wie in der App — sie kennen weder Server noch
 * Anmeldung, deshalb läuft hier alles im Browser. Was fehlt, ist der
 * Beitritts-Code samt QR: dafür bräuchte es die App. Gebaut wird das über
 * `npm run build:standalone`.
 */
import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { WaageStyles } from "@/components/bausteine/Balance";
import { MODULE } from "@/module/register";
import { STANDALONE_KOMPONENTEN } from "@/module/standalone.gen";
import Binaerrechner from "@/components/bausteine/Binaerrechner";

const TOOLS: { id: string; icon: string; label: string; node: ReactNode }[] = MODULE
  .filter(m => m.standalone)
  .map(m => {
    const Komponente = STANDALONE_KOMPONENTEN[m.slug];
    return { id: m.slug, icon: m.icon, label: m.titel, node: <Komponente {...m.standaloneProps} /> };
  });

// Der Binär-Rechner hat kein Manifest (nur ein Werkzeug im TaskCrawler).
TOOLS.push({ id: "binaer", icon: "◈", label: "Binär-Rechner", node: <Binaerrechner /> });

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
