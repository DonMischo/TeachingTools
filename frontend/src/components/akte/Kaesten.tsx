"use client";
/** Blatt »Drei Kästen«: Warum mehrere Tabellen? Schlüssel, eigenes Datenmodell, Datensätze pflegen. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { KOEPFE, SHIRTS, SPALTEN } from "@/lib/akte/daten";
import { FEST } from "@/lib/akte/fall";
import { ATTRIBUTE, falscheZellen, KLASSE_RICHTIG, MODELL, RIESENLISTE, schluesselUrteil, type Paar } from "@/lib/akte/kaesten";
import { dazu, type BlattProps } from "@/lib/akte/sitzung";
import { fuehreAus } from "@/lib/akte/sql/rechnen";
import { SqlFehler, type Datenbank } from "@/lib/akte/sql/typen";
import { Schulhof } from "./Schulhof";
import { Daten, SqlText } from "./teile";

const TEILE = [["liste", "1 · Eine Riesenliste"], ["schluessel", "2 · Schlüssel"], ["modell", "3 · Dein Modell"], ["pflege", "4 · Einfügen, ändern, löschen"]] as const;
type TeilId = (typeof TEILE)[number][0];
type TeilProps = { fertig: () => void; geschafft: boolean; falsch: (text: string) => void };

export default function Kaesten({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [teil, setTeil] = useState<TeilId>("liste"), i = TEILE.findIndex(t => t[0] === teil), Teil = { liste: Liste, schluessel: Schluessel, modell: Modell, pflege: Pflege }[teil];
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Teile" className="flex flex-wrap gap-1.5">{TEILE.map(([id, name]) => <button key={id} type="button" aria-current={teil === id ? "step" : undefined} onClick={() => setTeil(id)} className={`chip ${teil === id ? "chip-on" : ""}`}>{fortschritt.kaesten.includes(id) ? "✔ " : ""}{name}</button>)}</nav>
      <Teil key={teil} geschafft={fortschritt.kaesten.includes(teil)} fertig={() => { aendere(f => ({ ...f, kaesten: dazu(f.kaesten, teil) })); melden.geloest(teil, true, TEILE[i][1].slice(4)); }} falsch={t => melden.geloest(teil, false, t)} />
      {fortschritt.kaesten.includes(teil) && i + 1 < TEILE.length && <button type="button" className="btn-primary self-start" onClick={() => setTeil(TEILE[i + 1][0])}>Weiter: {TEILE[i + 1][1].slice(4)} →</button>}
    </div>
  );
}

function Liste({ fertig, geschafft, falsch }: TeilProps) {
  const [neu, setNeu] = useState<Set<number>>(new Set()), [text, setText] = useState<string | null>(null), [geteilt, setGeteilt] = useState(false), [einmal, setEinmal] = useState(false);
  const zahl = RIESENLISTE.length, gaeste = [...new Map(RIESENLISTE.map(z => [z.name, z])).values()], staende = [...new Map(RIESENLISTE.map(z => [z.stand, z])).values()];
  const pruefe = () => {
    const f = falscheZellen(neu); if (!f.fremd.length && !f.offen.length) { setText(null); setGeteilt(true); return; }
    const t = f.fremd.length ? `In Zeile ${f.fremd[0] + 1} steht jemand anderes. Dort stimmte die Klasse schon.` : f.offen.length && neu.size ? `Jetzt widerspricht sich die Liste: In Zeile ${[...neu][0] + 1} steht Juna in Klasse ${KLASSE_RICHTIG}, in Zeile ${f.offen[0] + 1} in Klasse 6. Was stimmt?` : "Juna steht noch überall in Klasse 6."; setText(t); falsch(t);
  };
  const klasse = (i: number) => (neu.has(i) ? KLASSE_RICHTIG : RIESENLISTE[i].klasse), zelle = "border-b border-line px-2 py-1 whitespace-nowrap";
  if (geteilt || geschafft) return (
    <section className="card flex flex-col gap-3 p-4"><h2 className="text-lg font-black">In drei Kästen steht alles nur einmal</h2>
      <p className="text-sm">Dieselben {zahl} Besuche, aber aufgeteilt. {gaeste.length} Gäste, {staende.length} Stände, und die Besuche merken sich nur noch zwei Nummern. Probier es: Ändere Junas Klasse.</p>
      <div className="grid gap-3 md:grid-cols-3">
        <Kiste titel="gaeste" kopf={["🔑 gast_id", "name", "klasse", "shirt"]} zeilen={gaeste.map((g, i) => [i + 1, g.name, g.name.startsWith("Juna") ? <button key="k" type="button" onClick={() => { setEinmal(true); if (!geschafft) fertig(); }} aria-label={`Klasse von Juna ändern, jetzt ${einmal || geschafft ? KLASSE_RICHTIG : 6}`} className="rounded border-2 border-accent px-2 font-black">{einmal || geschafft ? KLASSE_RICHTIG : 6}</button> : g.klasse, g.shirt])} />
        <Kiste titel="besuche" kopf={["🔗 gast_id", "🔗 stand_id", "zeit"]} zeilen={RIESENLISTE.map(z => [gaeste.findIndex(g => g.name === z.name) + 1, staende.findIndex(s => s.stand === z.stand) + 1, z.zeit])} />
        <Kiste titel="staende" kopf={["🔑 stand_id", "name", "ort"]} zeilen={staende.map((s, i) => [i + 1, s.stand, s.ort])} />
      </div>
      {(einmal || geschafft) && <p className="text-sm font-bold text-ok">✔ Eine Änderung, und sie gilt für alle Besuche. Ein Widerspruch kann gar nicht erst entstehen.</p>}
    </section>
  );
  return (
    <section className="card flex flex-col gap-3 p-4"><h2 className="text-lg font-black">Alles in einer Liste. Was kann schon schiefgehen?</h2>
      <p>Juna Kiesel ist in Klasse <b>7</b>, eingetragen ist 6. Tippe die Klasse überall an, wo sie falsch ist.</p>
      <div className="max-h-96 overflow-auto rounded-lg border border-line"><table className="w-full text-sm"><thead className="sticky top-0 bg-surface"><tr>{["Zeile", "name", "klasse", "shirt", "stand", "ort", "zeit"].map(k => <th key={k} scope="col" className={`${zelle} text-left font-mono text-xs text-muted`}>{k}</th>)}</tr></thead>
        <tbody>{RIESENLISTE.map((z, i) => <tr key={i}><td className={`${zelle} text-muted`}>{i + 1}</td><td className={zelle}>{z.name}</td><td className="border-b border-line px-1 py-0.5"><button type="button" aria-label={`Zeile ${i + 1}: Klasse ${klasse(i)}`} aria-pressed={neu.has(i)} onClick={() => { setText(null); setNeu(s => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; }); }} className={`min-h-8 w-10 rounded border font-bold ${neu.has(i) ? "border-accent bg-accent text-accent-fg" : "border-line hover:border-accent"}`}>{klasse(i)}</button></td><td className={zelle}>{z.shirt}</td><td className={zelle}>{z.stand}</td><td className={zelle}>{z.ort}</td><td className={zelle}>{z.zeit}</td></tr>)}</tbody></table></div>
      <button type="button" className="btn-primary self-start" onClick={pruefe}>Alle gefunden</button>{text && <p role="alert" className="text-sm font-bold text-warn">✋ {text}</p>}
    </section>
  );
}
function Kiste({ titel, kopf, zeilen }: { titel: string; kopf: string[]; zeilen: React.ReactNode[][] }) {
  return <div className="rounded-xl border border-line"><p className="border-b border-line px-3 py-1.5 font-mono text-sm font-black">🗃️ {titel}</p><div className="max-h-64 overflow-auto"><table className="w-full text-sm"><thead><tr>{kopf.map(k => <th key={k} scope="col" className="px-2 py-1 text-left font-mono text-xs text-muted">{k}</th>)}</tr></thead><tbody>{zeilen.map((z, i) => <tr key={i} className="odd:bg-page/40">{z.map((w, j) => <td key={j} className="whitespace-nowrap px-2 py-1">{w}</td>)}</tr>)}</tbody></table></div></div>;
}

function Schluessel({ fertig, geschafft }: TeilProps) {
  const feld = useRef<HTMLDivElement>(null), knoepfe = useRef(new Map<string, HTMLButtonElement>()), [erste, setErste] = useState<string | null>(null), [faeden, setFaeden] = useState<Paar[]>(geschafft ? [["gaeste.gast_id", "besuche.gast_id"], ["besuche.stand_id", "staende.stand_id"]] : []), [text, setText] = useState<{ text: string; ok: boolean } | null>(null), [linien, setLinien] = useState<string[]>([]), [viele, setViele] = useState<[string, string]>(["", ""]);
  const miss = useCallback(() => { const f = feld.current?.getBoundingClientRect(); if (!f) return; setLinien(faeden.map(([a, b]) => { const p = knoepfe.current.get(a)!.getBoundingClientRect(), q = knoepfe.current.get(b)!.getBoundingClientRect(), quer = Math.abs(p.left - q.left) > 40, rechts = p.left < q.left; const x1 = (quer ? (rechts ? p.right : p.left) : p.right) - f.left, x2 = (quer ? (rechts ? q.left : q.right) : q.right) - f.left, y1 = p.top + p.height / 2 - f.top, y2 = q.top + q.height / 2 - f.top; return quer ? `M${x1},${y1} C${(x1 + x2) / 2},${y1 + 34} ${(x1 + x2) / 2},${y2 + 34} ${x2},${y2}` : `M${x1},${y1} C${x1 + 60},${y1} ${x2 + 60},${y2} ${x2},${y2}`; })); }, [faeden]);
  useEffect(() => { miss(); window.addEventListener("resize", miss); return () => window.removeEventListener("resize", miss); }, [miss]);
  const beide = faeden.length === 2, tippe = (s: string) => {
    if (!erste) return setErste(s); if (erste === s) return setErste(null); setErste(null); const u = schluesselUrteil(FEST, [erste, s]); setText(u);
    if (u.ok && !faeden.some(f => f.includes(erste) && f.includes(s))) setFaeden(f => [...f, [erste, s]]);
  };
  const richtig = viele[0] === "viele" && viele[1] === "einem";
  return (
    <section className="card flex flex-col gap-4 p-4"><h2 className="text-lg font-black">Welche Spalten gehören zusammen?</h2>
      <p className="text-sm">In »besuche« steht nur: Gast 12 war an Stand 5. Verbinde die Kästen: Tippe erst eine Spalte an, dann die passende in einem anderen Kasten.</p>
      <div ref={feld} className="relative grid gap-6 md:grid-cols-3 md:gap-16">
        <svg aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible">{linien.map((d, i) => <path key={i} d={d} className="fill-none stroke-accent" strokeWidth={4} strokeLinecap="round" />)}</svg>
        {(Object.keys(SPALTEN) as (keyof typeof SPALTEN)[]).map(k => <div key={k} className="self-start rounded-xl border border-line"><p className="border-b border-line px-3 py-1.5 font-mono text-sm font-black">🗃️ {k}</p><div className="flex flex-col gap-1 p-2">{SPALTEN[k].map(s => { const v = `${k}.${s.name}`; return <button key={v} type="button" ref={el => { if (el) knoepfe.current.set(v, el); else knoepfe.current.delete(v); }} aria-label={v} aria-pressed={erste === v} onClick={() => tippe(v)} className={`rounded border px-2 py-1.5 text-left font-mono text-sm ${erste === v ? "border-accent bg-accent/20" : faeden.some(f => f.includes(v)) ? "border-accent" : "border-line hover:border-accent"}`}>{beide && s.schluessel ? "🔑 " : beide && s.zeigtAuf ? "🔗 " : ""}{s.name}</button>; })}</div></div>)}
      </div>
      <p aria-live="polite" className={`min-h-5 text-sm font-bold ${text?.ok ? "text-ok" : "text-warn"}`}>{text ? `${text.ok ? "✔" : "✋"} ${text.text}` : ""}</p>
      {beide && <div className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
        <p><b>So heißt das:</b> Jeder Kasten beschreibt eine <b>Entität</b> (Gast, Besuch, Stand). Ihre Spalten sind <b>Attribute</b>. Der Faden ist eine <b>Beziehung</b>. 🔑 ist der <b>Primärschlüssel</b>, 🔗 der <b>Fremdschlüssel</b>, der darauf zeigt.</p>
        <p className="flex flex-wrap items-center gap-1.5">Ein Gast kann <select aria-label="Ein Gast kann … Besuche haben" className="input w-auto" value={viele[0]} onChange={e => setViele(v => [e.target.value, v[1]])}><option value="">…</option><option>einen</option><option>viele</option></select> Besuche haben. Ein Besuch gehört zu <select aria-label="Ein Besuch gehört zu … Gast" className="input w-auto" value={viele[1]} onChange={e => setViele(v => [v[0], e.target.value])}><option value="">…</option><option>einem</option><option>vielen</option></select> Gast.</p>
        {viele[0] && viele[1] && (richtig ? <p className="font-bold text-ok">✔ Das ist eine 1:n-Beziehung. Deshalb steht die Nummer des Gastes beim Besuch und nicht umgekehrt.</p> : <p className="font-bold text-warn">✋ Schau in die Tabelle besuche: Wie oft kommt dieselbe gast_id vor? Und wie viele gast_id stehen in einer Zeile?</p>)}
        {richtig && !geschafft && <button type="button" className="btn-primary self-start" onClick={fertig}>Verstanden</button>}
      </div>}
    </section>
  );
}

function Modell({ fertig, geschafft, falsch }: TeilProps) {
  const [ort, setOrt] = useState<Record<string, string>>(() => (geschafft ? Object.fromEntries(ATTRIBUTE.map(a => [a.id, a.ort])) : {})), [hand, setHand] = useState<string | null>(null), [schief, setSchief] = useState<string[]>([]), [ok, setOk] = useState(geschafft);
  const lege = (k: string) => { if (!hand) return; setOrt(o => ({ ...o, [hand]: k })); setHand(null); setSchief([]); }, offen = ATTRIBUTE.filter(a => !ort[a.id]);
  const pruefe = () => { const s = ATTRIBUTE.filter(a => ort[a.id] !== a.ort).map(a => a.id); setSchief(s); if (!s.length) { setOk(true); if (!geschafft) fertig(); } else falsch(`${s.length} Attribute im falschen Kasten`); };
  const chip = (a: (typeof ATTRIBUTE)[number]) => <button key={a.id} type="button" aria-pressed={hand === a.id} onClick={e => { e.stopPropagation(); setHand(h => (h === a.id ? null : a.id)); }} className={`rounded border px-2 py-1 font-mono text-sm ${hand === a.id ? "border-accent bg-accent text-accent-fg" : schief.includes(a.id) ? "border-bad" : "border-line bg-page hover:border-accent"}`}>{a.name}</button>;
  return (
    <section className="card flex flex-col gap-4 p-4"><h2 className="text-lg font-black">Bau die Datenbank der Schulbücherei</h2>
      <p className="text-sm">Drei Kästen sind da, die Spalten liegen durcheinander. Tippe eine Spalte an, dann den Kasten, in den sie gehört. Denk daran: Jede Angabe soll nur einmal vorkommen.</p>
      <div className="flex min-h-10 flex-wrap gap-1.5" role="group" aria-label="Spalten ohne Kasten">{offen.map(chip)}{!offen.length && <span className="text-sm text-muted">Alles verteilt.</span>}</div>
      <div className="grid gap-3 md:grid-cols-3">{MODELL.map(k => <div key={k.id} className={`flex flex-col gap-2 rounded-xl border-2 p-3 ${hand ? "border-dashed border-accent" : "border-line"}`}><button type="button" onClick={() => lege(k.id)} disabled={!hand} aria-label={`In den Kasten ${k.id} legen`} className="text-left font-mono font-black">🗃️ {k.id}<span className="block font-sans text-xs font-normal text-muted">🔑 {k.schluessel} · {k.text}{hand ? " · hierher legen" : ""}</span></button><div className="flex min-h-9 flex-wrap gap-1.5">{ATTRIBUTE.filter(a => ort[a.id] === k.id).map(chip)}</div></div>)}</div>
      <button type="button" className="btn-primary self-start" disabled={offen.length > 0} onClick={pruefe}>Prüfen</button>
      <div aria-live="polite" className="text-sm font-bold">{schief.length > 0 && <p className="text-warn">✋ {ATTRIBUTE.find(a => a.id === schief[0])!.warum}</p>}{ok && !schief.length && <p className="text-ok">✔ Passt. Ein Buch wird oft ausgeliehen, eine Person leiht viele Bücher. Die Ausleihe steht dazwischen und zeigt mit zwei Fremdschlüsseln auf beide.</p>}</div>
    </section>
  );
}

const NEU = { name: "Wanda Birke", klasse: 8, groesse: 164, shirt: "gelb", kopf: "Krone" }, NASS = 17;
function Pflege({ fertig, geschafft }: TeilProps) {
  const [db, setDb] = useState<Datenbank>(FEST), [schritt, setSchritt] = useState(0), [text, setText] = useState<{ text: string; ton: string } | null>(null), [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const [f, setF] = useState({ name: "", klasse: "5", groesse: "150", shirt: "rot", kopf: "keine" }), [u, setU] = useState({ spalte: "shirt", wert: "rot", nr: "1", wo: true }), [d, setD] = useState("1");
  const nass = FEST.tabellen[0].zeilen.find(z => z.gast_id === NASS)!, befehle = ["INSERT", "UPDATE", "DELETE"], art = Math.min(2, schritt), q = (s: string) => `'${s.replaceAll("'", "''")}'`, [frei, setFrei] = useState<number | null>(null), zeig = frei ?? art;
  const zeilen = useMemo(() => [
    [`INSERT INTO gaeste (name, klasse, groesse, shirt, kopf)`, `VALUES (${q(f.name)}, ${Number(f.klasse) || 0}, ${Number(f.groesse) || 0}, ${q(f.shirt)}, ${q(f.kopf)})`],
    ["UPDATE gaeste", `SET ${u.spalte} = ${q(u.wert)}`, ...(u.wo ? [`WHERE gast_id = ${Number(u.nr) || 0}`] : [])], ["DELETE FROM gaeste", `WHERE gast_id = ${Number(d) || 0}`],
  ][zeig], [zeig, f, u, d]);
  const los = () => {
    try {
      const e = fuehreAus(db, zeilen.join("\n")); if (e.art !== "aenderung") return; const g = e.db.tabellen[0].zeilen, w = g.filter(z => z.name === NEU.name);
      const passt = [w.length === 1 && Object.entries(NEU).every(([k, v]) => w[0][k] === v), g.find(z => z.gast_id === NASS)?.shirt === "blau" && e.anzahl === 1, !w.length && e.anzahl === 1][schritt];
      if (schritt < 3 && zeig === art && !passt) { const t = e.anzahl > 5 ? `Oh! ${e.anzahl} Datensätze geändert. Ohne WHERE gilt der Befehl für alle. Ich habe die Sicherung zurückgeholt.` : e.anzahl ? "Das hat die Datenbank gemacht, aber es war nicht der Auftrag. Ich habe die Sicherung zurückgeholt." : "Kein Datensatz passt. Es ist nichts passiert."; setText({ text: t, ton: "text-warn" }); if (e.anzahl > 5) { setDb(e.db); setTimeout(() => setDb(db), 2600); } return; }
      setDb(e.db); setText({ text: ["Eingefügt. Die nächste freie Nummer hat die Datenbank selbst vergeben.", `${e.anzahl} ${e.anzahl === 1 ? "Datensatz" : "Datensätze"} geändert.`, `${e.anzahl} ${e.anzahl === 1 ? "Datensatz" : "Datensätze"} gelöscht.`][zeig], ton: "text-ok" });
      if (schritt < 3 && zeig === art) { if (schritt === 2 && !geschafft) fertig(); setSchritt(schritt + 1); setFrei(null); }
    } catch (x) { if (!(x instanceof SqlFehler)) throw x; setText({ text: x.message, ton: "text-bad" }); }
  };
  const auswahl = (l: string, v: string, w: readonly string[], g: (s: string) => void) => <label className="flex flex-col gap-1 text-xs font-bold">{l}<select className="input font-normal" value={v} onChange={e => g(e.target.value)}>{w.map(x => <option key={x}>{x}</option>)}</select></label>, eingabe = (l: string, v: string, g: (s: string) => void, zahl = false) => <label className="flex flex-col gap-1 text-xs font-bold">{l}<input className="input font-normal" type={zahl ? "number" : "text"} value={v} onChange={e => g(e.target.value)} /></label>;
  const auftrag = [`Ein neuer Gast steht am Tor: ${NEU.name}, Klasse ${NEU.klasse}, ${NEU.groesse} cm, T-Shirt ${NEU.shirt}, mit einer ${NEU.kopf}. Trag den Datensatz ein.`, `${nass.name} (Nr. ${NASS}) hat Kirschmarmelade auf dem T-Shirt und trägt jetzt ein blaues. Ändere genau diesen einen Datensatz.`, `${NEU.name} fährt doch lieber zur Oma. Lösche den Datensatz wieder. Welche Nummer hat er bekommen? Schau ans Ende der Tabelle gaeste.`, "Geschafft. Jetzt darfst du Unsinn machen: Was passiert bei UPDATE ohne WHERE? Und lässt sich Gast Nr. 1 löschen, obwohl seine Besuche noch in der anderen Tabelle stehen?"][schritt];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
      <div className="flex min-w-0 flex-col gap-4 max-lg:order-2"><Schulhof db={db} ergebnis={null} gewaehlt={gewaehlt} onWaehle={setGewaehlt} schild={z => `${z.gast_id} · ${z.name}`} /><Daten db={db} ergebnis={null} gewaehlt={gewaehlt} onWaehle={setGewaehlt} /></div>
      <section className="card flex flex-col gap-3 self-start p-4"><h2 className="text-lg font-black">Die Kartei pflegen</h2><p className="text-sm">{auftrag}</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Befehl">{befehle.map((b, i) => <button key={b} type="button" disabled={schritt < 3 && i !== art} aria-pressed={zeig === i} onClick={() => setFrei(i)} className={`chip font-mono ${zeig === i ? "chip-on" : ""}`}>{b}</button>)}</div>
        {zeig === 0 && <div className="grid grid-cols-2 gap-2">{eingabe("Name", f.name, name => setF({ ...f, name }))}{auswahl("Klasse", f.klasse, ["5", "6", "7", "8", "9", "10"], klasse => setF({ ...f, klasse }))}{eingabe("Größe in cm", f.groesse, groesse => setF({ ...f, groesse }), true)}{auswahl("T-Shirt", f.shirt, SHIRTS, shirt => setF({ ...f, shirt }))}{auswahl("Kopf", f.kopf, KOEPFE, kopf => setF({ ...f, kopf }))}</div>}
        {zeig === 1 && <div className="grid grid-cols-2 gap-2">{auswahl("Spalte", u.spalte, ["shirt", "kopf"], spalte => setU({ ...u, spalte, wert: spalte === "shirt" ? "rot" : "Hut" }))}{auswahl("Neuer Wert", u.wert, u.spalte === "shirt" ? SHIRTS : KOEPFE, wert => setU({ ...u, wert }))}{u.wo && eingabe("Nur bei gast_id", u.nr, nr => setU({ ...u, nr }), true)}<label className="flex items-center gap-2 self-end pb-2 text-xs font-bold"><input type="checkbox" checked={u.wo} onChange={e => setU({ ...u, wo: e.target.checked })} />mit WHERE</label></div>}
        {zeig === 2 && <div className="grid grid-cols-2 gap-2">{eingabe("gast_id", d, setD, true)}</div>}
        <SqlText zeilen={zeilen.map((t, i) => ({ teil: String(i), text: t }))} />
        <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary" onClick={los}>▶ Ausführen</button>{schritt === 3 && db !== FEST && <button type="button" className="btn-secondary" onClick={() => { setDb(FEST); setText(null); }}>↺ Sicherung zurückholen</button>}</div>
        <p aria-live="polite" className={`min-h-5 text-sm font-bold ${text?.ton ?? ""}`}>{text?.text}</p>
      </section>
    </div>
  );
}
