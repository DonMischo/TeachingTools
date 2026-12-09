"use client";
/**
 * Tasche (Inventar) und Händler. Gleiche Gegenstände liegen gestapelt, die Farbe des Rahmens zeigt die Seltenheit,
 * seltene Stücke glänzen. Ausrüstung legt man hier an (drei Plätze); sie zählt im Duell an ihrem Ort dazu.
 */
import { useState } from "react";
import { t, type Sprache } from "@/lib/bestiarium/daten";
import { ORTE as DUELLORTE } from "@/lib/bestiarium/duell";
import { anlegen, DINGE, duellBonus, kaufen, PLAETZE, SELTENHEIT, sortiment, stapel, verkaufen, verkaufspreis, type Ding, type Laden } from "@/lib/bestiarium/gegenstaende";
import type { Stand } from "@/lib/bestiarium/stand";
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
  return `+${d.bonus.wert} ${sprache === "de" ? "im Duell" : "in duels"}: ${wo}`;
}

function Zeile({ id, sprache, rechts, anzahl }: { id: string; sprache: Sprache; rechts: React.ReactNode; anzahl?: number }) {
  const d = DINGE[id];
  if (!d) return null;
  const s = SELTENHEIT[d.seltenheit];
  return (
    <li className="flex items-center gap-2 rounded-lg border border-line p-1.5">
      <DingBild id={id} groesse={36} anzahl={anzahl} />
      <div className="min-w-0 flex-1 text-sm leading-tight">
        <div className="font-semibold truncate" style={{ color: s.farbe }}>{t(d.name, sprache)}</div>
        <div className="text-xs text-muted">{t(s.name, sprache)}{d.bonus ? ` · ${bonusText(d, sprache)}` : ""}</div>
      </div>
      {rechts}
    </li>
  );
}

/** Reiter »Tasche«: Taler, Ausrüstung, alles Gesammelte */
export function Tasche({ stand, sprache, setStand }: { stand: Stand; sprache: Sprache; setStand(f: (s: Stand) => Stand): void }) {
  const de = sprache === "de";
  const [offen, setOffen] = useState<string | null>(null);
  const liste = stapel(stand.tasche);
  const an = stand.ausruestung ?? [];
  const bonus = duellBonus(stand);
  const d = offen ? DINGE[offen] : undefined;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-xl border border-line bg-surface px-3 py-1.5 font-semibold">🪙 {stand.taler ?? 0} {de ? "Taler" : "thalers"}</span>
        <span className="text-sm text-muted">{de ? "Taler bekommst du für gewonnene Duelle und verkaufte Fundstücke." : "You earn thalers by winning duels and selling finds."}</span>
      </div>

      <section className="card p-3 flex flex-col gap-2">
        <h2 className="font-bold">{de ? `Ausrüstung (${an.length}/${PLAETZE})` : `Gear (${an.length}/${PLAETZE})`}</h2>
        <p className="text-sm text-muted">{de ? "Angelegte Ausrüstung zählt im Kartenduell an ihrem Ort dauerhaft zu deiner Summe, sobald dort eine deiner Karten liegt." : "Equipped gear adds to your total at its place in a card duel as soon as one of your cards lies there."}</p>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: PLAETZE }, (_, i) => an[i]).map((id, i) => id ? (
            <button key={id} type="button" className="flex items-center gap-2 rounded-xl border border-line p-1.5 text-left text-sm" onClick={() => setStand(s => anlegen(s, id))} title={de ? "Ablegen" : "Unequip"}>
              <DingBild id={id} groesse={36} />
              <span><b>{t(DINGE[id]?.name, sprache)}</b><span className="block text-xs text-muted">{DINGE[id] && bonusText(DINGE[id], sprache)}</span></span>
            </button>
          ) : (
            <span key={i} className="flex h-[52px] w-36 items-center justify-center rounded-xl border border-dashed border-line text-xs text-muted">{de ? "frei" : "empty"}</span>
          ))}
        </div>
        {Object.keys(bonus).length > 0 && (
          <p className="text-sm">{de ? "Im Duell" : "In duels"}: {Object.entries(bonus).map(([o, w]) => `${DUELLORTE[o as keyof typeof DUELLORTE].icon} +${w}`).join("  ")}</p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-bold">{de ? "Gesammelt" : "Collected"}</h2>
        {liste.length === 0 && <p className="text-sm text-muted">{de ? "Die Tasche ist leer. Gegenstände liegen in der Welt; seltene glänzen." : "Your bag is empty. Items lie around the world; rare ones shine."}</p>}
        <div className="flex flex-wrap gap-2">
          {liste.map(({ id, anzahl }) => (
            <button key={id} type="button" onClick={() => setOffen(id)} title={t(DINGE[id]?.name, sprache)} aria-label={`${t(DINGE[id]?.name, sprache)}${anzahl > 1 ? ` ×${anzahl}` : ""}`}
              className="rounded-lg focus-visible:outline-2 focus-visible:outline-accent" style={{ outline: an.includes(id) ? "2px solid var(--color-accent, #facc15)" : undefined }}>
              <DingBild id={id} anzahl={anzahl} />
            </button>
          ))}
        </div>
      </section>

      {offen && d && (
        <Fenster titel={t(d.name, sprache)} onSchliessen={() => setOffen(null)}>
          <div className="flex items-center gap-3">
            <DingBild id={offen} groesse={64} />
            <div>
              <h2 className="text-lg font-bold" style={{ color: SELTENHEIT[d.seltenheit].farbe }}>{t(d.name, sprache)}</h2>
              <p className="text-sm text-muted">{t(SELTENHEIT[d.seltenheit].name, sprache)} · {de ? "Wert" : "worth"} 🪙 {d.preis}</p>
            </div>
          </div>
          {d.text && <p className="text-sm">{t(d.text, sprache)}</p>}
          {d.bonus && <p className="text-sm font-semibold">{bonusText(d, sprache)}</p>}
          <div className="flex justify-end gap-2">
            {d.art === "ausruestung" && (
              <button className="btn-primary" disabled={!an.includes(offen) && an.length >= PLAETZE} onClick={() => { setStand(s => anlegen(s, offen)); setOffen(null); }}>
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
  const eigen = stapel(stand.tasche);
  return (
    <Fenster titel={name} onSchliessen={onSchliessen}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-bold">🛒 {name}</h2>
        <span className="rounded-xl border border-line px-2 py-0.5 text-sm font-semibold">🪙 {taler}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="flex flex-col gap-1.5">
          <h3 className="text-sm font-bold">{de ? "Kaufen" : "Buy"}</h3>
          <ul className="flex max-h-[46vh] flex-col gap-1.5 overflow-y-auto pr-1">
            {sortiment(laden).map(id => (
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
export function TruheBild({ mimik, groesse = 34 }: { mimik?: boolean; groesse?: number }) {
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
