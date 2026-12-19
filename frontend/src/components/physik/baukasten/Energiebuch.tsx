/**
 * Das Energiebuch: wohin die Energie einer Kette gegangen ist.
 *
 * Die Welt bucht in jedem Takt, was die Batterie abgibt, was Strahler und Co.
 * aufnehmen, was als Licht hinausgeht, was Strahlen irgendwo abgeben und was zu
 * Wärme wird. Hier wird daraus ein Energieflussdiagramm (Sankey): breite Bänder
 * heißen viel Energie. Die Summe stimmt, weil sie nirgends anders herkommt als
 * aus der Batterie — der Stoß, der die Kette auslöst, ist dagegen winzig, und
 * genau das sieht man.
 */
import type { Bilanz } from "@/lib/physik/kern/welt";
import { zahl } from "@/lib/physik/kern/ereignis";

interface Knoten {
  id: string;
  name: string;
  wert: number;
  spalte: number;
  /** Aus welchem Knoten der Fluss kommt. */
  von?: string;
  klasse: string;
}

const HOEHE = 150;
const BREITE = 560;
const SPALTEN = [8, 188, 368, 540];
const KNOTENBREITE = 12;
const LUECKE = 10;

/** Die Knoten des Flusses, aus den gebuchten Summen. */
export function energieKnoten(b: Bilanz): Knoten[] {
  const elektrisch = Math.max(0, b.verbraucht);
  const feld = b.feld ?? 0;
  const waermeGeraet = Math.max(0, elektrisch - b.licht - feld);
  const verloren = Math.max(0, b.licht - b.aufgenommen);
  return [
    { id: "quelle", name: "Batterie (chemisch)", wert: b.quelle, spalte: 0, klasse: "fill-info stroke-info" },
    { id: "innen", name: "Wärme in der Batterie", wert: b.innen, spalte: 1, von: "quelle", klasse: "fill-warn stroke-warn" },
    { id: "elektrisch", name: "elektrische Energie", wert: elektrisch, spalte: 1, von: "quelle", klasse: "fill-info stroke-info" },
    { id: "geraet", name: "Wärme im Strahler", wert: waermeGeraet, spalte: 2, von: "elektrisch", klasse: "fill-warn stroke-warn" },
    { id: "licht", name: "Licht", wert: b.licht, spalte: 2, von: "elektrisch", klasse: "fill-ok stroke-ok" },
    { id: "feld", name: "im Feld von Spulen und Kondensatoren", wert: feld, spalte: 2, von: "elektrisch", klasse: "fill-info stroke-info" },
    { id: "aufgenommen", name: "vom Licht erwärmt", wert: b.aufgenommen, spalte: 3, von: "licht", klasse: "fill-warn stroke-warn" },
    { id: "verloren", name: "Licht geht vorbei", wert: verloren, spalte: 3, von: "licht", klasse: "fill-muted stroke-muted" },
  ];
}

export function Energiebuch({ bilanz, ausloeser }: {
  bilanz: Bilanz;
  /** Die Bewegungsenergie des Stoßes, der die Kette angestoßen hat, in Joule. */
  ausloeser?: number;
}) {
  const knoten = energieKnoten(bilanz);
  const q = Math.max(1e-9, bilanz.quelle);
  const s = (HOEHE - LUECKE * 2) / q;

  // Je Spalte von oben nach unten stapeln.
  const lage = new Map<string, { x: number; y: number; h: number }>();
  for (const sp of [0, 1, 2, 3]) {
    let y = 0;
    for (const k of knoten.filter(n => n.spalte === sp)) {
      const h = k.wert > 0 ? Math.max(1.5, k.wert * s) : 0;
      lage.set(k.id, { x: SPALTEN[sp], y, h });
      y += h + LUECKE;
    }
  }

  const eta = (a: number, b: number) => (b > 1e-9 ? `${zahl((a / b) * 100, 3)} %` : "–");
  const stufen: { name: string; rechnung: string; wert: string }[] = [
    { name: "Batterie → Strom", rechnung: "η = W_el / W_Batterie", wert: eta(bilanz.verbraucht, bilanz.quelle) },
    { name: "Strom → Licht", rechnung: "η = W_Licht / W_el", wert: eta(bilanz.licht, bilanz.verbraucht) },
    { name: "Licht → Ziel", rechnung: "η = W_aufgenommen / W_Licht", wert: eta(bilanz.aufgenommen, bilanz.licht) },
  ];
  // Wo die Energie am Ende steckt: in der Batterie selbst, im Strahler, im Ziel, im Vorbeigegangenen.
  const abgegeben = bilanz.innen + Math.max(0, bilanz.verbraucht - bilanz.licht) + bilanz.aufgenommen
    + Math.max(0, bilanz.licht - bilanz.aufgenommen);

  return (
    <section aria-label="Energiebuch" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 flex flex-col gap-2 text-sm">
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">📒 Energiebuch</h3>
        <span className="text-xs text-[var(--text-muted)]">Batterie gab {zahl(bilanz.quelle)} J</span>
      </header>

      <svg viewBox={`0 0 ${BREITE} ${HOEHE + 12}`} className="w-full h-auto" role="img"
        aria-label="Energieflussdiagramm von der Batterie über Strom und Licht bis zur Wärme">
        {knoten.filter(k => k.von && k.wert > 0).map(k => {
          const nach = lage.get(k.id)!;
          const von = lage.get(k.von!)!;
          const vonKnoten = knoten.find(n => n.id === k.von)!;
          // Wo im Elternknoten dieses Band abgeht: die Geschwister stehen untereinander.
          const vorher = knoten.filter(n => n.von === k.von && knoten.indexOf(n) < knoten.indexOf(k))
            .reduce((a, n) => a + Math.max(n.wert > 0 ? 1.5 : 0, n.wert * s), 0);
          const hohe = nach.h;
          const y0 = von.y + vorher + hohe / 2;
          const y1 = nach.y + hohe / 2;
          const x0 = von.x + KNOTENBREITE, x1 = nach.x;
          const mitte = (x0 + x1) / 2;
          return (
            <path key={k.id} d={`M ${x0} ${y0} C ${mitte} ${y0}, ${mitte} ${y1}, ${x1} ${y1}`}
              fill="none" strokeWidth={hohe} className={`${k.klasse.split(" ")[1]} opacity-35`}
              data-von={vonKnoten.id} />
          );
        })}
        {knoten.filter(k => k.wert > 0).map(k => {
          const l = lage.get(k.id)!;
          return <rect key={k.id} x={l.x} y={l.y} width={KNOTENBREITE} height={l.h} rx={2} className={k.klasse.split(" ")[0]} />;
        })}
      </svg>

      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
        {knoten.map(k => (
          <div key={k.id} className="contents">
            <dt className="text-[var(--text-muted)]">{k.name}</dt>
            <dd className="font-semibold tabular-nums text-right">{zahl(k.wert)} J</dd>
          </div>
        ))}
      </dl>

      <ul className="flex flex-col gap-0.5 text-xs border-t border-[var(--border)] pt-2">
        {stufen.map(st => (
          <li key={st.name} className="flex justify-between gap-2">
            <span>{st.name} <span className="text-[var(--text-muted)]">· {st.rechnung}</span></span>
            <span className="font-semibold tabular-nums">{st.wert}</span>
          </li>
        ))}
      </ul>

      {ausloeser !== undefined && ausloeser > 0 && bilanz.quelle > 0 && (
        <p className="text-xs text-[var(--text-muted)]">
          Der Stoß, der alles ausgelöst hat, brachte nur {zahl(ausloeser)} J mit — die Batterie lieferte das
          {" "}{zahl(bilanz.quelle / ausloeser, 3)}-Fache. Ein Schalter steuert Energie, er liefert sie nicht.
        </p>
      )}
      <p className="text-[10px] text-[var(--text-muted)]">
        Alles zusammen: {zahl(abgegeben)} J — so viel wie die Batterie gab, {zahl(bilanz.quelle)} J (Energieerhaltung).
      </p>
    </section>
  );
}
