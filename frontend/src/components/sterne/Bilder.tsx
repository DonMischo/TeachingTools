"use client";
/** Blatt 6: Fotos von Weltraumteleskopen, Satelliten und Sternwarten, dazu Lebenswege ordnen */
import { useMemo, useState } from "react";
import FotoGalerie from "@/components/galerie/FotoGalerie";
import { useSimMelden } from "@/hooks/useSimStand";
import { BEREICHE, GALERIE, nachweisFuer, WEGE } from "@/lib/sterne/galerie";
import { dazu, type BlattProps } from "@/lib/sterne/sitzung";
import { wuerfel } from "@/lib/blockbild/kit";

export default function Bilder({ aendere }: BlattProps) {
  const melden = useSimMelden(), [runde, setRunde] = useState(1), [n, setN] = useState(0), [falsch, setFalsch] = useState<string | null>(null), [fehler, setFehler] = useState(0), weg = WEGE[(runde - 1) % 2];
  const { folge, karten } = useMemo(() => { const w = wuerfel(runde * 7919), f = weg.stufen.map(([name, b]) => ({ name, id: b[Math.floor(w() * b.length)] })), k = f.map(x => ({ x, r: w() })).sort((a, b) => a.r - b.r).map(q => q.x); return { folge: f, karten: k }; }, [runde, weg]), fertig = n >= folge.length;
  const nimm = (id: string) => { if (fertig) return; if (folge[n].id === id) { setFalsch(null); setN(n + 1); if (n === folge.length - 1) { const ok = fehler < 3; melden.geloest("ordnen", ok, `${weg.name}, ${fehler} Fehler`); if (ok) aendere(a => ({ ...a, geloest: dazu(a.geloest, "ordnen") })); } } else if (folge.findIndex(f => f.id === id) > n) { setFalsch(id); setFehler(fehler + 1); } };
  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3 p-4">
        <h2 className="font-bold">Bring den Lebensweg in Ordnung: {weg.name}</h2>
        <p className="text-sm">{fertig ? `Geschafft, ${fehler === 0 ? "ohne Fehler" : fehler === 1 ? "mit einem Fehler" : `mit ${fehler} Fehlern`}. Jedes Bild zeigt einen anderen Stern: Kein Mensch kann einem Stern sein Leben lang zusehen.` : <>Klick die Bilder in der richtigen Reihenfolge an. Gesucht: <b>{n + 1}. Station</b>{n > 0 && <>, nach »{folge[n - 1].name}«</>}.</>}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{karten.map(k => { const i = folge.findIndex(f => f.id === k.id), da = i < n, b = nachweisFuer(k.id)!; return <button key={k.id} type="button" onClick={() => nimm(k.id)} aria-label={da ? `${i + 1}. ${k.name}` : `Bild: ${GALERIE.find(g => g.id === k.id)!.titel}`} className={`overflow-hidden rounded-xl border-2 text-left ${da ? "border-ok" : falsch === k.id ? "border-bad" : "border-line hover:border-accent"}`}><img src={b.datei} alt="" loading="lazy" className="aspect-square w-full object-cover" /><span className="block p-1.5 text-xs font-bold">{da ? `${i + 1}. ${k.name}` : "?"}</span></button>; })}</div>
        <p role="status" className="min-h-5 text-sm text-bad">{falsch && !fertig && "✗ Das kommt erst später."}</p>
        {fertig && <button type="button" className="btn btn-primary self-start" onClick={() => { setRunde(runde + 1); setN(0); setFehler(0); setFalsch(null); }}>Nächster Lebensweg</button>}
      </section>
      <FotoGalerie bilder={GALERIE} bereiche={BEREICHE} nachweisFuer={nachweisFuer} einleitung="Aufnahmen von Weltraumteleskopen, Satelliten und Sternwarten. Viele zeigen Licht, das unser Auge nicht sieht. Dann wurden die Farben nachträglich zugeordnet. Zeichnungen und Rechnungen sind so benannt." herkunft="Die Bilder stammen von NASA (gemeinfrei) sowie ESA und ESO (CC BY 4.0)." />
    </div>
  );
}
