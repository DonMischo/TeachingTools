"use client";
/** Blatt »Treffer prüfen«: Autor, Datum, Zweck und zweite Quelle untersuchen, dann urteilen. */
import { useState, type ReactNode } from "react";
import { FAELLE, URTEILE, ZWECK_TEXT, alterText, richtigesUrteil, type Fall, type Urteil } from "@/lib/suche/faelle";
import { SEITE, titelVon } from "@/lib/suche/netz";
import { useSimMelden } from "@/hooks/useSimStand";
import { Erledigt, TrefferKarte, useSucheStand, datumDe } from "./bausteine";

const PRUEFUNGEN = [
  { id: "wer", icon: "👤", label: "Wer hat das geschrieben?" },
  { id: "wann", icon: "📅", label: "Wie alt ist die Seite?" },
  { id: "wozu", icon: "🎯", label: "Wozu gibt es die Seite?" },
  { id: "zweite", icon: "🔁", label: "Zweite Quelle suchen" },
] as const;
type PruefId = (typeof PRUEFUNGEN)[number]["id"];

export default function Pruefen() {
  const { erledigt } = useSucheStand();
  const [id, setId] = useState(() => (FAELLE.find(f => !erledigt.includes(`pruefe-${f.id}`)) ?? FAELLE[0]).id);
  const fall = FAELLE.find(f => f.id === id)!;
  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Nicht alles, was die Suche findet, stimmt. Bevor du eine Seite benutzt, prüfst du sie mit vier Fragen: <b>Wer</b> hat es geschrieben, <b>wann</b>,
        <b> wozu</b> – und sagt eine <b>zweite Quelle</b> dasselbe? Danach entscheidest du, ob du der Seite vertraust.
      </p>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Seiten zum Prüfen">
        {FAELLE.map((f, i) => (
          <button key={f.id} role="tab" aria-selected={id === f.id} onClick={() => setId(f.id)} className={`chip ${id === f.id ? "chip-on" : ""}`}>
            Seite {i + 1} <Erledigt an={erledigt.includes(`pruefe-${f.id}`)} />
          </button>
        ))}
      </div>
      <FallAnsicht key={fall.id} fall={fall} weiter={() => setId(FAELLE[(FAELLE.findIndex(f => f.id === fall.id) + 1) % FAELLE.length].id)} />
    </div>
  );
}

function FallAnsicht({ fall, weiter }: { fall: Fall; weiter: () => void }) {
  const melden = useSimMelden();
  const { schaffe } = useSucheStand();
  const seite = SEITE.get(fall.seite)!;
  const [offen, setOffen] = useState<PruefId[]>([]);
  const [urteil, setUrteil] = useState<Urteil | null>(null);
  const richtig = richtigesUrteil(fall);

  const oeffne = (p: PruefId) => {
    if (offen.includes(p)) return;
    setOffen([...offen, p]);
    melden.erkundet(`Geprüft: ${PRUEFUNGEN.find(x => x.id === p)!.label} (${seite.titel})`, "pruefung");
  };
  const entscheide = (u: Urteil) => {
    setUrteil(u);
    const ok = u === richtig;
    melden.geloest(`pruefe-${fall.id}`, ok, `${seite.titel}: ${URTEILE.find(x => x.id === u)!.label}${ok ? "" : " (falsch)"}`);
    if (ok) schaffe(`pruefe-${fall.id}`);
  };

  const antwort: Record<PruefId, ReactNode> = {
    wer: seite.autor ? <>Genannt: <b>{seite.autor}</b> auf <i>{seite.domain}</i>.</> : <>Kein Autor, kein Impressum. Wer steckt hinter <i>{seite.domain}</i>? Das bleibt unklar.</>,
    wann: <>Veröffentlicht am <b>{datumDe(seite.datum)}</b>, das ist {alterText(seite.datum)}.</>,
    wozu: <>{ZWECK_TEXT[seite.zweck]}{seite.anzeige ? " Die Suchmaschine hat sie als Anzeige markiert." : ""}</>,
    zweite: fall.zweite.sagt === "nichts"
      ? <>Du suchst weiter, findest aber keine zweite Seite, die das bestätigt.</>
      : <>{fall.zweite.ids.map(i => <span key={i} className="block">{fall.zweite.sagt === "bestaetigt" ? "✅ Bestätigt" : "⚠️ Widerspricht"}: »{titelVon(i)}« ({SEITE.get(i)!.domain}).</span>)}</>,
  };

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="flex flex-col gap-2">
        <TrefferKarte t={{ seite }} />
        <p className="card p-3 text-sm">Die Seite behauptet: <b>»{fall.behauptung}«</b></p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="font-black">🔍 Untersuche die Seite</h3>
          {PRUEFUNGEN.map(p => (
            <div key={p.id}>
              <button className={offen.includes(p.id) ? "btn-secondary" : "btn-primary"} onClick={() => oeffne(p.id)} aria-expanded={offen.includes(p.id)}>{p.icon} {p.label}</button>
              {offen.includes(p.id) && <p className="text-sm mt-1 pl-1">{antwort[p.id]}</p>}
            </div>
          ))}
        </div>
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="font-black">⚖️ Dein Urteil</h3>
          <div className="flex flex-wrap gap-2">
            {URTEILE.map(u => (
              <button key={u.id} disabled={urteil !== null} onClick={() => entscheide(u.id)}
                className={`chip ${urteil === u.id ? "chip-on" : ""}`}>{u.icon} {u.label}</button>
            ))}
          </div>
          {offen.length < 4 && urteil === null && <p className="text-xs text-muted">Du hast {offen.length} von 4 Prüfungen gemacht. Mit allen vier bist du sicherer.</p>}
          {urteil && (
            <div role="status" className={`text-sm ${urteil === richtig ? "text-ok" : ""}`}>
              <p className="font-black">{urteil === richtig ? "✅ Richtig!" : `✋ Nicht ganz. Besser: ${URTEILE.find(u => u.id === richtig)!.icon} ${URTEILE.find(u => u.id === richtig)!.label}.`}</p>
              <p className="text-fg mt-1">{fall.erklaerung}</p>
              <button className="btn-primary mt-2" onClick={weiter}>Nächste Seite →</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
