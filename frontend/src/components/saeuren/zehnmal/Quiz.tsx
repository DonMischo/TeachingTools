"use client";
/** Kurze Rechenfrage: Wievielmal mehr H⁺ steckt in der saureren Lösung? */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { neueSaat } from "@/lib/saeuren/probe";
import { frage, hinweis, lies } from "./rechnen";

export function Quiz() {
  const melden = useSimMelden();
  const [f, setF] = useState(() => frage(neueSaat()));
  const [eingabe, setEingabe] = useState("");
  const [geprueft, setGeprueft] = useState<{ ok: boolean; hinweis: string } | null>(null);
  const tipp = geprueft && !geprueft.ok ? geprueft.hinweis : null;

  const pruefe = () => {
    const n = lies(eingabe), ok = n === 10 ** (f.b - f.a);
    setGeprueft({ ok, hinweis: hinweis(n, f) });
    if (n !== null) melden.geloest("zehn", ok, `pH ${f.a} gegen pH ${f.b}: ${eingabe.trim()}-mal`);
  };
  const neu = () => {
    let n = frage(neueSaat());
    while (n.a === f.a && n.b === f.b) n = frage(neueSaat());
    setF(n); setEingabe(""); setGeprueft(null);
  };

  return (
    <section aria-labelledby="quiz-titel" className="card flex flex-col gap-3 p-3 sm:p-4">
      <h2 id="quiz-titel" className="text-lg font-bold text-fg">Wievielmal mehr?</h2>
      <p className="text-sm text-fg">Eine Lösung hat pH {f.a}, eine andere pH {f.b}. Wievielmal mehr H⁺ sind in der ersten?</p>
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); if (eingabe.trim()) pruefe(); }}>
        <input className="input max-w-40" value={eingabe} aria-label="Wievielmal mehr H⁺" onChange={e => setEingabe(e.target.value)} />
        <button type="submit" className="btn-primary">Prüfen</button>
        <button type="button" className="btn-secondary" onClick={neu}>Neue Frage</button>
      </form>
      {geprueft && <p role="status" className={`text-sm font-bold ${geprueft.ok ? "text-ok" : "text-bad"}`}>{geprueft.ok ? `Richtig: ${(10 ** (f.b - f.a)).toLocaleString("de-DE")}-mal so viele.` : "Noch nicht."}</p>}
      <Tipp text={tipp} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {tipp}</p></Tipp>
    </section>
  );
}
