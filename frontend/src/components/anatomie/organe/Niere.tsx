"use client";
/** Blatt »Niere«: Harnwege, die Niere im Schnitt und ein Nephron, in dem gefiltert und zurückgeholt wird. */
import { useEffect, useRef, useState } from "react";
import { Blatt, Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import {
  harnleiterWege, mitPortionen, mitTeilchen, punktbild, zeichneGlas, zeichneNephron, zeichneSchnitt, type Bildchen,
} from "@/lib/anatomie/niere/bildNiere";
import { anfang, schritt, STOFFE, type Stoff, type Zustand } from "@/lib/anatomie/niere/filter";
import { FRAGEN } from "@/lib/anatomie/niere/fragen";
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { name, teil } from "@/lib/anatomie/teile";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [
  ["harnwege", "1 Harnwege"], ["schnitt", "2 Niere im Schnitt"], ["nephron", "3 Ein Nephron"],
] as const;
type Stufe = (typeof STUFEN)[number][0];

const TEXT: Record<Stufe, string> = {
  harnwege: "Zwei Nieren liegen an der Rückwand des Bauches. Rund 1,1 bis 1,2 Liter Blut fließen jede Minute durch beide zusammen. Pro Tag entstehen etwa 1 bis 2 Liter Urin. Die Harnleiter schieben ihn mit Muskelwellen in kleinen Portionen zur Blase. Die Blase fasst 300 bis 600 ml. Ab etwa 200 bis 300 ml merkst du den Harndrang.",
  schnitt: "Die linke Niere, der Länge nach aufgeschnitten und von vorn gesehen. Außen liegt die Rinde, darunter liegen die Markpyramiden. An ihren Spitzen fangen Kelche den Urin auf und leiten ihn ins Nierenbecken. Der helle Rahmen oben zeigt, wo ein Nephron liegt.",
  nephron: "Ein Nephron ist eine kleine Filteranlage. Im Nierenkörperchen oben links wird Flüssigkeit aus dem Blut gepresst. Auf dem Weg durch das Kanälchen geht das Meiste zurück ins Blut. Oben im Bild ist die Rinde, darunter beginnt am Farbwechsel das Mark.",
};
const TEILE_JE: Record<Stufe, string[]> = {
  harnwege: ["ren", "ureter", "vesica-urinaria", "urethra", "arteria-renalis", "vena-renalis"],
  schnitt: ["capsula-fibrosa-renis", "cortex-renalis", "pyramis-renalis", "calix-renalis", "pelvis-renalis", "ureter", "arteria-renalis", "vena-renalis"],
  nephron: ["corpusculum-renale", "glomerulus", "capsula-glomerularis", "arteriola-afferens", "arteriola-efferens",
    "tubulus-renalis", "ansa-nephroni", "tubulus-renalis-colligens", "vas-capillare"],
};

const STOFF_NAME: Record<Stoff, string> = { wasser: "Wasser", salz: "Salze", glukose: "Glukose", harnstoff: "Harnstoff" };
const LEGENDE: [Bildchen, string][] = [
  ["wasser", "Wasser: blauer Tropfen"], ["salz", "Salze: weißes Quadrat"], ["glukose", "Glukose: goldenes Sechseck"],
  ["harnstoff", "Harnstoff: graue Raute"], ["blut", "Rotes Blutkörperchen: rote Scheibe"], ["eiweiss", "Großes Eiweiß: violetter Klumpen"],
];
const TRINKEN = ["wenig", "eher wenig", "mittel", "eher viel", "viel"];
const URIN = ["wenig und dunkel", "eher wenig und kräftig gelb", "mittel und gelb", "eher viel und hellgelb", "viel und hell"];

const TEMPO = { voll: 1, zeitlupe: 0.25 } as const;
/** Ein Zustand, in dem das Kanälchen schon gefüllt ist. */
export const eingelaufen = () => {
  let s = anfang(7);
  for (let i = 0; i < 330; i++) s = schritt(s, 2);
  return s;
};

export default function Niere() {
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("harnwege");
  const [harnwege, setHarnwege] = useState<{ bild: PixelBild; wege: [number, number][][] } | null>(null);
  const [zustand, setZustand] = useState<Zustand>(eingelaufen);
  const [takt, setTakt] = useState(0);
  const [trinken, setTrinken] = useState(2);
  const [tempo, setTempo] = useState<keyof typeof TEMPO>("voll");
  const [pause, setPause] = useState(() => wenigBewegung());
  const [rest, setRest] = useState(0);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);

  useEffect(() => {
    let da = true;
    void ORGAN_SAMMLUNG.lade("harnwege-vorn").then(lagen => {
      if (da) setHarnwege({ bild: lagen[1].bild, wege: harnleiterWege(lagen[1].bild) });
    });
    return () => { da = false; };
  }, []);

  const gemeldet = useRef(false);
  const weiter = () => {
    if (stufe === "harnwege") setTakt(t => t + 1);
    else setZustand(s => schritt(s, trinken));
  };
  // In der Zeitlupe kommt nur jeder vierte Takt zum Zug.
  const ref = useTakt(() => {
    const summe = rest + TEMPO[tempo];
    setRest(summe % 1);
    if (summe >= 1) weiter();
  }, stufe !== "schnitt" && !pause);

  const bild = stufe === "nephron" ? mitTeilchen(gemerkt("niere-nephron", zeichneNephron), zustand)
    : stufe === "schnitt" ? gemerkt("niere-schnitt", zeichneSchnitt)
    : harnwege && mitPortionen(harnwege.bild, harnwege.wege, takt);
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => {
        setStufe(s);
        setGewaehlt(null);
        if (s !== "nephron" || gemeldet.current) return;
        gemeldet.current = true;
        melden.erkundet("Nephron bei der Arbeit angesehen", "niere");
      }} />
      <Blatt bild={<>
        {bild
          ? <Buehne bild={bild} name={STUFEN.find(s => s[0] === stufe)![1].slice(2)} onTipp={waehle} maxStufe={stufe === "harnwege" ? 2 : 3} />
          : <p role="status" className="text-sm text-muted">Bild wird geladen …</p>}
        {stufe === "nephron" && (
          <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {LEGENDE.map(([art, text]) => (
              <li key={art} className="flex items-center gap-1">
                <span className="w-6"><Leinwand bild={gemerkt(`niere-${art}`, () => punktbild(art))} name={`Zeichen für ${text.split(":")[0]}`} maxStufe={3} /></span>{text}
              </li>
            ))}
          </ul>
        )}
      </>}>
        <p className="text-sm">{TEXT[stufe]}</p>
        <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
          {TEILE_JE[stufe].map(id => (
            <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
              className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
          ))}
        </div>
        {stufe === "nephron" && (
          <>
            <Schieber name="Wie viel hast du getrunken?" anzeige={TRINKEN[trinken]} wert={trinken} setze={setTrinken} min={0} max={4} />
            <div className="flex items-center gap-3">
              <div className="w-20 shrink-0"><Leinwand bild={gemerkt(`niere-glas-${trinken}`, () => zeichneGlas(trinken))} name={`Glas mit Urin: ${URIN[trinken]}`} maxStufe={2} /></div>
              <p role="status" className="text-sm">Urin: <strong>{URIN[trinken]}</strong></p>
            </div>
            {klasse === 10 && <p className="text-sm">Das Hormon ADH sagt dem Sammelrohr, wie viel Wasser es durchlässt. Hast du wenig getrunken, gibt es mehr ADH und es geht mehr Wasser zurück.</p>}
          </>
        )}
        {stufe !== "schnitt" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={tempo === "zeitlupe"} onClick={() => setTempo(tempo === "voll" ? "zeitlupe" : "voll")}
              className={`chip min-h-10 ${tempo === "zeitlupe" ? "chip-on" : ""}`}>Zeitlupe</button>
            <button type="button" className="btn-primary min-h-10" onClick={() => setPause(!pause)}>{pause ? "▶ Weiter" : "⏸ Anhalten"}</button>
            <button type="button" className="btn-secondary min-h-10" onClick={() => { setPause(true); for (let i = 0; i < 4; i++) weiter(); }}>⏭ Schritt</button>
          </div>
        )}
        {stufe === "nephron" && (
          <>
            <table role="status" aria-live="off" aria-label="Gezählte Teilchen" className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted">
                  <th scope="col" className="py-1">Teilchen</th><th scope="col">gefiltert</th><th scope="col">zurück ins Blut</th><th scope="col">im Urin</th>
                </tr>
              </thead>
              <tbody>
                {STOFFE.map(s => (
                  <tr key={s} className="border-t border-line">
                    <th scope="row" className="py-1 text-left font-bold">{STOFF_NAME[s]}</th>
                    <td>{zustand.filtriert[s]}</td><td>{zustand.zurueck[s]}</td><td>{zustand.urin[s]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-muted">Der Rest ist noch unterwegs. Die Teilchen sind ein Modell: Im Urin ist hier mehr Wasser gezeichnet als in echt, sonst sähe man fast nichts. Die Henle-Schleife ist vereinfacht: Sie macht das Mark salzig, damit Wasser herausgezogen werden kann.</p>
          </>
        )}
        {stufe === "schnitt" && <p className="text-xs text-muted">Vereinfacht gezeichnet: Echte Nieren haben etwas verschieden viele Pyramiden, und die Gefäße verzweigen sich viel feiner.</p>}
        {stufe === "harnwege" && <p className="text-xs text-muted">Die Urinportionen sind zur Verdeutlichung größer und heller gezeichnet.</p>}
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <section aria-label="Die Niere in Zahlen" className="card p-4 flex flex-col gap-2">
        <h3 className="font-black">Die Niere in Zahlen</h3>
        <p className="text-sm">Jede Niere hat etwa 1 Million Nephrone. Zusammen filtern sie rund 180 Liter Primärharn am Tag. 99 % davon gehen zurück ins Blut, nur etwa 1 bis 2 Liter werden Urin.</p>
        <p className="text-sm">Schon im ersten Abschnitt des Kanälchens werden etwa zwei Drittel des Wassers zurückgeholt.</p>
        {([["Primärharn", 180, "bg-info"], ["Urin", 1.5, "bg-warn"]] as const).map(([was, liter, farbe]) => (
          <div key={was} className="text-sm">
            <span className="font-bold">{was}: {zahl(liter, liter < 10 ? 1 : 0)} l am Tag</span>
            <div className={`h-4 rounded-sm ${farbe}`} style={{ width: `${(liter / 180) * 100}%` }} />
          </div>
        ))}
        <p className="text-xs text-muted">Die Balken sind maßstäblich.</p>
      </section>

      <Fragen id="niere" thema="zur Niere" fragen={FRAGEN} />
    </div>
  );
}
