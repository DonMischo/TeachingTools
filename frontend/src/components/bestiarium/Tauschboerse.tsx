"use client";
/**
 * Tauschbörse: doppelte Karten anbieten, Angebote anderer durchsehen und eines annehmen, auch wenn der andere gerade nicht da ist
 * (Server: api/routers/bestiarium.py). Zu zweit und gleichzeitig tauscht man im Reiter »Tauschen« (Tauschen.tsx).
 */
import { useState } from "react";
import { KARTEN, karteMit, t, type Sprache } from "@/lib/bestiarium/daten";
import { zuHaben, type Stand } from "@/lib/bestiarium/stand";
import type { GeteilteWelt } from "./geteilteWelt";

const name = (id: string | null | undefined, sprache: Sprache, de: string) => (id ? t(karteMit(id)?.name, sprache) || id : de);

export default function Tauschboerse({ stand, sprache, geteilt, onTausch }: { stand: Stand; sprache: Sprache; geteilt: GeteilteWelt; onTausch(gibt: string, erhaelt: string): void }) {
  const de = sprache === "de";
  const [wunsch, setWunsch] = useState<Record<string, string>>({});
  const [meldung, setMeldung] = useState<string | null>(null);
  const kopien = Object.entries(stand.kopien ?? {}).filter(([, n]) => n > 0);
  const alle = geteilt.welt.tausch;
  const meine = alle.filter(a => a.meins && a.status === "offen");
  const fremde = alle.filter(a => !a.meins && a.status === "offen");
  const reserviert = (id: string) => meine.filter(a => a.gibt === id).length;

  if (!geteilt.aktiv) {
    return <p className="text-sm text-muted">{de ? "Die Tauschbörse braucht ein Konto oder den Code/QR deiner Lehrkraft: Dann siehst du hier die Angebote der anderen." : "The exchange needs an account or your teacher's code/QR: then you see everyone's offers here."}</p>;
  }
  const annehmen = async (id: number, gib: string) => {
    const r = await geteilt.annehmen(id, gib);
    if (r) { onTausch(r.gibt, r.erhaelt); setMeldung(de ? `Getauscht: ${name(r.gibt, sprache, "")} gegen ${name(r.erhaelt, sprache, "")}` : `Traded ${name(r.gibt, sprache, "")} for ${name(r.erhaelt, sprache, "")}`); }
    else setMeldung(de ? "Das hat nicht geklappt: Vielleicht war jemand schneller." : "That did not work: someone may have been faster.");
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{de ? "Wesen, die du mehrfach gewonnen hast, kannst du hier anbieten. Andere nehmen dein Angebot an, wenn es passt, auch später. Wenn du lieber gleich und direkt mit jemandem tauschen willst, nimm den Reiter »Tauschen«." : "Creatures you won more than once can be offered here. Others take your offer when it suits them, even later. To trade right away with someone, use the “Trade live” tab."}</p>
      {meldung && <p className="text-sm font-semibold" role="status">{meldung}</p>}

      <section>
        <h3 className="font-bold mb-1">🔁 {de ? "Meine doppelten Karten" : "My spare cards"}</h3>
        {kopien.length === 0 ? <p className="text-sm text-muted">{de ? "Noch keine. Triff ein Wesen, wenn es nach der Wartezeit wieder auftaucht." : "None yet. Meet a creature again once it has respawned."}</p> : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {kopien.map(([id, n]) => (
              <li key={id} className="card p-2 flex flex-wrap items-center gap-2 text-sm">
                <b>{name(id, sprache, id)}</b> <span className="text-muted">×{n}</span>
                <select className="input text-xs" value={wunsch[id] ?? ""} onChange={e => setWunsch(w => ({ ...w, [id]: e.target.value }))} aria-label={de ? "Wunschkarte" : "Wanted card"}>
                  <option value="">{de ? "gegen irgendeine" : "for anything"}</option>
                  {KARTEN.filter(k => k.id !== id && zuHaben(stand, k.id)).sort((a, b) => t(a.name, sprache).localeCompare(t(b.name, sprache))).map(k => <option key={k.id} value={k.id}>{t(k.name, sprache)}{stand.karten[k.id] ? " ✓" : ""}</option>)}
                </select>
                <button className="btn-secondary ml-auto" disabled={reserviert(id) >= n || meine.length >= 3} onClick={() => geteilt.anbieten(id, wunsch[id] || null)}>{de ? "Anbieten" : "Offer"}</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="font-bold mb-1">📣 {de ? "Angebote der anderen" : "Offers from others"}</h3>
        {fremde.length === 0 ? <p className="text-sm text-muted">{de ? "Gerade bietet niemand etwas an." : "Nobody is offering anything right now."}</p> : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {fremde.map(a => {
              // Dreisterne-Karten gibt es nur einmal: Wer sie schon hat, kann sie nicht noch einmal ertauschen
              const passend = zuHaben(stand, a.gibt) ? kopien.filter(([id]) => id !== a.gibt && (!a.will || id === a.will)) : [];
              return (
                <li key={a.id} className="card p-2 text-sm flex flex-wrap items-center gap-2">
                  <span><b>{a.von}</b> {de ? "gibt" : "gives"} <b>{name(a.gibt, sprache, a.gibt)}</b> {de ? "gegen" : "for"} <b>{name(a.will, sprache, de ? "irgendeine Karte" : "any card")}</b></span>
                  {passend.length === 0
                    ? <span className="ml-auto text-xs text-muted">{!zuHaben(stand, a.gibt) ? (de ? "Hast du schon: Dreisterne-Karten gibt es nur einmal." : "You have it: three-star cards are one of a kind.") : a.will ? (de ? "Du hast diese Karte nicht doppelt." : "You have no spare copy.") : (de ? "Du hast nichts zum Tauschen." : "You have nothing to trade.")}</span>
                    : <span className="ml-auto flex flex-wrap gap-1">{passend.map(([id]) => <button key={id} className="btn-primary" onClick={() => annehmen(a.id, id)}>{de ? "Gegen" : "For"} {name(id, sprache, id)}</button>)}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {meine.length > 0 && (
        <section>
          <h3 className="font-bold mb-1">⏳ {de ? "Meine Angebote" : "My offers"}</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {meine.map(a => (
              <li key={a.id} className="card p-2 text-sm flex items-center gap-2">
                <span>{name(a.gibt, sprache, a.gibt)} → {name(a.will, sprache, de ? "irgendeine" : "any")}</span>
                <button className="btn-secondary ml-auto" onClick={() => geteilt.zurueck(a.id)}>{de ? "Zurückziehen" : "Withdraw"}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
