"use client";
/**
 * Reiter »Gradnetz« im Kartentool: ein Globus mit Äquator, Wende- und Polarkreisen,
 * Breiten- und Längenkreisen, Halbkugeln, Klimazonen und Tag/Nacht.
 * Braucht weder Konto noch Server und läuft deshalb auch per Code und für Gäste.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  breiteText, FAERBUNGEN, istTag, laengeText, LEGENDE, LINIEN, ortText, SCHRITTE, sonnenOrt, START, START_BLICK, TAGE, uhrText, zone,
  type Abstand, type GradnetzStand, type LinienId, type Ort,
} from "@/lib/karten/gradnetz";
import { KLIMA_HAUPT, KLIMA_QUELLE, KLIMA_TYPEN } from "@/lib/karten/koeppen";
import { GradnetzSzene } from "./gradnetzSzene";

const ABSTAENDE: Abstand[] = [10, 15, 30];

export default function Gradnetz() {
  const rahmen = useRef<HTMLDivElement>(null);
  const flaeche = useRef<HTMLCanvasElement>(null);
  const schilder = useRef<HTMLDivElement>(null);
  const szene = useRef<GradnetzSzene | null>(null);
  const [stand, setStand] = useState<GradnetzStand>(START);
  const [schritt, setSchritt] = useState<string | null>(SCHRITTE[0].id);
  const [punkte, setPunkte] = useState<Ort[]>([]);
  const [zeiger, setZeiger] = useState<Ort | null>(null);
  const [dreht, setDreht] = useState(false);
  const [tagLaeuft, setTagLaeuft] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [vollbildMoeglich, setVollbildMoeglich] = useState(false);
  const setze = (neu: Partial<GradnetzStand>) => setStand((s) => ({ ...s, ...neu }));

  useEffect(() => {
    setVollbildMoeglich(document.fullscreenEnabled === true);
    setDreht(!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    try {
      szene.current = new GradnetzSzene(flaeche.current!, schilder.current!, {
        onZeiger: setZeiger,
        onUhrzeit: (uhrzeit) => setStand((s) => ({ ...s, uhrzeit })),
        onKlick: (o) => {
          setDreht(false); // sonst läuft der nächste Punkt unter dem Finger weg
          setPunkte((alt) => {
            // Nochmal auf einen Punkt tippen entfernt ihn (3° Spielraum, zu den Polen hin schmalere Längengrade)
            const nah = alt.findIndex((p) => {
              const dl = Math.abs(p.laenge - o.laenge);
              return Math.hypot(p.breite - o.breite, Math.min(dl, 360 - dl) * Math.cos((o.breite * Math.PI) / 180)) < 3;
            });
            return nah >= 0 ? alt.filter((_, i) => i !== nah) : [...alt, o];
          });
        },
      });
    } catch (e) {
      console.error("Gradnetz:", e);
      setFehler(true);
    }
    return () => { szene.current?.entsorge(); szene.current = null; };
  }, []);

  // Während der Tag abläuft, führt die Szene die Uhr; die Anzeige braucht dafür keinen Neuaufbau der Linien
  const { uhrzeit, ...rest } = stand;
  const schluessel = JSON.stringify([rest, punkte, tagLaeuft ? null : uhrzeit]);
  useEffect(() => { szene.current?.setze(stand, punkte); }, [schluessel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { szene.current?.drehen(dreht && !tagLaeuft); }, [dreht, tagLaeuft]);
  useEffect(() => { szene.current?.tagAblaufen(tagLaeuft); }, [tagLaeuft]);

  const waehleSchritt = (id: string) => {
    const s = SCHRITTE.find((x) => x.id === id)!;
    setSchritt(id);
    setTagLaeuft(false);
    setDreht(false);
    setze(s.stand);
    szene.current?.blicke(s.blick);
  };
  const vollbild = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rahmen.current?.requestFullscreen().catch(() => {});
  };
  const schalteLinie = (id: LinienId) =>
    setze({ linien: stand.linien.includes(id) ? stand.linien.filter((l) => l !== id) : [...stand.linien, id] });

  const aktiv = SCHRITTE.find((s) => s.id === schritt);
  const koeppen = stand.faerbung === "koeppen";
  const legende = koeppen ? (stand.klimaStufe === "haupt" ? KLIMA_HAUPT : KLIMA_TYPEN) : LEGENDE[stand.faerbung];
  const klima = koeppen && zeiger ? szene.current?.klimaBei(zeiger, stand.klimaStufe) : null;
  const sonne = sonnenOrt(stand.tag, uhrzeit);

  return (
    <div ref={rahmen} className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start bg-page [&:fullscreen]:p-4 [&:fullscreen]:overflow-y-auto">
      <div className="flex flex-col gap-1 min-w-0 lg:sticky lg:top-4">
        <div className="relative rounded-2xl overflow-hidden border border-line h-[60vh] lg:h-[78vh] min-h-[380px]"
          style={{ background: "radial-gradient(circle, #1e293b, #020617)" }}>
          <canvas ref={flaeche} aria-label="Globus mit Gradnetz" role="img" className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />
          <div ref={schilder} aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none select-none" />
          {fehler && <p className="absolute inset-0 grid place-items-center p-6 text-center" style={{ color: "#fff" }}>Der Globus braucht 3D-Grafik (WebGL). Dieser Browser stellt sie nicht bereit.</p>}
          <div className="absolute left-3 top-3 card px-3 py-2 text-sm pointer-events-none">
            <span className="block text-[10px] font-black uppercase tracking-wide text-muted">Zeiger auf der Erde</span>
            <b>{zeiger ? ortText(zeiger, 1) : "–"}</b>
            {zeiger && <span className="block text-xs text-muted">
              {klima ? klima.name : zone(zeiger.breite)}{stand.faerbung === "tagnacht" && (istTag(zeiger, sonne) ? " · Tag" : " · Nacht")}</span>}
          </div>
          <div className="absolute left-3 bottom-3 right-3 flex flex-wrap gap-2 pointer-events-none *:pointer-events-auto">
            <Knopf onClick={() => { setTagLaeuft(false); setDreht(!dreht); }}>{dreht ? "⏸ Anhalten" : "▶ Drehen"}</Knopf>
            <Knopf onClick={() => setPunkte([])} disabled={!punkte.length}>✕ Punkte</Knopf>
            <Knopf onClick={() => { setDreht(false); szene.current?.blicke(aktiv?.blick ?? START_BLICK); }}>⟲ Ansicht</Knopf>
            {vollbildMoeglich && <Knopf onClick={vollbild}>⛶ Vollbild</Knopf>}
          </div>
        </div>
        <p className="text-[11px] leading-snug text-muted px-1" aria-label="Quellen">
          Erdbild: <a href="https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_earth_daymap.jpg" target="_blank" rel="noreferrer" className="hover:underline">Solar System Scope</a> (CC BY 4.0), verkleinert
          {koeppen && <> · Klima: <a href={KLIMA_QUELLE.url} target="_blank" rel="noreferrer" className="hover:underline">{KLIMA_QUELLE.name}</a> ({KLIMA_QUELLE.lizenz})</>}
        </p>
      </div>

      <aside className="card p-4 flex flex-col gap-5 text-sm">
        <p className="text-xs text-muted">Ziehen dreht die Erde, Mausrad oder zwei Finger zoomen. Tippen setzt einen Punkt, nochmal tippen entfernt ihn.</p>

        <Abschnitt titel="Schritt für Schritt">
          <div className="grid grid-cols-3 gap-1.5">
            {SCHRITTE.map((s, i) => (
              <button key={s.id} onClick={() => waehleSchritt(s.id)} aria-pressed={schritt === s.id}
                className={`rounded-lg border px-2 py-1.5 text-left text-xs font-bold transition-colors ${
                  schritt === s.id ? "border-accent bg-accent/15 text-fg" : "border-line text-muted hover:text-fg"}`}>
                <span className="block text-[10px] font-normal">Schritt {i + 1}</span>{s.name}
              </button>
            ))}
          </div>
          {aktiv && (
            <div className="rounded-lg border-l-4 border-accent bg-accent/10 p-3 flex flex-col gap-2">
              <h3 className="font-black">{aktiv.titel}</h3>
              {aktiv.absaetze.map((a) => <p key={a}>{a}</p>)}
            </div>
          )}
        </Abschnitt>

        <Abschnitt titel="Besondere Linien">
          {LINIEN.map((l) => (
            <Haken key={l.id} an={stand.linien.includes(l.id)} onChange={() => schalteLinie(l.id)} farbe={l.farbe}
              rechts={l.art === "breite" ? breiteText(l.grad, 1) : laengeText(l.grad)}>{l.name}</Haken>
          ))}
        </Abschnitt>

        <Abschnitt titel="Gradnetz">
          <Haken an={stand.breitenkreise} onChange={() => setze({ breitenkreise: !stand.breitenkreise })}>Breitenkreise</Haken>
          <Haken an={stand.laengenkreise} onChange={() => setze({ laengenkreise: !stand.laengenkreise })}>Längenkreise (Meridiane)</Haken>
          <div className="flex items-center gap-2" role="group" aria-label="Abstand der Linien">
            <span className="text-muted">Abstand</span>
            {ABSTAENDE.map((a) => <Chip key={a} an={stand.abstand === a} onClick={() => setze({ abstand: a })}>{a}°</Chip>)}
          </div>
        </Abschnitt>

        <Abschnitt titel="Eigene Linie wählen">
          <Regler name="Eigene Breite" an={stand.eigeneBreiteAn} setAn={(eigeneBreiteAn) => setze({ eigeneBreiteAn })} grenze={90}
            wert={stand.eigeneBreite} setWert={(eigeneBreite) => setze({ eigeneBreite, eigeneBreiteAn: true })} text={breiteText(stand.eigeneBreite)} />
          <Regler name="Eigene Länge" an={stand.eigeneLaengeAn} setAn={(eigeneLaengeAn) => setze({ eigeneLaengeAn })} grenze={180}
            wert={stand.eigeneLaenge} setWert={(eigeneLaenge) => setze({ eigeneLaenge, eigeneLaengeAn: true })} text={laengeText(stand.eigeneLaenge)} />
        </Abschnitt>

        <Abschnitt titel="Erde einfärben">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Erde einfärben">
            {FAERBUNGEN.map((f) => (
              <Chip key={f.id} an={stand.faerbung === f.id} onClick={() => { setTagLaeuft(false); setze({ faerbung: f.id }); }}>{f.name}</Chip>
            ))}
          </div>
          {koeppen && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Genauigkeit der Klimazonen">
              <Chip an={stand.klimaStufe === "haupt"} onClick={() => setze({ klimaStufe: "haupt" })}>5 Hauptzonen</Chip>
              <Chip an={stand.klimaStufe === "typen"} onClick={() => setze({ klimaStufe: "typen" })}>30 Klimatypen</Chip>
            </div>
          )}
          {legende?.map((l) => (
            <div key={l.name} className="flex items-center gap-2 text-xs">
              <span className="w-6 h-3.5 rounded-xs border border-line shrink-0" style={{ background: l.farbe }} />{l.name}
            </div>
          ))}
          {stand.faerbung === "klima" && <p className="text-xs text-muted">Vereinfacht nach dem Sonnenstand. Das wirkliche Klima zeigt »Köppen-Geiger«.</p>}
          {koeppen && <p className="text-xs text-muted">Eingeteilt nach Temperatur und Niederschlag der Jahre 1991 bis 2020. Fahre über die Erde, um das Klima eines Ortes zu lesen.</p>}
          {stand.faerbung === "tagnacht" && (
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2">
                <span className="text-muted shrink-0">Uhrzeit bei uns</span>
                <input type="range" min={0} max={23.75} step={0.25} value={uhrzeit} aria-label="Uhrzeit bei uns" aria-valuetext={uhrText(uhrzeit)}
                  onChange={(e) => { setTagLaeuft(false); setze({ uhrzeit: Number(e.target.value) }); }} className="flex-1 min-w-0 accent-accent" />
                <b className="tabular-nums w-12 text-right">{uhrText(uhrzeit)}</b>
              </label>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Datum">
                {TAGE.map((t) => <Chip key={t.id} an={stand.tag === t.id} onClick={() => setze({ tag: t.id })}>{t.name}</Chip>)}
              </div>
              <button onClick={() => setTagLaeuft(!tagLaeuft)} className="btn-secondary self-start">{tagLaeuft ? "⏸ Tag anhalten" : "▶ Tag ablaufen lassen"}</button>
              <p className="text-xs text-muted">Die gelbe Markierung zeigt, wo die Sonne gerade senkrecht steht. Uhrzeit in Winterzeit (MEZ), auf etwa eine Viertelstunde genau.</p>
            </div>
          )}
        </Abschnitt>

        <Abschnitt titel="Mehr zeigen">
          <Haken an={stand.beschriftung} onChange={() => setze({ beschriftung: !stand.beschriftung })}>Beschriftung</Haken>
          <Haken an={stand.pole} onChange={() => setze({ pole: !stand.pole })}>Nordpol, Südpol und Erdachse</Haken>
          <Haken an={stand.staedte} onChange={() => setze({ staedte: !stand.staedte })}>Städte</Haken>
          <Haken an={stand.erdteile} onChange={() => setze({ erdteile: !stand.erdteile })}>Kontinente und Ozeane</Haken>
        </Abschnitt>
      </aside>
    </div>
  );
}

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xs font-black uppercase tracking-wide text-muted">{titel}</h2>
      {children}
    </section>
  );
}

function Knopf({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return <button onClick={onClick} disabled={disabled}
    className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold hover:bg-surface-hover disabled:opacity-50">{children}</button>;
}

function Chip({ an, onClick, children }: { an: boolean; onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} aria-pressed={an} className={`chip ${an ? "chip-on" : ""}`}>{children}</button>;
}

function Haken({ an, onChange, farbe, rechts, children }: { an: boolean; onChange: () => void; farbe?: string; rechts?: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input type="checkbox" checked={an} onChange={onChange} />
      {farbe && <span className="w-5 h-1 rounded-full shrink-0" style={{ background: farbe }} />}
      <span>{children}</span>
      {rechts && <span className="ml-auto text-xs text-muted tabular-nums">{rechts}</span>}
    </label>
  );
}

function Regler({ name, an, setAn, grenze, wert, setWert, text }: {
  name: string; an: boolean; setAn: (an: boolean) => void; grenze: number; wert: number; setWert: (w: number) => void; text: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <input type="checkbox" checked={an} onChange={() => setAn(!an)} aria-label={`${name} zeigen`} />
      <span className="text-muted w-12">{name.split(" ")[1]}</span>
      <input type="range" min={-grenze} max={grenze} step={1} value={wert} aria-label={name} aria-valuetext={text}
        onChange={(e) => setWert(Number(e.target.value))} className="flex-1 min-w-0 accent-accent" />
      <b className="tabular-nums w-14 text-right">{text}</b>
    </div>
  );
}
