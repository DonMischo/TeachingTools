"use client";
/** Blatt »Nervenzelle«: Aufbau der Zelle, Impuls am Axon mit und ohne Hülle und die Synapse als Teilchenmodell. */
import { useRef, useState } from "react";
import { Blatt, Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { Reihenfolge } from "@/components/anatomie/ohr/Reihenfolge";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { mitImpulsen, zeichneBahnen, zeichneZelle, type Glut } from "@/lib/anatomie/nervenzelle/bildZelle";
import { mitSynapse, punktbild, zeichneSynapse } from "@/lib/anatomie/nervenzelle/bildSynapse";
import { FRAGEN } from "@/lib/anatomie/nervenzelle/fragen";
import {
  AXON_IM_MODELL_KM, AXON_M, BALL_CM, dauer, frequenz, lage, LAUF_ANFANG, reize, RINGE, SCHWELLE, SOMA_MM, TEMPO_MIT, TEMPO_OHNE, weiter, type Lauf,
} from "@/lib/anatomie/nervenzelle/impuls";
import { anfang, besetzt, feuert, NOETIG, schicke, schritt, type Art, type Stoff } from "@/lib/anatomie/nervenzelle/synapse";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [["aufbau", "1 Aufbau"], ["erregung", "2 Erregung"], ["synapse", "3 Synapse"]] as const;
type Stufe = (typeof STUFEN)[number][0];

export const TEILE_JE: Record<Stufe, string[]> = {
  aufbau: ["dendritum", "soma-neuri", "nucleus-neuri", "colliculus-axonis", "axon", "stratum-myelini", "schwannocytus",
    "nodus-interruptionis", "bulbus-terminalis", "myofibra"],
  erregung: ["axon", "stratum-myelini", "nodus-interruptionis"],
  synapse: ["bulbus-terminalis", "vesicula-synaptica", "neurotransmitter", "mitochondrion", "transporter-neurotransmitter",
    "fissura-synaptica", "receptor-synapticus", "dendritum", "gliocytus"],
};

const STOFFE = [["keiner", "keiner"], ["ahmt", "ahmt den Botenstoff nach"], ["besetzt", "besetzt die Empfänger"], ["haelt", "hält die Rückgabe auf"]] as const;
const STOFF_TEXT: Record<Stoff, string> = {
  keiner: "Ohne fremden Stoff: Der Botenstoff wirkt kurz und wird zurückgeholt.",
  ahmt: "Ein fremder Stoff (grünes Quadrat) passt in die Empfänger und löst das Signal aus, ganz ohne Impuls. Beispiel: Nikotin.",
  besetzt: "Ein fremder Stoff (gelbes Dreieck) sitzt in den Empfängern und löst nichts aus. Der Botenstoff findet kaum Platz. Beispiel: Curare, ein Pfeilgift.",
  haelt: "Die Pumpen sind verstopft. Der Botenstoff bleibt lange im Spalt, und das Signal dauert länger. Beispiel: Kokain hält so die Rückgabe von Dopamin auf.",
};
const LEGENDE: [Art, string][] = [["bote", "Botenstoff: roter Kreis"], ["nach", "Nachahmer: grünes Quadrat"], ["block", "Blockierer: gelbes Dreieck"]];

const WEG = {
  id: "nervenzelle-weg", mischung: [3, 0, 6, 2, 5, 1, 4], titel: "Bring den Weg des Signals in die richtige Reihenfolge",
  geschafft: "Weg des Signals richtig geordnet", offen: "Weg des Signals noch nicht richtig geordnet",
  richtig: "Richtig: So läuft das Signal durch die Nervenzelle und weiter.",
  falsch: "Noch nicht. Tipp: Das Signal kommt an den Dendriten an und verlässt die Zelle am Endknöpfchen.",
};
const SCHRITTE = ["Dendriten nehmen es auf", "Zellkörper sammelt", "Impuls am Axonhügel", "Impuls läuft am Axon",
  "Bläschen öffnen sich", "Botenstoff im Spalt", "Empfänger werden besetzt"];

/** Was gerade in den beiden Axonen leuchtet. */
const glut = (l: Lauf): Glut[] => l.reize.flatMap(r => [false, true].map(mitHuelle => {
  const dt = l.zeit - r.t;
  if (r.staerke >= SCHWELLE) return { mitHuelle, x: lage(dt, mitHuelle), staerke: 1 };
  // unter der Schwelle: eine kleine Delle, die nahe am Anfang verebbt
  return { mitHuelle, x: dt < 0.8 ? RINGE[0] + dt * 24 : null, staerke: (r.staerke / SCHWELLE) * (1 - dt / 0.8) };
}));

const zeit = (s: number) => (s < 0.9995 ? `${Math.round(s * 1000)} ms` : `${zahl(s, 0)} s`);

/** Spannung am Messpunkt während einer Zehntelsekunde Reiz: jede Zacke gleich hoch. */
function Kurve({ reiz, mv }: { reiz: number; mv: boolean }) {
  const n = Math.round(frequenz(reiz) / 10);
  let d = "M50 70";
  for (let i = 0; i < n; i++) {
    const x = 55 + (i * 240) / n;
    d += ` H${x} L${x + 4} 14 L${x + 8} 78 L${x + 13} 70`;
  }
  if (!n && reiz > 0) d += ` H55 Q70 ${70 - (reiz / SCHWELLE) * 24} 90 70`;
  return (
    <figure className="space-y-1">
      <figcaption className="text-sm font-bold">Spannung am Messpunkt, eine Zehntelsekunde lang</figcaption>
      <svg viewBox="0 0 300 90" className="w-full text-fg" role="img" aria-label={n ? `${n} gleich hohe Zacken` : "kein Impuls"}>
        <path d="M50 14H298M50 70H298" className="stroke-line" strokeDasharray="3 3" fill="none" />
        <path d={`${d} H298`} stroke="currentColor" strokeWidth="1.5" fill="none" />
        <g className="fill-muted" fontSize="10">
          <text x="0" y="13">Impuls</text><text x="0" y="69">Ruhe</text>
          {mv && <><text x="0" y="25">+30 mV</text><text x="0" y="81">−70 mV</text></>}
        </g>
      </svg>
    </figure>
  );
}

export default function Nervenzelle() {
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("aufbau");
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const [pause, setPause] = useState(() => wenigBewegung());
  const [lauf, setLauf] = useState<Lauf>(LAUF_ANFANG);
  const [reiz, setReiz] = useState(6);
  const [dauerreiz, setDauerreiz] = useState(false);
  const [laenge, setLaenge] = useState(1);
  const [syn, setSyn] = useState(() => anfang(7));
  const [zeitlupe, setZeitlupe] = useState(false);
  const [rest, setRest] = useState(0);
  const gemeldet = useRef(false);

  const laufe = (von: typeof syn, n: number) => {
    let s = von;
    for (let i = 0; i < n; i++) s = schritt(s);
    setSyn(s);
    if (s.gefeuert === null || gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Synapse bei der Arbeit angesehen", "nervenzelle");
  };
  // In der Zeitlupe kommt nur jeder vierte Takt zum Zug.
  const ref = useTakt(sekunden => {
    if (stufe === "erregung") return setLauf(l => weiter(l, sekunden, reiz, dauerreiz));
    const summe = rest + (zeitlupe ? 0.25 : 1);
    setRest(summe % 1);
    if (summe >= 1) laufe(syn, 1);
  }, stufe !== "aufbau" && !pause);

  const reizen = () => {
    const neu = reize(lauf, reiz);
    // Bei wenig Bewegung gleich dorthin springen, wo man etwas sieht.
    setLauf(wenigBewegung() ? weiter(neu, reiz < SCHWELLE ? 0.2 : 0.6, reiz, false) : neu);
    if (!wenigBewegung()) setPause(false);
  };
  const impuls = () => {
    const neu = schicke(syn);
    if (!wenigBewegung()) { setSyn(neu); setPause(false); return; }
    let n = 1;
    for (let s = schritt(neu); n < 80 && !feuert(s); n++) s = schritt(s);
    laufe(neu, n);
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  const bild = stufe === "aufbau" ? gemerkt("nerv-zelle", zeichneZelle)
    : stufe === "erregung" ? mitImpulsen(gemerkt("nerv-bahnen", zeichneBahnen), glut(lauf))
    : mitSynapse(gemerkt("nerv-synapse", zeichneSynapse), syn);
  // Kurz nachhalten, damit die Anzeige nicht flackert.
  const erregt = feuert(syn) || (syn.gefeuert !== null && syn.takt - syn.gefeuert < 30);
  const leer = syn.blaeschen.slice(0, 6).every(b => b.voll === 0 && b.los === null);
  const takte = (
    <>
      <button type="button" className="btn-secondary min-h-10" onClick={() => setPause(!pause)}>{pause ? "▶ Weiter" : "⏸ Anhalten"}</button>
      <button type="button" className="btn-secondary min-h-10" onClick={() => {
        setPause(true);
        if (stufe === "erregung") setLauf(weiter(lauf, 0.3, reiz, dauerreiz));
        else laufe(syn, 4);
      }}>⏭ Schritt</button>
    </>
  );

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => { setStufe(s); setGewaehlt(null); }} />
      <Blatt bild={<>
        <Buehne bild={bild} name={STUFEN.find(s => s[0] === stufe)![1].slice(2)} onTipp={waehle} />
        {stufe === "erregung" && <>
          <p className="text-sm text-muted">Oben eine Faser ohne Hülle, unten eine mit Hülle. Linker, weißer Stift: Reiz. Rechter, grüner Stift: Messpunkt. Zeichen + und −: Ladung außen und innen.</p>
          <Kurve reiz={reiz} mv={klasse === 10} />
        </>}
        {stufe === "synapse" && (
          <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {LEGENDE.map(([art, text]) => (
              <li key={art} className="flex items-center gap-1">
                <span className="w-6"><Leinwand bild={gemerkt(`nerv-${art}`, () => punktbild(art))} name={`Zeichen für ${text.split(":")[0]}`} maxStufe={3} /></span>{text}
              </li>
            ))}
          </ul>
        )}
      </>}>
        {stufe === "aufbau" && <>
          <p className="text-sm">Eine Nervenzelle, die einen Muskel steuert. Die Dendriten nehmen Signale auf, der Zellkörper sammelt sie, das Axon leitet den Impuls bis zu den Endknöpfchen auf der Muskelfaser.</p>
          <p className="text-sm">Der Zellkörper ist nur etwa {zahl(SOMA_MM, 2)} mm groß, das längste Axon etwa {zahl(AXON_M, 0)} m lang. Wäre der Zellkörper so groß wie ein Tennisball ({BALL_CM} cm), wäre das Axon über {Math.floor(AXON_IM_MODELL_KM)} Kilometer lang.</p>
          <p className="text-sm">Im Gehirn gibt es rund 86 Milliarden Nervenzellen, jede mit rund 1000 oder mehr Verbindungen.</p>
          <p className="text-xs text-muted">Vereinfacht: Echte Zellen haben viel mehr Verzweigungen und oft viel mehr Hüllzellen, und das Axon ist im Bild viel zu kurz.</p>
        </>}
        {stufe === "erregung" && <>
          <Schieber name="Reiz" anzeige={String(reiz)} wert={reiz} setze={setReiz} min={0} max={10} />
          <p role="status" className="text-sm font-bold">{reiz < SCHWELLE
            ? "Unter der Schwelle: kein Impuls"
            : `Über der Schwelle: etwa ${Math.round(frequenz(reiz))} Impulse je Sekunde, alle gleich groß`}</p>
          <p className="text-sm text-muted">Die Schwelle liegt hier beim Reiz {SCHWELLE}.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-10" onClick={reizen}>Einmal reizen</button>
            <button type="button" aria-pressed={dauerreiz} onClick={() => { setDauerreiz(!dauerreiz); if (!wenigBewegung()) setPause(false); }}
              className={`chip min-h-10 ${dauerreiz ? "chip-on" : ""}`}>Dauerreiz</button>
            {takte}
          </div>
          <Schieber name="Länge der Nervenfaser" anzeige={`${zahl(laenge)} m`} wert={laenge} setze={setLaenge} min={0.1} max={1} step={0.1} />
          <table className="w-full text-sm" aria-label="Laufzeit des Impulses">
            <tbody>
              {([[`mit Hülle (etwa ${TEMPO_MIT} m/s)`, true], [`ohne Hülle (etwa ${TEMPO_OHNE} m/s)`, false]] as const).map(([art, mit]) => (
                <tr key={art} className="border-t border-line"><th scope="row" className="py-1 text-left">{art}</th><td className="font-bold">{zeit(dauer(laenge, mit))}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm">Stößt dein Zeh an einen Stein, muss die Meldung erst einmal nach oben laufen. Mit Hülle geht das fast sofort, ohne Hülle würdest du es deutlich später merken.</p>
          <p className="text-xs text-muted">Vereinfacht und in Zeitlupe. In echt ist die Faser mit Hülle etwa 100-mal schneller, im Bild nur ein paar Mal.</p>
        </>}
        {stufe === "synapse" && <>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-10" onClick={impuls}>Impuls schicken</button>
            <button type="button" aria-pressed={zeitlupe} onClick={() => setZeitlupe(!zeitlupe)} className={`chip min-h-10 ${zeitlupe ? "chip-on" : ""}`}>Zeitlupe</button>
            {takte}
          </div>
          {leer && <p role="status" className="text-sm text-warn">Die Bläschen an der Wand sind noch leer. Sie werden erst wieder gefüllt.</p>}
          <p role="status" aria-live="off" className="text-sm">
            Freigesetzt: <strong>{syn.freigesetzt}</strong>, besetzte Empfänger: <strong>{besetzt(syn)}</strong>, zurückgeholt: <strong>{syn.geholt}</strong>
          </p>
          <p role="status" className="text-sm font-bold">{erregt ? "✓ Nächste Zelle feuert" : "Nächste Zelle feuert nicht"}</p>
          <p className="text-xs text-muted">Die nächste Zelle feuert, wenn mindestens {NOETIG} Empfänger zugleich besetzt sind. Vereinfachtes Modell in starker Zeitlupe: Der Spalt ist viel zu breit gezeichnet, in echt misst er nur etwa 20 bis 30 Millionstel Millimeter und die Übertragung dauert rund 1 ms.</p>
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">Ein Stoff greift ein</legend>
            <Chips wahl={STOFFE} gewaehlt={syn.stoff} setze={s => laufe(anfang(7, s), s === "ahmt" && wenigBewegung() ? 40 : 0)} />
          </fieldset>
          <p className="text-sm">{STOFF_TEXT[syn.stoff]}</p>
          <p className="text-sm">Ist ein Stoff ständig da, stellen sich die Nervenzellen darauf ein, zum Beispiel mit mehr oder weniger Empfängern. Fehlt der Stoff dann, fehlt etwas. Das ist ein Grund, warum Sucht entsteht und Aufhören schwer ist.</p>
        </>}
        <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
          {TEILE_JE[stufe].map(id => (
            <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
              className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
          ))}
        </div>
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}
      <Reihenfolge namen={SCHRITTE} texte={WEG} />
      <Fragen id="nervenzelle" thema="zur Nervenzelle" fragen={FRAGEN} />
    </div>
  );
}
