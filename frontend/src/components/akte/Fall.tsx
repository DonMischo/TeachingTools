"use client";
/** Blatt »Der Fall«: Zu jeder Aussage eine Abfrage, dann die Anklage. */
import { useMemo, useRef, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { sql as alsSql, sqlZeilen, type Bau } from "@/lib/akte/bau";
import { FEST, HINWEISE, PROBE, taeter, verdaechtige } from "@/lib/akte/fall";
import { pruefeAbfrage, type Urteil } from "@/lib/akte/pruefen";
import { dazu, type BlattProps } from "@/lib/akte/sitzung";
import { frage, fuehreAus } from "@/lib/akte/sql/rechnen";
import { SqlFehler, type Ergebnis, type Zeile } from "@/lib/akte/sql/typen";
import { Baukasten } from "./Baukasten";
import { Schulhof } from "./Schulhof";
import { Daten, SqlFeld, SqlText, Zettel } from "./teile";

const gast = (id: number) => FEST.tabellen[0].zeilen.find(z => z.gast_id === id)!, schild = (z: Zeile) => `${z.gast_id} · ${z.name}`;
const steckbrief = (z: Zeile) => `Klasse ${z.klasse}, ${z.groesse} cm, T-Shirt ${z.shirt}, ${z.kopf === "keine" ? "nichts auf dem Kopf" : z.kopf}`;
/** Ergebnis oder null; Fehler beim Tippen sind hier kein Drama */
function versuche(sql: string): { ergebnis: Ergebnis | null; fehler: SqlFehler | null } {
  try { const e = fuehreAus(FEST, sql); return e.art === "auswahl" ? { ergebnis: e, fehler: null } : { ergebnis: null, fehler: new SqlFehler("Im Fall wird nur gefragt, nichts geändert. Benutze SELECT.") }; } catch (x) { if (x instanceof SqlFehler) return { ergebnis: null, fehler: x }; throw x; }
}
const NIEMAND: number[] = [];

export default function Fall({ fortschritt, aendere, zuBlatt }: BlattProps) {
  const melden = useSimMelden(), offen = HINWEISE.findIndex(h => !fortschritt.fall.includes(h.id)), gefasst = fortschritt.fall.includes("anklage"), letzter = HINWEISE.length;
  const [wahl, setWahl] = useState<number | null>(null), nr = wahl ?? (offen < 0 ? letzter : offen), h = HINWEISE[nr] as (typeof HINWEISE)[number] | undefined;
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Hinweise" className="flex flex-wrap gap-1.5">
        {HINWEISE.map((x, i) => { const da = fortschritt.fall.includes(x.id), zu = offen >= 0 && i > offen; return <button key={x.id} type="button" disabled={zu} aria-current={i === nr ? "step" : undefined} onClick={() => setWahl(i)} className={`chip ${i === nr ? "chip-on" : ""} ${zu ? "opacity-40" : ""}`}>{da ? "✔" : i + 1} <span className={i === nr ? "" : "max-sm:sr-only"}>{x.titel}</span></button>; })}
        <button type="button" disabled={offen >= 0} aria-current={nr === letzter ? "step" : undefined} onClick={() => setWahl(letzter)} className={`chip ${nr === letzter ? "chip-on" : ""} ${offen >= 0 ? "opacity-40" : ""}`}>{gefasst ? "✔" : "⚖️"} Anklage</button>
      </nav>
      {h ? <Schritt key={h.id} nr={nr} geschafft={fortschritt.fall.includes(h.id)} fall={fortschritt.fall} erledigt={text => { aendere(f => ({ ...f, fall: dazu(f.fall, h.id) })); setWahl(nr); melden.geloest(h.id, true, text); }} weiter={() => setWahl(nr + 1)} />
        : <Anklage gefasst={gefasst} fall={fortschritt.fall} zuBlatt={zuBlatt} fertig={() => { aendere(f => ({ ...f, fall: dazu(f.fall, "anklage") })); melden.geloest("anklage", true, "Fall gelöst"); }} nochmal={() => { aendere(f => ({ ...f, fall: [] })); setWahl(0); }} />}
    </div>
  );
}

function Notizen({ fall }: { fall: string[] }) {
  const da = HINWEISE.filter(h => fall.includes(h.id)), zahlen = useMemo(() => new Map(HINWEISE.map(h => [h.id, frage(FEST, h.ziel.muster).zeilen.length])), []);
  if (!da.length) return null;
  return <details className="card p-3 text-sm" open><summary className="cursor-pointer font-bold">🗂️ Deine Akte ({da.length})</summary><ul className="mt-2 flex flex-col gap-1">{da.map(h => <li key={h.id}>✔ {h.notiz(zahlen.get(h.id)!)}</li>)}</ul></details>;
}

function Schritt({ nr, geschafft, fall, erledigt, weiter }: { nr: number; geschafft: boolean; fall: string[]; erledigt: (text: string) => void; weiter: () => void }) {
  const h = HINWEISE[nr], melden = useSimMelden(), hofRef = useRef<HTMLDivElement>(null);
  const [bau, setBau] = useState<Bau>(h.start), [art, setArt] = useState<"bloecke" | "sql">("bloecke"), [text, setText] = useState(() => alsSql(h.start)), [gelaufen, setGelaufen] = useState(() => alsSql(h.start));
  const [urteil, setUrteil] = useState<Urteil | null>(null), [hell, setHell] = useState<string | null>(null), [gewaehlt, setGewaehlt] = useState<number | null>(null), [fehler, setFehler] = useState(0), [tipp, setTipp] = useState(0);
  // Blöcke wirken sofort, getippter Text erst mit »Ausführen«
  const sql = art === "bloecke" ? alsSql(bau) : gelaufen, { ergebnis, fehler: kaputt } = useMemo(() => versuche(sql), [sql]), unberuehrt = sql === "SELECT *\nFROM gaeste";
  const pruefe = () => {
    const s = art === "bloecke" ? sql : text; setGelaufen(s); const u = pruefeAbfrage(s, h.ziel, FEST, PROBE), kurz = `${h.titel}: ${s.replace(/\s+/g, " ")}`.slice(0, 300); setUrteil(u);
    if (u.ok) { setTipp(0); erledigt(kurz); } else { setFehler(f => f + 1); melden.geloest(h.id, false, kurz); }
  };
  const naechster = () => setTipp(t => Math.min(h.tipps.length, t + 1));
  useHilfeAngebot({ wann: fehler >= 3 && !geschafft && tipp < h.tipps.length, schluessel: `akte-${h.id}`, text: "Kommst du nicht weiter? Ich habe einen Tipp.", ja: "💡 Ja, bitte", onJa: naechster });
  const los = () => { setGelaufen(text); setUrteil(null); hofRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); };
  const fertig = urteil?.ok || (geschafft && !urteil);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
        <div ref={hofRef} className="min-w-0 max-lg:order-2"><Schulhof db={FEST} ergebnis={unberuehrt ? null : ergebnis} gewaehlt={gewaehlt} onWaehle={setGewaehlt} falsch={urteil?.zuviel ?? NIEMAND} schild={schild} /></div>
        <div className="min-w-0 max-lg:order-4"><Daten db={FEST} ergebnis={ergebnis} gewaehlt={gewaehlt} onWaehle={setGewaehlt} /></div>
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-4">
        <div className="max-lg:order-1"><Zettel kopf={`Hinweis ${nr + 1} · ${h.wer}`} stempel={geschafft ? "geklärt" : undefined}>
          {nr === 0 && <p className="mt-1 text-sm">Gleich ist Siegerehrung im Gummistiefel-Weitwurf, aber das Podest ist leer: Der Goldene Gummistiefel ist weg. 60 Gäste stehen auf dem Hof, und jeder steht als Zeile in der Datenbank.</p>}
          <blockquote className="mt-1 text-xl font-black leading-snug">»{h.aussage}«</blockquote><p className="mt-2 text-sm font-bold">👉 {h.auftrag}</p>
        </Zettel></div>
        <section className="card flex flex-col gap-3 p-3 max-lg:order-3" aria-label="Deine Abfrage">
          <div role="group" aria-label="Schreibweise" className="inline-flex self-start rounded-lg border border-line p-0.5">{([["bloecke", "🧩 Blöcke"], ["sql", "⌨️ Tippen"]] as const).map(([a, l]) => <button key={a} type="button" aria-pressed={art === a} onClick={() => { if (a === "sql" && art !== "sql") { setText(sql); setGelaufen(sql); } setArt(a); setUrteil(null); }} className={`rounded-md px-3 py-1 text-xs font-bold ${art === a ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{l}</button>)}</div>
          {art === "bloecke" ? <><Baukasten bau={bau} onBau={b => { setBau(b); setUrteil(null); }} onFokus={setHell} /><SqlText zeilen={sqlZeilen(bau)} hell={hell} /></>
            : <SqlFeld wert={text} onWert={t => { setText(t); setUrteil(null); }} onLos={los} fehler={text === gelaufen ? kaputt?.pos ?? null : null} />}
          <p className="text-sm text-muted lg:hidden" aria-hidden>{ergebnis ? `${ergebnis.zeilen.length} Zeilen im Ergebnis.` : ""} <button type="button" tabIndex={-1} className="underline" onClick={() => hofRef.current?.scrollIntoView?.({ behavior: "smooth" })}>Zum Hof ↑</button></p>
          <div className="flex flex-wrap gap-2">
            {art === "sql" && <button type="button" className="btn-secondary" onClick={los}>▶ Ausführen</button>}
            <button type="button" className="btn-primary" onClick={pruefe}>Das ist meine Antwort</button>
            {!geschafft && tipp < h.tipps.length && <button type="button" className="btn-secondary" onClick={naechster}>💡 Tipp</button>}
          </div>
          <div aria-live="polite" className="flex flex-col gap-2">
            {(kaputt && (art === "sql" && text === gelaufen)) ? <p className="text-sm font-bold text-bad">{kaputt.message}</p> : urteil && !urteil.ok && <p className="text-sm font-bold text-warn">✋ {urteil.text}</p>}
            {fertig && <div className="rounded-lg border border-ok/40 bg-ok/10 p-3 text-sm"><p className="font-bold text-ok">✔ {h.notiz(frage(FEST, h.ziel.muster).zeilen.length)}</p><p className="mt-1"><b>{h.wort}.</b> {h.erklaert}</p><button type="button" className="btn-primary mt-2" onClick={weiter}>{nr + 1 < HINWEISE.length ? "Nächster Hinweis →" : "Zur Anklage →"}</button></div>}
          </div>
          <Tipp text={tipp ? h.tipps[tipp - 1] : null} titel="💡 Tipp" />
        </section>
        <div className="max-lg:order-5"><Notizen fall={fall} /></div>
      </div>
    </div>
  );
}

function Anklage({ gefasst, fall, fertig, nochmal, zuBlatt }: { gefasst: boolean; fall: string[]; fertig: () => void; nochmal: () => void; zuBlatt?: (id: string) => void }) {
  const melden = useSimMelden(), wer = useMemo(() => taeter(FEST)[0], []), v = useMemo(() => verdaechtige(FEST), []), [blatt, setBlatt] = useState(5), [gewaehlt, setGewaehlt] = useState<number | null>(null), [nein, setNein] = useState<string | null>(null);
  const ergebnis = useMemo(() => frage(FEST, HINWEISE[blatt].ziel.muster), [blatt]), p = gewaehlt === null ? null : gast(gewaehlt), t = gast(wer), waffeln = (id: number) => FEST.tabellen[1].zeilen.filter(b => b.gast_id === id && b.stand_id === 1).length;
  const klage = () => {
    if (!p) return; const id = Number(p.gast_id); if (id === wer) { setNein(null); return fertig(); }
    melden.geloest("anklage", false, `Angeklagt: ${p.name}`);
    setNein(!v.includes(id) ? `${p.name} war es nicht: Auf die Beschreibung und das Podest zusammen passt das nicht.` : `${p.name} war zwar am Podest, hat aber nur ${waffeln(id) === 1 ? "eine Waffel" : `${waffeln(id)} Waffeln`} geholt. Dort lagen fünf Teller.`);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
      <div className="flex min-w-0 flex-col gap-4">
        <Schulhof db={FEST} ergebnis={gefasst ? null : ergebnis} gewaehlt={gewaehlt} onWaehle={setGewaehlt} ich={gefasst ? wer : null} stiefel={gefasst} schild={schild} />
        <Daten db={FEST} ergebnis={ergebnis} gewaehlt={gewaehlt} onWaehle={setGewaehlt} />
      </div>
      <div className="flex flex-col gap-4">
        {gefasst ? <>
          <Zettel kopf="Aussage" stempel="gelöst"><p className="mt-1 text-sm font-bold">{String(t.name)}, {steckbrief(t)}:</p><blockquote className="mt-1 text-xl font-black leading-snug">»Der Absatz war lose! Ich wollte ihn schnell kleben, bevor er bei der Siegerehrung abfällt. Die Waffeln waren Nervennahrung.«</blockquote><p className="mt-2 text-sm">Der Stiefel steht wieder auf dem Podest, und der Absatz hält.</p></Zettel>
          <section className="card flex flex-col gap-2 p-4 text-sm"><h2 className="text-base font-black">Was die Datenbank nicht wusste</h2><p>Die Tabellen haben gezeigt, wer da war. Warum, stand nirgends. Ein Treffer in den Daten ist ein Hinweis, noch keine Schuld. Deshalb fragt man nach, bevor man urteilt.</p>
            <h2 className="mt-2 text-base font-black">Und jetzt du</h2><p>Kappe, T-Shirt, Klasse, Größe, eine Uhrzeit und ein paar Waffeln: lauter harmlose Angaben. Zusammen blieb von 60 Leuten genau eine Person übrig. Ginge das auch mit dir, in einer Liste ohne Namen?</p>
            <div className="flex flex-wrap gap-2">{zuBlatt && <button type="button" className="btn-primary" onClick={() => zuBlatt("anonym")}>👤 Ausprobieren</button>}<button type="button" className="btn-secondary" onClick={nochmal}>Fall von vorn</button></div></section>
        </> : <>
          <Zettel kopf="Anklage"><p className="mt-1 text-xl font-black leading-snug">Alle Hinweise liegen auf dem Tisch. Auf wen passen sie alle?</p><p className="mt-2 text-sm">Vergleiche die beiden letzten Ergebnisse. Tippe dann die Person auf dem Hof oder in der Tabelle an.</p></Zettel>
          <section className="card flex flex-col gap-3 p-3">
            <div role="group" aria-label="Ergebnis zeigen" className="flex flex-wrap gap-1.5">{([[5, "🔑 Beschreibung + Podest"], [6, "🧇 Waffeln gezählt"]] as const).map(([i, l]) => <button key={i} type="button" aria-pressed={blatt === i} onClick={() => setBlatt(i)} className={`chip ${blatt === i ? "chip-on" : ""}`}>{l}</button>)}</div>
            <div aria-live="polite" className="min-h-14 text-sm">{p ? <><p className="text-base font-black">{String(p.name)}</p><p className="text-muted">Nr. {String(p.gast_id)}: {steckbrief(p)}</p></> : <p className="text-muted">Noch niemand gewählt.</p>}</div>
            <button type="button" className="btn-primary self-start" disabled={!p} onClick={klage}>⚖️ {p ? `${p.name} war es` : "Anklagen"}</button>
            {nein && <p role="alert" className="text-sm font-bold text-warn">✋ {nein}</p>}
          </section>
        </>}
        <Notizen fall={fall} />
      </div>
    </div>
  );
}
