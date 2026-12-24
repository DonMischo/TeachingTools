"use client";
/** Blatt »Gelenkarten«: fünf Gelenkmodelle zum Bewegen, Beispiele im Körper und eine Zuordnungsaufgabe. */
import { useRef, useState } from "react";
import { Blatt, Chips, Schieber } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Buehne, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { art, ARTEN, AUFGABEN, vorfuehren, type Art } from "@/lib/anatomie/gelenk/arten";
import { zeichneGelenk } from "@/lib/anatomie/gelenk/modelle";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";

const ruhe = (id: Art) => art(id).achsen.map(() => 0);

export default function Gelenkarten() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [id, setId] = useState<Art>("kugel");
  const [winkel, setWinkel] = useState(() => ruhe("kugel"));
  /** nächste Stellung beim Vorführen; null = steht */
  const [lauf, setLauf] = useState<number | null>(null);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const gemeldet = useRef(false);
  const a = art(id);
  const wenig = wenigBewegung();

  const bewegt = () => {
    if (gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Gelenkarten ausprobiert", "gelenkarten");
  };
  const ref = useTakt(() => {
    const folge = vorfuehren(a, true);
    if (lauf === null) return;
    setWinkel(folge[lauf]);
    setLauf(lauf + 1 < folge.length ? lauf + 1 : null);
  }, !wenig && lauf !== null);
  const zeige = () => {
    bewegt();
    if (!wenig) return setLauf(lauf === null ? 0 : null);
    // wenig Bewegung: je Klick zur nächsten Endstellung
    const folge = vorfuehren(a, false), n = (lauf ?? 0) % folge.length;
    setWinkel(folge[n]);
    setLauf(n + 1);
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  const nenne = (t: string) => name(teil(t), namen);

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={ARTEN.map(x => [x.id, x.name] as const)} gewaehlt={id} setze={neu => {
        setId(neu);
        setWinkel(ruhe(neu));
        setLauf(null);
        setGewaehlt(null);
      }} />
      <Blatt bild={<>
        <Buehne bild={zeichneGelenk(id, winkel, a.modell.fest, a.modell.bewegt)} name={`Modell ${a.name}`} onTipp={waehle} />
        <p className="text-sm text-muted">
          Vorbild: {a.modell.wo}. Unten fest: {nenne(a.modell.fest)}. Bewegt: {nenne(a.modell.bewegt)}. Blaugrau ist der Knorpel.
        </p>
      </>}>
        <h3 className="font-black">{a.name}: {a.achsen.length === 1 ? "1 Achse" : `${a.achsen.length} Achsen`}</h3>
        {a.auch && <p className="text-sm">Auch {a.auch} genannt.</p>}
        <p className="text-sm">{a.vergleich}</p>
        {a.achsen.map((achse, i) => (
          <Schieber key={achse.name} name={achse.name} anzeige={`${winkel[i]}°`} wert={winkel[i]} min={achse.min} max={achse.max}
            setze={w => { bewegt(); setLauf(null); setWinkel(winkel.map((v, j) => (j === i ? w : v))); }} />
        ))}
        {a.nicht.map(n => (
          <p key={n.name} className="text-sm text-muted border border-dashed border-line rounded-xl px-3 py-2">
            <span aria-hidden>✕ </span><strong>{n.name}: geht nicht.</strong> {n.grund}
          </p>
        ))}
        <button type="button" className="btn-primary min-h-10" onClick={zeige}>
          {!wenig && lauf !== null ? "⏸ Anhalten" : "▶ Vorführen"}
        </button>
      </Blatt>

      <section aria-label="Hier im Körper" className="card p-4 flex flex-col gap-2">
        <h3 className="font-black">Hier im Körper</h3>
        {a.beispiele.map(b => (
          <div key={b.wo} className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold">{b.wo}</span>
            {b.teile.map(t => (
              <button key={t} type="button" aria-pressed={gewaehlt?.teil === t} onClick={() => waehle({ teil: t })}
                className={`chip min-h-10 ${gewaehlt?.teil === t ? "chip-on" : ""}`}>{nenne(t)}</button>
            ))}
          </div>
        ))}
        <p className="text-sm"><strong>Probier es aus.</strong> {a.probier}</p>
      </section>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <div className="text-sm flex flex-col gap-1">
        <p>Es gibt auch Mischformen. Das Knie ist ein Drehscharniergelenk: Gebeugt lässt es sich ein wenig drehen. Die flachen Gelenke zwischen den kleinen Hand- und Fußwurzelknochen verschieben sich nur ein wenig.</p>
        <p className="text-xs text-muted">Vereinfacht: Die Modelle zeigen nur die Form der Gelenkflächen. Bänder, Kapsel und Muskeln fehlen, die Winkel sind nur ungefähr. Am Ellenbogen ist der Ring um die Speiche zum großen Teil ein Band. Am Handgelenk bilden mehrere Handwurzelknochen zusammen den ovalen Kopf.</p>
      </div>

      <Zuordnen />
    </div>
  );
}

function Zuordnen() {
  const melden = useSimMelden();
  const [folge, setFolge] = useState(() => AUFGABEN.map((_, i) => i));
  const [nr, setNr] = useState(0);
  const [wahl, setWahl] = useState<Art | null>(null);
  const [treffer, setTreffer] = useState(0);
  const aufgabe = AUFGABEN[folge[nr]];
  const fertig = nr === folge.length - 1 && wahl !== null;

  const waehle = (w: Art) => {
    const n = treffer + (w === aufgabe.art ? 1 : 0);
    setWahl(w);
    setTreffer(n);
    if (nr === folge.length - 1) melden.geloest("gelenkarten", n === folge.length, `Gelenkarten zugeordnet: ${n} von ${folge.length} richtig`);
  };
  const nochmal = () => {
    const neu = [...folge];
    for (let i = neu.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [neu[i], neu[j]] = [neu[j], neu[i]];
    }
    setFolge(neu);
    setNr(0);
    setWahl(null);
    setTreffer(0);
  };

  return (
    <section aria-label="Gelenke zuordnen" className="card p-4 flex flex-col gap-2">
      <h3 className="font-black">Welche Gelenkart ist das?</h3>
      <p className="text-sm"><span className="text-muted">{nr + 1} von {folge.length}</span> <strong>{aufgabe.wo}</strong></p>
      <div className="flex flex-wrap gap-2">
        {ARTEN.map(x => (
          <button key={x.id} type="button" disabled={wahl !== null} aria-pressed={wahl === x.id} onClick={() => waehle(x.id)}
            className={`chip min-h-10 ${wahl === x.id ? "chip-on" : ""}`}>{x.name}</button>
        ))}
      </div>
      <p role="status" className={`text-sm font-bold ${wahl === aufgabe.art ? "text-ok" : "text-bad"}`}>
        {wahl && `${wahl === aufgabe.art ? "✓ Richtig." : `✕ Noch nicht. Es ist ein ${art(aufgabe.art).name}.`} ${aufgabe.grund}`}
      </p>
      {wahl && !fertig && <button type="button" className="btn-primary min-h-10 self-start" onClick={() => { setNr(nr + 1); setWahl(null); }}>Weiter</button>}
      {fertig && (
        <>
          <p className="text-sm">Du hast {treffer} von {folge.length} richtig zugeordnet.</p>
          <button type="button" className="btn-secondary min-h-10 self-start" onClick={nochmal}>Nochmal</button>
        </>
      )}
    </section>
  );
}
