"use client";
/** Blatt »Knochen innen«: aufgeschnitten, unter dem Mikroskop, auf der Prüfbank und beim Heilen. */
import { useMemo, useRef, useState } from "react";
import { Blatt, Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { Reihenfolge } from "@/components/anatomie/ohr/Reihenfolge";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { zeichneBank, zeichneBruch, zeichneQuerschnitte } from "@/lib/anatomie/knocheninnen/bildBruch";
import { mitUmbau, zeichneFein } from "@/lib/anatomie/knocheninnen/bildFein";
import { mitKraftlinien, zeichneFemur, zeichneSchaedel } from "@/lib/anatomie/knocheninnen/bildSchnitt";
import { FRAGEN } from "@/lib/anatomie/knocheninnen/fragen";
import { gebrochen, PHASEN, phase, PROBEN, rohr, umbau, type Probe } from "@/lib/anatomie/knocheninnen/last";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [["schnitt", "1 Aufgeschnitten"], ["fein", "2 Unter dem Mikroskop"], ["biegen", "3 Hart und biegsam"], ["bruch", "4 Ein Bruch heilt"]] as const;
type Stufe = (typeof STUFEN)[number][0];
const ARTEN = [["rohr", "Röhrenknochen"], ["platte", "Plattenknochen"]] as const;
const WAHL = (Object.keys(PROBEN) as Probe[]).map(p => [p, PROBEN[p].name] as const);

const TEILE_JE = {
  rohr: ["femur", "cartilago-articularis", "substantia-compacta", "substantia-spongiosa", "medulla-ossium-rubra", "cavitas-medullaris", "medulla-ossium-flava", "periosteum", "linea-epiphysialis", "arteria-nutricia"],
  platte: ["os-parietale", "periosteum", "lamina-externa", "diploe", "medulla-ossium-rubra", "lamina-interna"],
  fein: ["osteon", "lamella-ossea", "canalis-centralis", "canalis-perforans", "osteocytus", "osteoclastus", "osteoblastus", "periosteum", "substantia-spongiosa", "medulla-ossium-rubra"],
  bruch: ["haematoma", "callus", "substantia-compacta", "periosteum", "medulla-ossium-flava", "arteria-nutricia"],
};
const HEILUNG = {
  id: "knochenbruch", mischung: [3, 0, 4, 2, 5, 1], titel: "Bring die Heilung in die richtige Reihenfolge",
  geschafft: "Knochenheilung richtig geordnet", offen: "Knochenheilung noch nicht richtig geordnet",
  richtig: "Richtig: So heilt ein Knochen.", falsch: "Noch nicht. Schiebe oben den Regler »Zeit« noch einmal von vorn nach hinten.",
};
const SCHRITTE = ["Der Knochen bricht", "Blut gerinnt im Spalt", "Weicher Kallus entsteht", "Harter Kallus entsteht", "Die Wulst wird abgebaut", "Fast wie vorher"];
/** Zusammensetzung: Name, gezeichneter Anteil, Angabe, Farbe */
const STOFFE = [
  ["Mineral, vor allem Kalziumphosphat", 65, "etwa 60 bis 70 %", "bg-info"],
  ["Organisches, vor allem das Eiweiß Kollagen", 25, "etwa 20 bis 30 %", "bg-warn"],
  ["Wasser", 10, "der Rest", "bg-ok"],
] as const;

export default function KnochenInnen() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("schnitt");
  const [art, setArt] = useState<"rohr" | "platte">("rohr");
  const [kraft, setKraft] = useState(false);
  const [regler, setRegler] = useState(0);
  const [probe, setProbe] = useState<Probe>("knochen");
  const [last, setLast] = useState(0);
  const [gezeigt, setGezeigt] = useState({ last: 0, fall: 0 });
  const [hohl, setHohl] = useState(50);
  const [zeit, setZeit] = useState(0);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const [still] = useState(wenigBewegung);
  const gemeldet = useRef(false);

  const kaputt = gebrochen(probe, last);
  // Das Gewicht wandert zum Regler; nach dem Bruch fallen die Stücke.
  const ref = useTakt(() => setGezeigt(g => {
    const neu = g.last + Math.max(-9, Math.min(9, last - g.last));
    const fall = gebrochen(probe, neu) ? Math.min(1, g.fall + 0.17) : 0;
    return neu === g.last && fall === g.fall ? g : { last: neu, fall };
  }), stufe === "biegen" && !still);
  const stand = still ? { last, fall: kaputt ? 1 : 0 } : gezeigt;

  const lege = (p: Probe) => { setProbe(p); setLast(0); setGezeigt({ last: 0, fall: 0 }); };
  const belaste = (n: number) => {
    if (kaputt) return;
    setLast(n);
    if (gemeldet.current || !(gebrochen(probe, n) || (n === 100 && probe === "ohne-kalk"))) return;
    gemeldet.current = true;
    melden.erkundet("Knochen auf der Prüfbank belastet", "knochen");
  };

  const bild = useMemo(() => {
    if (stufe === "fein") return mitUmbau(gemerkt("knochen-fein", zeichneFein), regler);
    if (stufe === "bruch") return zeichneBruch(zeit);
    if (stufe === "biegen") return null;
    if (art === "platte") return gemerkt("knochen-platte", zeichneSchaedel);
    const femur = gemerkt("knochen-femur", zeichneFemur);
    return kraft ? mitKraftlinien(femur) : femur;
  }, [stufe, art, kraft, regler, zeit]);
  const bank = useMemo(() => (stufe === "biegen" ? zeichneBank(probe, stand.last, stand.fall) : null), [stufe, probe, stand.last, stand.fall]);
  const querschnitte = useMemo(() => (stufe === "biegen" ? zeichneQuerschnitte(hohl / 100) : null), [stufe, hohl]);
  const werte = rohr(hohl / 100);

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  const teile = stufe === "schnitt" ? TEILE_JE[art] : stufe === "biegen" ? null : TEILE_JE[stufe];
  const titel = stufe === "fein" ? "Dichter Knochen unter dem Mikroskop" : stufe === "bruch" ? "Gebrochener Schaft im Längsschnitt"
    : art === "platte" ? "Stück vom Schädeldach, aufgeschnitten" : "Oberer Oberschenkelknochen, aufgeschnitten";
  const heilt = PHASEN[phase(zeit)];
  const bau = umbau(regler);

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => { setStufe(s); setGewaehlt(null); }} />
      <Blatt bild={<>
        {stufe === "schnitt" && <Chips wahl={ARTEN} gewaehlt={art} setze={a => { setArt(a); setGewaehlt(null); }} />}
        {bild && <Buehne bild={bild} name={titel} onTipp={waehle} maxStufe={bild.breite === 240 ? 2 : 3} />}
        {bank && <Buehne bild={bank} name={`Prüfbank, Probe ${PROBEN[probe].name}, ${kaputt ? "zerbrochen" : "ganz"}`} />}
      </>}>
        {stufe === "schnitt" && art === "rohr" && (
          <>
            <p className="text-sm">Der Knochen ist leicht und trotzdem stabil. Außen liegt dichter Knochen, innen ein Netz aus Bälkchen. Der Schaft ist ein Rohr, das gibt Stabilität.</p>
            <p className="text-sm">Das rote Mark bildet etwa 2 bis 3 Millionen rote Blutkörperchen je Sekunde.</p>
            <button type="button" aria-pressed={kraft} onClick={() => setKraft(!kraft)} className={`chip min-h-10 ${kraft ? "chip-on" : ""}`}>Kraftlinien</button>
            {kraft && <p role="status" className="text-sm">Gelb und durchgezogen: Druck. Blau und gestrichelt: Zug. Oben drückt das Körpergewicht, am großen Rollhügel ziehen Muskeln.</p>}
            <p className="text-xs text-muted">Vereinfacht gezeichnet: Echte Bälkchen sind viel feiner und zahlreicher und liegen räumlich.</p>
          </>
        )}
        {stufe === "schnitt" && art === "platte" && (
          <>
            <p className="text-sm">Ein Plattenknochen ist gebaut wie ein belegtes Brot: zwei feste Tafeln, dazwischen Schwammknochen mit rotem Mark. Die Platten des Schädels schützen das Gehirn.</p>
            <p className="text-xs text-muted">Vereinfacht gezeichnet: Ein kleines Stück, die Knochenhaut ist teilweise abgezogen.</p>
          </>
        )}
        {stufe === "fein" && (
          <>
            <p className="text-sm">Dichter Knochen besteht aus Säulchen. Eines ist etwa 0,2 mm dick. Links liegt die Außenseite mit der Knochenhaut, rechts beginnt der Schwammknochen.</p>
            <Schieber name="Umbau" anzeige={`${regler} %`} wert={regler} setze={setRegler} min={0} max={100} />
            <p role="status" className="text-sm font-bold">
              {regler === 0 ? "Schiebe den Regler: In der Mitte wird umgebaut." : !bau.bauen ? "Knochenabbauzellen graben einen Tunnel."
                : regler < 95 ? "Knochenaufbauzellen füllen ihn mit neuen Ringen, von außen nach innen." : "Ein neues Säulchen steht quer über den alten."}
            </p>
            <p className="text-sm">Das Skelett wird ständig umgebaut. Der dichte Knochen ist nach rund 10 Jahren einmal erneuert. Die Belastung entscheidet mit, wo mehr gebaut wird.</p>
            <p className="text-xs text-muted">Vereinfacht gezeichnet: In echt wandert der Tunnel durch den Knochen, und die Zellen sind im Verhältnis kleiner.</p>
          </>
        )}
        {stufe === "biegen" && (
          <>
            <Chips wahl={WAHL} gewaehlt={probe} setze={lege} />
            <Schieber name="Gewicht" anzeige={String(last)} wert={last} setze={belaste} min={0} max={100} />
            <p role="status" className={`text-sm font-bold ${kaputt ? "text-warn" : ""}`}>
              {kaputt ? (probe === "ohne-eiweiss" ? "Plötzlich gebrochen, wie Kreide." : "Gebrochen: Das Gewicht war zu groß.")
                : last === 0 ? "Hänge Gewicht an." : probe === "ohne-kalk" ? "Biegt sich stark, wie Gummi, und bricht nicht." : "Biegt sich ein wenig und federt zurück."}
            </p>
            {kaputt && <button type="button" className="btn-secondary min-h-10" onClick={() => lege(probe)}>Neue Probe einlegen</button>}
            <p className="text-sm">»ohne Kalk« lag einige Tage in Essig. Bei »ohne Eiweiß« wurde das Kollagen ausgeglüht. Als Klasse könnt ihr das mit einem Hühnerknochen in Essig selbst ausprobieren.</p>
            <p className="text-xs text-muted">Modell: Das Gewicht hat keine Einheit, die Werte zeigen nur den Unterschied zwischen den Proben.</p>
          </>
        )}
        {stufe === "bruch" && (
          <>
            <Schieber name="Zeit" anzeige={heilt.name} wert={zeit} setze={setZeit} min={0} max={100} />
            <div role="status" className="text-sm">
              <p className="font-bold">{heilt.name}: {heilt.dauer}</p>
              <p>{heilt.text}</p>
            </div>
            <p className="text-sm">Ein Gips hält die Bruchenden still, damit sie in der richtigen Lage zusammenwachsen.</p>
            <p className="text-xs text-muted">Vereinfacht: Die Phasen gehen ineinander über. Wie lange es dauert, hängt stark vom Knochen, vom Bruch und vom Alter ab.</p>
          </>
        )}
        {teile && (
          <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
            {teile.map(id => (
              <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
                className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
            ))}
          </div>
        )}
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      {querschnitte && (
        <section aria-label="Rohr oder Stab?" className="card p-4 flex flex-col gap-2">
          <h3 className="font-black">Rohr oder Stab?</h3>
          <p className="text-sm">Beide haben gleich viel Knochen. Links der volle Stab, rechts das Rohr.</p>
          <Buehne bild={querschnitte} maxStufe={2} name={`Querschnitte: voller Stab und Rohr mit ${hohl} % Hohlraum`} />
          <Schieber name="Hohlraum" anzeige={`${hohl} % des Außenradius`} wert={hohl} setze={setHohl} min={0} max={80} step={5} />
          <div role="status" className="flex flex-col gap-2 text-sm">
            {([["Steifigkeit (gegen Biegen)", werte.steif, "bg-info"], ["Bruchfestigkeit", werte.fest, "bg-ok"]] as const).map(([was, wert, farbe]) => (
              <div key={was}>
                <span className="font-bold">{was}: {zahl(wert, 2)}-mal so groß wie beim Stab</span>
                <div className="h-4 rounded-sm border border-line"><div className={`h-full ${farbe}`} style={{ width: `${(wert / rohr(0.8).steif) * 100}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">Grenze des Modells: Sehr dünne Wände beulen ein. Man kann also nicht beliebig weit aushöhlen.</p>
        </section>
      )}
      {stufe === "biegen" && (
        <section aria-label="Woraus Knochen besteht" className="card p-4 flex flex-col gap-2">
          <h3 className="font-black">Woraus Knochen besteht</h3>
          <div aria-hidden="true" className="flex h-4 gap-0.5">
            {STOFFE.map(([was, anteil, , farbe]) => <div key={was} className={`rounded-sm ${farbe}`} style={{ width: `${anteil}%` }} />)}
          </div>
          <ul className="text-sm">
            {STOFFE.map(([was, , angabe, farbe], i) => (
              <li key={was} className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-sm ${farbe}`} />{i + 1}. {was}: <strong>{angabe}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      {stufe === "bruch" && <Reihenfolge namen={SCHRITTE} texte={HEILUNG} />}

      <Fragen id="knochen-innen" thema="zum Knochen" fragen={FRAGEN} />
    </div>
  );
}
