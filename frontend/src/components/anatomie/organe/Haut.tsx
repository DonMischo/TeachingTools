"use client";
/** Blatt »Haut«: Aufbau eines Hautblocks, Wärmehaushalt bei Hitze und Kälte, die Fühler samt Spiel und Zweipunkt-Test. */
import { useRef, useState } from "react";
import { Blatt, Chips, Schieber, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { zeichneHaut } from "@/lib/anatomie/haut/bildHaut";
import { mitReiz, mitWaerme } from "@/lib/anatomie/haut/bildWarm";
import { FRAGEN } from "@/lib/anatomie/haut/fragen";
import { BEGINN, feuert, FUEHLER, RAETSEL, REIZE, RUNDE, spuertZwei, STELLEN, type Fuehler, type Reiz, type Stelle } from "@/lib/anatomie/haut/fuehlen";
import { TAETIGKEIT, waerme, type Luft, type Taetigkeit } from "@/lib/anatomie/haut/waerme";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";

const STUFEN = [["aufbau", "1 Aufbau"], ["warm", "2 Warm und kalt"], ["fuehlen", "3 Fühlen"]] as const;
type Stufe = (typeof STUFEN)[number][0];
const ARTEN = [["haare", "Haut mit Haaren"], ["finger", "Fingerkuppe"]] as const;
type Art = (typeof ARTEN)[number][0];

const HAAR_TEILE = ["pilus", "radix-pili", "folliculus-pili", "musculus-arrector-pili", "glandula-sebacea"];
const TEILE = [
  "stratum-corneum", "epidermis", "stratum-basale", "melanocytus", "dermis", "hypodermis", ...HAAR_TEILE,
  "glandula-sudorifera", "porus-sudorifer", "arteriola-cutanea", "venula-cutanea", "vas-capillare", "nervus-cutaneus", ...FUEHLER,
];
const TAETIG: [Taetigkeit, string][] = [["sitzen", "sitzen"], ["gehen", "gehen"], ["rennen", "rennen"]];
const LUEFTE: [Luft, string][] = [["trocken", "trockene Luft"], ["schwuel", "schwüle Luft"]];
const FOLGE = {
  gleich: ["text-ok", "Die Körpertemperatur bleibt gleich."],
  steigt: ["text-bad", "Der Körper wird wärmer: In der schwülen Luft verdunstet der Schweiß nicht schnell genug."],
  sinkt: ["text-info", "Der Körper wird kälter: Jetzt hilft Kleidung."],
} as const;

/** Zwei Spitzen über einem Feld aus Fühlern, in Millimetern; der Punktabstand entspricht der Schwelle. */
function Punktfeld({ schwelle, mm }: { schwelle: number; mm: number }) {
  const reihe = (ganz: number) => Array.from({ length: Math.floor(ganz / schwelle) + 1 }, (_, i) => (ganz - Math.floor(ganz / schwelle) * schwelle) / 2 + i * schwelle);
  return (
    <svg viewBox="0 0 70 44" role="img" aria-label={`Feld mit Fühlern im Abstand von etwa ${schwelle} mm und zwei Spitzen im Abstand von ${mm} mm`}
      className="w-full max-w-sm rounded-sm border border-line bg-surface">
      <g className="fill-accent">
        {reihe(68).flatMap(x => reihe(42).map(y => <circle key={`${x} ${y}`} cx={x + 1} cy={y + 1} r={0.55} />))}
      </g>
      <g className="stroke-fg fill-none" strokeWidth={0.7}>
        {[35 - mm / 2, 35 + mm / 2].map((x, i) => <g key={i}><circle cx={x} cy={22} r={2} /><path d={`M${x} 20V6`} /></g>)}
      </g>
    </svg>
  );
}

export default function Haut() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [stufe, setStufe] = useState<Stufe>("aufbau");
  const [art, setArt] = useState<Art>("haare");
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  const [pause, setPause] = useState(() => wenigBewegung());

  const [aussen, setAussen] = useState(20);
  const [taetig, setTaetig] = useState<Taetigkeit>("sitzen");
  const [luft, setLuft] = useState<Luft>("trocken");
  const [zeit, setZeit] = useState(0);
  const gesehen = useRef({ schweiss: false, frieren: false, gemeldet: false });

  const [reiz, setReiz] = useState<Reiz | null>(null);
  const [reizZeit, setReizZeit] = useState(0);
  /** Ratespiel: Nummer der Aufgabe, Fehler und letzte Antwort; null = noch nicht begonnen */
  const [spiel, setSpiel] = useState<{ nr: number; fehler: number; falsch: boolean } | null>(null);
  const [stelle, setStelle] = useState<Stelle>("finger");
  const [mm, setMm] = useState(10);
  const [erlebt, setErlebt] = useState<Partial<Record<Stelle, { eine?: true; zwei?: true }>>>({});

  const w = waerme(aussen, TAETIGKEIT[taetig], luft);
  const ref = useTakt(dt => {
    if (stufe === "warm") setZeit(t => t + dt);
    else setReizZeit(t => (t + dt) % RUNDE);
  }, stufe !== "aufbau" && !pause);

  const weite = Math.round(w.weite * 3);
  const bild = stufe === "aufbau" ? gemerkt(`haut-${art}`, () => zeichneHaut(art))
    : stufe === "warm" ? mitWaerme(gemerkt(`haut-warm-${weite}-${w.haareAuf}`, () => zeichneHaut("warm", weite, w.haareAuf)), w, weite, luft === "schwuel", zeit)
    : reiz ? mitReiz(gemerkt("haut-finger", () => zeichneHaut("finger")), reiz, reizZeit)
    : gemerkt("haut-finger", () => zeichneHaut("finger"));

  const antworte = (f: Fuehler) => {
    if (!spiel || spiel.nr >= RAETSEL.length) return;
    if (f !== RAETSEL[spiel.nr].fuehler) return setSpiel({ ...spiel, fehler: spiel.fehler + 1, falsch: true });
    const nr = spiel.nr + 1;
    setSpiel({ ...spiel, nr, falsch: false });
    if (nr === RAETSEL.length) {
      const ok = spiel.fehler <= 1;
      melden.geloest("haut-fuehler", ok, ok ? "Spiel »Welcher Fühler meldet sich?« geschafft" : `Spiel »Welcher Fühler meldet sich?«: ${spiel.fehler} Fehler`);
    }
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };
  /** Ein Tipp ins Bild zählt im Spiel als Antwort, die Teile-Knöpfe sind nur zum Nachsehen. */
  const tippe = (t: TeilImBild | null) => {
    waehle(t);
    if (stufe === "fuehlen" && t && FUEHLER.includes(t.teil as Fuehler)) antworte(t.teil as Fuehler);
  };
  const stelleEin = (grad: number, tun: Taetigkeit, feucht: Luft) => {
    setAussen(grad);
    setTaetig(tun);
    setLuft(feucht);
    const neu = waerme(grad, TAETIGKEIT[tun], feucht), g = gesehen.current;
    g.schweiss ||= neu.schweiss > 0;
    g.frieren ||= neu.haareAuf;
    if (g.gemeldet || !g.schweiss || !g.frieren) return;
    g.gemeldet = true;
    melden.erkundet("Haut bei Wärme und Kälte untersucht", "haut");
  };
  const taste = (s: Stelle, abstand: number) => {
    setStelle(s);
    setMm(abstand);
    setErlebt(e => ({ ...e, [s]: { ...e[s], [spuertZwei(s, abstand) ? "zwei" : "eine"]: true } }));
  };

  const knoepfe = (ids: readonly string[]) => (
    <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
      {ids.map(id => (
        <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
          className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
      ))}
    </div>
  );
  const bewegung = (schritt: () => void) => (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-primary min-h-10" onClick={() => setPause(!pause)}>{pause ? "▶ Weiter" : "⏸ Anhalten"}</button>
      <button type="button" className="btn-secondary min-h-10" onClick={() => { setPause(true); schritt(); }}>⏭ Schritt</button>
    </div>
  );
  const balken = (titel: string, teile: [string, number, string][]) => (
    <div className="text-sm">
      <p className="font-bold">{titel}: {Math.round(teile.reduce((n, t) => n + t[1], 0))} W</p>
      <div className="flex h-4 gap-px" aria-hidden="true">
        {teile.map(([was, watt, farbe]) => <div key={was} className={farbe} style={{ width: `${watt / 9}%` }} />)}
      </div>
      <p className="text-xs text-muted">{teile.filter(t => t[1] > 0).map(([was, watt]) => `${was} ${Math.round(watt)} W`).join(" · ")}</p>
    </div>
  );
  const frage = spiel && RAETSEL[spiel.nr];

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={STUFEN} gewaehlt={stufe} setze={s => { setStufe(s); setGewaehlt(null); }} />
      <Blatt bild={<Buehne bild={bild} name={stufe === "warm" ? "Haut bei Wärme und Kälte" : stufe === "fuehlen" || art === "finger" ? "Haut der Fingerkuppe" : "Haut mit Haaren"} onTipp={tippe} />}>
        {stufe === "aufbau" && (
          <>
            <Chips wahl={ARTEN} gewaehlt={art} setze={a => { setArt(a); setGewaehlt(null); }} />
            <p className="text-sm">{art === "haare"
              ? "Ein Stück Haut, vorn aufgeschnitten. Von außen nach innen liegen Oberhaut, Lederhaut und Unterhaut. Tippe auf die Teile."
              : "Auf der Fingerkuppe ist die Hornschicht viel dicker und bildet Leisten, den Fingerabdruck. Hier wachsen keine Haare und es gibt keine Talgdrüsen. Dafür sitzen hier viele Meissner-Körperchen, und die Schweißporen münden auf den Leisten."}</p>
            {knoepfe(art === "haare" ? TEILE : TEILE.filter(id => !HAAR_TEILE.includes(id)))}
            <p className="text-sm">Die Oberhaut erneuert sich in etwa 4 Wochen. Bei Erwachsenen ist die Haut etwa 1,5 bis 2 m² groß.</p>
            <p className="text-sm">Hautfarbe: Alle Menschen haben etwa gleich viele Pigmentzellen. Es kommt darauf an, wie viel vom Farbstoff Melanin sie bilden und welche Art. Melanin schützt die Zellkerne vor UV-Licht.</p>
            <p className="text-xs text-muted">Vereinfacht: Feine Teile sind viel größer gezeichnet als in echt, und es sind viel weniger.</p>
          </>
        )}
        {stufe === "warm" && (
          <>
            <Schieber name="Außentemperatur" anzeige={`${aussen} °C`} wert={aussen} setze={n => stelleEin(n, taetig, luft)} min={0} max={45} />
            <Chips wahl={TAETIG} gewaehlt={taetig} setze={t => stelleEin(aussen, t, luft)} />
            <Chips wahl={LUEFTE} gewaehlt={luft} setze={l => stelleEin(aussen, taetig, l)} />
            {balken("Wärme, die entsteht", [["im Körper", w.erzeugt, "bg-bad"], ["durch Zittern", w.zittern, "bg-warn"], ["aus der heißen Luft", Math.max(0, -w.trocken), "bg-accent"]])}
            {balken("Wärme, die weggeht", [["trocken an die Luft", Math.max(0, w.trocken), "bg-info"], ["durch Verdunsten", w.verdunstet, "bg-ok"]])}
            <div role="status" className="text-sm space-y-1">
              <p className={`font-bold ${FOLGE[w.folge][0]}`}>{FOLGE[w.folge][1]}</p>
              <p>Blutgefäße: {w.weite === 0 ? "eng" : w.weite === 1 ? "weit" : "mittel weit"}.
                {w.schweiss > 0 && ` Schweiß: ${w.schweiss < 0.1 ? "weniger als 0,1" : `etwa ${zahl(w.schweiss)}`} l je Stunde.`}
                {w.haareAuf && " Die Haare stellen sich auf (Gänsehaut)."}
                {w.zittern > 0 && " Die Muskeln zittern und machen Wärme."}</p>
            </div>
            {bewegung(() => setZeit(t => t + 0.3))}
            <p className="text-sm">Schweiß ist auch eine Ausscheidung: etwa 99 % Wasser, dazu Kochsalz, etwas Harnstoff und Milchsäure. Ohne Anstrengung gehen etwa 0,5 l Wasser am Tag über die Haut. Das wichtigste Ausscheidungsorgan sind die Nieren, siehe Blatt »Niere«.</p>
            <p className="text-xs text-muted">Ein Modell für Erwachsene mit leichter Kleidung. Es rechnet mit einem Zustand, der sich nicht mehr ändert.</p>
          </>
        )}
        {stufe === "fuehlen" && (
          <>
            <Chips wahl={REIZE.map(r => [r.id, r.name] as const)} gewaehlt={reiz} setze={r => {
              setReiz(r);
              setReizZeit(wenigBewegung() ? BEGINN + 0.2 : 0);
            }} />
            <p role="status" className="text-sm">{reiz ? REIZE.find(r => r.id === reiz)!.text : "Wähle einen Reiz. Ein Ring zeigt, welcher Fühler sich meldet."}</p>
            {reiz && <p className="text-sm text-muted" aria-live="off">{feuert(reiz, reizZeit) ? "Jetzt laufen Impulse die Nervenfaser entlang zum Rückenmark und Gehirn." : "Gerade sendet der Fühler keine neuen Impulse."}</p>}
            {reiz && bewegung(() => setReizZeit(t => (t + 0.4) % RUNDE))}
            {knoepfe(FUEHLER)}
            <p className="text-xs text-muted">Vereinfacht: In echt melden sich meist mehrere Arten von Fühlern zugleich. Gezeigt ist die, die am stärksten antwortet.</p>
          </>
        )}
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      {stufe === "fuehlen" && (
        <>
          <section aria-label="Spiel" className="card p-4 flex flex-col gap-2">
            <h3 className="font-black">Welcher Fühler meldet sich?</h3>
            {frage && (
              <>
                <p role="status" className="text-sm"><strong>{spiel.nr + 1} von {RAETSEL.length}:</strong> {frage.text}</p>
                <p className="text-xs text-muted">Tippe auf den Fühler im Bild oder wähle hier.</p>
                <div className="flex flex-wrap gap-2">
                  {FUEHLER.map(f => <button key={f} type="button" className="chip min-h-10" onClick={() => antworte(f)}>{name(teil(f), namen)}</button>)}
                </div>
                {spiel.falsch && <p role="status" className="text-sm text-warn">Noch nicht. Probiere oben die Reize aus und lies, wer sich meldet.</p>}
              </>
            )}
            {spiel && !frage && <p role="status" className={`text-sm font-bold ${spiel.fehler <= 1 ? "text-ok" : "text-warn"}`}>Fertig, mit {spiel.fehler} {spiel.fehler === 1 ? "Fehler" : "Fehlern"}. {spiel.fehler <= 1 ? "Geschafft!" : "Mit höchstens einem Fehler ist es geschafft."}</p>}
            {!frage && <button type="button" className="btn-primary min-h-10 self-start" onClick={() => setSpiel({ nr: 0, fehler: 0, falsch: false })}>{spiel ? "Noch einmal" : "Spiel starten"}</button>}
          </section>

          <section aria-label="Zweipunkt-Test" className="card p-4 flex flex-col gap-2">
            <h3 className="font-black">Zweipunkt-Test</h3>
            <Chips wahl={STELLEN.map(s => [s.id, s.name] as const)} gewaehlt={stelle} setze={s => taste(s, mm)} />
            <Schieber name="Abstand der Spitzen" anzeige={`${mm} mm`} wert={mm} setze={n => taste(stelle, n)} min={1} max={60} />
            <Punktfeld schwelle={STELLEN.find(s => s.id === stelle)!.schwelle} mm={mm} />
            <p role="status" className="text-sm font-bold">{spuertZwei(stelle, mm) ? "Du spürst zwei Spitzen." : "Du spürst nur eine Spitze."}</p>
            <p className="text-sm">Die Punkte stehen für Fühler: dicht auf der Fingerkuppe, weit auseinander am Rücken. Zwei Spitzen merkst du erst, wenn sie weit genug auseinander liegen.</p>
            <table aria-label="Gefunden" className="w-full text-sm">
              <thead><tr className="text-left text-muted"><th scope="col" className="py-1">Stelle</th><th scope="col">zwei Spitzen ab</th></tr></thead>
              <tbody>
                {STELLEN.map(s => (
                  <tr key={s.id} className="border-t border-line">
                    <th scope="row" className="py-1 text-left font-bold">{s.name}</th>
                    <td>{erlebt[s.id]?.eine && erlebt[s.id]?.zwei ? `etwa ${s.schwelle} mm` : "noch offen"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm">Probiert es zu zweit mit zwei stumpfen Bleistiftspitzen: sanft aufsetzen, ohne hinzusehen.</p>
            <p className="text-xs text-muted">Ein Modell. Die echten Werte sind bei jedem Menschen etwas verschieden.</p>
          </section>
        </>
      )}

      <Fragen id="haut" thema="zur Haut" fragen={FRAGEN} />
    </div>
  );
}
