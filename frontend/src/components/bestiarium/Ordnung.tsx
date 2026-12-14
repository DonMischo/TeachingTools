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

export function Ordner({ ordnung, setOrdnung, sprache, mitDeck, kompakt }: { ordnung: Ordnung; setOrdnung(o: Ordnung): void; sprache: Sprache; mitDeck?: boolean;
  /** nur Auswahllisten ohne Beschriftung, ohne eigene Zeile: passt in eine Werkzeugleiste (die Zeile gehört dem Aufrufer) */ kompakt?: boolean }) {
  const de = sprache === "de";
  const feld = "rounded-lg border border-line bg-surface px-2 py-1 text-sm";
  if (kompakt) {
    return (
      <>
        <select className={feld} aria-label={de ? "Sortieren" : "Sort"} title={de ? "Sortieren" : "Sort"} value={ordnung.nach} onChange={e => setOrdnung({ ...ordnung, nach: e.target.value as Sortierung })}>
          <option value="name">↕ Name</option>
          <option value="sterne">↕ ★ {de ? "Sterne" : "Stars"}</option>
          <option value="kraft">↕ Σ {de ? "Gesamtstärke" : "Total strength"}</option>
          {WERTE.map(w => <option key={w.key} value={w.key}>↕ {w.icon} {t(w.name, sprache)}</option>)}
        </select>
        <select className={feld} aria-label={de ? "Klasse" : "Class"} title={de ? "Klasse" : "Class"} value={ordnung.klasse} onChange={e => setOrdnung({ ...ordnung, klasse: e.target.value as Ordnung["klasse"] })}>
          <option value="alle">{de ? "Alle Klassen" : "All classes"}</option>
          {(Object.keys(KLASSEN) as Klasse[]).map(k => <option key={k} value={k}>{KLASSEN[k].icon} {t(KLASSEN[k].name, sprache)}</option>)}
        </select>
        <SternWahl sterne={ordnung.sterne} sprache={sprache} onWahl={n => setOrdnung({ ...ordnung, sterne: n })} />
        {mitDeck && <DeckSchalter deck={ordnung.deck} sprache={sprache} onWahl={d => setOrdnung({ ...ordnung, deck: d })} />}
        {(istGefiltert(ordnung) || ordnung.nach !== "name") && <button type="button" className="text-muted underline" onClick={() => setOrdnung(ORDNUNG)}>{de ? "zurücksetzen" : "reset"}</button>}
      </>
    );
  }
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
      <SternWahl sterne={ordnung.sterne} sprache={sprache} onWahl={n => setOrdnung({ ...ordnung, sterne: n })} />
      {mitDeck && <DeckSchalter deck={ordnung.deck} sprache={sprache} onWahl={d => setOrdnung({ ...ordnung, deck: d })} />}
      {(istGefiltert(ordnung) || ordnung.nach !== "name") && <button type="button" className="text-muted underline" onClick={() => setOrdnung(ORDNUNG)}>{de ? "zurücksetzen" : "reset"}</button>}
    </div>
  );
}

/**
 * Sterne als drei anklickbare Sterne: Ein Klick auf den n-ten Stern lässt n Sterne leuchten und zeigt nur Wesen mit genau n Sternen;
 * ein Klick auf den leuchtenden letzten Stern schaltet den Filter wieder aus (kein Stern leuchtet: alle Wesen).
 */
export function SternWahl({ sterne, sprache, onWahl }: { sterne: Ordnung["sterne"]; sprache: Sprache; onWahl(n: Ordnung["sterne"]): void }) {
  const de = sprache === "de";
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-surface px-1 text-base leading-none" role="group" aria-label={de ? "Sterne" : "Stars"}
      title={de ? "Sterne anklicken: nur Wesen mit so vielen Sternen. Noch einmal klicken: alle." : "Click stars: only creatures with that many stars. Click again: all."}>
      {([1, 2, 3] as const).map(n => {
        const an = n <= sterne;
        return (
          <button key={n} type="button" aria-pressed={sterne === n} aria-label={de ? `${n} ${n === 1 ? "Stern" : "Sterne"}` : `${n} star${n === 1 ? "" : "s"}`}
            onClick={() => onWahl(sterne === n ? 0 : n)} className="px-0.5 py-1 transition-transform hover:scale-125"
            style={{ color: an ? "#f59e0b" : "var(--color-muted, #9ca3af)", opacity: an ? 1 : 0.55, textShadow: an ? "0 0 6px #fbbf24, 0 0 12px #f59e0b" : undefined }}>★</button>
        );
      })}
    </div>
  );
}

/** Deck-Filter als Schalter: jeder Klick wechselt weiter (alle → im Deck → nicht im Deck → alle) */
export function DeckSchalter({ deck, sprache, onWahl }: { deck: Ordnung["deck"]; sprache: Sprache; onWahl(d: Ordnung["deck"]): void }) {
  const de = sprache === "de";
  const reihe = ["alle", "drin", "draussen"] as const;
  const text = { alle: de ? "Alle" : "All", drin: de ? "Im Deck" : "In deck", draussen: de ? "Nicht im Deck" : "Not in deck" }[deck];
  return (
    <button type="button" aria-pressed={deck !== "alle"} onClick={() => onWahl(reihe[(reihe.indexOf(deck) + 1) % reihe.length])}
      title={de ? "Klicken zum Wechseln: alle, im Deck, nicht im Deck" : "Click to switch: all, in deck, not in deck"}
      className={`rounded-lg border px-2 py-1 text-sm whitespace-nowrap ${deck === "alle" ? "border-line bg-surface" : deck === "drin" ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface-hover font-semibold"}`}>
      🃏 {text}
    </button>
  );
}
