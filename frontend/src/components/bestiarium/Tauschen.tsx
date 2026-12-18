"use client";
/**
 * Tauschen (live), wie bei Pokémon: Wer tauschen möchte, setzt sich auf die Liste; andere fragen ihn an. Sagt er zu, öffnet sich bei
 * beiden das Tauschfenster (TauschFenster.tsx). Server: api/routers/bestiarium_tauschen.py. Die Tauschbörse (Angebote ohne Gegenüber) ist ein eigener Reiter.
 */
import { useEffect, useState } from "react";
import type { Sprache } from "@/lib/bestiarium/daten";
import type { BestiariumTauschenPartie } from "@/lib/api";
import type { Stand } from "@/lib/bestiarium/stand";
import type { GeteilteWelt } from "./geteilteWelt";

const minSek = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

export default function Tauschen({ stand, sprache, geteilt, onGefragt }: {
  stand: Stand; sprache: Sprache; geteilt: GeteilteWelt;
  /** die Anfrage ist raus: Das Fenster öffnet sich und wartet auf die Zusage */
  onGefragt(partie: BestiariumTauschenPartie): void;
}) {
  const de = sprache === "de";
  const [meldung, setMeldung] = useState<string | null>(null);
  const { laden } = geteilt;
  useEffect(() => { void laden(); }, [laden]);   // beim Öffnen des Reiters die Liste gleich frisch holen
  if (!geteilt.aktiv) {
    return <p className="text-sm text-muted">{de ? "Tauschen braucht ein Konto oder den Code/QR deiner Lehrkraft: Dann siehst du hier, wer gerade tauschen möchte." : "Trading live needs an account or your teacher's code/QR: then you see who wants to trade."}</p>;
  }
  const t = geteilt.welt.tauschen;
  if (!t) return <p className="text-sm text-muted">{de ? "Die Tauschliste lädt …" : "Loading the trade list …"}</p>;
  const ich = t.liste.find(x => x.meins);
  const andere = t.liste.filter(x => !x.meins);
  const offen = t.partie && (t.partie.status === "angefragt" || t.partie.status === "offen") ? t.partie : null;
  const hatKopien = Object.values(stand.kopien ?? {}).some(n => n > 0);
  const geht = hatKopien && !offen;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {de ? "Setz dich auf die Liste, wenn du gerade tauschen möchtest. Andere können dich anfragen; sagst du zu, öffnet sich bei euch beiden ein Tauschfenster: Jede Seite legt Karten hinein, sperrt das Gebot und stimmt zu. Ändert jemand sein Gebot, werden alle Sperren und Zusagen wieder gelöst. Du kannst auch selbst jemanden anfragen. Getauscht wird mit doppelten Karten (die Kopien, die du mehrfach gewonnen hast)."
          : "Put yourself on the list when you want to trade. Others can ask you; if you accept, a trade window opens for both of you: each side puts cards in, locks the offer and agrees. If anyone changes their offer, all locks and agreements are released. You can ask someone yourself, too. You trade spare cards (the copies you won more than once)."}
      </p>
      {geteilt.getrennt && <p className="text-sm font-semibold text-bad" role="alert">{de ? "Der Server antwortet gerade nicht. Anfragen kommen so nicht an." : "The server is not answering right now. Requests will not arrive."}</p>}
      {meldung && <p className="text-sm font-semibold" role="status">{meldung}</p>}

      <section className="card p-3 flex flex-wrap items-center gap-3 text-sm">
        {offen ? (
          <span>🔁 {offen.status === "angefragt"
            ? (offen.seite === 1 ? (de ? `${offen.gegner} möchte mit dir tauschen: Schau ins Band oben.` : `${offen.gegner} wants to trade with you: see the banner at the top.`) : (de ? `Du wartest auf die Zusage von ${offen.gegner}.` : `You are waiting for ${offen.gegner} to accept.`))
            : (de ? `Du tauschst gerade mit ${offen.gegner}.` : `You are trading with ${offen.gegner} right now.`)}</span>
        ) : ich ? (
          <>
            <span className="animate-pulse">⏳</span>
            <span>{de ? "Du stehst auf der Liste. Wer dich anfragt, erscheint im Band oben." : "You are on the list. Whoever asks you shows up in the banner at the top."}</span>
            <button className="btn-secondary ml-auto" onClick={() => geteilt.tauschen.abmelden()}>{de ? "Von der Liste" : "Leave the list"}</button>
          </>
        ) : (
          <>
            <span>{hatKopien ? (de ? "Du kannst mit deinen doppelten Karten tauschen." : "You can trade with your spare cards.") : (de ? "Du hast noch keine doppelte Karte zum Tauschen. Triff ein Wesen, wenn es nach der Wartezeit wieder auftaucht." : "You have no spare card to trade yet. Meet a creature again once it has respawned.")}</span>
            <button className="btn-primary ml-auto" disabled={!geht}
              onClick={async () => { if (!(await geteilt.tauschen.anmelden())) setMeldung(de ? "Das hat nicht geklappt. Versuch es gleich noch einmal." : "That did not work. Try again in a moment."); else setMeldung(null); }}>
              🔁 {de ? "Ich möchte tauschen" : "I want to trade"}
            </button>
          </>
        )}
      </section>

      <section>
        <h3 className="font-bold mb-1">📜 {de ? "Wer möchte tauschen" : "Who wants to trade"}</h3>
        {andere.length === 0 ? <p className="text-sm text-muted">{de ? "Gerade niemand außer dir." : "Nobody else right now."}</p> : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {andere.map(x => (
              <li key={x.id} className="card p-2 flex items-center gap-2 text-sm">
                <b>{x.name}</b>
                <span className="text-muted">{de ? "wartet" : "waiting"} {minSek(x.wartet)}</span>
                <button className="btn-secondary ml-auto" disabled={!geht}
                  onClick={async () => {
                    const p = await geteilt.tauschen.fragen(x.id);
                    if (p) { setMeldung(null); onGefragt(p); }
                    else setMeldung(de ? `${x.name} ist nicht mehr frei.` : `${x.name} is no longer available.`);
                  }}>
                  {de ? "Anfragen" : "Ask"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
