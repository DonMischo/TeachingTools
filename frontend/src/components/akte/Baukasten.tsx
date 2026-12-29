"use client";
/** Blöcke statt Text: Kasten wählen, Bedingungen mit UND und ODER, zählen, sortieren. */
import { auswahlFuer, kaesten, moeglich, neueBedingung, ohneKasten, OPS, schluesselZu, spalteVon, spaltenVon, startWert, type Bau, type BauOp, type Bedingung, type Kasten } from "@/lib/akte/bau";
import { SPALTEN } from "@/lib/akte/daten";

const feld = "min-h-9 min-w-0 rounded-md border border-line bg-page px-2 py-1 text-sm";
export function Baukasten({ bau, onBau, onFokus }: { bau: Bau; onBau: (b: Bau) => void; onFokus: (teil: string | null) => void }) {
  const mehrere = bau.dazu.length > 0, spalten = spaltenVon(bau), name = (v: string) => (mehrere ? v : v.split(".")[1]);
  const reihe = (i: number, r: Bedingung[]) => onBau({ ...bau, reihen: r.length ? bau.reihen.map((x, k) => (k === i ? r : x)) : bau.reihen.filter((_, k) => k !== i) });
  const zeige = (teil: string) => ({ onFocus: () => onFokus(teil), onBlur: () => onFokus(null), onMouseEnter: () => onFokus(teil), onMouseLeave: () => onFokus(null) });
  const bedingung = (c: Bedingung, i: number, j: number) => {
    const neu = (x: Partial<Bedingung>) => reihe(i, bau.reihen[i].map((y, k) => (k === j ? { ...y, ...x } : y))), wahl = auswahlFuer(c.spalte), art = spalteVon(c.spalte).art, nr = `${i + 1}${bau.reihen[i].length > 1 ? String.fromCharCode(97 + j) : ""}`;
    const ops = art === "text" ? OPS.slice(0, 2) : OPS;
    const eingabe = (k: "wert" | "bis", l: string) => (wahl && c.op !== "zwischen" ? <select aria-label={`${l} ${nr}`} className={feld} value={c[k]} onChange={e => neu({ [k]: e.target.value })}>{wahl.map(w => <option key={w}>{w}</option>)}</select>
      : <input aria-label={`${l} ${nr}`} className={`${feld} w-24`} type={art === "zeit" ? "time" : art === "zahl" ? "number" : "text"} value={c[k] ?? ""} onChange={e => neu({ [k]: e.target.value })} />);
    return (
      <div key={j} className="flex flex-wrap items-center gap-1.5">
        <button type="button" role="switch" aria-checked={!!c.nicht} aria-label={`nicht ${nr}`} onClick={() => neu({ nicht: !c.nicht })} className={`min-h-9 rounded-md border px-2 text-xs font-black ${c.nicht ? "border-accent bg-accent text-accent-fg" : "border-dashed border-line text-muted hover:text-fg"}`}>nicht</button>
        <select aria-label={`Spalte ${nr}`} className={`${feld} font-mono`} value={c.spalte} onChange={e => neu({ spalte: e.target.value, op: "=", wert: startWert(e.target.value), bis: undefined })}>{spalten.map(s => <option key={s} value={s}>{name(s)}</option>)}</select>
        <select aria-label={`Vergleich ${nr}`} className={feld} value={c.op} onChange={e => neu({ op: e.target.value as BauOp, ...(e.target.value === "zwischen" ? { bis: c.bis ?? c.wert } : {}) })}>{ops.map(o => <option key={o.op} value={o.op}>{o.text}</option>)}</select>
        {eingabe("wert", "Wert")}{c.op === "zwischen" && <><span className="text-sm">und</span>{eingabe("bis", "bis")}</>}
        <button type="button" aria-label={`Bedingung ${nr} löschen`} onClick={() => reihe(i, bau.reihen[i].filter((_, k) => k !== j))} className="ml-auto grid h-9 w-9 place-items-center text-muted hover:text-bad">✕</button>
      </div>
    );
  };
  const nachWas = bau.gruppe ? ["COUNT(*)", bau.gruppe] : spalten;
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Abfrage bauen">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-2" {...zeige("von")}>
        <span className="w-14 text-xs font-black">AUS</span>
        {(Object.keys(SPALTEN) as Kasten[]).map(k => { const an = bau.von === k; return <button key={k} type="button" aria-pressed={an} onClick={() => { if (!an) onBau({ von: k, dazu: [], reihen: [], gruppe: null, ordnung: null }); }} className={`chip font-mono ${an ? "chip-on" : ""}`}>{k}</button>; })}
      </div>
      {bau.dazu.map((k, i) => <div key={k} className="flex flex-wrap items-center gap-1.5 rounded-xl border border-accent/50 bg-surface p-2" {...zeige(k)}><span className="w-14 text-xs font-black">DAZU</span><b className="font-mono text-sm">{k}</b><span className="break-all font-mono text-xs text-muted">🔑 {kaesten(bau).slice(0, i + 1).map(a => schluesselZu(a, k)).find(Boolean)}</span><button type="button" aria-label={`${k} weglegen`} onClick={() => onBau(ohneKasten(bau, k))} className="ml-auto grid h-9 w-9 place-items-center text-muted hover:text-bad">✕</button></div>)}
      {moeglich(bau).map(k => <button key={k} type="button" onClick={() => onBau({ ...bau, dazu: [...bau.dazu, k] })} className="self-start rounded-lg border border-dashed border-line px-3 py-1.5 text-sm hover:border-accent">＋ Kasten »{k}« dazulegen</button>)}
      {bau.reihen.map((r, i) => (
        <div key={i} className="flex gap-1.5 rounded-xl border border-line bg-surface p-2" {...zeige(`reihe${i}`)}>
          <span className="w-10 shrink-0 pt-2.5 text-xs font-black">{i ? "UND" : "WO"}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {r.map((c, j) => <div key={j} className="flex flex-col gap-1.5">{j > 0 && <span className="text-xs font-black text-accent">ODER</span>}{bedingung(c, i, j)}</div>)}
            <button type="button" onClick={() => reihe(i, [...r, { ...r[r.length - 1], nicht: false }])} className="self-start text-xs font-bold text-muted hover:text-fg">＋ ODER</button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onBau({ ...bau, reihen: [...bau.reihen, [neueBedingung(bau)]] })} className="self-start rounded-lg border border-dashed border-line px-3 py-1.5 text-sm font-bold hover:border-accent">＋ {bau.reihen.length ? "UND-Bedingung" : "Bedingung"}</button>
      <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl border border-line bg-surface p-2">
        <label className="flex items-center gap-2 text-xs font-black" {...zeige("gruppe")}>ZÄHLEN JE<select aria-label="Zählen je" className={`${feld} font-mono font-normal`} value={bau.gruppe ?? ""} onChange={e => onBau({ ...bau, gruppe: e.target.value || null, ordnung: null })}><option value="">nicht zählen</option>{spalten.map(s => <option key={s} value={s}>{name(s)}</option>)}</select></label>
        <label className="flex items-center gap-2 text-xs font-black" {...zeige("ordnung")}>SORTIEREN<select aria-label="Sortieren nach" className={`${feld} font-mono font-normal`} value={bau.ordnung?.nach ?? ""} onChange={e => onBau({ ...bau, ordnung: e.target.value ? { nach: e.target.value, ab: bau.ordnung?.ab ?? false } : null })}><option value="">nicht sortieren</option>{nachWas.map(s => <option key={s} value={s}>{s === "COUNT(*)" ? "Anzahl" : name(s)}</option>)}</select></label>
        {bau.ordnung && <button type="button" onClick={() => onBau({ ...bau, ordnung: { ...bau.ordnung!, ab: !bau.ordnung!.ab } })} className="chip" aria-label={`Richtung: ${bau.ordnung.ab ? "größte zuerst" : "kleinste zuerst"}`}>{bau.ordnung.ab ? "↓ größte zuerst" : "↑ kleinste zuerst"}</button>}
      </div>
    </div>
  );
}
