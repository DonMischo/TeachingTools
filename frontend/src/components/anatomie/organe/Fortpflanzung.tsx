"use client";
/** Blatt »Fortpflanzung«: Organe als Schnittschema, der Zyklus im Modell und die Zeit vor der Geburt. */
import { useRef, useState, type ReactNode } from "react";
import { Blatt, Chips, Schieber, Werte, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { Reihenfolge } from "@/components/anatomie/ohr/Reihenfolge";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { beginn, mitPunkt, station, WEG_EIZELLE, WEG_SPERMIEN, zeichneMaennlich, zeichneWeiblich } from "@/lib/anatomie/fortpflanzung/bildOrgane";
import { zeichen, zeichneEinnistung, zeichneGebaermutter, zeichneKeimling, zeichneZellen, zottenBild } from "@/lib/anatomie/fortpflanzung/bildWachsen";
import { zyklusBild } from "@/lib/anatomie/fortpflanzung/bildZyklus";
import { FRAGEN } from "@/lib/anatomie/fortpflanzung/fragen";
import { schwangerschaftswoche, STATIONEN, type Stoff } from "@/lib/anatomie/fortpflanzung/wachsen";
import { eisprung, hormon, lage, LAENGE, schleimhaut, type Hormon } from "@/lib/anatomie/fortpflanzung/zyklus";
import { name, teil } from "@/lib/anatomie/teile";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [["organe", "1 Organe"], ["zyklus", "2 Zyklus"], ["geburt", "3 Vor der Geburt"]] as const;
type Stufe = (typeof STUFEN)[number][0];

const ORGANE = {
  weiblich: {
    weg: WEG_EIZELLE, knopf: "Weg der Eizelle", zeichne: zeichneWeiblich,
    teile: ["ovarium", "folliculus-ovaricus", "corpus-luteum", "tuba-uterina", "uterus", "endometrium", "cervix-uteri", "ostium-uteri", "vagina", "ovocytus"],
    text: [
      "Von vorn gesehen und aufgeschnitten. Die rechte Körperseite liegt links im Bild.",
      "In den Eierstöcken reifen die Eizellen. Sie bilden die Hormone Östrogen und Progesteron. Die Eileiter bringen eine Eizelle zur Gebärmutter. In der Gebärmutter kann ein Kind heranwachsen. Die Scheide führt nach außen.",
      "Für die Befruchtung gelangen Spermien in die Scheide und schwimmen durch die Gebärmutter in den Eileiter.",
      "Außen liegen die Vulvalippen und die Klitoris. Sie sind hier nicht gezeichnet.",
    ],
  },
  maennlich: {
    weg: WEG_SPERMIEN, knopf: "Weg der Spermien", zeichne: zeichneMaennlich,
    teile: ["testis", "epididymis", "scrotum", "ductus-deferens", "glandula-vesiculosa", "prostata", "urethra", "corpus-cavernosum", "penis", "vesica-urinaria", "spermatozoon"],
    text: [
      "Ein Schema der Gänge, von vorn gesehen. Die rechte Körperseite liegt links im Bild.",
      "In den Hoden entstehen die Spermien und das Hormon Testosteron. Im Nebenhoden reifen die Spermien. Der Samenleiter bringt sie zur Harnröhre. Bläschendrüse und Vorsteherdrüse geben Flüssigkeit dazu.",
      "Die Hoden liegen außerhalb des Bauches, weil die Bildung der Spermien es etwa 2 bis 4 °C kühler braucht.",
    ],
  },
};
type Art = keyof typeof ORGANE;

const KURVEN: { id: Hormon; name: string; farbe: string; strich?: string }[] = [
  { id: "oestrogen", name: "Östrogen (durchgezogen)", farbe: "text-accent" },
  { id: "progesteron", name: "Progesteron (lang gestrichelt)", farbe: "text-ok", strich: "10 4" },
  { id: "lh", name: "LH (gepunktet)", farbe: "text-warn", strich: "2 3" },
  { id: "fsh", name: "FSH (Strich und Punkt)", farbe: "text-info", strich: "8 3 2 3" },
];

const STOFFE: [Stoff, string][] = [
  ["o2", "Sauerstoff: weißblaues Kreuz"], ["naehr", "Nährstoffe: gelbes Sechseck"], ["co2", "Kohlenstoffdioxid: graues Quadrat"],
  ["harnstoff", "Harnstoff: grüne Raute"], ["alkohol", "Alkohol: violettes Dreieck"],
];

const chip = (an: boolean) => `chip min-h-10 ${an ? "chip-on" : ""}`;

export default function Fortpflanzung() {
  const { namen, klasse } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("organe");
  const [art, setArt] = useState<Art>("weiblich");
  const [weg, setWeg] = useState<number | null>(null);
  const [tag, setTag] = useState(1);
  const [laenge, setLaenge] = useState(28);
  const [befruchtet, setBefruchtet] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [takt, setTakt] = useState(0);
  const [nr, setNr] = useState(0);
  const [zahlZellen, setZahlZellen] = useState<1 | 2 | 4 | 8>(1);
  const [austausch, setAustausch] = useState(false);
  const [alkohol, setAlkohol] = useState(false);
  const [pause, setPause] = useState(() => wenigBewegung());
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const gemeldet = useRef(false);

  const zumTag = (t: number) => {
    setTag(t);
    if (t < laenge || gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Einen Zyklus durchgespielt", "fortpflanzung");
  };
  const ref = useTakt(() => {
    setTakt(t => t + 1);
    if (stufe === "organe" && weg !== null && !wenigBewegung()) setWeg(w => Math.min(1, w! + 0.006));
    // etwa 0,6 s je Tag
    if (stufe === "zyklus" && laeuft && takt % 9 === 8) {
      zumTag(Math.min(laenge, tag + 1));
      if (tag + 1 >= laenge) setLaeuft(false);
    }
  }, stufe === "organe" ? weg !== null : stufe === "zyklus" ? laeuft || tag <= 5 && !wenigBewegung() : austausch && !pause);

  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  const teileWahl = (ids: string[]) => (
    <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
      {ids.map(id => (
        <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
          className={chip(gewaehlt?.teil === id)}>{name(teil(id), namen)}</button>
      ))}
    </div>
  );
  const buehne = (bild: PixelBild, was: string, unter?: ReactNode) => <Buehne bild={bild} name={was} onTipp={waehle}>{unter}</Buehne>;

  const organ = ORGANE[art];
  const organBild = () => {
    const b = gemerkt(`fp-${art}`, organ.zeichne);
    return weg === null ? b : mitPunkt(b, organ.weg, weg);
  };
  const stelle = weg === null ? 0 : station(organ.weg, weg);
  const s = STATIONEN[nr];

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={w => { setStufe(w); setGewaehlt(null); setLaeuft(false); }} />

      {stufe === "organe" && (
        <Blatt bild={<>
          <Chips wahl={[["weiblich", "weibliche Organe"], ["maennlich", "männliche Organe"]] as const} gewaehlt={art}
            setze={a => { setArt(a); setWeg(null); setGewaehlt(null); }} />
          {buehne(organBild(), art === "weiblich" ? "Weibliche Geschlechtsorgane im Schnitt" : "Männliche Geschlechtsorgane im Schnitt")}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={weg !== null} className={chip(weg !== null)} onClick={() => setWeg(weg === null ? 0 : null)}>{organ.knopf}</button>
            {weg !== null && (
              <button type="button" className="btn-secondary min-h-10"
                onClick={() => setWeg(stelle + 1 < organ.weg.stationen.length ? beginn(organ.weg, stelle + 1) : 0)}>⏭ Nächste Station</button>
            )}
          </div>
          <p role="status" className="text-sm font-bold">{weg === null ? "" : organ.weg.stationen[stelle][1]}</p>
        </>}>
          {organ.text.map(t => <p key={t} className="text-sm">{t}</p>)}
          {teileWahl(organ.teile)}
          <p className="text-xs text-muted">Stark vereinfacht. Größe und Lage der Organe sind bei jedem Menschen etwas verschieden.</p>
        </Blatt>
      )}
      {stufe === "organe" && (
        <section aria-label="Körper sind verschieden" className="card p-4 flex flex-col gap-2">
          <h3 className="font-black">Körper sind verschieden</h3>
          <p className="text-sm">Organe unterscheiden sich von Mensch zu Mensch in Größe, Form und Lage. In den ersten Wochen haben alle Embryos die gleichen Anlagen. Daraus wachsen Eierstöcke oder Hoden.</p>
          <p className="text-sm">Nicht jeder Körper passt genau zu einem der beiden Bilder. Es gibt angeborene Varianten der Geschlechtsentwicklung. Menschen mit solchen Varianten nennt man intergeschlechtlich. Das ist keine Krankheit.</p>
          <p className="text-sm">Wie jemand sich fühlt und lebt, kann man an einem Organbild nicht ablesen.</p>
        </section>
      )}

      {stufe === "zyklus" && (
        <Blatt bild={<>
          {buehne(zyklusBild(tag, laenge, befruchtet, wenigBewegung() ? 0 : takt), "Eierstock, Eileiter und halbe Gebärmutter im Zyklus")}
          <svg viewBox="0 0 300 100" role="img" aria-label="Hormone im Zyklus, vereinfacht" className="w-full">
            <rect x="0" y="0" width={(4 / (laenge - 1)) * 300} height="100" className="fill-current text-bad opacity-15" />
            {KURVEN.filter(k => k.id !== "fsh" || klasse === 10).map(k => (
              <polyline key={k.id} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={k.strich} className={k.farbe}
                points={Array.from({ length: laenge }, (_, i) => `${(i / (laenge - 1)) * 300},${96 - 68 * hormon(k.id, i + 1, laenge, befruchtet)}`).join(" ")} />
            ))}
            <line data-testid="tagesmarke" x1={((tag - 1) / (laenge - 1)) * 300} x2={((tag - 1) / (laenge - 1)) * 300} y1="0" y2="100" stroke="currentColor" strokeWidth="1.5" className="text-fg" />
          </svg>
          <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {KURVEN.filter(k => k.id !== "fsh" || klasse === 10).map(k => (
              <li key={k.id} className="flex items-center gap-1">
                <svg width="28" height="6" aria-hidden className={k.farbe}><line x1="0" x2="28" y1="3" y2="3" stroke="currentColor" strokeWidth="2" strokeDasharray={k.strich} /></svg>{k.name}
              </li>
            ))}
            <li className="text-muted">Getönte Fläche: Blutung</li>
          </ul>
        </>}>
          <Chips wahl={[["ohne", "ohne Befruchtung"], ["mit", "mit Befruchtung"]] as const} gewaehlt={befruchtet ? "mit" : "ohne"} setze={w => setBefruchtet(w === "mit")} />
          <Schieber name="Tag" anzeige={`${tag} von ${laenge}`} wert={tag} setze={zumTag} min={1} max={laenge} />
          <Schieber name="Länge des Zyklus" anzeige={`${laenge} Tage`} wert={laenge} min={LAENGE.von} max={LAENGE.bis}
            setze={l => { setLaenge(l); setTag(Math.min(tag, l)); }} />
          <button type="button" className="btn-primary min-h-10" onClick={() => { if (!laeuft && tag >= laenge) setTag(1); setLaeuft(!laeuft); }}>
            {laeuft ? "⏸ Anhalten" : "▶ Abspielen"}
          </button>
          <p role="status" aria-live={laeuft ? "off" : "polite"} className="text-sm font-bold">{lage(tag, laenge, befruchtet)}</p>
          <Werte werte={[["Eisprung im Modell", `Tag ${eisprung(laenge)}`], ["Schleimhaut", `etwa ${zahl(schleimhaut(tag, laenge, befruchtet), 0)} mm`]]} />
          {teileWahl(["folliculus-ovaricus", "ovocytus", "corpus-luteum", "endometrium", "tuba-uterina", "ostium-uteri"])}
          <p className="text-sm">Ein Modell, kein bestimmter Mensch. Echte Zyklen schwanken, vor allem in den ersten Jahren. Mit diesem Modell kann man keine fruchtbaren Tage berechnen.</p>
          <p className="text-xs text-muted">Die Eizelle ist stark vergrößert. Die Hormonkurven zeigen nur, wann viel und wann wenig da ist.</p>
        </Blatt>
      )}

      {stufe === "geburt" && (
        <Blatt bild={<>
          {nr === 0 && <>
            <Chips wahl={[["1", "Eizelle"], ["2", "2 Zellen"], ["4", "4 Zellen"], ["8", "8 Zellen"]] as const} gewaehlt={`${zahlZellen}`}
              setze={w => setZahlZellen(Number(w) as 1 | 2 | 4 | 8)} />
            {buehne(gemerkt(`fp-zellen-${zahlZellen}`, () => zeichneZellen(zahlZellen)), "Befruchtete Eizelle, stark vergrößert")}
          </>}
          {nr === 1 && buehne(gemerkt("fp-einnistung", zeichneEinnistung), "Blastozyste nistet sich ein, stark vergrößert")}
          {s.px && buehne(gemerkt(`fp-woche-${s.woche}`, () => zeichneGebaermutter(s)), `Gebärmutter in Woche ${s.woche}`, (
            <div className="text-xs text-muted pt-1">
              <div data-testid="massstab" className="h-1.5 border-x-2 border-b-2 border-line" style={{ width: `${((5 * s.px) / 260) * 100}%` }} />
              Maßstab: 5 cm
            </div>
          ))}
          {s.woche === 4 && <>
            {buehne(gemerkt("fp-keimling", zeichneKeimling), "Keimling mit 4 Wochen, stark vergrößert")}
            <p className="text-xs text-muted">Derselbe Keimling stark vergrößert, mit Herz, Auge und den Knospen für Arme und Beine.</p>
          </>}
        </>}>
          <Schieber name="Wochen nach der Befruchtung" anzeige={s.woche === 1 ? "1 Woche" : `${s.woche} Wochen`} wert={nr} min={0} max={STATIONEN.length - 1}
            setze={n => { setNr(n); setGewaehlt(null); }} />
          <p role="status" className="text-sm font-bold">{s.neu}</p>
          {s.cm && <Werte werte={[["Scheitel bis Steiß", `etwa ${zahl(s.cm, s.cm < 1 ? 1 : 0)} cm`], ...(s.g ? [["Masse", `etwa ${s.g} g`] as [string, string]] : [])]} />}
          <p className="text-sm">Ärztinnen und Ärzte zählen ab der letzten Blutung, also 2 Wochen mehr: {schwangerschaftswoche(s.woche)}. Schwangerschaftswoche.</p>
          <p className="text-sm">Beim Ultraschall machen Schallwellen ein Bild vom Inneren. So wird geprüft, ob das Kind wächst und wie es liegt.</p>
          {teileWahl(nr === 0 ? ["ovocytus", "embryo"] : nr === 1 ? ["embryo", "endometrium"]
            : [s.woche <= 8 ? "embryo" : "fetus", "placenta", "funiculus-umbilicalis", "amnion", "liquor-amnioticus", "uterus", "ostium-uteri"])}
          <p className="text-xs text-muted">Stark vereinfacht. Jedes Kind wächst etwas anders. Rot in der Nabelschnur: sauerstoffreiches Blut zum Kind (eine Vene). Blau: sauerstoffarmes Blut zum Mutterkuchen (zwei Arterien).</p>
        </Blatt>
      )}
      {stufe === "geburt" && (
        <section aria-label="Mutterkuchen" className="card p-4 flex flex-col gap-2">
          <h3 className="font-black">Mutterkuchen (Plazenta)</h3>
          <p className="text-sm">Zotten mit den Haargefäßen des Kindes baden im Blut der Mutter. Eine dünne Wand trennt beide: Das Blut mischt sich nicht.</p>
          <button type="button" aria-pressed={austausch} className={`${chip(austausch)} self-start`} onClick={() => setAustausch(!austausch)}>Austausch ansehen</button>
          {austausch && <>
            {buehne(zottenBild(takt, alkohol), "Zotte im Blut der Mutter")}
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={alkohol} className={chip(alkohol)} onClick={() => setAlkohol(!alkohol)}>Alkohol</button>
              <button type="button" className="btn-primary min-h-10" onClick={() => setPause(!pause)}>{pause ? "▶ Weiter" : "⏸ Anhalten"}</button>
              <button type="button" className="btn-secondary min-h-10" onClick={() => { setPause(true); setTakt(t => t + 6); }}>⏭ Schritt</button>
            </div>
            <p className="text-sm">Sauerstoff und Nährstoffe gehen zum Kind. Kohlenstoffdioxid und Harnstoff gehen zur Mutter. Rote Blutkörperchen wechseln nie die Seite.</p>
            <p className="text-xs text-muted">Ein Modell: Die Teilchen sind in echt viel kleiner und viel zahlreicher.</p>
            {alkohol && <p role="status" className="text-sm font-bold text-warn">Alkohol, Nikotin und manche Medikamente gelangen auch zum Kind. Darum ist Alkohol in der Schwangerschaft gefährlich für das Kind.</p>}
            <ul aria-label="Legende" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {STOFFE.filter(([a]) => alkohol || a !== "alkohol").map(([a, text]) => (
                <li key={a} className="flex items-center gap-1">
                  <span className="w-5"><Leinwand bild={gemerkt(`fp-zeichen-${a}`, () => zeichen(a))} name={`Zeichen für ${text.split(":")[0]}`} maxStufe={3} /></span>{text}
                </li>
              ))}
              <li>Große rote Scheiben: Blut der Mutter. Kleine im Haargefäß: Blut des Kindes.</li>
            </ul>
            {teileWahl(["villus-chorialis", "vas-capillare", "placenta", "erythrocytus"])}
          </>}
        </section>
      )}

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <Reihenfolge
        namen={["Eisprung", "Eizelle im Eileiter", "Spermium trifft Eizelle", "Zellen teilen sich", "Keim wandert zur Gebärmutter", "Keim nistet sich ein"]}
        texte={{
          id: "einnistung", mischung: [3, 0, 5, 2, 4, 1], titel: "Von der Eizelle zur Einnistung: Tippe der Reihe nach",
          geschafft: "Weg zur Einnistung richtig geordnet", offen: "Weg zur Einnistung noch nicht richtig geordnet",
          richtig: "Richtig: So kommt es zur Einnistung.", falsch: "Noch nicht. Sieh dir im Zyklus »mit Befruchtung« Tag für Tag an.",
        }} />
      <Fragen id="fortpflanzung" thema="zur Fortpflanzung" fragen={FRAGEN} />
    </div>
  );
}
