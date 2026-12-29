"use client";
/** Blatt 5: Aufbau der Sonne im Schnitt, Kernfusion, sechs Satellitenblicke auf denselben Tag */
import { useMemo, useState } from "react";
import { Frage } from "@/components/bausteine/Lernteile";
import { BildStreifen } from "@/components/galerie/FotoGalerie";
import { useSimMelden } from "@/hooks/useSimStand";
import { GALERIE, nachweisFuer } from "@/lib/sterne/galerie";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";
import type { Ansicht } from "@/lib/sterne/szene";
import { Sternbild } from "./Sternbild";

const ZONEN = [
  { id: 0, name: "Alles", text: "Die Sonne ist ein Ball aus heißem Gas, 1,4 Millionen Kilometer breit. Drei Viertel sind Wasserstoff, fast der ganze Rest Helium." },
  { id: 1, name: "Kern", text: "Etwa 15 Millionen °C. Nur hier verschmelzen Wasserstoffkerne zu Helium. Aus vier Wasserstoffkernen wird ein Heliumkern, der etwas leichter ist. Die fehlende Masse wird zu Energie: über vier Millionen Tonnen in jeder Sekunde." },
  { id: 2, name: "Strahlungszone", text: "Hier wandert die Energie als Strahlung nach außen. Sie wird ständig abgelenkt und braucht dafür viele zehntausend Jahre, nach manchen Rechnungen über hunderttausend." },
  { id: 3, name: "Konvektionszone", text: "Heißes Gas steigt auf, gibt oben Energie ab und sinkt wieder, wie Wasser im Topf. Die Körnung auf der Oberfläche sind die Spitzen dieser Blasen, jede etwa tausend Kilometer breit." },
];
const AUGEN = ["sonne-sichtbar", "sonne-magnet", "sonne-304", "sonne-171", "sonne-193", "sonne-131"].map(id => GALERIE.find(b => b.id === id)!);
export default function Sonne({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [zone, setZone] = useState(0), [offen, setOffen] = useState(true), [auge, setAuge] = useState(0), b = AUGEN[auge], n = nachweisFuer(b.id)!;
  const a = useMemo<Ansicht>(() => ({ koerper: [{ id: "sonne", name: "", R: 1, x: 0, T: 5772, art: "stern" }], blick: 1, mitte: 0, weite: 2.7, schnitt: offen ? zone : null, neigung: .24 }), [zone, offen]);
  const loese = (id: string) => (ok: boolean, t: string) => { melden.geloest(id, ok, t); if (ok) aendere(x => ({ ...x, geloest: dazu(x.geloest, id) })); };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-3"><Sternbild titel="Schnitt durch die Sonne: Kern, Strahlungszone, Konvektionszone" ansicht={() => a} />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Schichten">{ZONEN.map(z => <button key={z.id} type="button" aria-pressed={offen && zone === z.id} onClick={() => { setZone(z.id); setOffen(true); melden.erkundet(`Sonne: ${z.name}`, "sonne"); }} className={`chip ${offen && zone === z.id ? "chip-on" : ""}`}>{z.name}</button>)}<button type="button" aria-pressed={!offen} onClick={() => setOffen(!offen)} className={`chip ${!offen ? "chip-on" : ""}`}>Von außen</button></div></div>
        <div className="flex min-w-0 flex-col gap-3">
          <section className="card flex flex-col gap-2 p-4" aria-live="polite"><h2 className="font-bold">{offen ? ZONEN[zone].name === "Alles" ? "Unsere Sonne" : ZONEN[zone].name : "Oberfläche"}</h2><p className="text-sm">{offen ? ZONEN[zone].text : "Etwa 5500 °C. Die dunklen Flecken sind rund 1500 Grad kühler: Dort bremst das Magnetfeld den Nachschub an heißem Gas. Über dieser Photosphäre liegt die dünne Chromosphäre und darüber die Korona, über eine Million Grad heiß. Sie ist der Strahlenkranz, den man bei einer totalen Sonnenfinsternis sieht."}</p>
            <p className="text-sm text-muted">Von der Oberfläche bis zur Erde braucht das Licht dann nur noch gut 8 Minuten.</p></section>
          <section className="card p-4"><Frage erledigt={fortschritt.geloest.includes("energie")} frage="Woher nimmt die Sonne ihre Energie?" onAntwort={loese("energie")} antworten={[
            { text: "Sie verbrennt Wasserstoff mit Sauerstoff.", weil: "Dann wäre sie nach wenigen tausend Jahren ausgebrannt. Eine chemische Reaktion liefert viel zu wenig." }, { text: "Im Kern verschmelzen Wasserstoffkerne zu Helium.", richtig: true, weil: "Ja, das ist Kernfusion. Pro Kilogramm liefert sie millionenfach mehr als jedes Feuer." }, { text: "Im Kern werden schwere Atomkerne gespalten.", weil: "So arbeiten Kernkraftwerke. Die Sonne macht es umgekehrt." }]} /></section>
        </div>
      </div>
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="font-bold">🛰️ Eine Sonne, sechs Augen: 10. Mai 2024</h2>
        <p className="text-sm">Der Satellit SDO fotografiert die Sonne ununterbrochen in vielen Arten von Licht. An diesem Tag trafen mehrere Gaswolken die Erde: Es gab den stärksten Magnetsturm seit 2003 und Polarlicht bis nach Süddeutschland. Etwa alle 11 Jahre ist die Sonne besonders aktiv, mit vielen Flecken und Ausbrüchen. Dazwischen ist sie oft wochenlang fast fleckenlos.</p>
        <div className="grid gap-4 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <figure className="flex flex-col gap-1"><img src={n.datei} alt={b.titel} className="aspect-square w-full rounded-xl object-cover" style={{ background: "rgb(0 0 0)" }} /><figcaption className="text-xs text-muted">{n.urheber}, gemeinfrei. <a className="underline" href={n.seite} target="_blank" rel="noreferrer">Neueste Bilder ansehen</a></figcaption></figure>
          <div className="flex min-w-0 flex-col gap-3"><div className="flex flex-wrap gap-1.5" role="group" aria-label="Blick wählen">{AUGEN.map((x, i) => <button key={x.id} type="button" aria-pressed={i === auge} onClick={() => setAuge(i)} className={`chip ${i === auge ? "chip-on" : ""}`}>{x.titel.replace(" (SDO)", "").replace("Sonne mit Fleckengruppe", "Sichtbar")}</button>)}</div>
            <p className="text-sm" aria-live="polite">{b.text}</p>
            <Frage erledigt={fortschritt.geloest.includes("augen")} frage="Such die große Fleckengruppe rechts unten in allen sechs Bildern. Was fällt dir im Ultravioletten auf?" onAntwort={loese("augen")} antworten={[
              { text: "Dort ist es auch im Ultravioletten dunkel.", weil: "Schau noch einmal bei 171, 193 oder 131 nach: an derselben Stelle." }, { text: "Genau dort leuchtet es besonders hell.", richtig: true, weil: "Ja. Unten ist der Fleck kühl, darüber ist das Gas Millionen Grad heiß. Beides kommt vom starken Magnetfeld, das du auf der Magnetkarte siehst." }, { text: "Die Stelle ist verschwunden.", weil: "Sie ist noch da. Vergleiche mit der Magnetkarte." }]} />
            <BildStreifen bilder={GALERIE.filter(x => x.id === "auswurf")} nachweisFuer={nachweisFuer} /></div>
        </div>
      </section>
    </div>
  );
}
