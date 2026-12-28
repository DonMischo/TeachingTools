"use client";
/** Blatt »Klimafaktoren«: eine Wetterstation über einen erfundenen Kontinent schieben. */
import { useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { MONATE } from "@/lib/klima/diagramm";
import { hoehe, lage, SUCHEN, vegetation, werteBei, ZONEN, type Gebirge, type Punkt, type ZoneId } from "@/lib/klima/kontinent";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { station } from "@/lib/klima/stationen";
import { Klimadiagramm } from "./Klimadiagramm";
import { useTakt } from "./useTakt";
import { Karte, type Ebenen } from "./faktoren/Karte";
import { anLand, breiteText, faktoren, fehlt, GRENZEN, START } from "./faktoren/ort";

const BERGE: [Gebirge, string][] = [["keins", "keins"], ["west", "Westküste"], ["ost", "Ostküste"]];
type Ergebnis = { ok: boolean; text: string };

export default function Faktoren({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [ort, setOrt] = useState<{ p: Punkt; g: Gebirge }>({ p: START, g: "keins" });
  const [modus, setModus] = useState<"entdecken" | "suchen">("entdecken");
  const [ebenen, setEbenen] = useState<Ebenen>({ breiten: true, winde: false, strom: false });
  const [monat, setMonat] = useState(6), [laeuft, setLaeuft] = useState(false);
  const [pin, setPin] = useState<{ p: Punkt; g: Gebirge } | null>(null), [verpflanzt, setVerpflanzt] = useState(false);
  const [suche, setSuche] = useState(0), [ergebnis, setErgebnis] = useState<Ergebnis | null>(null), [versuche, setVersuche] = useState(0);
  const [zonen, setZonen] = useState<ZoneId[]>([]);
  const gefunden = useRef(new Set<ZoneId>()), uhr = useRef(0);

  useTakt(dt => {
    uhr.current += dt;
    if (uhr.current < 0.7) return;
    uhr.current = 0;
    setMonat(m => (m + 1) % 12);
  }, laeuft);

  const { p, g } = ort;
  const l = lage(p)!, w = werteBei(p, g)!, zone = ZONEN[vegetation(w, p.breite)];
  const s = SUCHEN[suche], suchen = modus === "suchen", geschafft = !!ergebnis?.ok;
  const verdeckt = suchen && !geschafft;
  const echt = suchen && geschafft && !verpflanzt ? station(s.echt) : null;

  const stelle = (neuP: Punkt, neuG: Gebirge) => {
    const q = anLand(neuP);
    setOrt({ p: q, g: neuG });
    setErgebnis(alt => (alt?.ok ? alt : null));
    if (suchen) return;
    const id = vegetation(werteBei(q, neuG)!, q.breite);
    if (gefunden.current.has(id)) return;
    gefunden.current.add(id);
    setZonen([...gefunden.current]);
    melden.erkundet(ZONEN[id].name, "zonen");
  };
  const waehle = (i: number) => { setSuche(i); setErgebnis(null); setVersuche(0); };
  const hier = () => {
    const ok = s.passt(w, p, l, g);
    melden.geloest("suche", ok, s.titel);
    if (ok) aendere(a => ({ ...a, geloest: dazu(a.geloest, `suche:${s.id}`) }));
    else setVersuche(versuche + 1);
    setErgebnis({ ok, text: ok ? s.merke : fehlt(s, w, p, l, g) });
  };
  useHilfeAngebot({
    wann: suchen && !geschafft && versuche >= 2 && !(ebenen.winde && ebenen.strom), schluessel: `suche-${s.id}`,
    text: "Soll ich dir Winde und Meeresströmungen auf der Karte zeigen?", ja: "Ja, zeig sie", onJa: () => setEbenen(e => ({ ...e, winde: true, strom: true })),
  });

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,33rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
      <section className="card flex w-full min-w-0 flex-col gap-2 p-2">
        <div className="flex flex-wrap items-center gap-1.5 text-sm" role="group" aria-label="Gebirge" data-lexi="gebirge">
          <b>Gebirge:</b>
          {BERGE.map(([id, name]) => <button key={id} type="button" aria-pressed={g === id} onClick={() => stelle(p, id)} className={`chip ${g === id ? "chip-on" : ""}`}>{name}</button>)}
        </div>
        <Karte g={g} p={p} pin={pin?.p ?? null} monat={monat} ebenen={ebenen} setze={q => stelle(q, g)} />
        <div role="group" aria-label="Auf der Karte zeigen" className="flex flex-wrap gap-1.5">
          {([["breiten", "Breitenkreise"], ["winde", "Winde"], ["strom", "Meeresströmung"]] as const).map(([id, name]) => (
            <button key={id} type="button" data-lexi={id === "winde" ? "winde" : undefined} aria-pressed={ebenen[id]} onClick={() => setEbenen({ ...ebenen, [id]: !ebenen[id] })} className={`chip ${ebenen[id] ? "chip-on" : ""}`}>{name}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm" data-lexi="monat">
          <button type="button" className="btn-secondary" aria-pressed={laeuft} onClick={() => setLaeuft(!laeuft)}>{laeuft ? "⏸ Anhalten" : "▶ Jahr abspielen"}</button>
          <input type="range" min={0} max={11} value={monat} aria-label="Monat" aria-valuetext={MONATE[monat]} className="min-w-32 flex-1" onChange={e => { setLaeuft(false); setMonat(Number(e.target.value)); }} />
          <b className="w-20">{MONATE[monat]}</b>
        </div>
        <p className="text-xs text-muted">Die Sonne rechts zeigt, wo sie mittags senkrecht steht. Der helle Streifen ist die Regenzone der Tropen: Sie wandert mit.
          {ebenen.winde && " Weiß: Passat, weht immer aus Osten zum Äquator. Gelb: Westwinde. Rosa: Monsun, ein Wind, der im Sommer ins Land und im Winter hinaus weht."}
          {ebenen.strom && " Blaue Pfeile: kaltes Wasser. Roter Pfeil: warmes Wasser."}</p>
      </section>

      <div className="flex min-w-0 flex-col gap-3">
        <div role="group" aria-label="Modus" className="flex flex-wrap gap-1.5">
          {([["entdecken", "🧭 Entdecken"], ["suchen", "🔎 Suchen"]] as const).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={modus === id} onClick={() => { setModus(id); setErgebnis(null); setVersuche(0); }} className={`chip ${modus === id ? "chip-on" : ""}`}>{name}</button>
          ))}
        </div>
        {suchen ? (
          <section className="card flex flex-col gap-2 p-3" data-lexi="suche">
            <div role="group" aria-label="Suche wählen" className="flex flex-wrap gap-1">
              {SUCHEN.map((x, i) => (
                <button key={x.id} type="button" aria-pressed={i === suche} aria-label={`Suche ${i + 1}: ${x.titel}${fortschritt.geloest.includes(`suche:${x.id}`) ? ", gelöst" : ""}`} onClick={() => waehle(i)}
                  className={`chip ${i === suche ? "chip-on" : ""}`}>{i + 1}{fortschritt.geloest.includes(`suche:${x.id}`) ? " ✓" : ""}</button>
              ))}
            </div>
            <h2 className="font-black">{s.titel}</h2>
            <p className="text-sm">{s.frage}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" disabled={geschafft} onClick={hier}>Hier!</button>
              {geschafft && <button type="button" className="btn-secondary" onClick={() => waehle((suche + 1) % SUCHEN.length)}>Nächste Suche</button>}
            </div>
            {ergebnis && <p role="status" className={`text-sm ${ergebnis.ok ? "text-ok" : "text-bad"}`}><b>{ergebnis.ok ? "Gefunden." : "Noch nicht."}</b> <span className="text-fg">{ergebnis.text}</span></p>}
            {echt && <p className="text-sm" data-testid="echt">🌍 <b>Auf der Erde: {echt.name}, {echt.land}</b> (im Diagramm gestrichelt). {echt.warum}</p>}
            {!geschafft && versuche >= 2 && <p className="text-sm"><b>Hilfe:</b> {s.hilfe}</p>}
            <Tipp text={!geschafft && versuche >= 3 ? "Schalte Winde und Meeresströmung ein und lies bei »Warum ist es hier so?«, was an deinem Ort wirkt." : null} />
          </section>
        ) : (
          <section className="card flex flex-col gap-1.5 p-3">
            <p className="text-sm font-bold">{zonen.length} von {Object.keys(ZONEN).length} Zonen gefunden</p>
            <ul className="flex flex-wrap gap-1">
              {(Object.keys(ZONEN) as ZoneId[]).map(id => {
                const da = zonen.includes(id);
                return <li key={id} title={da ? ZONEN[id].name : "noch nicht gefunden"} aria-label={da ? ZONEN[id].name : "noch nicht gefunden"} className={`grid size-8 place-items-center rounded-lg border ${da ? "border-ok bg-ok/10" : "border-line text-muted"}`}>{da ? ZONEN[id].icon : "?"}</li>;
              })}
            </ul>
          </section>
        )}
        <section className="card grid items-start gap-3 p-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" data-lexi="diagramm">
          <Klimadiagramm werte={w} vergleich={echt ?? (verpflanzt && pin ? werteBei(pin.p, pin.g) : null)} grenzen={echt ? undefined : GRENZEN} monat={monat} titel="Deine Wetterstation" trocken className="max-h-[17rem]" />
          <div className="flex min-w-0 flex-col gap-2">
          <dl className="grid grid-cols-3 gap-2 text-center text-sm">
            {[["Breite", breiteText(p.breite)], ["Höhe", `${z(hoehe(p, g), 0)} m`], ["zur Küste", `${z(Math.round(Math.min(l.west, l.ost) / 10) * 10, 0)} km`]].map(([n, v]) => (
              <div key={n}><dt className="text-muted">{n}</dt><dd className="font-bold">{v}</dd></div>
            ))}
          </dl>
          {verdeckt ? <p className="text-sm text-muted">Welche Zone hier ist, erfährst du, wenn die Suche gelöst ist.</p>
            : <p className="text-sm" data-testid="zone"><b>{zone.icon} {zone.name}.</b> {zone.satz}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => { setPin(ort); setVerpflanzt(false); }}>📌 Ort merken</button>
            <button type="button" className="btn-secondary" disabled={!pin} aria-pressed={verpflanzt} onClick={() => setVerpflanzt(!verpflanzt)}>🌱 Verpflanzen</button>
          </div>
          {verpflanzt && pin && <p className="text-sm">Gestrichelt: dein gemerkter Ort ({breiteText(pin.p.breite)}, {z(hoehe(pin.p, pin.g), 0)} m). Durchgezogen: hier. Was würde eine Pflanze von dort hier anders erleben?</p>}
          </div>
        </section>
        <section className="card p-3">
          <h2 className="font-black">Warum ist es hier so?</h2>
          <ul className="grid gap-x-4 gap-y-1 pt-1 text-sm sm:grid-cols-2">
            {faktoren(p, l, g).map(f => <li key={f.name}>{f.icon} <b>{f.name}</b> → {f.folge}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
