"use client";
import { useMemo, useState } from "react";
import { BUDGET, dauer, hash, knackt, leck, lesbar, NOETIG, punkte, schaetze, TEMPO, ZEICHENSAETZE, type Angriff } from "@/lib/hacking/passwort";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const ART: Record<string, string> = {
  liste: "steht in jeder Liste der häufigsten Passwörter",
  wortzahl: "ein Wort mit Zahl dahinter – die erste Regel, die jedes Programm probiert",
  leet: "Buchstaben durch Zahlen ersetzt (a→4, o→0) – kennen die Regeln längst",
  kurz: "zufällig, aber nur 6 Zeichen – Durchprobieren dauert Sekunden",
  mittel: "8 zufällige Zeichen mit Groß, klein und Ziffern – schaffbar, aber teuer",
  stark: "14 zufällige Zeichen mit Sonderzeichen – Durchprobieren dauert länger, als es Menschen gibt",
  satz: "ein langer Satz aus fünf Wörtern – leicht zu merken, praktisch nicht zu knacken",
};

function Waage() {
  const [t, setT] = useState("");
  const s = schaetze(t);
  return (
    <div className="hx-box p-3 flex flex-col gap-2">
      <div className="hx-mono text-xs opacity-70">PASSWORT-WAAGE – tippe ein Beispiel (bitte kein echtes Passwort!)</div>
      <input className="hx-feld px-2 py-1.5 text-left font-normal" style={{ display: "block" }} value={t} onChange={e => setT(e.target.value)} autoComplete="off" spellCheck={false} aria-label="Beispielpasswort" />
      {t && <p className="text-sm">Durchprobieren bräuchte <b className="hx-glow">{lesbar(s.sekunden)}</b> – {s.grund}.</p>}
    </div>
  );
}

export default function Passwort({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const konten = useMemo(() => leck(zufall(neuerSeed())), []);
  const [rest, setRest] = useState(BUDGET);
  const [geknackt, setGeknackt] = useState<Record<string, string>>({});
  const [log, setLog] = useState<string[]>([]);
  const [satz, setSatz] = useState("klein");
  const [laenge, setLaenge] = useState(6);
  const { erg, melde } = useEnde(onEnde);
  const anzahl = Object.keys(geknackt).length;

  const lauf = (a: Angriff, name: string) => {
    const d = dauer(a);
    if (d > rest || erg) return;
    const neu = { ...geknackt };
    const treffer = konten.filter(k => !neu[k.nutzer] && knackt(a, k.pw));
    for (const k of treffer) neu[k.nutzer] = name;
    setGeknackt(neu);
    setRest(r => r - d);
    setLog(l => [`${name}: ${lesbar(d)} → ${treffer.length ? treffer.map(k => k.nutzer).join(", ") : "nichts"}`, ...l]);
  };
  const ende = () => {
    const ok = anzahl >= NOETIG;
    if (ok && rest > BUDGET / 2) markiere("passwort-sparsam");
    if (anzahl >= 5) markiere("passwort-fuenf");
    melde(ok, punkte(anzahl, rest), `${anzahl} von ${konten.length} Passwörtern geknackt, ${lesbar(rest)} Rechenzeit übrig.`);
  };
  const brute: Angriff = { art: "brute", satz, laenge };
  const bd = dauer(brute);
  const satzName = ZEICHENSAETZE.find(s => s.id === satz)!.name;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs opacity-75">Alles erfunden: Die Konten gibt es nicht, und gerechnet wird nur, wie lange ein echter Angriff dauern würde (Tempo: {TEMPO.toLocaleString("de-DE")} Versuche pro Sekunde, eine Grafikkarte).</p>
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>RECHENZEIT {lesbar(rest)}</span><span>GEKNACKT {anzahl}/{konten.length} (nötig {NOETIG})</span></div>
      <div className="hx-zeit"><i style={{ width: `${(rest / BUDGET) * 100}%` }} /></div>
      <table className="hx-mono text-xs sm:text-sm w-full" aria-label="Das Leck">
        <thead><tr className="opacity-70 text-left"><th className="p-1">Nutzer</th><th className="p-1">Hash (Fingerabdruck)</th><th className="p-1">Passwort</th></tr></thead>
        <tbody>
          {konten.map(k => (
            <tr key={k.nutzer} className={geknackt[k.nutzer] ? "hx-glow" : ""}>
              <td className="p-1">{k.nutzer}</td>
              <td className="p-1 break-all opacity-80">{hash(k.pw)}</td>
              <td className="p-1">{geknackt[k.nutzer] ? `${k.pw}` : erg ? <span className="opacity-60">{k.pw}</span> : "••••••"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!erg && (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="hx-box p-3 flex flex-col gap-2">
            <div className="hx-mono font-black">📖 Wörterbuch</div>
            <p className="text-xs opacity-80">Probiert die 10 000 häufigsten Passwörter. Dauer: {lesbar(dauer({ art: "woerterbuch" }))}.</p>
            <button className="hx-btn mt-auto" onClick={() => lauf({ art: "woerterbuch" }, "Wörterbuch")} disabled={dauer({ art: "woerterbuch" }) > rest}>Starten</button>
          </div>
          <div className="hx-box p-3 flex flex-col gap-2">
            <div className="hx-mono font-black">🔁 Wörterbuch + Regeln</div>
            <p className="text-xs opacity-80">Jedes Wort auch groß geschrieben, mit Ersetzungen (a→4, e→3, o→0 …) und mit Zahlen oder ! am Ende. Dauer: {lesbar(dauer({ art: "regeln" }))}.</p>
            <button className="hx-btn mt-auto" onClick={() => lauf({ art: "regeln" }, "Regeln")} disabled={dauer({ art: "regeln" }) > rest}>Starten</button>
          </div>
          <div className="hx-box p-3 flex flex-col gap-2">
            <div className="hx-mono font-black">🔨 Durchprobieren</div>
            <label className="text-xs flex flex-col gap-1">Zeichen
              <select className="hx-btn normal-case" value={satz} onChange={e => setSatz(e.target.value)}>{ZEICHENSAETZE.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </label>
            <label className="text-xs flex items-center gap-2">Länge bis
              <input type="range" min={1} max={12} value={laenge} onChange={e => setLaenge(Number(e.target.value))} className="flex-1" />
              <span className="hx-mono w-6">{laenge}</span>
            </label>
            <p className="text-xs opacity-80">Dauer: <b>{lesbar(bd)}</b>{bd > rest ? " – mehr, als du hast" : ""}</p>
            <button className="hx-btn mt-auto" onClick={() => lauf(brute, `Durchprobieren (${satzName}, bis ${laenge})`)} disabled={bd > rest}>Starten</button>
          </div>
        </div>
      )}
      {log.length > 0 && <ul className="hx-box p-2 hx-mono text-xs list-none m-0 flex flex-col gap-0.5 max-h-36 overflow-auto" aria-label="Protokoll">{log.map((l, i) => <li key={i}>› {l}</li>)}</ul>}
      {!erg && <button className="hx-btn self-start" onClick={ende}>{anzahl >= NOETIG ? "✔ Fertig – Ergebnis zeigen" : "Aufgeben"}</button>}
      {erg && (
        <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={
          <div className="flex flex-col gap-3">
            <ul className="text-sm list-none p-0 m-0 flex flex-col gap-1">{konten.map(k => <li key={k.nutzer}>{geknackt[k.nutzer] ? "🔓" : "🔒"} <b className="hx-mono">{k.pw}</b> – {ART[k.art]}.</li>)}</ul>
            <p className="text-sm opacity-85">Jedes zusätzliche Zeichen vervielfacht die Arbeit. Gute Dienste speichern Passwörter außerdem mit langsamen Hashes (bcrypt, Argon2) – dann schafft dieselbe Grafikkarte nur einige Tausend Versuche pro Sekunde statt Milliarden. Am besten: ein langer Satz, für jeden Dienst ein anderer, im Passwort-Manager.</p>
            <Waage />
          </div>
        } />
      )}
    </div>
  );
}
