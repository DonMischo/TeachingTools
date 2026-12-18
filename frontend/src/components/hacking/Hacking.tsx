"use client";
/**
 * Cyberspace – Hacking-Spiele: achtundzwanzig Minispiele nach Vorbildern aus Computerspielen, eigene Regeln.
 * Ein Daten-Käfer fährt über ein Mainboard (Leiterbahnen und Busse) zu den Bauteilen; jedes Bauteil ist ein
 * Raum, in dem die Spiele dieses Bereichs stehen.
 *
 * `vorgabe` (TaskCrawler-Station): { spiel: <SpielId> } öffnet genau dieses Spiel.
 */
import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useStandMelden } from "@/hooks/useSimStand";
import { SPIELE, type SpielId } from "@/lib/hacking/spiele";
import { BAUTEILE, EINGAENGE, SPIEL_BAUTEIL, spieleIn, type BauteilId } from "@/lib/hacking/platine";
import { ERFOLGE, EREIGNIS, lade, markiere, rundeEnde, type Erfolg } from "@/lib/hacking/fortschritt";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import Platine from "./Platine";
import Raum from "./Raum";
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
import Chiffre from "./Chiffre";
import Bits from "./Bits";
import Gatter from "./Gatter";
import Phishing from "./Phishing";
import Login from "./Login";
import Passwort from "./Passwort";
import Digipick from "./Digipick";
import Glyphen from "./Glyphen";
import Frequenz from "./Frequenz";
import Strom from "./Strom";
import Wette from "./Wette";
import Labyrinth from "./Labyrinth";
import "./hacking.css";

const SPIEL: Record<SpielId, ComponentType<SpielProps>> = {
  breach: Breach, terminal: Terminal, knoten: Knoten, rohre: Rohre, ice: IceLauf, anruf: Anruf, schloss: Schloss, segmente: Segmente,
  nadel: Nadel, abgleich: Abgleich, datenstrom: Datenstrom, schaltkreis: Schaltkreis, quickhack: Quickhack, serverlauf: Serverlauf, konsole: Konsolenhack, assembler: Assembler,
  chiffre: Chiffre, bits: Bits, gatter: Gatter, phishing: Phishing, login: Login, passwort: Passwort,
  digipick: Digipick, glyphen: Glyphen, frequenz: Frequenz, strom: Strom, wette: Wette, labyrinth: Labyrinth,
};

export const BAUTEIL_IDS = Object.keys(EINGAENGE) as BauteilId[];

export default function Hacking({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const fest = wahl(vorgabe, "spiel", SPIELE.map(s => s.id));
  const [offen, setOffen] = useState<SpielId | null>(fest ?? null);
  const [raum, setRaum] = useState<BauteilId | null>(null);
  const [runde, setRunde] = useState(0);
  const [letztesSpiel, setLetztesSpiel] = useState<SpielId | null>(null);
  const [letzterRaum, setLetzterRaum] = useState<BauteilId | null>(null);
  const spiel = SPIELE.find(s => s.id === offen);
  const { stand, melden } = useStandMelden("hacking", spiel ? `${spiel.icon} ${spiel.titel}` : raum ? `${BAUTEILE[raum].icon} ${BAUTEILE[raum].kurz}` : "🌐 Im Netz");
  const ende = useCallback((punkte: number, text: string) => {
    if (spiel) { melden.gespielt(spiel.id, punkte, `${spiel.icon} ${spiel.titel}: ${text}`); rundeEnde(spiel.id, punkte); }
  }, [spiel, melden]);
  // Neue Erfolge kurz einblenden; der Zähler stammt aus dem gespeicherten Stand
  const [neu, setNeu] = useState<Erfolg[]>([]);
  const [geholt, setGeholt] = useState<number | null>(null);
  useEffect(() => {
    setGeholt(ERFOLGE.filter(e => e.wert(lade()) >= e.ziel).length);
    let t: ReturnType<typeof setTimeout> | undefined;
    const an = (ev: Event) => {
      setNeu(n => [...n, ...((ev as CustomEvent<Erfolg[]>).detail ?? [])]);
      setGeholt(ERFOLGE.filter(e => e.wert(lade()) >= e.ziel).length);
      clearTimeout(t); t = setTimeout(() => setNeu([]), 6000);
    };
    window.addEventListener(EREIGNIS, an);
    return () => { window.removeEventListener(EREIGNIS, an); clearTimeout(t); };
  }, []);
  const Aktiv = offen ? SPIEL[offen] : null;
  const starte = (id: SpielId) => { setLetztesSpiel(id); setRaum(SPIEL_BAUTEIL[id]); markiere(`raum:${SPIEL_BAUTEIL[id]}`); setOffen(id); setRunde(r => r + 1); };
  const zurueck = () => { if (!fest) setOffen(null); };
  const betrete = (b: BauteilId) => { setLetzterRaum(b); setLetztesSpiel(null); setRaum(b); markiere(`raum:${b}`); };
  const verlasse = () => { if (raum) setLetzterRaum(raum); setRaum(null); };
  // Lexis Rundgänge (src/module/hacking/lexi.json): der offene Raum, bei einem Spiel dessen Raum
  useLexiOrt(raum ?? (offen ? SPIEL_BAUTEIL[offen] : null));

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🕶️ Cyberspace – Hacking-Spiele" action={action}>
        Achtundzwanzig Minispiele nach Vorbildern aus Computerspielen, verteilt über ein Mainboard: Du bist ein Daten-Käfer und fährst über Leiterbahnen und Busse zu den Bauteilen – Prozessor, Arbeitsspeicher, Netzwerkkarte … Jedes Bauteil betrittst du wie einen Raum; drinnen warten seine Spiele: Codes, Passwörter, Geheimschriften, Gatter, Netze und Programme.
      </SimKopf>

      {neu.length > 0 && (
        <div className="hx-box p-3 hx-mono text-sm flex flex-col gap-1" role="status" aria-live="polite">
          {neu.map(e => <div key={e.id} className="hx-glow font-black">🏆 Neuer Erfolg: {e.icon} {e.name} <span className="font-normal opacity-80">– {e.text}</span></div>)}
        </div>
      )}
      {spiel && Aktiv ? (
        <Konsole spiel={spiel} onZurueck={zurueck} zurueckText={fest ? undefined : `← Zurück: ${BAUTEILE[SPIEL_BAUTEIL[spiel.id]].kurz}`}>
          <Aktiv key={runde} farbe={spiel.farbe} onEnde={ende} onNochmal={() => setRunde(r => r + 1)} onZurueck={zurueck} />
        </Konsole>
      ) : (
        <>
          <div className="hx-welt">
            {raum
              ? <Raum bauteil={raum} stand={stand} start={letztesSpiel} onSpiel={starte} onRaus={verlasse} />
              : <Platine stand={stand} start={letzterRaum} onRaum={betrete} />}
          </div>
          {geholt !== null && <p className="hx-mono text-xs opacity-75">🏆 Erfolge {geholt}/{ERFOLGE.length} · Bestwerte und Fortschritt merkt sich der Browser · <a className="underline" href="/erfolge">alle Erfolge</a></p>}
          <div className="flex flex-col gap-4" aria-label="Alle Spiele nach Bauteil">
            {(raum ? [raum] : BAUTEIL_IDS).map(b => (
              <section key={b} className="flex flex-col gap-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <span>{BAUTEILE[b].icon} {BAUTEILE[b].name}</span>
                  {!raum && <button className="text-xs underline text-muted" onClick={() => betrete(b)}>betreten</button>}
                </h3>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 list-none p-0 m-0">
                  {spieleIn(b).map(id => {
                    const s = SPIELE.find(x => x.id === id)!;
                    const st = stand.spiele[s.id];
                    return (
                      <li key={s.id}>
                        <button onClick={() => starte(s.id)} className="card w-full text-left p-3 flex flex-col gap-1 hover:bg-surface-hover transition-colors" style={{ borderLeft: `4px solid ${s.farbe}` }}>
                          <span className="font-bold">{s.icon} {s.titel}</span>
                          <span className="text-xs text-muted">{s.kurz} · Vorbild: {s.vorbild}</span>
                          {st && <span className="text-xs font-bold">★ Bestwert {st.best} · {st.runden}× gespielt</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
