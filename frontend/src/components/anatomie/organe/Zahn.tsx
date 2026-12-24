"use client";
/** Blatt »Zahn«: Backen- und Schneidezahn im Schnitt, Zucker und Säure über einen Tag, und wie ein Loch entsteht. */
import { useId, useRef, useState } from "react";
import { Blatt, Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { mitBelag, zeichen, zeichneBelag, type Bildchen } from "@/lib/anatomie/zahn/bildBelag";
import { zeichneBackenzahn, zeichneSchneidezahn, type Stufe as Loch } from "@/lib/anatomie/zahn/bildZahn";
import { FRAGEN } from "@/lib/anatomie/zahn/fragen";
import {
  ARTEN, BEGINN, bonbonMinuten, ENDE, KRITISCH, MAHLZEITEN, minutenUnter, PUTZZEITEN, tagGeloest, UNGEPUTZT, verlauf,
  type Art, type Essen, type Minute, type Putzen,
} from "@/lib/anatomie/zahn/saeure";

const STUFEN = [["aufbau", "1 Aufbau"], ["saeure", "2 Zucker und Säure"], ["loch", "3 Ein Loch entsteht"]] as const;
type Blattstufe = (typeof STUFEN)[number][0];
const ZAEHNE = [["backe", "Backenzahn"], ["schneide", "Schneidezahn"]] as const;

const INNEN = ["enamelum", "dentinum", "pulpa-dentis", "canalis-radicis-dentis", "cementum", "periodontium"];
const AUSSEN = ["gingiva", "mandibula", "nervus-alveolaris-inferior", "arteria-alveolaris-inferior", "vena-alveolaris-inferior"];
const TEILE_AUFBAU = ["corona-dentis", "cervix-dentis", "radix-dentis", ...INNEN, ...AUSSEN];
const TEILE_BELAG = ["enamelum", "biofilm-dentalis", "bacteria", "saliva"];

const LOECHER: [string, string][] = [
  ["gesund", "Der Schmelz ist ganz. Säureangriffe gibt es jeden Tag, der Speichel gleicht sie meist wieder aus."],
  ["weißer Fleck", "Schicht: Schmelz. Unter der Oberfläche ist Mineral verloren gegangen. Du spürst nichts. Das kann sich zurückbilden, wenn der Zahn Pausen ohne Säure bekommt."],
  ["Loch im Schmelz", "Schicht: Schmelz. Die Oberfläche ist eingebrochen. Du spürst meist noch nichts. Ein Loch schließt sich nicht von selbst, denn Schmelz wächst nicht nach."],
  ["Loch im Zahnbein", "Schicht: Zahnbein. Es ist weicher als Schmelz, darum wächst das Loch hier schneller. Kanälchen führen zum Zahnmark: Kaltes und Süßes kann weh tun. Es heilt nicht von selbst."],
  ["Zahnmark entzündet", "Schicht: Zahnmark. Die Bakterien sind fast oder ganz beim Zahnmark angekommen. Es ist entzündet und der Zahn schmerzt. Das heilt nicht von selbst."],
];
const FUELLUNG = "In der Zahnarztpraxis wird das Loch gesäubert und mit einer Füllung verschlossen. Der Zahn kann wieder kauen. Schmelz und Zahnbein sind dort aber durch Werkstoff ersetzt.";

const LEGENDE: [Bildchen, string][] = [["zucker", "Zucker: weiße Sechsecke"], ["saeure", "Säure: rote Rauten"], ["kalzium", "Kalzium: blaue Punkte"]];
const uhrzeit = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")} Uhr`;
const ZEITEN = Array.from({ length: (ENDE - BEGINN) / 15 }, (_, i) => BEGINN + i * 15);
const WAHL = (Object.keys(ARTEN) as Art[]).filter(a => a !== "mahlzeit");

/** pH über den Tag; unter der Linie 5,5 ist die Fläche schraffiert. */
function Kurve({ v, uhr }: { v: Minute[]; uhr: number }) {
  const muster = useId();
  const x = (t: number) => 26 + ((t - BEGINN) / (ENDE - BEGINN)) * 286;
  const y = (ph: number) => 8 + ((7.2 - ph) / 3.2) * 112;
  const punkte = v.map((m, i) => `${x(BEGINN + i).toFixed(1)},${y(m.ph).toFixed(1)}`);
  const unter = v.map((m, i) => `${x(BEGINN + i).toFixed(1)},${y(Math.min(m.ph, KRITISCH)).toFixed(1)}`);
  return (
    <svg viewBox="0 0 320 140" className="w-full" role="img" aria-label={`pH im Zahnbelag von 6 bis 22 Uhr, ${minutenUnter(v)} Minuten unter 5,5`}>
      <defs>
        <pattern id={muster} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line className="text-bad" x1="1" y1="0" x2="1" y2="5" stroke="currentColor" strokeWidth="2" />
        </pattern>
      </defs>
      <polygon fill={`url(#${muster})`} points={`${x(BEGINN)},${y(KRITISCH)} ${unter.join(" ")} ${x(ENDE)},${y(KRITISCH)}`} />
      <g className="text-muted" fill="currentColor" fontSize="9">
        {[7, 6, 5, 4.5].map(p => <text key={p} x="2" y={y(p) + 3}>{zahl(p, p % 1 ? 1 : 0)}</text>)}
        {[6, 10, 14, 18, 22].map(h => <text key={h} x={x(h * 60)} y="136" textAnchor={h === 22 ? "end" : "middle"}>{h} Uhr</text>)}
      </g>
      <line className="text-bad" x1={x(BEGINN)} x2={x(ENDE)} y1={y(KRITISCH)} y2={y(KRITISCH)} stroke="currentColor" strokeDasharray="4 3" />
      <text className="text-bad" fill="currentColor" fontSize="9" x={x(ENDE)} y="117" textAnchor="end">Unter der Linie (pH 5,5) löst sich Schmelz</text>
      <polyline className="text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" points={punkte.join(" ")} />
      <line className="text-fg" x1={x(uhr)} x2={x(uhr)} y1="4" y2="126" stroke="currentColor" />
      <circle className="text-fg" fill="currentColor" cx={x(uhr)} cy={y(v[uhr - BEGINN].ph)} r="3.5" />
    </svg>
  );
}

export default function Zahn() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Blattstufe>("aufbau");
  const [art, setArt] = useState<(typeof ZAEHNE)[number][0]>("backe");
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const [essen, setEssen] = useState<Essen[]>([]);
  const [putzen, setPutzen] = useState<Putzen>(UNGEPUTZT);
  const [uhr, setUhr] = useState(BEGINN);
  const [laeuft, setLaeuft] = useState(false);
  const [neu, setNeu] = useState<Essen>({ zeit: 10 * 60, art: "bonbon" });
  const [geprueft, setGeprueft] = useState<string | null>(null);
  const [loch, setLoch] = useState<Loch>(0);

  const gemeldet = useRef(false);
  const stelle = (t: number) => {
    setUhr(Math.min(ENDE, t));
    if (t < ENDE) return;
    setLaeuft(false);
    if (gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Säure im Zahnbelag verfolgt", "zahn");
  };
  const ref = useTakt(() => stelle(uhr + 5), stufe === "saeure" && laeuft);

  const v = verlauf([...MAHLZEITEN, ...essen], putzen);
  const jetzt = v[uhr - BEGINN];
  const bild = stufe === "saeure" ? mitBelag(gemerkt(`zahn-belag-${jetzt.duenn}`, () => zeichneBelag(jetzt.duenn)), uhr, jetzt)
    : stufe === "loch" ? gemerkt(`zahn-loch-${loch}`, () => zeichneBackenzahn(loch))
    : art === "backe" ? gemerkt("zahn-loch-0", () => zeichneBackenzahn())
    : gemerkt("zahn-schneide", zeichneSchneidezahn);
  const bildName = stufe === "saeure" ? "Schmelz mit Zahnbelag und Speichel"
    : stufe === "loch" ? `Backenzahn: ${loch === "fuellung" ? "mit Füllung" : LOECHER[loch][0]}`
    : `${art === "backe" ? "Backenzahn" : "Schneidezahn"} im Längsschnitt`;

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  const aendere = (liste: Essen[]) => { setEssen(liste); setGeprueft(null); };
  const pruefe = () => {
    const zeiten = essen.filter(e => e.art === "bonbon").map(e => e.zeit);
    if (zeiten.length !== 3) return setGeprueft(`Lege genau 3 Bonbons auf den Tag. Gerade sind es ${zeiten.length}.`);
    const ok = tagGeloest(zeiten), min = bonbonMinuten(zeiten);
    setGeprueft(ok
      ? `Gelöst. Die drei Bonbons bringen nur etwa ${min} Minuten mehr Säurezeit, weil sie zusammen bei einer Mahlzeit kommen.`
      : `Noch nicht. Die Bonbons bringen etwa ${min} Minuten mehr Säurezeit. Jede Nascherei für sich ist ein neuer Angriff. Lege alle drei zusammen, mit einer Mahlzeit oder gleich danach.`);
    melden.geloest("zahn-tag", ok, ok ? "Drei Süßigkeiten zahnfreundlich auf den Tag gelegt" : "Drei Süßigkeiten noch nicht günstig verteilt");
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => { setStufe(s); setGewaehlt(null); setLaeuft(false); }} />
      <Blatt bild={<>
        {stufe === "aufbau" && <Chips wahl={ZAEHNE} gewaehlt={art} setze={a => { setArt(a); setGewaehlt(null); }} />}
        <Buehne bild={bild} name={bildName} onTipp={waehle} />
        {stufe === "saeure" && (
          <>
            <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {LEGENDE.map(([a, text]) => (
                <li key={a} className="flex items-center gap-1">
                  <span className="w-4"><Leinwand bild={gemerkt(`zahn-${a}`, () => zeichen(a))} name={`Zeichen für ${text.split(":")[0]}`} maxStufe={2} /></span>{text}
                </li>
              ))}
              <li>Bakterien: violette Stäbchen und Kugeln</li>
            </ul>
            <Kurve v={v} uhr={uhr} />
          </>
        )}
      </>}>
        {stufe === "aufbau" && (
          <>
            <p className="text-sm">Ein Zahn hat drei Abschnitte. Die <strong>Krone</strong> schaut aus dem Zahnfleisch, der <strong>Hals</strong> ist der Übergang, die <strong>Wurzel</strong> steckt im Kieferknochen.</p>
            <p className="text-sm">{art === "backe" ? "Der untere Backenzahn hat Höcker und zwei Wurzeln. Er zermahlt das Essen." : "Der Schneidezahn hat eine scharfe Kante und eine Wurzel. Er schneidet Stücke ab. Links ist die Lippenseite, rechts die Zungenseite."}</p>
            <p className="text-sm">Schneidezähne schneiden, Eckzähne halten fest, Backenzähne mahlen. Das Milchgebiss hat 20 Zähne. Das bleibende Gebiss hat 28, dazu kommen bis zu 4 Weisheitszähne.</p>
            <p className="text-xs text-muted">Vereinfacht gezeichnet: Gefäße und Nerven sind viel feiner verzweigt, und die Kanälchen im Zahnbein sind stark vergrößert.</p>
          </>
        )}
        {stufe === "saeure" && (
          <>
            <p className="text-sm">Ein Modelltag mit drei Mahlzeiten. Lege dazu, was zwischendurch gegessen oder getrunken wird, und lass die Uhr laufen.</p>
            <Schieber name="Uhrzeit" anzeige={uhrzeit(uhr)} wert={uhr} setze={stelle} min={BEGINN} max={ENDE} step={5} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary min-h-10" onClick={() => {
                if (laeuft) return setLaeuft(false);
                if (uhr >= ENDE) setUhr(BEGINN);
                if (!wenigBewegung()) return setLaeuft(true);
                stelle(uhr >= ENDE ? BEGINN + 60 : uhr + 60);
              }}>{laeuft ? "⏸ Anhalten" : "▶ Abspielen"}</button>
              <button type="button" className="btn-secondary min-h-10" onClick={() => { setLaeuft(false); stelle(uhr + 15); }}>⏭ 15 Minuten</button>
            </div>
            <p role="status" aria-live="off" className={`text-sm font-bold ${jetzt.ph < KRITISCH ? "text-bad" : "text-ok"}`}>
              pH im Belag: {zahl(jetzt.ph)}. {jetzt.ph < KRITISCH ? "⚠ Säureangriff: Der Schmelz verliert Mineral." : jetzt.mineral < 99.7 ? "✓ Der Speichel bringt Mineral zurück." : "✓ Der Schmelz ist sicher."}
            </p>
            <p role="status" className="text-sm">Am ganzen Tag liegt der pH etwa <strong>{minutenUnter(v)} Minuten</strong> unter 5,5.</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm">Uhr<select className="input min-h-10 block" value={neu.zeit} onChange={e => setNeu({ ...neu, zeit: Number(e.target.value) })}>
                {ZEITEN.map(t => <option key={t} value={t}>{uhrzeit(t)}</option>)}
              </select></label>
              <label className="text-sm min-w-0 flex-1">Was<select className="input min-h-10 block w-full" value={neu.art} onChange={e => setNeu({ ...neu, art: e.target.value as Art })}>
                {WAHL.map(a => <option key={a} value={a}>{ARTEN[a].name}</option>)}
              </select></label>
              <button type="button" className="btn-secondary min-h-10" onClick={() => aendere([...essen, neu])}>dazulegen</button>
            </div>
            <ul aria-label="Der Tag" className="text-sm">
              {[...MAHLZEITEN.map(m => ({ ...m, nr: -1 })), ...essen.map((e, nr) => ({ ...e, name: ARTEN[e.art].name, nr }))].sort((a, b) => a.zeit - b.zeit).map(e => (
                <li key={`${e.nr}-${e.zeit}`} className="flex items-center justify-between gap-2 border-t border-line min-h-10">
                  <span>{uhrzeit(e.zeit)}: {e.name}</span>
                  {e.nr >= 0 && <button type="button" className="chip min-h-10 min-w-10" aria-label={`${e.name} um ${uhrzeit(e.zeit)} entfernen`}
                    onClick={() => aendere(essen.filter((_, i) => i !== e.nr))}>✕</button>}
                </li>
              ))}
            </ul>
            <div aria-label="Zähne putzen" className="flex flex-wrap gap-2">
              {(["morgens", "abends"] as const).map(w => (
                <button key={w} type="button" aria-pressed={putzen[w]} onClick={() => setPutzen({ ...putzen, [w]: !putzen[w] })}
                  className={`chip min-h-10 ${putzen[w] ? "chip-on" : ""}`}>🪥 {w} putzen ({uhrzeit(PUTZZEITEN[w])})</button>
              ))}
            </div>
            <div className="card p-3 flex flex-col gap-2">
              <h3 className="font-black">Aufgabe: Drei Süßigkeiten</h3>
              <p className="text-sm">Lege 3 Bonbons so auf den Tag, dass der Schmelz möglichst kurz in der Säure liegt. Es zählen nur Bonbons und Mahlzeiten, das Putzen zählt nicht mit.</p>
              <button type="button" className="btn-primary min-h-10 self-start" onClick={pruefe}>Prüfen</button>
              {geprueft && <p role="status" className={`text-sm ${geprueft.startsWith("Gelöst") ? "text-ok" : "text-warn"}`}>{geprueft}</p>}
            </div>
            <p className="text-xs text-muted">Ein Modell: Wie tief und wie lange der pH fällt, ist bei jedem Menschen und Lebensmittel etwas anders. Grübchen und Teilchen sind stark vergrößert dargestellt.</p>
          </>
        )}
        {stufe === "loch" && (
          <>
            <Schieber name="So weit ist das Loch" anzeige={loch === "fuellung" ? "Füllung" : LOECHER[loch][0]} wert={loch === "fuellung" ? 3 : loch} setze={n => setLoch(n as Loch)} min={0} max={4} />
            <button type="button" aria-pressed={loch === "fuellung"} onClick={() => setLoch(loch === "fuellung" ? 3 : "fuellung")}
              className={`chip min-h-10 ${loch === "fuellung" ? "chip-on" : ""}`}>🦷 Füllung zeigen</button>
            <p role="status" className="text-sm">{loch === "fuellung" ? FUELLUNG : LOECHER[loch][1]}</p>
            <p className="text-xs text-muted">Vereinfacht: Ein Loch entsteht über Monate oder Jahre, hier in der Furche der Kaufläche. Es kann auch zwischen zwei Zähnen beginnen.</p>
          </>
        )}
        <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
          {(stufe === "saeure" ? TEILE_BELAG : stufe === "loch" ? [...INNEN.slice(0, 3), "fuellung"] : TEILE_AUFBAU).map(id => (
            <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
              className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
          ))}
        </div>
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <Fragen id="zahn" thema="zum Zahn" fragen={FRAGEN} />
    </div>
  );
}
