"use client";
/** Nach dem Erfolg: der pH-Wert über der zugegebenen Menge (Lauge plus, Säure minus) und warum er so verlief. */
import { beckenPH, FENSTER, weg, type Dosis, type Fall } from "@/lib/saeuren/becken";
import { LABOR, TEILCHEN } from "../stil";

export function erklaerung(fall: Fall): string {
  const stoff = fall.inhalt[0].stoff, puffer = fall.inhalt.find(i => i.stoff === "nahco3")?.c ?? 0;
  if (puffer < 0.001) return "Weiches Wasser puffert nichts: Schon eine winzige Portion lässt den pH-Wert springen.";
  if (stoff === "essig") return "Essigsäure gibt ihre Protonen erst nach und nach her, darum steigt der pH-Wert lange nur langsam.";
  if (stoff === "nh3") return "Ammoniak ist eine schwache Lauge und nimmt Protonen nach und nach auf, darum fällt der pH-Wert lange nur langsam.";
  if (stoff === "naoh" || stoff === "koh") return "Das Hydrogencarbonat aus dem Leitungswasser puffert: Es fängt einen Teil der Protonen ab und bremst so den Fall des pH-Werts.";
  return "Eine starke Säure: Ist sie fast verbraucht, springt der pH-Wert, bis das Hydrogencarbonat im Leitungswasser ihn abfängt.";
}

const netto = (d: Dosis) => (d.stoff === "naoh" ? d.liter : -d.liter);
const zahl = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 2 });

export function Aufloesung({ fall, dosen }: { fall: Fall; dosen: readonly Dosis[] }) {
  const xs = dosen.reduce<number[]>((a, d) => [...a, a[a.length - 1] + netto(d)], [0]);
  const ys = [beckenPH(fall), ...weg(fall, dosen)];
  const lo = Math.min(...xs), hi = Math.max(...xs), rand = Math.max((hi - lo) * 0.18, fall.mengen[fall.mengen.length - 1] * 5);
  const von = lo - (lo < 0 ? rand : 0), bis = hi + rand;
  const X = (l: number) => 48 + ((l - von) / (bis - von)) * 418;
  const Y = (ph: number) => 232 - (ph / 14) * 218;
  const kurve = Array.from({ length: 161 }, (_, i) => {
    const l = von + ((bis - von) * i) / 160;
    return `${i ? "L" : "M"} ${X(l).toFixed(1)} ${Y(beckenPH(fall, l ? [{ stoff: l > 0 ? "naoh" : "hcl", liter: Math.abs(l) }] : [])).toFixed(1)}`;
  }).join(" ");
  const stufen = `M ${X(0)} ${Y(ys[0])} ` + dosen.map((_, i) => `H ${X(xs[i + 1])} V ${Y(ys[i + 1])}`).join(" ");

  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox="0 0 480 272" role="img" aria-label={`pH-Verlauf von ${zahl(ys[0])} bis ${zahl(ys[ys.length - 1])} nach ${dosen.length} Zugaben`}
        className="block w-full rounded-xl" style={{ background: LABOR.wand }}>
        <rect x={48} y={Y(FENSTER[1])} width={418} height={Y(FENSTER[0]) - Y(FENSTER[1])} fill={TEILCHEN.minus.fuell} opacity={0.25} />
        <text x={462} y={Y(FENSTER[1]) - 4} textAnchor="end" fontSize={12} fill={TEILCHEN.minus.fuell}>erlaubt</text>
        {[0, 2, 4, 6, 8, 10, 12, 14].map(p => (
          <g key={p}>
            <path d={`M 48 ${Y(p)} H 466`} stroke={LABOR.linie} strokeWidth={1} />
            <text x={40} y={Y(p) + 4} textAnchor="end" fontSize={12} fill={LABOR.leise}>{p}</text>
          </g>
        ))}
        {[von, 0, bis].filter((l, i) => i !== 1 || (von < 0 && Math.abs(X(0) - X(von)) > 40)).map(l => (
          <text key={l} x={X(l)} y={248} textAnchor="middle" fontSize={12} fill={LABOR.leise}>{zahl(l)}</text>
        ))}
        <text x={257} y={266} textAnchor="middle" fontSize={12} fill={LABOR.schrift}>zugegebene Lauge in L (Säure zählt minus)</text>
        <text x={54} y={28} fontSize={12} fontWeight={800} fill={LABOR.schrift}>pH</text>
        <path d={kurve} fill="none" stroke={LABOR.schrift} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="4 4" />
        <path d={stufen} fill="none" stroke={LABOR.akzent} strokeWidth={8} strokeOpacity={0.25} />
        <path d={stufen} fill="none" stroke={LABOR.akzent} strokeWidth={2.5} />
        {xs.map((l, i) => <circle key={i} cx={X(l)} cy={Y(ys[i])} r={4} fill={LABOR.akzent} stroke="#fff" strokeWidth={1.2} />)}
      </svg>
      <figcaption className="text-sm">{erklaerung(fall)}</figcaption>
    </figure>
  );
}
