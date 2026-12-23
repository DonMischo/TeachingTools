/**
 * Nur die Stromkreis-Simulation (samt Wassermodell) als eine Datei zum Mitnehmen.
 * Dieselbe Komponente wie in der App, ohne Sitzung und Anmeldung.
 * Gebaut wird das über `npm run build:standalone -- stromkreis`.
 */
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import Stromkreis from "@/components/stromkreis/Stromkreis";

/** Gilt für diese Offline-Datei; das Repository selbst steht unter Apache-2.0 (siehe NOTICE). */
const LIZENZ = `MIT License

Copyright (c) 2026 DonMischo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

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
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span>Offline-Fassung aus TT - Teaching Tools — läuft ohne Internet und ohne Anmeldung. Nichts wird gespeichert oder verschickt.</span>
          <a className="underline hover:text-fg" href="https://ko-fi.com/DonMischo" target="_blank" rel="noreferrer">☕ Auf Ko-fi unterstützen</a>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer hover:text-fg">MIT-Lizenz © 2026 DonMischo</summary>
          <pre className="mt-2 whitespace-pre-wrap font-mono">{LIZENZ}</pre>
          <p className="mt-2">
            Enthaltene Bibliotheken behalten ihre eigene Lizenz: React, three.js und Next.js (MIT), @swc/helpers (Apache-2.0).
            Ihre Lizenztexte stehen am Ende des Quelltexts dieser Datei.
          </p>
        </details>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
