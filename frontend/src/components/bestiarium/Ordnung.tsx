"use client";
/** Karten sortieren und filtern: nach Name, Sternen, Gesamtstärke oder einem Wert; nur eine Klasse, nur Karten im Deck. */
import { KLASSEN, WERTE, t, type Karte, type Klasse, type Sprache, type Wert } from "@/lib/bestiarium/daten";

export type Sortierung = "name" | "sterne" | "kraft" | Wert;
export interface Ordnung { nach: Sortierung; klasse: Klasse | "alle"; sterne: 0 | 1 | 2 | 3; deck: "alle" | "drin" | "draussen" }
export const ORDNUNG: Ordnung = { nach: "name", klasse: "alle", sterne: 0, deck: "alle" };

/** Gesamtstärke einer Karte: Summe ihrer fünf Werte */
export const kraft = (k: Karte) => k.werte.phy + k.werte.mag + k.werte.int + k.werte.elu + k.werte.soc;

/** Filtert und sortiert; Zahlen absteigend (das Stärkste zuerst), Namen nach dem Alphabet. */
export function ordne(karten: Karte[], o: Ordnung, sprache: Sprache, deck?: string[]): Karte[] {
  const name = (k: Karte) => t(k.name, sprache) || k.id;
  const zahl = (k: Karte) => (o.nach === "sterne" ? k.sterne : o.nach === "kraft" ? kraft(k) : o.nach === "name" ? 0 : k.werte[o.nach]);
  return karten
    .filter(k => (o.klasse === "alle" || k.klasse === o.klasse) && (!o.sterne || k.sterne === o.sterne)
      && (o.deck === "alle" || !deck || deck.includes(k.id) === (o.deck === "drin")))
    .sort((a, b) => zahl(b) - zahl(a) || name(a).localeCompare(name(b), sprache));
}

export const istGefiltert = (o: Ordnung) => o.klasse !== "alle" || o.sterne !== 0 || o.deck !== "alle";

export function Ordner({ ordnung, setOrdnung, sprache, mitDeck }: { ordnung: Ordnung; setOrdnung(o: Ordnung): void; sprache: Sprache; mitDeck?: boolean }) {
  const de = sprache === "de";
  const feld = "rounded-lg border border-line bg-surface px-2 py-1 text-sm";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="flex items-center gap-1">
        <span className="text-muted">{de ? "Sortieren" : "Sort"}</span>
        <select className={feld} value={ordnung.nach} onChange={e => setOrdnung({ ...ordnung, nach: e.target.value as Sortierung })}>
          <option value="name">{de ? "Name" : "Name"}</option>
          <option value="sterne">★ {de ? "Sterne" : "Stars"}</option>
          <option value="kraft">Σ {de ? "Gesamtstärke" : "Total strength"}</option>
          {WERTE.map(w => <option key={w.key} value={w.key}>{w.icon} {t(w.name, sprache)}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-1">
        <span className="text-muted">{de ? "Klasse" : "Class"}</span>
        <select className={feld} value={ordnung.klasse} onChange={e => setOrdnung({ ...ordnung, klasse: e.target.value as Ordnung["klasse"] })}>
          <option value="alle">{de ? "alle" : "all"}</option>
          {(Object.keys(KLASSEN) as Klasse[]).map(k => <option key={k} value={k}>{KLASSEN[k].icon} {t(KLASSEN[k].name, sprache)}</option>)}
        </select>
      </label>
      <div className="inline-flex rounded-xl border border-line p-0.5 bg-surface" role="group" aria-label={de ? "Sterne" : "Stars"}>
        {([0, 1, 2, 3] as const).map(n => (
          <button key={n} type="button" aria-pressed={ordnung.sterne === n} onClick={() => setOrdnung({ ...ordnung, sterne: n })}
            className={`px-2 py-0.5 rounded-lg ${ordnung.sterne === n ? "bg-accent text-accent-fg" : ""}`}>{n === 0 ? (de ? "alle ★" : "all ★") : "★".repeat(n)}</button>
        ))}
      </div>
      {mitDeck && (
        <div className="inline-flex rounded-xl border border-line p-0.5 bg-surface" role="group" aria-label="Deck">
          {(["alle", "drin", "draussen"] as const).map(x => (
            <button key={x} type="button" aria-pressed={ordnung.deck === x} onClick={() => setOrdnung({ ...ordnung, deck: x })}
              className={`px-2 py-0.5 rounded-lg ${ordnung.deck === x ? "bg-accent text-accent-fg" : ""}`}>
              {de ? { alle: "alle", drin: "im Deck", draussen: "nicht im Deck" }[x] : { alle: "all", drin: "in deck", draussen: "not in deck" }[x]}
            </button>
          ))}
        </div>
      )}
      {(istGefiltert(ordnung) || ordnung.nach !== "name") && <button type="button" className="text-muted underline" onClick={() => setOrdnung(ORDNUNG)}>{de ? "zurücksetzen" : "reset"}</button>}
    </div>
  );
}
