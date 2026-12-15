"use client";
import { useMemo, useState } from "react";
import { ALPHABET, DEUTSCH, eTrick, erzeuge, haeufigkeit, punkteRunde, richtig, schluesselWort, verschiebe, vigenere } from "@/lib/hacking/chiffre";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const MAX_FEHLER = 5;

/** Balken: Häufigkeit im entschlüsselten Text (hell) neben dem Deutschen (Umriss). */
function Balken({ text, spalte, von }: { text: string; spalte: number; von: number }) {
  const h = haeufigkeit(text, spalte, von);
  const max = Math.max(18, ...Object.values(h));
  return (
    <svg viewBox="0 0 520 130" className="w-full max-w-xl" role="img" aria-label="Buchstabenhäufigkeit: hell der entschlüsselte Text, Umriss das Deutsche">
      {[...ALPHABET].map((c, i) => {
        const x = 6 + i * 19.6, hi = (h[c] / max) * 100, hd = (DEUTSCH[c] / max) * 100;
        return (
          <g key={c}>
            <rect x={x} y={108 - hi} width={13} height={hi} fill="var(--hx)" opacity={0.85} />
            <rect x={x - 1} y={108 - hd} width={15} height={hd} fill="none" stroke="#fff" strokeOpacity={0.55} strokeDasharray="3 2" />
            <text x={x + 6.5} y={124} textAnchor="middle" fontSize={11} fill={c === "E" ? "#fff" : "#9adcd6"} fontWeight={c === "E" ? 800 : 400}>{c}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Chiffre({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const runden = useMemo(() => erzeuge(zufall(neuerSeed())), []);
  const [stufe, setStufe] = useState(0);
  const runde = runden[stufe];
  const n = runde.schluessel.length;
  const [k, setK] = useState<number[]>(() => Array(n).fill(0));
  const [spalte, setSpalte] = useState(0);
  const [fehler, setFehler] = useState(0);
  const [tipps, setTipps] = useState(0);
  const [tippsGesamt, setTippsGesamt] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [meldung, setMeldung] = useState("");
  const { erg, melde } = useEnde(onEnde);

  const klar = runde.art === "caesar" ? verschiebe(runde.geheim, -k[0]) : vigenere(runde.geheim, k, -1);
  const dreh = (i: number, d: number) => setK(a => a.map((x, j) => (j === i ? (x + d + 26) % 26 : x)));
  const tipp = () => { setK(a => a.map((x, j) => (j === spalte ? eTrick(runde.geheim, spalte, n) : x))); setTipps(t => t + 1); setTippsGesamt(t => t + 1); };

  const pruefen = () => {
    if (erg) return;
    if (richtig(runde, k)) {
      const p = punkte + punkteRunde(stufe, fehler, tipps);
      setPunkte(p);
      if (runde.art === "vigenere") markiere("chiffre-vigenere");
      if (stufe === runden.length - 1) {
        if (tippsGesamt === 0) markiere("chiffre-ohne-tipp");
        melde(true, p, `Alle drei Nachrichten entschlüsselt. Der Vigenère-Schlüssel war »${schluesselWort(runde.schluessel)}«.`);
        return;
      }
      const s = stufe + 1;
      setStufe(s); setK(Array(runden[s].schluessel.length).fill(0)); setSpalte(0); setFehler(0); setTipps(0);
      setMeldung(`✔ Geknackt! Schlüssel ${runde.art === "caesar" ? `Verschiebung ${runde.schluessel[0]}` : schluesselWort(runde.schluessel)}.`);
      return;
    }
    const f = fehler + 1;
    setFehler(f);
    setMeldung("✖ Das ist noch kein Klartext.");
    if (f >= MAX_FEHLER) melde(false, 0, `Zu viele Fehlversuche. Der Klartext war: ${runde.klar}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap">
        <span>NACHRICHT {stufe + 1}/3 · {runde.art === "caesar" ? "CAESAR" : "VIGENÈRE (3 BUCHSTABEN)"}</span>
        <span>FEHLVERSUCHE {fehler}/{MAX_FEHLER}</span><span>PUNKTE {punkte}</span>
      </div>
      <div className="hx-box p-3 flex flex-col gap-2">
        <div className="hx-mono text-xs opacity-70">GEHEIMTEXT</div>
        <p className="hx-mono text-base break-words">{runde.geheim}</p>
        <div className="hx-mono text-xs opacity-70 mt-1">DEIN KLARTEXT</div>
        <p className="hx-mono text-lg font-bold hx-glow break-words">{klar}</p>
      </div>
      <div className="flex flex-wrap gap-3 items-center">
        {k.map((x, i) => (
          <div key={i} className={`hx-box p-2 flex items-center gap-2 ${n > 1 && spalte === i ? "hx-feld rand" : ""}`} onClick={() => setSpalte(i)}>
            {n > 1 && <span className="hx-mono text-xs opacity-70">Buchstabe {i + 1}</span>}
            <button className="hx-btn px-3" onClick={() => dreh(i, -1)} aria-label="Verschiebung kleiner" disabled={!!erg}>−</button>
            <span className="hx-mono font-black w-24 text-center">{x} · {ALPHABET[x]}</span>
            <button className="hx-btn px-3" onClick={() => dreh(i, 1)} aria-label="Verschiebung größer" disabled={!!erg}>+</button>
          </div>
        ))}
        <button className="hx-btn" onClick={tipp} disabled={!!erg}>💡 E-Trick{n > 1 ? ` für Buchstabe ${spalte + 1}` : ""} (−25)</button>
        <button className="hx-btn" onClick={pruefen} disabled={!!erg}>✔ Prüfen</button>
      </div>
      {meldung && <p className="hx-mono text-sm" role="status">{meldung}</p>}
      <div className="hx-box p-3 flex flex-col gap-1">
        <div className="hx-mono text-xs opacity-70">HÄUFIGKEIT {n > 1 ? `(nur jeder 3. Buchstabe ab Nr. ${spalte + 1} – den verschiebt Schlüsselbuchstabe ${spalte + 1})` : "IM ENTSCHLÜSSELTEN TEXT"} · gestrichelt: Deutsch</div>
        <Balken text={klar} spalte={n > 1 ? spalte : 0} von={n} />
        <p className="text-xs opacity-80">{n > 1
          ? "Vigenère verschiebt jeden Buchstaben anders, aber immer im Takt von drei. Nimmt man nur jeden dritten Buchstaben, ist es wieder ein einfacher Caesar – und dort hilft das E. Wähle oben einen Schlüsselbuchstaben und drehe, bis seine Balken zum Deutschen passen."
          : "Passen die hellen Balken zu den gestrichelten, ist die Verschiebung richtig. Der höchste Balken gehört fast immer zum E."}</p>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Caesar hat nur 25 mögliche Schlüssel – das probiert ein Rechner in Mikrosekunden. Vigenère galt 300 Jahre als unknackbar, bis man das Muster der Schlüssellänge entdeckte. Heutige Verfahren wie AES verstecken solche Muster vollständig.</p>} />}
    </div>
  );
}
