"use client";
/** Das Guckloch: ein Tropfen Indikator zeigt seine Farbe, dazu je Indikator ein Farbstreifen über den pH-Werten. */
import { css, farbe, farbName, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";

export type Blick = { id: IndikatorId; ph: number };

const zahl = (x: number) => x.toLocaleString("de-DE");

export function Streifen({ id }: { id: IndikatorId }) {
  const ind = INDIKATOREN[id];
  const stufen = Array.from({ length: 57 }, (_, i) => `${css(farbe(id, i / 4))} ${((i / 56) * 100).toFixed(1)}%`);
  const namen = ind.namen.map((n, i) => (i === ind.namen.length - 1 ? `darüber ${n.name}` : `bis ${zahl(n.bis)} ${n.name}`));
  return (
    <figure className="flex flex-col gap-0.5">
      <figcaption className="text-xs font-bold">{ind.name}</figcaption>
      <div aria-hidden className="h-4 rounded border border-line" style={{ background: `linear-gradient(90deg, ${stufen.join(", ")})` }} />
      <div aria-hidden className="relative h-4 text-[0.65rem] text-muted">
        {[0, 2, 4, 6, 8, 10, 12, 14].map(p => (
          <span key={p} className="absolute" style={{ left: `${(p / 14) * 100}%`, transform: `translateX(-${(p / 14) * 100}%)` }}>{p}</span>
        ))}
      </div>
      <p className="text-[0.7rem] text-muted">pH {namen.join(", ")}</p>
    </figure>
  );
}

export function Guckloch({ indikatoren, blick, onBlick, gesperrt = false }: {
  indikatoren: IndikatorId[]; blick: Blick | null; onBlick: (id: IndikatorId) => void; gesperrt?: boolean;
}) {
  const name = blick ? farbName(blick.id, blick.ph) : null;
  const ton = blick ? css(farbe(blick.id, blick.ph)) : "#4b5a64";
  return (
    <section className="card p-4 flex flex-col items-center gap-3" aria-label="Guckloch">
      <h3 className="self-start font-bold">Guckloch</h3>
      <svg viewBox="0 0 200 200" role="img" aria-label={name ? `Die Probe ist ${name}` : "Das Guckloch ist dunkel"} className="w-44 max-w-full">
        <defs>
          <radialGradient id="gl-ring" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stopColor="#dfe8ee" /><stop offset="0.6" stopColor="#8d9ba5" /><stop offset="1" stopColor="#35434d" /></radialGradient>
          <radialGradient id="gl-tiefe"><stop offset="0.6" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.45} /></radialGradient>
          <clipPath id="gl-rund"><circle cx={100} cy={100} r={72} /></clipPath>
        </defs>
        {blick && <circle cx={100} cy={100} r={99} fill={ton} opacity={0.28} />}
        <circle cx={100} cy={100} r={90} fill="url(#gl-ring)" />
        <g clipPath="url(#gl-rund)">
          <rect x={28} y={28} width={144} height={144} fill="#dce6ec" />
          <path d="M 28 64 H 172 M 28 100 H 172 M 28 136 H 172 M 64 28 V 172 M 100 28 V 172 M 136 28 V 172" stroke="#8ba0ad" strokeWidth={2} />
          <rect x={28} y={28} width={144} height={144} fill={ton} opacity={name === "farblos" ? 0.15 : blick ? 0.93 : 0.97} style={{ transition: "fill 500ms" }} />
          <circle cx={100} cy={100} r={72} fill="url(#gl-tiefe)" />
        </g>
        {!blick && <text x={100} y={115} textAnchor="middle" fontSize={48} fontWeight={800} fill="#8fa6b5">?</text>}
        <path d="M 54 72 A 54 54 0 0 1 92 44" fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={8} strokeLinecap="round" />
        {[0, 60, 120, 180, 240, 300].map(w => <circle key={w} cx={100 + 81 * Math.cos((w * Math.PI) / 180)} cy={100 + 81 * Math.sin((w * Math.PI) / 180)} r={4} fill="#2c3b45" />)}
      </svg>
      <p role="status" className="text-xl font-extrabold text-center min-h-7">{name ?? "Noch kein Blick"}</p>
      <div className="flex flex-wrap justify-center gap-1.5 empty:hidden">
        {(indikatoren.length > 1 ? indikatoren : []).map(id => (
          <button key={id} type="button" disabled={gesperrt} aria-pressed={blick?.id === id} onClick={() => onBlick(id)}
            aria-label={`Mit ${INDIKATOREN[id].name} hineinschauen`} className={`chip ${blick?.id === id ? "chip-on" : ""}`}>
            👁 {INDIKATOREN[id].kurz}
          </button>
        ))}
      </div>
      <div className="self-stretch flex flex-col gap-2">
        {indikatoren.map(id => <Streifen key={id} id={id} />)}
      </div>
    </section>
  );
}
