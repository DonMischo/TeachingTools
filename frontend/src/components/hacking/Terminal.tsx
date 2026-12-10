"use client";
import { useMemo, useState } from "react";
import { erzeuge, gleichstand, zeilen } from "@/lib/hacking/terminal";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { markiere } from "@/lib/hacking/fortschritt";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const STUFEN = [5, 6, 7] as const;

export default function Terminal({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [links, setLinks] = useState(4);
  const [log, setLog] = useState<string[]>([]);
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const r = useMemo(() => erzeuge(zufall(seed + stufe), STUFEN[stufe]), [seed, stufe]);
  const [klammern, setKlammern] = useState(true);
  const [benutzt, setBenutzt] = useState<number[]>([]);
  const [entfernt, setEntfernt] = useState<string[]>([]);
  const stuecke = useMemo(() => zeilen(zufall(seed * 3 + stufe), r.woerter, 14, 24, klammern ? 3 : 0), [seed, stufe, r, klammern]);
  const versucht = new Set(log.filter(l => /^> [A-Z]+ \d/.test(l)).map(l => l.split(" ")[1]));

  const klammer = (id: number, art: "dud" | "reset", text: string) => {
    if (erg || benutzt.includes(id)) return;
    setBenutzt(b => [...b, id]);
    markiere("klammer");
    const kandidaten = r.woerter.filter(w => w !== r.passwort && !entfernt.includes(w) && !versucht.has(w));
    const paar = `${text[0]}…${text[text.length - 1]}`;
    if (art === "dud" && kandidaten.length) {
      const w = kandidaten[Math.floor(Math.random() * kandidaten.length)];
      setEntfernt(e => [...e, w]);
      setLog(l => [...l, `> Klammerpaar ${paar}: ${w} ist falsch und wurde entfernt.`]);
    } else if (art === "dud") {
      setLinks(4); setLog(l => [...l, `> Klammerpaar ${paar}: kein falsches Wort mehr übrig – stattdessen sind die Versuche wieder voll.`]);
    } else { setLinks(4); setLog(l => [...l, `> Klammerpaar ${paar}: die Versuche sind wieder voll.`]); }
  };
  const rate = (w: string) => {
    if (erg || versucht.has(w) || entfernt.includes(w)) return;
    const t = gleichstand(w, r.passwort);
    if (t === r.laenge) {
      const neu = punkte + 100 + links * 80;
      if (stufe === STUFEN.length - 1) { setPunkte(neu); melde(true, neu, `Alle drei Terminals geknackt – das letzte Passwort war ${r.passwort}.`); return; }
      setPunkte(neu); setStufe(s => s + 1); setLinks(4); setLog([]); setBenutzt([]); setEntfernt([]);
      return;
    }
    setLog(l => [...l, `> ${w} ${t}/${r.laenge}`]);
    if (links - 1 <= 0) melde(false, 0, `Terminal gesperrt. Das Passwort war ${r.passwort}.`);
    setLinks(x => x - 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>TERMINAL {stufe + 1}/{STUFEN.length}</span><span>VERSUCHE: {"▮".repeat(Math.max(0, links))}{"▯".repeat(Math.max(0, 4 - links))}</span><span>PUNKTE: {punkte}</span></div>
      <details className="hx-box p-3 text-sm" open>
        <summary className="hx-mono font-black cursor-pointer">❓ SO GEHT'S</summary>
        <div className="flex flex-col gap-3 mt-3 max-w-3xl leading-relaxed">
          <p><b>Ziel:</b> Zwischen dem Datenmüll steckt ein Passwort. Alle Wörter im Müll sind gleich lang, aber nur <b>eins</b> ist das richtige. Du hast <b>4 Versuche</b> – ein falsches Wort kostet einen.</p>
          <div>
            <p><b>Der Treffer-Hinweis:</b> Nach jedem falschen Wort steht dort z. B. <span className="hx-mono">3/5</span>. Das heißt: An <b>3 von 5 Stellen</b> steht derselbe Buchstabe wie im Passwort. Beispiel – das Passwort sei <span className="hx-mono">CRACK</span>:</p>
            <div className="hx-mono text-xs flex flex-col gap-1 mt-2">
              <div className="flex gap-3 items-center flex-wrap"><span className="w-16">TRACE</span>{[["T", 0], ["R", 1], ["A", 1], ["C", 1], ["E", 0]].map(([b, t], k) => <span key={k} className={`hx-feld w-7 h-7 ${t ? "an" : ""}`}>{b}</span>)}<span>→ 3/5 (R, A, C stimmen an derselben Stelle)</span></div>
              <div className="flex gap-3 items-center flex-wrap"><span className="w-16">SHELL</span>{["S", "H", "E", "L", "L"].map((b, k) => <span key={k} className="hx-feld w-7 h-7">{b}</span>)}<span>→ 0/5 (kein Buchstabe passt)</span></div>
            </div>
            <p className="mt-2">So schließt du Wörter aus: Hat ein Tipp 0/5, kann kein Wort mit denselben Buchstaben an denselben Stellen das Passwort sein. Wähle als Nächstes ein Wort, das zu den bisherigen Treffern passt.</p>
          </div>
          <div>
            <p><b>Die Klammer-Tricks 🟡:</b> Im Datenmüll stehen einzelne <b>gelb</b> markierte Klammerpaare, z. B. <span className="hx-mono" style={{ color: "#ffd166" }}>(x#a)</span> – eine Klammer auf und die passende Klammer zu, <b>auf derselben Zeile</b>, mit Müll dazwischen. Ein Klick auf das ganze gelbe Stück löst einen Trick aus – welchen, siehst du erst danach im Protokoll:</p>
            <ul className="list-disc pl-5">
              <li><b>Falsches Wort entfernt:</b> Ein Wort, das nicht das Passwort ist, verschwindet (es wird zu Punkten). Weniger Wörter = leichter zu raten.</li>
              <li><b>Versuche aufgefüllt:</b> Du hast wieder alle 4 Versuche.</li>
            </ul>
            <p>Jedes Paar wirkt nur <b>einmal</b>. Es lohnt sich also, alle gelben Paare anzuklicken, <i>bevor</i> du ein Wort rätst.</p>
          </div>
        </div>
      </details>
      <label className="hx-mono text-xs flex gap-2 items-center self-start cursor-pointer">
        <input type="checkbox" checked={klammern} disabled={!!erg || log.length > 0} onChange={e => setKlammern(e.target.checked)} /> Klammer-Tricks einschalten (wie in Fallout 3/4): gelbe Klammerpaare ( ) [ ] {"{ }"} &lt; &gt; im Müll anklicken
      </label>
      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <div className="hx-box p-3 hx-mono text-sm leading-7 overflow-x-auto" role="group" aria-label="Terminal mit Wörtern">
          {stuecke.map((z, i) => (
            <div key={i} className="whitespace-pre">
              <span className="opacity-40">0x{(0xf4a0 + i * 24).toString(16).toUpperCase()} </span>
              {z.map((s, k) => s.wort
                ? entfernt.includes(s.wort)
                  ? <span key={k} className="opacity-40">{".".repeat(s.text.length)}</span>
                  : <button key={k} onClick={() => rate(s.wort!)} disabled={!!erg || versucht.has(s.wort)}
                      className="hx-glow font-black px-0.5 rounded hover:bg-[color:var(--hx-dim)] disabled:opacity-35 disabled:line-through">{s.text}</button>
                : s.klammer
                  ? <button key={k} onClick={() => klammer(s.klammer!.id, s.klammer!.art, s.text)} disabled={!!erg || benutzt.includes(s.klammer.id)} aria-label={`Klammerpaar ${s.text}: Trick auslösen`} title="Klammerpaar: Klick löst einen Trick aus (falsches Wort entfernen oder Versuche auffüllen)"
                      className="font-black rounded hover:bg-[color:var(--hx-dim)] disabled:opacity-30 px-0.5" style={{ color: "#ffd166", background: benutzt.includes(s.klammer.id) ? undefined : "rgba(255,209,102,.14)", outline: benutzt.includes(s.klammer.id) ? undefined : "1px dashed #ffd166" }}>{benutzt.includes(s.klammer.id) ? ".".repeat(s.text.length) : s.text}</button>
                  : <span key={k} className="opacity-55">{s.text}</span>)}
            </div>
          ))}
        </div>
        <div className="hx-box p-3 hx-mono text-sm flex flex-col gap-1 min-h-40">
          <div className="opacity-70 text-xs mb-1">PROTOKOLL</div>
          {log.length === 0 && <div className="opacity-50">Wähle ein Wort.</div>}
          {log.map((l, i) => <div key={i}>{l}</div>)}
          <p className="text-xs opacity-60 mt-auto pt-3">Zahl = Stellen, an denen das Wort mit dem Passwort übereinstimmt.</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
