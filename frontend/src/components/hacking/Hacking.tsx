"use client";
/**
 * Cyberspace – Hacking-Spiele: sechzehn Minispiele nach Vorbildern aus Computerspielen
 * (Cyberpunk 2077, Fallout, Deus Ex, BioShock, Shadowrun, D1ALogue, Uplink, Social Engineering), eigene Regeln,
 * erreichbar über ein isometrisches Neon-Netz aus schwebenden Plattformen und Brücken.
 *
 * `vorgabe` (TaskCrawler-Station): { spiel: "breach" | "terminal" | "knoten" | "rohre" | "ice" | "anruf" | "schloss" | "segmente" | "nadel" | "abgleich" | "datenstrom" | "schaltkreis" | "quickhack" | "serverlauf" | "konsole" | "assembler" }
 */
import { useCallback, useState, type ComponentType, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useStandMelden } from "@/hooks/useSimStand";
import { SEKTOREN, SPIELE, type Sektor, type SpielId } from "@/lib/hacking/spiele";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import Netz from "./Netz";
import { Konsole, type SpielProps } from "./Konsole";
import Breach from "./Breach";
import Terminal from "./Terminal";
import Knoten from "./Knoten";
import Rohre from "./Rohre";
import IceLauf from "./IceLauf";
import Anruf from "./Anruf";
import Schloss from "./Schloss";
import Segmente from "./Segmente";
import Nadel from "./Nadel";
import Abgleich from "./Abgleich";
import Datenstrom from "./Datenstrom";
import Schaltkreis from "./Schaltkreis";
import Quickhack from "./Quickhack";
import Serverlauf from "./Serverlauf";
import Konsolenhack from "./Konsolenhack";
import Assembler from "./Assembler";
import "./hacking.css";

const SPIEL: Record<SpielId, ComponentType<SpielProps>> = {
  breach: Breach, terminal: Terminal, knoten: Knoten, rohre: Rohre, ice: IceLauf, anruf: Anruf, schloss: Schloss, segmente: Segmente,
  nadel: Nadel, abgleich: Abgleich, datenstrom: Datenstrom, schaltkreis: Schaltkreis, quickhack: Quickhack, serverlauf: Serverlauf, konsole: Konsolenhack, assembler: Assembler,
};

export default function Hacking({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const fest = wahl(vorgabe, "spiel", SPIELE.map(s => s.id));
  const [offen, setOffen] = useState<SpielId | null>(fest ?? null);
  const [runde, setRunde] = useState(0);
  const [sektor, setSektor] = useState<Sektor>(1);
  const spiel = SPIELE.find(s => s.id === offen);
  const { stand, melden } = useStandMelden("hacking", spiel ? `${spiel.icon} ${spiel.titel}` : "🌐 Im Netz");
  const ende = useCallback((punkte: number, text: string) => {
    if (spiel) melden.gespielt(spiel.id, punkte, `${spiel.icon} ${spiel.titel}: ${text}`);
  }, [spiel, melden]);
  const Aktiv = offen ? SPIEL[offen] : null;
  const zurueck = () => { if (!fest) setOffen(null); };

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🕶️ Cyberspace – Hacking-Spiele" action={action}>
        Sechzehn Minispiele in zwei Sektoren nach Vorbildern aus Computerspielen – Codes verketten, Passwörter erraten, Netze erobern, Nadeln stoppen, Quickhacks zünden, Programme schreiben und sogar per Telefon »hacken«. Wähle eine Plattform im Netz.
      </SimKopf>

      {spiel && Aktiv ? (
        <Konsole spiel={spiel} onZurueck={zurueck}>
          <Aktiv key={runde} farbe={spiel.farbe} onEnde={ende} onNochmal={() => setRunde(r => r + 1)} onZurueck={zurueck} />
        </Konsole>
      ) : (
        <>
          <div className="flex gap-2 flex-wrap" role="tablist" aria-label="Sektor des Netzes">
            {SEKTOREN.map(k => (
              <button key={k.id} role="tab" aria-selected={sektor === k.id} className={`btn-secondary ${sektor === k.id ? "font-bold ring-2 ring-primary" : ""}`} onClick={() => setSektor(k.id)}>{k.name}</button>
            ))}
          </div>
          <div className="hx-welt">
            <Netz sektor={sektor} stand={stand} onOpen={id => { setOffen(id); setRunde(r => r + 1); }} />
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 list-none p-0" aria-label="Alle Spiele">
            {SPIELE.map(s => {
              const st = stand.spiele[s.id];
              return (
                <li key={s.id}>
                  <button onClick={() => { setOffen(s.id); setRunde(r => r + 1); }} className="card w-full text-left p-3 flex flex-col gap-1 hover:bg-surface-hover transition-colors" style={{ borderLeft: `4px solid ${s.farbe}` }}>
                    <span className="font-bold">{s.icon} {s.titel}</span>
                    <span className="text-xs text-muted">{s.kurz} · Vorbild: {s.vorbild}</span>
                    {st && <span className="text-xs font-bold">★ Bestwert {st.best} · {st.runden}× gespielt</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
