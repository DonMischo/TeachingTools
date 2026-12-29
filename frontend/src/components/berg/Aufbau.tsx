"use client";
/** Geteilte Teile der Blätter: die 3D-Bühne, Regler, Frage mit Antworten, Energieverteilung. */
import { useCallback, useRef, type ReactNode } from "react";
import { useTakt } from "@/components/bausteine/useTakt";
import { Buehne3D } from "@/components/blockbild/Buehne3D";
import { TEMPO } from "@/lib/berg/faelle";
import type { BergSzene } from "@/lib/berg/szene";
import type { Schar } from "@/lib/berg/teilchen";
import { zeichneBerg } from "./zeichne";

const lade = (box: HTMLElement, opt: ConstructorParameters<typeof BergSzene>[1]) => import("@/lib/berg/szene").then(m => new m.BergSzene(box, opt));

/** Relief mit laufenden Kugeln. Die Uhr läuft hier für 3D und 2D gleich; `nachher` bekommt etwa fünfmal je Sekunde den Stand. */
export function Bergbild({ schar, seitlich, pause, nachher, leiste }: { schar: Schar; seitlich: boolean; pause: boolean; nachher: (s: Schar, dt: number) => void; leiste?: ReactNode }) {
  const bild = useRef<HTMLCanvasElement>(null), seit = useRef(0);
  useTakt(dt => { if (!pause) { schar.rechne(dt * TEMPO); seit.current += dt; if (seit.current > .2) { nachher(schar, seit.current); seit.current = 0; } } if (bild.current) zeichneBerg(bild.current, schar, { beschriften: true }); });
  const stelle = useCallback((s: BergSzene) => { if (s.schar !== schar) s.schar = schar; if (s.seitlich !== seitlich) { s.seitlich = seitlich; s.zurueck(); } }, [schar, seitlich]);
  return <Buehne3D<BergSzene> name="berg" lade={lade} stelle={stelle} format="16 / 10" leiste={leiste}
    schema={<canvas ref={bild} role="img" aria-label="Energiediagramm mit Kugeln: links die Ausgangsstoffe, rechts die Produkte, dazwischen der Pass" className="w-full rounded-2xl border border-line" style={{ aspectRatio: "16 / 10" }} />} />;
}

/** Wer hat gerade wie viel Energie? Säulen je Stufe, ab der Passhöhe hervorgehoben */
export function Verteilung({ energien, pass, kat }: { energien: number[]; pass: number; kat: number | null }) {
  const N = 12, z = new Array<number>(N).fill(0); for (const e of energien) z[Math.max(0, Math.min(N - 1, Math.floor(e)))]++;
  const max = Math.max(12, ...z), grenze = kat ?? pass, genug = energien.filter(e => e >= grenze).length, x = (e: number) => 8 + e * 24;
  return <figure className="flex flex-col gap-1"><figcaption className="flex justify-between text-sm font-bold"><span>Wie viel Energie haben die Kugeln links?</span></figcaption>
    <svg viewBox="0 0 304 112" className="w-full" role="img" aria-label={`${genug} Kugeln im linken Tal haben gerade genug Energie für den Pass`}>
      {z.map((n, i) => <rect key={i} x={x(i) + 1} y={90 - n / max * 76} width={22} height={n / max * 76} rx={2} style={{ fill: i >= grenze ? "var(--accent)" : "var(--text-muted)", opacity: i >= grenze ? 1 : .55 }} />)}
      <line x1={4} x2={300} y1={90} y2={90} style={{ stroke: "var(--border)" }} />
      {[[pass, "Pass"], ...(kat === null ? [] : [[kat, "Kat."]])].map(([e, t]) => <g key={t}><line x1={x(+e)} x2={x(+e)} y1={12} y2={90} strokeDasharray="4 3" strokeWidth={2} style={{ stroke: "var(--text)" }} /><text x={x(+e) + 4} y={16} fontSize={10} fontWeight={700} style={{ fill: "var(--text)" }}>{t}</text></g>)}
      <text x={8} y={106} fontSize={10} style={{ fill: "var(--text-muted)" }}>wenig</text><text x={296} y={106} fontSize={10} textAnchor="end" style={{ fill: "var(--text-muted)" }}>viel Energie</text>
    </svg>
    <p className="text-sm text-muted">Genug für den Pass: <b className="text-fg tabular-nums">{genug}</b> von {energien.length}</p></figure>;
}
