"use client";
/**
 * Tasche (Inventar) und Händler. Gleiche Gegenstände liegen gestapelt, die Farbe des Rahmens zeigt die Seltenheit,
 * seltene Stücke glänzen. Ausrüstung legt man hier an (sechs Plätze, je einer pro Wert); sie zählt im Duell an ihrem Ort dazu.
 */
import { hilfAn, hilfsmittel, hilfUmschalten } from "@/lib/bestiarium/hilfsmittel";
import { useState, type ReactNode } from "react";
import { t, type Sprache } from "@/lib/bestiarium/daten";
import { ORTE as DUELLORTE } from "@/lib/bestiarium/duell";
import { anlegen, DINGE, duellBonus, getragen, kaufen, PLAETZE, PLATZ, PLATZ_REIHE, platzVon, SELTENHEIT, sortiment, stapel, verkaufen, verkaufspreis, wahlBonus, type Ding, type Laden, type Platz } from "@/lib/bestiarium/gegenstaende";
import type { Stand } from "@/lib/bestiarium/stand";
import type { Tarnung } from "@/lib/bestiarium/mimik";
import { Fenster } from "./Begegnung";

/** Bild eines Gegenstands mit Rahmen in Seltenheitsfarbe; seltene glänzen, gewöhnliche liegen still */
export function DingBild({ id, groesse = 44, anzahl, klein }: { id: string; groesse?: number; anzahl?: number; klein?: boolean }) {
  const d = DINGE[id];
  const s = SELTENHEIT[d?.seltenheit ?? "gewoehnlich"];
  return (
    <span className={`relative inline-flex items-center justify-center rounded-lg ${s.glanz ? "be-ding-glanz" : ""}`}
      style={{ width: groesse, height: groesse, fontSize: groesse * 0.56, border: klein ? undefined : `2px solid ${s.farbe}`, background: klein ? undefined : `${s.farbe}22`, ["--be-ding" as string]: s.farbe }}>
      <span aria-hidden>{d?.icon ?? "❔"}</span>
      {anzahl !== undefined && anzahl > 1 && <span className="absolute -bottom-1 -right-1 rounded-full bg-surface px-1 text-[10px] font-bold text-fg shadow">×{anzahl}</span>}
    </span>
  );
}

function bonusText(d: Ding, sprache: Sprache) {
  if (!d.bonus) return null;
  const wo = d.bonus.ort === "alle" ? (sprache === "de" ? "an jedem Ort" : "at every place") : `${DUELLORTE[d.bonus.ort].icon} ${t(DUELLORTE[d.bonus.ort].name, sprache)}`;
  const w = d.wahl;
  const wahl = w ? ` · ${sprache === "de" ? "Ortswahl" : "Place choice"}: ${[w.prozent ? `+${w.prozent} %` : "", w.voll ? (sprache === "de" ? `+${w.voll} ganze Wahl` : `+${w.voll} full pick`) : ""].filter(Boolean).join(", ")}` : "";
  return `+${d.bonus.wert} ${sprache === "de" ? "im Duell" : "in duels"}: ${wo}${wahl}`;
}

export function Zeile({ id, sprache, rechts, anzahl, unten }: { id: string; sprache: Sprache; rechts: React.ReactNode; anzahl?: number; /** ein Hinweis unter dem Namen (Werkbank: wo es den besonderen Stoff gibt) */ unten?: React.ReactNode }) {
  const d = DINGE[id];
  if (!d) return null;
  const s = SELTENHEIT[d.seltenheit];
  return (
    <li data-ding={id} className="flex items-center gap-2 rounded-lg border border-line p-1.5 transition-colors data-[spiegel]:border-accent data-[spiegel]:bg-surface-hover">
      <DingBild id={id} groesse={36} anzahl={anzahl} />
      <div className="min-w-0 flex-1 text-sm leading-tight">
        <div className="font-semibold truncate" style={{ color: s.farbe }}>{t(d.name, sprache)}</div>
        <div className="text-xs text-muted">{t(s.name, sprache)}{d.bonus ? ` · ${bonusText(d, sprache)}` : ""}</div>
        {unten}
      </div>
      {rechts}
    </li>
  );
}

type Reiter = "alle" | "ausruestung" | "gaben" | "funde" | "material" | "koeder" | "reise";
const REITER: { id: Reiter; de: string; en: string; icon: string; passt: (d: Ding) => boolean }[] = [
  { id: "alle", de: "Alles", en: "All", icon: "🎒", passt: () => true },
  { id: "ausruestung", de: "Ausrüstung", en: "Gear", icon: "🛡️", passt: d => d.art === "ausruestung" },
  { id: "gaben", de: "Gaben", en: "Gifts", icon: "🎁", passt: d => d.art === "gabe" },
  { id: "funde", de: "Funde", en: "Finds", icon: "💎", passt: d => d.art === "ware" },
  { id: "material", de: "Material", en: "Material", icon: "⚒️", passt: d => d.art === "material" },
  { id: "koeder", de: "Köder", en: "Lures", icon: "🪤", passt: d => d.art === "koeder" },
  { id: "reise", de: "Reisebedarf", en: "Travel gear", icon: "🧭", passt: d => d.art === "reise" },
];
/** Mindestzahl Fächer im Beutel; er wächst in Reihen zu je sechs mit */
const FAECHER = 24;

/** Reiter »Tasche«: Taler, Ausrüstungsplätze (je Platz ein Wert) und ein Beutel mit Fächern wie in einem Inventar */
export function Tasche({ stand, sprache, setStand }: { stand: Stand; sprache: Sprache; setStand(f: (s: Stand) => Stand): void }) {
  const de = sprache === "de";
  const [offen, setOffen] = useState<string | null>(null);
  const [reiter, setReiter] = useState<Reiter>("alle");
  const [platzFilter, setPlatzFilter] = useState<Platz | null>(null);
  const an = stand.ausruestung ?? [];
  const traegt = getragen(stand);
  const bonus = duellBonus(stand);
  const wahl = wahlBonus(stand);
  const alle = stapel(stand.tasche);
  const sichtbar = alle.filter(({ id }) => {
    const d = DINGE[id];
    return d && REITER.find(r => r.id === reiter)!.passt(d) && (!platzFilter || platzVon(id) === platzFilter);
  });
  const faecher = Math.max(FAECHER, Math.ceil(sichtbar.length / 6) * 6);
  const d = offen ? DINGE[offen] : undefined;
  const platzOffen = offen ? platzVon(offen) : undefined;
  const ersetzt = platzOffen && traegt[platzOffen] && traegt[platzOffen] !== offen ? traegt[platzOffen] : undefined;
  const zaehl = (r: (typeof REITER)[number]) => alle.filter(({ id }) => DINGE[id] && r.passt(DINGE[id])).reduce((n, x) => n + x.anzahl, 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-xl border border-line bg-surface px-3 py-1.5 font-semibold">🪙 {stand.taler ?? 0} {de ? "Taler" : "thalers"}</span>
        <span className="text-sm text-muted">{de ? "Taler bekommst du für gewonnene Duelle und verkaufte Fundstücke." : "You earn thalers by winning duels and selling finds."}</span>
      </div>

      <section className="card p-3 flex flex-col gap-2" aria-label={de ? "Ausrüstung" : "Gear"}>
        <h2 className="font-bold">{de ? "Ausrüstung" : "Gear"} <span className="text-sm font-normal text-muted">({Object.keys(traegt).length}/{PLAETZE})</span></h2>
        <p className="text-sm text-muted">{de ? "Jeder Platz gehört zu einem Wert und damit zu einem Ort im Kartenduell. Ein Stück je Platz; es zählt dort dauerhaft zu deiner Summe, sobald eine deiner Karten da liegt. Klick einen Platz an, um passende Stücke im Beutel zu sehen."
          : "Each slot belongs to a stat and so to a place in the card duel. One item per slot; it adds to your total there as soon as one of your cards lies there. Click a slot to see matching items in your bag."}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PLATZ_REIHE.map(p => {
            const info = PLATZ[p];
            const id = traegt[p];
            const ort = info.ort ? DUELLORTE[info.ort] : undefined;
            const gewaehlt = platzFilter === p;
            return (
              <div key={p} className={`relative flex flex-col gap-1 rounded-xl border-2 p-2 text-sm transition ${gewaehlt ? "border-accent bg-accent/10" : id ? "border-line bg-surface" : "border-dashed border-line"}`}>
                <button type="button" className="flex items-center gap-2 text-left" aria-pressed={gewaehlt} onClick={() => { setPlatzFilter(gewaehlt ? null : p); setReiter("ausruestung"); }}
                  title={de ? "Passende Stücke im Beutel zeigen" : "Show matching items in the bag"}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg" style={{ background: "var(--color-surface-hover, #0001)" }}>
                    {id ? <DingBild id={id} groesse={40} /> : <span className="text-2xl opacity-35" aria-hidden>{info.icon}</span>}
                  </span>
                  <span className="min-w-0 leading-tight">
                    <b className="block">{info.icon} {t(info.name, sprache)}</b>
                    <span className="block text-xs text-muted">{info.wertIcon} {t(info.wertName!, sprache)}{ort ? ` · ${ort.icon} ${t(ort.name, sprache)}` : ""}</span>
                  </span>
                </button>
                {id ? (
                  <div className="flex items-center gap-1 text-xs">
                    <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: SELTENHEIT[DINGE[id].seltenheit].farbe }}>{t(DINGE[id].name, sprache)}</span>
                    <button type="button" className="rounded-md border border-line px-1.5 py-0.5 hover:bg-surface-hover" onClick={() => setStand(s => anlegen(s, id))}>{de ? "Ablegen" : "Unequip"}</button>
                  </div>
                ) : <span className="text-xs text-muted">{de ? "frei" : "empty"}</span>}
              </div>
            );
          })}
        </div>
        {(Object.keys(bonus).length > 0 || wahl.prozent > 0 || wahl.voll > 0) && (
          <p className="text-sm">
            {de ? "Im Duell" : "In duels"}: {Object.entries(bonus).map(([o, w]) => `${DUELLORTE[o as keyof typeof DUELLORTE].icon} +${w}`).join("  ")}
            {(wahl.prozent > 0 || wahl.voll > 0) && <span className="text-muted"> · {de ? "Ortswahl" : "Place choice"}: {wahl.prozent > 0 ? `+${wahl.prozent} %` : ""}{wahl.voll > 0 ? ` +${wahl.voll} ${de ? "ganze Wahl" : "full pick"}` : ""}</span>}
          </p>
        )}
      </section>

      {hilfsmittel(stand).length > 0 && (
        <section className="card p-3 flex flex-col gap-2" aria-label={de ? "Hilfsmittel" : "Utility"}>
          <h2 className="font-bold">🧭 {de ? "Hilfsmittel" : "Utility"} <span className="text-sm font-normal text-muted">({hilfsmittel(stand).filter(id => hilfAn(stand, id)).length}/{hilfsmittel(stand).length})</span></h2>
          <p className="text-sm text-muted">{de ? "Dein Reisebedarf aus den Regionen. Mit dem Häkchen schaltest du ein Stück an: Dann siehst du es an deiner Figur (die Fackel leuchtet nachts rund um dich). Den Weg in ein Gebiet öffnet der Besitz, nicht das Häkchen."
            : "Your travel gear from the regions. Tick a piece to switch it on: you then see it on your figure (the torch lights the area around you at night). Owning a piece opens the way into a region, not the tick."}</p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {hilfsmittel(stand).map(id => (
              <li key={id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-2 py-1.5 text-sm hover:bg-surface-hover">
                  <input type="checkbox" className="size-4 accent-[var(--color-accent,#facc15)]" checked={hilfAn(stand, id)} onChange={() => setStand(s => hilfUmschalten(s, id))} />
                  <DingBild id={id} groesse={28} />
                  <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: SELTENHEIT[DINGE[id].seltenheit].farbe }}>{t(DINGE[id].name, sprache)}</span>
                  <span className="text-xs text-muted">{hilfAn(stand, id) ? (de ? "an" : "on") : (de ? "aus" : "off")}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2" aria-label={de ? "Beutel" : "Bag"}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold">{de ? "Beutel" : "Bag"} <span className="text-sm font-normal text-muted">({stand.tasche.length})</span></h2>
          <div className="inline-flex rounded-xl border border-line bg-surface p-1 text-sm" role="tablist">
            {REITER.map(r => (
              <button key={r.id} type="button" role="tab" aria-selected={reiter === r.id} onClick={() => { setReiter(r.id); if (r.id !== "ausruestung") setPlatzFilter(null); }}
                className={`rounded-lg px-2.5 py-1 ${reiter === r.id ? "bg-accent text-accent-fg" : ""}`}>{r.icon} {de ? r.de : r.en} <span className="opacity-70">{zaehl(r)}</span></button>
            ))}
          </div>
          {platzFilter && <button type="button" className="chip chip-on" onClick={() => setPlatzFilter(null)}>{PLATZ[platzFilter].icon} {t(PLATZ[platzFilter].name, sprache)} ✕</button>}
        </div>
        {alle.length === 0 && <p className="text-sm text-muted">{de ? "Der Beutel ist leer. Gegenstände liegen in der Welt, in Häusern und Truhen; seltene glänzen." : "Your bag is empty. Items lie around the world, in houses and chests; rare ones shine."}</p>}
        <div className="grid gap-1.5 rounded-xl border border-line bg-surface-hover/40 p-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(60px, 1fr))" }}>
          {Array.from({ length: faecher }, (_, i) => sichtbar[i]).map((feld, i) => feld ? (
            <button key={feld.id} type="button" onClick={() => setOffen(feld.id)} aria-label={`${t(DINGE[feld.id]?.name, sprache)}${feld.anzahl > 1 ? ` ×${feld.anzahl}` : ""}`}
              title={`${t(DINGE[feld.id]?.name, sprache)}${DINGE[feld.id]?.bonus ? ` · ${bonusText(DINGE[feld.id], sprache)}` : ""}`}
              className="relative grid aspect-square place-items-center rounded-lg bg-surface focus-visible:outline-2 focus-visible:outline-accent hover:-translate-y-0.5 transition"
              style={{ outline: an.includes(feld.id) ? "2px solid var(--color-accent, #facc15)" : undefined }}>
              <DingBild id={feld.id} groesse={46} anzahl={feld.anzahl} />
              {an.includes(feld.id) && <span className="absolute left-0.5 top-0.5 rounded bg-accent px-1 text-[9px] font-bold text-accent-fg">E</span>}
            </button>
          ) : <span key={`leer${i}`} aria-hidden className="aspect-square rounded-lg border border-dashed border-line/70" />)}
        </div>
      </section>

      {offen && d && (
        <Fenster titel={t(d.name, sprache)} onSchliessen={() => setOffen(null)}>
          <div className="flex items-center gap-3">
            <DingBild id={offen} groesse={64} />
            <div>
              <h2 className="text-lg font-bold" style={{ color: SELTENHEIT[d.seltenheit].farbe }}>{t(d.name, sprache)}</h2>
              <p className="text-sm text-muted">{t(SELTENHEIT[d.seltenheit].name, sprache)} · {de ? "Wert" : "worth"} 🪙 {d.preis}</p>
              {platzOffen && <p className="text-sm text-muted">{PLATZ[platzOffen].icon} {de ? "Platz" : "Slot"}: {t(PLATZ[platzOffen].name, sprache)} · {PLATZ[platzOffen].wertIcon} {t(PLATZ[platzOffen].wertName!, sprache)}</p>}
            </div>
          </div>
          {d.text && <p className="text-sm">{t(d.text, sprache)}</p>}
          {d.bonus && <p className="text-sm font-semibold">{bonusText(d, sprache)}</p>}
          {ersetzt && !an.includes(offen) && <p className="text-xs text-muted">{de ? `Ersetzt: ${t(DINGE[ersetzt].name, sprache)}` : `Replaces: ${t(DINGE[ersetzt].name, sprache)}`}</p>}
          <div className="flex justify-end gap-2">
            {d.art === "ausruestung" && (
              <button className="btn-primary" onClick={() => { setStand(s => anlegen(s, offen)); setOffen(null); }}>
                {an.includes(offen) ? (de ? "Ablegen" : "Unequip") : de ? "Anlegen" : "Equip"}
              </button>
            )}
            <button className="btn-secondary" autoFocus onClick={() => setOffen(null)}>{de ? "Schließen" : "Close"}</button>
          </div>
        </Fenster>
      )}
    </div>
  );
}

/** Händlerfenster: links das Angebot, rechts die eigene Tasche zum Verkaufen (halber Wert) */
export function Haendler({ name, laden, stand, sprache, setStand, onSchliessen }: {
  name: string; laden: Laden; stand: Stand; sprache: Sprache; setStand(f: (s: Stand) => Stand): void; onSchliessen(): void;
}) {
  const de = sprache === "de";
  const taler = stand.taler ?? 0;
  const eigen = stapel(stand.tasche).filter(({ id }) => !DINGE[id]?.einmalig);   // einmalige Dinge verkauft man nicht
  // Zeigt man auf einen Gegenstand, springt die andere Liste zum selben Gegenstand (falls vorhanden) und hebt ihn hervor
  const spiegeln = (e: React.MouseEvent<HTMLDivElement>) => {
    const wurzel = e.currentTarget;
    wurzel.querySelectorAll("[data-spiegel]").forEach(x => x.removeAttribute("data-spiegel"));
    const zeile = (e.target as HTMLElement).closest?.("li[data-ding]") as HTMLElement | null;
    if (!zeile || e.type === "mouseleave") return;
    const liste = zeile.parentElement;
    const andere = [...wurzel.querySelectorAll("ul")].find(u => u !== liste);
    const treffer = andere?.querySelector(`li[data-ding="${zeile.dataset.ding}"]`) as HTMLElement | null;
    if (!andere || !treffer) return;
    treffer.setAttribute("data-spiegel", "");
    // nur die Liste scrollen, nicht die Seite: Treffer in die Mitte
    andere.scrollTo({ top: treffer.offsetTop - andere.offsetTop - (andere.clientHeight - treffer.offsetHeight) / 2, behavior: "smooth" });
  };
  return (
    <Fenster titel={name} onSchliessen={onSchliessen}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-bold">🛒 {name}</h2>
        <span className="rounded-xl border border-line px-2 py-0.5 text-sm font-semibold">🪙 {taler}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2" onMouseOver={spiegeln} onMouseLeave={spiegeln}>
        <section className="flex flex-col gap-1.5">
          <h3 className="text-sm font-bold">{de ? "Kaufen" : "Buy"}</h3>
          <ul className="flex max-h-[46vh] flex-col gap-1.5 overflow-y-auto pr-1">
            {sortiment(laden, stand).length === 0 && <li className="text-sm text-muted">{de ? "Für dich liegt hier gerade nichts im Regal. Wertvolle Stücke gibt es erst in höheren Stufen, und das Angebot wechselt täglich." : "Nothing on the shelf for you right now. Valuable pieces only appear at higher levels, and the stock changes daily."}</li>}
            {sortiment(laden, stand).map(id => (
              <Zeile key={id} id={id} sprache={sprache} rechts={
                <button className="btn-primary shrink-0 px-2 py-1 text-sm" disabled={taler < DINGE[id].preis} onClick={() => setStand(s => kaufen(s, id))}>🪙 {DINGE[id].preis}</button>
              } />
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-1.5">
          <h3 className="text-sm font-bold">{de ? "Verkaufen" : "Sell"}</h3>
          {eigen.length === 0 && <p className="text-sm text-muted">{de ? "Du hast nichts zum Verkaufen." : "You have nothing to sell."}</p>}
          <ul className="flex max-h-[46vh] flex-col gap-1.5 overflow-y-auto pr-1">
            {eigen.map(({ id, anzahl }) => (
              <Zeile key={id} id={id} anzahl={anzahl} sprache={sprache} rechts={
                <button className="btn-secondary shrink-0 px-2 py-1 text-sm" onClick={() => setStand(s => verkaufen(s, id))}>+🪙 {verkaufspreis(id)}</button>
              } />
            ))}
          </ul>
        </section>
      </div>
      <p className="text-xs text-muted">{de ? "Gaben für Wesen bekommst du hier jederzeit wieder. Verkaufen bringt den halben Wert." : "Gifts for creatures can always be bought back here. Selling pays half the value."}</p>
      <div className="flex justify-end"><button className="btn-secondary" autoFocus onClick={onSchliessen}>{de ? "Auf Wiedersehen" : "Goodbye"}</button></div>
    </Fenster>
  );
}

/** Truhe auf der Karte (Kachelansicht und als Ersatzbild): Holz mit Eisenbändern; als Mimik mit Zähnen, Zunge und Augen */
/** Maul einer Mimik: Zahnreihe von x0 bis x1 auf Höhe y, Zunge und zwei Kulleraugen */
function MimikMaul({ x0, x1, y, augeY, augen = [12, 22] }: { x0: number; x1: number; y: number; augeY: number; augen?: [number, number] }) {
  const n = Math.max(3, Math.round((x1 - x0) / 4));
  return (
    <>
      <rect x={x0} y={y - 1} width={x1 - x0} height="4" fill="#2a1418" />
      {Array.from({ length: n }, (_, i) => x0 + 0.5 + i * ((x1 - x0) / n)).map(x => <path key={x} d={`M${x} ${y - 1} l1.5 3 l1.5 -3 Z`} fill="#fff" />)}
      <path d={`M${(x0 + x1) / 2 - 3} ${y + 2} Q${(x0 + x1) / 2} ${y + 10} ${(x0 + x1) / 2 + 3} ${y + 2} Z`} fill="#f06a8a" stroke="#a83a56" strokeWidth=".8" />
      {augen.map((x, i) => <g key={x}><circle cx={x} cy={augeY} r="3" fill="#fff" stroke="#3a2418" /><circle cx={x + (i ? -0.6 : 0.6)} cy={augeY + 0.4} r="1.3" fill="#1c1d26" /></g>)}
    </>
  );
}

/** Versteck eines Schatzes je Gegend (mimik.ts): Truhe, Fass, hohler Stumpf, Weidenkorb, Erzlore, Rucksack; mit `mimik` die entlarvte Mimik */
export function TruheBild({ mimik, groesse = 34, tarnung = "truhe" }: { mimik?: boolean; groesse?: number; tarnung?: Tarnung }) {
  const svg = (inhalt: ReactNode) => (
    <svg width={groesse} height={groesse} viewBox="0 0 34 34" aria-hidden style={{ filter: "drop-shadow(0 2px 1px rgba(0,0,0,.45))" }}>{inhalt}</svg>
  );
  if (tarnung === "fass") return svg(<>
    <path d="M8 12 Q6 21 8 30 L26 30 Q28 21 26 12 Z" fill="#9a6538" stroke="#3a2418" strokeWidth="1.5" />
    {[13, 19, 22, 28].map(y => <rect key={y} x={y === 19 || y === 22 ? 6.6 : 7.6} y={y} width={y === 19 || y === 22 ? 20.8 : 18.8} height="1.8" fill="#4a4a56" />)}
    {[12, 17, 22].map(x => <line key={x} x1={x} y1="13" x2={x} y2="30" stroke="#6b4426" strokeWidth=".8" />)}
    {mimik ? <><ellipse cx="15" cy="7" rx="9" ry="2.6" fill="#b8824a" stroke="#3a2418" strokeWidth="1.2" transform="rotate(-22 15 7)" /><MimikMaul x0={8} x1={26} y={12} augeY={21} /></>
      : <ellipse cx="17" cy="12" rx="9" ry="2.4" fill="#b8824a" stroke="#3a2418" strokeWidth="1.2" />}
  </>);
  if (tarnung === "stumpf") return svg(<>
    <path d="M7 31 L9 13 Q17 9 25 13 L27 31 Q30 32 31 31 L4 31 Q5 32 7 31 Z" fill="#7a5236" stroke="#3a2418" strokeWidth="1.5" />
    <ellipse cx="17" cy="13" rx="8" ry="2.6" fill={mimik ? "#2a1418" : "#d6b47c"} stroke="#3a2418" strokeWidth="1.2" />
    {!mimik && <><ellipse cx="17" cy="13" rx="4.5" ry="1.3" fill="none" stroke="#a8824e" strokeWidth=".7" /><ellipse cx="17" cy="23" rx="2.4" ry="3" fill="#2a1a12" /><path d="M10 16 L11 28 M22 17 L24 29" stroke="#5a3a24" strokeWidth=".8" /></>}
    {mimik && <><path d="M9 22 L12 19 L15 22 L18 19 L21 22 L24 19 L26 22 L24 25 L10 25 Z" fill="#2a1418" />{[11, 15, 19, 23].map(x => <path key={x} d={`M${x} 22 l1.5 2.5 l1.5 -2.5 Z`} fill="#fff" />)}
      <path d="M15 24 Q17 31 19 24 Z" fill="#f06a8a" stroke="#a83a56" strokeWidth=".8" />
      {[13, 21].map((x, i) => <g key={x}><circle cx={x} cy="16" r="2.6" fill="#fff" stroke="#3a2418" /><circle cx={x + (i ? -0.5 : 0.5)} cy="16.4" r="1.1" fill="#1c1d26" /></g>)}</>}
  </>);
  if (tarnung === "korb") return svg(<>
    <path d="M6 15 L9 30 L25 30 L28 15 Z" fill="#c89a5a" stroke="#5a3a1e" strokeWidth="1.5" />
    {[18, 22, 26].map(y => <path key={y} d={`M7 ${y} Q17 ${y + 2} 27.5 ${y}`} fill="none" stroke="#8a6232" strokeWidth="1" />)}
    {[11, 15, 19, 23].map(x => <line key={x} x1={x} y1="15" x2={x + (x - 17) * 0.15} y2="30" stroke="#8a6232" strokeWidth=".8" />)}
    {mimik ? <><path d="M5 9 Q17 2 29 11 L28 13 Q17 5 6 11 Z" fill="#d8ae6a" stroke="#5a3a1e" strokeWidth="1.2" /><MimikMaul x0={7} x1={27} y={15} augeY={10} augen={[13, 21]} /></>
      : <path d="M5 15 Q17 9 29 15 Z" fill="#d8ae6a" stroke="#5a3a1e" strokeWidth="1.2" />}
  </>);
  if (tarnung === "lore") return svg(<>
    <path d="M4 14 L7 27 L27 27 L30 14 Z" fill="#6a6a74" stroke="#2a2a32" strokeWidth="1.5" />
    <rect x="3" y="13" width="28" height="2.4" fill="#8a8a94" stroke="#2a2a32" strokeWidth=".8" />
    {[11, 23].map(x => <g key={x}><circle cx={x} cy="29" r="3" fill="#3a3a42" stroke="#1c1c22" /><circle cx={x} cy="29" r="1" fill="#8a8a94" /></g>)}
    {mimik ? <><path d="M6 13 L9 7 L13 10 L17 5 L21 9 L25 6 L28 13 Z" fill="#8a7a62" stroke="#3a3020" strokeWidth="1" transform="rotate(-10 17 10)" /><MimikMaul x0={6} x1={28} y={14} augeY={21} /></>
      : <path d="M6 13 L9 8 L13 10 L17 6 L21 9 L25 7 L28 13 Z" fill="#8a7a62" stroke="#3a3020" strokeWidth="1" />}
    {!mimik && <><circle cx="14" cy="9.5" r="1" fill="#f0c850" /><circle cx="22" cy="9" r=".9" fill="#f0c850" /></>}
  </>);
  if (tarnung === "rucksack") return svg(<>
    <path d="M8 12 Q8 8 17 8 Q26 8 26 12 L27 30 L7 30 Z" fill="#5c7a3a" stroke="#2a3a1a" strokeWidth="1.5" />
    <rect x="11" y="21" width="12" height="7" rx="1.5" fill="#4a6630" stroke="#2a3a1a" strokeWidth="1" />
    {mimik ? <><path d="M8 11 Q17 2 26 6 L26 9 Q17 6 8 13 Z" fill="#6e8e48" stroke="#2a3a1a" strokeWidth="1.2" /><MimikMaul x0={9} x1={25} y={12} augeY={17} augen={[13, 21]} /></>
      : <><path d="M8 12 Q17 7 26 12 L25 19 Q17 21 9 19 Z" fill="#6e8e48" stroke="#2a3a1a" strokeWidth="1.2" /><rect x="16" y="17" width="2.4" height="4" rx=".6" fill="#c8a050" /></>}
  </>);
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 34 34" aria-hidden style={{ filter: "drop-shadow(0 2px 1px rgba(0,0,0,.45))" }}>
      <rect x="4" y="16" width="26" height="14" rx="2" fill="#8a5a34" stroke="#3a2418" strokeWidth="1.5" />
      <path d={mimik ? "M4 13 Q17 -2 30 13 L30 15 L4 15 Z" : "M4 16 Q4 7 17 7 Q30 7 30 16 Z"} fill="#a8713f" stroke="#3a2418" strokeWidth="1.5" />
      <rect x="9" y="16" width="3" height="14" fill="#4a4a56" /><rect x="22" y="16" width="3" height="14" fill="#4a4a56" />
      {mimik ? (
        <>
          <rect x="5" y="14" width="24" height="4" fill="#2a1418" />
          {[6, 10, 14, 18, 22, 26].map(x => <path key={x} d={`M${x} 14 l1.5 3 l1.5 -3 Z`} fill="#fff" />)}
          <path d="M14 17 Q17 26 20 17 Z" fill="#f06a8a" stroke="#a83a56" strokeWidth=".8" />
          <circle cx="12" cy="8" r="3" fill="#fff" stroke="#3a2418" /><circle cx="22" cy="8" r="3" fill="#fff" stroke="#3a2418" />
          <circle cx="12.6" cy="8.4" r="1.3" fill="#1c1d26" /><circle cx="21.4" cy="8.4" r="1.3" fill="#1c1d26" />
        </>
      ) : (
        <><rect x="14.5" y="14" width="5" height="6" rx="1" fill="#f0c850" stroke="#3a2418" /><circle cx="17" cy="17" r="1" fill="#3a2418" /></>
      )}
    </svg>
  );
}
