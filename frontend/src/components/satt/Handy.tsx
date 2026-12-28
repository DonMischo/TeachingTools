"use client";
/** Das Handy: die eigene Art als kleiner Druck, drei Möglichkeiten. Wer einen frisst, steht hier nie. */
import { useEffect, useState } from "react";
import { KLEIN, maleEigenes } from "@/lib/satt/szene";
import { ART, ARTEN, gross, type Art, type Ich, type SattLive, type Wesen } from "@/lib/satt/live";
import { Druck } from "./Druck";
import { FARBE, SCHRIFT } from "./stil";

const WAHL: Record<1 | 2 | 3, [string, string][]> = {
  1: [["Wachsen", "am schnellsten, aber leicht zu fressen"], ["Wehren", "Dornen und bittere Blätter, dafür langsamer"], ["Wurzeln", "Vorrat im Boden, da kommt niemand ran"]],
  2: [["Verstecken", "kaum zu sehen, kaum etwas zu fressen"], ["Knabbern", "von beidem etwas"], ["Vollfressen", "viel Nahrung, aber gut zu sehen"]],
  3: [["Ruhen", "spart Kraft"], ["Jagen", "ein paar Mal"], ["Viel jagen", "viel Beute, kostet Kraft"]],
};
const PILZ: [string, string][] = [["Für das Gras", "deine Nährstoffe gehen ans Gras"], ["Für die Brombeere", "sie wächst dann schneller"], ["Für die Buche", "sie wächst dann schneller"]];

export function useWach(an: boolean) {
  useEffect(() => {
    if (!an || !("wakeLock" in navigator)) return;
    let sperre: WakeLockSentinel | null = null, aus = false;
    const holen = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(s => { if (aus) void s.release(); else sperre = s; }).catch(() => {});
    };
    holen();
    document.addEventListener("visibilitychange", holen);
    return () => { aus = true; document.removeEventListener("visibilitychange", holen); void sperre?.release(); };
  }, [an]);
}

const menge = (w: number) => (w <= 0 ? "nichts mehr da" : w < 35 ? "kaum noch da" : w < 75 ? "wenig" : w < 130 ? "genug" : "reichlich");

function Nahrung({ ich }: { ich: Wesen }) {
  if (!ich.nahrung.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-3 text-sm" aria-label="Deine Nahrung">
      {ich.nahrung.map(n => (
        <li key={n.art} className="flex flex-col gap-1">
          <span className="flex justify-between gap-2"><b>{ART[n.art].name}</b><span>{menge(n.wert)}</span></span>
          <span className="st-uhr block" aria-hidden="true"><span className="block h-full" style={{ width: `${Math.min(100, n.wert / 2)}%`, background: FARBE[ART[n.art].stufe] }} /></span>
        </li>
      ))}
    </ul>
  );
}

/** Was im letzten Jahr geschah, in einem Satz. */
export function nachricht(i: Wesen): string {
  if (i.art === "pilz") return i.war && i.war !== "pilz" ? `Dein Bestand (${ART[i.war].name}) hat das Jahr nicht überlebt. Du bist jetzt ein Pilz und zersetzt, was gestorben ist.` : "Du zersetzt, was gestorben ist. Findet eine Art genug Nahrung, kehrst du zurück.";
  if (i.war === "pilz") return `Du bist zurück, als ${ART[i.art].name}.`;
  const weg = Math.round(i.geholt * 100), teile: string[] = [];
  if (weg >= 5) teile.push(ART[i.art].stufe === 1 ? `${weg} % von dir wurden gefressen.` : `Etwas hat ${weg} % von deinem Bestand geholt.`);
  if (i.nahrung.length && i.satt < 0.35) teile.push("Die Nahrung war knapp.");
  return teile.join(" ") || "Ein ruhiges Jahr.";
}

function Verlauf({ i }: { i: Wesen }) {
  const v = [["", 100] as const, ...(i.verlauf ?? [])], max = Math.max(150, ...v.map(x => x[1])), B = 320, H = 110;
  const p = v.map((x, k) => [10 + (k * (B - 20)) / Math.max(1, v.length - 1), H - 8 - (x[1] / max) * (H - 20)]);
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="w-full max-w-md" role="img" aria-label={`Dein Bestand über ${v.length - 1} Jahre, höchstens ${Math.max(...v.map(x => x[1]))}`}>
      <line x1="10" x2={B - 10} y1={H - 8} y2={H - 8} stroke="currentColor" opacity=".35" />
      <polyline points={p.map(q => q.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function Handy({ ich: n, live }: { ich: Ich; live: SattLive }) {
  const [klein, setKlein] = useState(false);
  const laeuft = n.phase === "wahl" || n.phase === "druck" || n.phase === "wette", i = n.ich;
  useWach(laeuft);
  const rahmen = `st-papier flex flex-col ${klein || !laeuft ? "rounded-2xl overflow-hidden" : "st-voll"}`;

  if (n.phase === "lobby" || !i) {
    return (
      <section className={`${rahmen} p-6 gap-3`}>
        <h2 className="st-holz st-druck text-5xl">SATT</h2>
        <p className="text-lg font-bold">{n.phase === "lobby" ? "Gleich bist du ein Teil des Waldes. Du musst fressen, um zu leben." : "Diese Runde läuft schon. Du kommst gleich dazu."}</p>
        <p className="st-leise text-sm">{n.spieler === 1 ? "Eine Person ist da." : `${n.spieler} Leute sind da.`}</p>
      </section>
    );
  }

  const pilz = i.art === "pilz", stufe = i.art === "pilz" ? 2 : ART[i.art].stufe, tinte = { "--f": FARBE[stufe] } as React.CSSProperties, name = i.art === "pilz" ? "Pilz" : ART[i.art].name;
  const druck = <Druck mass={KLEIN} grob={0.85} schluessel={`${i.art}-${Math.min(9, Math.round(i.wert / 34))}`} walze name={pilz ? "Druck: Pilze" : `Druck: ${name}, Bestand ${i.wert}`} male={(g, t) => maleEigenes(g, i.art, i.wert, t)} />;

  if (n.phase === "ende") {
    const war = [...new Set((i.verlauf ?? []).map(v => v[0]))].filter((a): a is Art => a !== "pilz"), hoch = Math.max(100, ...(i.verlauf ?? []).map(v => v[1]));
    return (
      <section className={`${rahmen} max-w-xl`}>
        {druck}
        <div className="p-5 flex flex-col gap-3">
          <h2 className="st-holz text-3xl">Dein Leben im Wald</h2>
          <Verlauf i={i} />
          <p>Du warst {war.map(a => ART[a].name).join(", dann ")}. Dein höchster Bestand war {hoch}, am Ende {pilz ? "warst du ein Pilz" : `waren es ${i.wert}`}.</p>
          {i.wette && i.antwort && <p className="font-bold">{i.wette === i.antwort ? "✔ Richtig getippt" : "✘ Falsch getippt"}: Am stärksten traf es {ART[i.antwort].wen}{i.wette === i.antwort ? "." : ` (dein Tipp: ${ART[i.wette].name}).`}</p>}
          <p className="st-leise text-sm">Schau nach vorn: Dort seht ihr, wer wen gefressen hat.</p>
        </div>
      </section>
    );
  }

  const pfeil = i.wert > i.vorher ? "▲" : i.wert < i.vorher ? "▼" : "＝", wahlen = pilz ? PILZ : WAHL[stufe];
  return (
    <section className={rahmen} style={tinte} aria-label="Dein Bestand">
      <div className="flex items-center justify-between gap-2 px-4 py-2 text-sm font-bold">
        <span>Jahr {Math.min(n.jahre, n.phase === "wahl" ? n.jahr + 1 : n.jahr)} von {n.jahre}</span>
        <span className="tabular-nums">{n.pause ? "Pause" : n.phase === "druck" ? "wird gedruckt" : `noch ${n.rest} s`}</span>
        <button type="button" className="underline" onClick={() => setKlein(!klein)}>{klein ? "Vollbild" : "Verkleinern"}</button>
      </div>
      {!live.verbunden && <p className="px-4 text-sm font-bold" role="status">Die Verbindung ist weg. Ich versuche es noch einmal …</p>}
      <div className="flex-1 flex flex-col landscape:md:flex-row w-full max-w-5xl mx-auto">
        {n.phase !== "wette" && <div className="landscape:md:w-1/2 max-w-xl w-full mx-auto">{druck}</div>}
        <div className="flex-1 flex flex-col gap-3 px-4 py-2">
          <div className="flex items-end justify-between gap-3" style={{ color: SCHRIFT[stufe] }}>
            <h2 className="st-holz text-4xl">{name}</h2>
            {!pilz && <p key={`${n.jahr}`} className="st-holz st-stempel text-4xl tabular-nums" aria-label={`Bestand ${i.wert}, vorher ${i.vorher}`}><span className="text-xl align-middle" aria-hidden="true">{n.jahr > 0 && pfeil}</span> {i.wert}</p>}
          </div>
          <p className="text-sm min-h-10" role="status">{n.jahr === 0 ? "100 ist dein Bestand am Anfang. Was machst du in diesem Jahr?" : nachricht(i)}{i.wurzel > 0 && ` Im Boden: ${i.wurzel}.`}</p>
          {n.phase === "wette" ? (
            <Wette n={n} i={i} live={live} />
          ) : <>
            <Nahrung ich={i} />
            <div className="flex flex-col gap-2" role="group" aria-label="Deine Wahl">
              {wahlen.map(([t, u], k) => (
                <button key={t} type="button" className="st-block" disabled={n.phase !== "wahl" || n.pause} aria-pressed={i.wahl === k} onClick={() => live.sende("wahl", { wahl: k })}>
                  <span className="block text-lg leading-tight">{t}</span><span className="block text-xs font-semibold opacity-80">{u}</span>
                </button>
              ))}
            </div>
            {i.nahrung.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Welche Nahrung zuerst?">
                <span className="font-bold">Zuerst:</span>
                {["egal", ...i.nahrung.map(x => ART[x.art].name)].map((t, k) => (
                  <button key={t} type="button" className="st-block !py-1 !px-3 !border-2" disabled={n.phase !== "wahl" || n.pause} aria-pressed={i.lieber === k} onClick={() => live.sende("lieber", { lieber: k })}>{t}</button>
                ))}
              </div>
            )}
            <p className="st-leise text-xs pb-3">{n.phase === "druck" ? "Schau nach vorn!" : i.wahl === null ? "Wählst du nichts, lebst du dieses Jahr auf Sparflamme." : "Gewählt. Du kannst es noch ändern."}</p>
          </>}
        </div>
      </div>
    </section>
  );
}

function Wette({ n, i, live }: { n: Ich; i: Wesen; live: SattLive }) {
  return (
    <div className="flex flex-col gap-3 pb-3">
      <p className="text-lg font-bold">{n.raus ? n.raus === "gras" ? "Das Gras ist weg." : `${gross(ART[n.raus].mehr)} sind weg.` : "Es regnet nicht mehr."} Welche Art trifft es am stärksten?</p>
      <div className="grid grid-cols-2 gap-2">
        {ARTEN.filter(a => a !== n.raus).map(a => (
          <button key={a} type="button" className="st-block" style={{ "--f": FARBE[ART[a].stufe] } as React.CSSProperties} disabled={n.pause} aria-pressed={i.wette === a} onClick={() => live.sende("wette", { art: a })}>{ART[a].name}</button>
        ))}
      </div>
    </div>
  );
}
