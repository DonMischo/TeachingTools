"use client";
/** Zucht: Falter über Generationen kreuzen. Keimzellen von Hand oder vom Zufall, beide aus derselben Teilung. */
import { useMemo, useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { type Genom, type Strang } from "@/lib/zellteilung/chromosom";
import { zellen, type Teilung } from "@/lib/zellteilung/teilung";
import { AUFTRAEGE, AUFTRAG_FREI, beschreibe, gelege, geschlecht, keimzelle, merkmale, schluepft, verschmelze, type Auftrag, type Falter } from "@/lib/zellteilung/zucht";
import { dazu, type BlattProps } from "@/lib/zellteilung/sitzung";
import { FalterFoto, falterName } from "./FalterFoto";
import { Werkbank } from "./Werkbank";
import { Satz } from "./Zeichnung";

const EIER = 12;
const alleAuftraege = [...AUFTRAEGE, AUFTRAG_FREI];
const anfang = (a: Auftrag): Falter[] => a.start.map((genom, id) => ({ id, genom, generation: 0 }));

export default function Zucht({ fortschritt, aendere }: BlattProps) {
  const [id, setId] = useState(AUFTRAEGE[0].id), [neu, setNeu] = useState(0), auftrag = alleAuftraege.find(a => a.id === id)!;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Zuchtaufträge">
        {alleAuftraege.map(a => <button key={a.id} type="button" aria-pressed={a.id === id} className={`chip ${a.id === id ? "chip-on" : ""}`} onClick={() => setId(a.id)}>{fortschritt.geloest.includes(`zucht:${a.id}`) && "✓ "}{a.titel}</button>)}
      </div>
      <Stall key={`${id}-${neu}`} auftrag={auftrag} aendere={aendere} vonVorn={() => setNeu(n => n + 1)} />
    </div>
  );
}

function Stall({ auftrag, aendere, vonVorn }: { auftrag: Auftrag; aendere: BlattProps["aendere"]; vonVorn: () => void }) {
  const melden = useSimMelden(), [kasten, setKasten] = useState<Falter[]>(() => anfang(auftrag)), [vater, setVater] = useState(0), [mutter, setMutter] = useState(1), naechste = useRef(2);
  const [eier, setEier] = useState<Falter[]>([]), [strich, setStrich] = useState<Record<string, Record<string, number>>>({}), [hand, setHand] = useState(false), [geschafft, setGeschafft] = useState<number | null>(null), [tipp, setTipp] = useState(0), [pruefung, setPruefung] = useState<string | null>(null);
  const alle = useMemo(() => [...kasten, ...eier.filter(e => !kasten.some(k => k.id === e.id))], [kasten, eier]), v = alle.find(f => f.id === vater)!, m = alle.find(f => f.id === mutter)!, paar = `${vater}×${mutter}`;
  const generation = Math.max(v.generation, m.generation) + 1;

  const gewonnen = (gen: number) => { if (geschafft !== null) return; setGeschafft(gen); melden.geloest("zucht", true, `Zuchtauftrag »${auftrag.titel}« in ${gen} ${gen === 1 ? "Generation" : "Generationen"}`); aendere(f => dazu(f, `zucht:${auftrag.id}`)); };
  const lege = (genome: Genom[], vonHand: boolean) => {
    const neue = genome.map(genom => ({ id: naechste.current++, genom, generation, eltern: [vater, mutter] as [number, number], vonHand }));
    setEier(neue); setPruefung(null);
    if (!vonHand) setStrich(s => { const z = { ...s[paar] }; for (const g of genome) { const w = beschreibe(merkmale(g)); z[w] = (z[w] ?? 0) + 1; } return { ...s, [paar]: z }; });
    melden.erkundet(`${falterName(v.genom)} × ${falterName(m.genom)}: ${vonHand ? "ein Ei von Hand" : `${genome.length} Eier`}`, vonHand ? "vonhand" : "gelege");
    if (auftrag.falter && neue.some(f => schluepft(f.genom) && auftrag.falter!(f.genom))) gewonnen(generation);
  };
  const waehle = (f: Falter) => { if (!schluepft(f.genom)) return; setKasten(k => (k.some(x => x.id === f.id) ? k : [...k, f])); setHand(false); setPruefung(null); if (geschlecht(f.genom) === "m") setVater(f.id); else setMutter(f.id); };
  const pruefe = () => {
    const n = 24, g = gelege(v.genom, m.genom, n, Math.random), passt = g.filter(x => { const k = merkmale(x); return k.dunkel && k.binde && !k.gross; }).length;
    if (auftrag.paar!(v.genom, m.genom)) { setPruefung(`${n} von ${n} Kindern sind klein, dunkel und haben die Binde. Dieses Paar kann gar nichts anderes.`); gewonnen(Math.max(v.generation, m.generation)); }
    else setPruefung(passt === n ? `Diesmal passen alle ${n}. Aber einer der beiden versteckt noch ein anderes Allel, irgendwann schlägt es durch. Schau auf die Buchstaben.` : `Nur ${passt} von ${n} Kindern passen. In diesem Paar steckt noch etwas anderes.`);
  };
  const generationen = [...new Set(kasten.map(f => f.generation))].sort((a, b) => a - b), zaehlung = Object.entries(strich[paar] ?? {}).sort((a, b) => b[1] - a[1]), summe = zaehlung.reduce((s, [, n]) => s + n, 0);
  const karte = (f: Falter, i = 0) => {
    const lebt = schluepft(f.genom), an = f.id === vater || f.id === mutter;
    return (
      <button key={f.id} type="button" disabled={!lebt} aria-pressed={an} onClick={() => waehle(f)} style={{ animationDelay: `${i * 45}ms` }}
        aria-label={lebt ? `${falterName(f.genom)}${an ? ", gewählt" : ""}` : "Ei, das zu bleibt"} className={`zt-schluepf w-28 rounded-xl border-2 p-1.5 flex flex-col gap-1 ${an ? "border-accent bg-accent/15" : "border-line hover:border-line-active"}`}>
        {lebt ? <FalterFoto g={f.genom} /> : <span className="text-5xl py-6 w-full text-center">🥚</span>}
        <Satz straenge={f.genom} titel="Chromosomen" />
      </button>
    );
  };
  return (
    <>
      <section className="card p-4 flex flex-col gap-2">
        <h2 className="font-bold text-lg">{auftrag.titel}</h2>
        <p>{auftrag.ziel}</p>
        <p className="text-sm text-muted">D dunkel, d hell · R Rindenmuster, r Binde (wie in »Tarnung«) · G groß, g klein. Ein Großbuchstabe genügt, dann sieht man das Merkmal. Männchen haben ZZ, Weibchen ZW.</p>
        <div className="flex flex-wrap gap-2">
          {auftrag.tipps.length > 0 && <button type="button" className="btn-secondary" disabled={tipp >= auftrag.tipps.length} onClick={() => setTipp(t => t + 1)}>💡 Tipp</button>}
          <button type="button" className="btn-secondary" onClick={vonVorn}>⟲ Von vorn</button>
        </div>
        <Tipp text={tipp && geschafft === null ? auftrag.tipps[tipp - 1] : null} />
        {geschafft !== null && <div className="rounded-xl border border-ok/40 bg-ok/10 p-3" role="status"><p className="font-bold text-ok">✓ Geschafft, in {geschafft} {geschafft === 1 ? "Generation" : "Generationen"}.</p><p>{auftrag.danach}</p></div>}
      </section>

      <section className="card p-4 flex flex-col gap-3" aria-label="Kasten">
        <h2 className="font-bold">Dein Kasten <span className="font-normal text-sm text-muted">Wähle ein Männchen und ein Weibchen.</span></h2>
        {generationen.map(g => <div key={g} className="flex flex-col gap-1"><h3 className="text-sm text-muted">{g ? `${g}. Generation` : "Eltern"}</h3><div className="flex flex-wrap gap-2">{kasten.filter(f => f.generation === g).map(f => karte(f))}</div></div>)}
      </section>

      <section className="card p-4 flex flex-col gap-3" aria-label="Kreuzung">
        <div className="flex flex-wrap items-center gap-3">
          {[v, m].map((f, i) => <div key={i} className="flex items-center gap-2"><div className="w-20"><FalterFoto g={f.genom} /></div>{!i && <span className="text-2xl" aria-hidden="true">×</span>}</div>)}
          <button type="button" className="btn-primary" onClick={() => { setHand(false); lege(gelege(v.genom, m.genom, EIER, Math.random), false); }}>🎲 {EIER} Eier, der Zufall teilt</button>
          <button type="button" className={hand ? "btn-primary" : "btn-secondary"} aria-expanded={hand} onClick={() => setHand(h => !h)}>✋ Ein Ei von Hand</button>
          {auftrag.paar && <button type="button" className="btn-secondary" onClick={pruefe}>Bringt dieses Paar immer dasselbe?</button>}
        </div>
        {pruefung && <p role="status" className="rounded-xl border border-line p-3">{pruefung}</p>}
        {hand && <VonHand key={paar} vater={v.genom} mutter={m.genom} fertig={g => { setHand(false); lege([g], true); }} />}
        {!hand && eier.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm">{eier.length === 1 ? (schluepft(eier[0].genom) ? `Dein Ei ist geschlüpft: ${falterName(eier[0].genom)}.` : "Das Ei bleibt zu. In einer der beiden Keimzellen stimmte die Zahl der Chromosomen nicht.") : "Geschlüpft. Klick einen Falter an, dann kommt er in den Kasten und du kannst mit ihm weiterzüchten."}</p>
            <div className="flex flex-wrap gap-2">{eier.map(karte)}</div>
          </div>
        )}
        {summe > 0 && (
          <div className="flex flex-col gap-1 max-w-xl" aria-label="Strichliste">
            <h3 className="font-bold text-sm">Strichliste für dieses Paar: {summe} Falter</h3>
            {zaehlung.map(([w, n]) => <div key={w} className="grid grid-cols-[13rem_1fr_3rem] items-center gap-2 text-sm"><span>{w}</span><span className="h-3 rounded bg-surface-hover overflow-hidden"><span className="block h-full bg-accent" style={{ width: `${n / summe * 100}%` }} /></span><b className="tabular-nums">{n}</b></div>)}
            <p className="text-xs text-muted">Leg öfter: Je mehr Falter, desto deutlicher wird das Verhältnis.</p>
          </div>
        )}
      </section>
    </>
  );
}

/** Erst das Spermium, dann die Eizelle: jede selbst teilen oder dem Zufall überlassen */
function VonHand({ vater, mutter, fertig }: { vater: Genom; mutter: Genom; fertig: (g: Genom) => void }) {
  const [sperma, setSperma] = useState<Strang[] | null>(null), [t, setT] = useState<Teilung | null>(null), [wahl, setWahl] = useState(-1), wer = sperma ? mutter : vater, zellenJetzt = t?.schritt === "fertig" ? zellen(t) : null;
  const nimm = (z: Strang[]) => { if (sperma) fertig(verschmelze(sperma, z)); else { setSperma(z); setT(null); setWahl(-1); } };
  return (
    <div className="rounded-xl border border-line p-3 flex flex-col gap-3">
      <h3 className="font-bold">{sperma ? "2. Eizelle der Mutter" : "1. Spermium des Vaters"}</h3>
      {sperma ? <p className="text-sm text-muted">Bei weiblichen Faltern gibt es kein Crossing-over, der Schritt fehlt.</p> : <p className="text-sm text-muted">Überleg vorher: Welche Buchstaben soll das Spermium tragen?</p>}
      <Werkbank key={sperma ? "ei" : "sperma"} art="meiose" genom={wer} mitTausch={!sperma} onZustand={setT} wahl={wahl} onZelle={setWahl} zellText={u => zellen(u).map(z => `${z.length}`)}
        knoepfe={<button type="button" className="btn-secondary" onClick={() => nimm(keimzelle(wer, Math.random))}>🎲 Zufall</button>}>
        {zellenJetzt && (
          <div className="flex flex-col gap-2">
            <p>Wähle {sperma ? "die Zelle, die zur Eizelle wird" : "ein Spermium"}. In der Natur wählt niemand aus, hier darfst du.</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{zellenJetzt.map((z, i) => <button key={i} type="button" aria-pressed={wahl === i} onClick={() => setWahl(i)} className={`rounded-xl border-2 p-2 ${wahl === i ? "border-accent bg-accent/15" : "border-line"}`}><Satz straenge={z} titel={`Zelle ${i + 1} mit ${z.length} Chromosomen`} /></button>)}</div>
            <button type="button" className="btn-primary self-start" disabled={wahl < 0} onClick={() => nimm(zellenJetzt[wahl])}>{sperma ? "Verschmelzen" : "Dieses Spermium nehmen"}</button>
          </div>
        )}
      </Werkbank>
    </div>
  );
}
