"use client";
/** Eine Runde: Schüler·innen bekommen einen Eintrag durch den Kanal und geben ihn weiter; die Lehrkraft sieht den Fortschritt. */
import { useEffect, useState } from "react";
import { BLITZ_SEKUNDEN, kanalVon, kuerzen, type Kanal } from "@/lib/stillepost/kanaele";
import type { EintragSicht, StillepostLive, Zustand } from "@/lib/stillepost/live";
import { EmojiTastatur, Zeichenfeld } from "./Eingaben";
import { Anzeige, KanalMarke, farbe } from "./stil";

/** Der Text ist nur kurz zu sehen und verschwindet dann. */
function Blitz({ text, akzent }: { text: string; akzent: string }) {
  const [rest, setRest] = useState(BLITZ_SEKUNDEN);
  useEffect(() => {
    const t = setInterval(() => setRest(r => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  if (rest <= 0) return <p className="text-lg font-bold text-muted" aria-live="polite">💨 Weg! Schreib auf, was du gelesen hast.</p>;
  return (
    <div className="flex flex-col gap-2" style={farbe(akzent)}>
      <p className="text-lg font-bold break-words">{text}</p>
      <div className="sp3-blitzleiste" aria-hidden="true" />
      <p className="text-xs text-muted">Noch {rest} {rest === 1 ? "Sekunde" : "Sekunden"}</p>
    </div>
  );
}

function Eingabe({ z, kanal, live }: { z: Zustand; kanal: Kanal; live: StillepostLive }) {
  const meine = z.meine;
  const [text, setText] = useState(meine?.art === "text" ? meine.inhalt : "");
  const [emojis, setEmojis] = useState<string[]>(meine?.art === "emoji" ? Array.from(meine.inhalt) : []);
  const [bild, setBild] = useState<string | null>(meine?.art === "bild" ? meine.inhalt : null);
  const fertig = !!z.hatAbgegeben;

  const inhalt = kanal.art === "text" ? text.trim() : kanal.art === "emoji" ? emojis.join("") : bild ?? "";
  const abschicken = () => {
    if (!inhalt) return;
    live.abgeben(kanal.art, kanal.art === "emoji" ? emojis : inhalt);
  };

  return (
    <div className="flex flex-col gap-3">
      {kanal.art === "text" && (
        <div className="flex flex-col gap-1">
          <label className="label" htmlFor="sp3-text">Deine Nachricht</label>
          <textarea id="sp3-text" className="input" rows={kanal.grenze > 40 ? 3 : 2} value={text} maxLength={kanal.grenze}
            onChange={e => setText(kuerzen(e.target.value, kanal.grenze))} />
          <p className="text-xs text-muted" aria-live="polite">{Array.from(text).length} von {kanal.grenze} Zeichen</p>
        </div>
      )}
      {kanal.art === "emoji" && <EmojiTastatur wert={emojis} onAendern={setEmojis} />}
      {kanal.art === "bild" && <Zeichenfeld onAendern={setBild} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" disabled={!inhalt} onClick={abschicken}>
          {fertig ? "Änderung abschicken" : "Abschicken"}
        </button>
        {fertig && (
          <p className="text-sm font-bold text-ok" role="status">
            Abgeschickt ✓, warte auf die anderen. Du kannst es noch ändern, bis die Runde zu Ende ist.
          </p>
        )}
      </div>
    </div>
  );
}

function Erhalten({ e, akzent }: { e: EintragSicht; akzent: string }) {
  if (e.blitz && e.inhalt && !e.entfernt) return <Blitz text={e.inhalt} akzent={akzent} />;
  return <Anzeige art={e.art} inhalt={e.inhalt} entfernt={e.entfernt} />;
}

function RundePerson({ z, live }: { z: Zustand; live: StillepostLive }) {
  const kanal = kanalVon(z.kanal ?? "")!;
  const e = z.eintrag;
  return (
    <div className="flex flex-col gap-4">
      <section className="card sp3-kanal p-5 flex flex-col gap-2" style={farbe(kanal.akzent)}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-muted">Runde {z.runde} von {z.runden}</span>
          <KanalMarke id={kanal.id} />
        </div>
        <p className="text-sm">{kanal.regel}</p>
      </section>
      {e && (
        <section className="card p-5 flex flex-col gap-2" aria-label="Das hast du bekommen">
          <h2 className="label">Das hast du bekommen</h2>
          <Erhalten key={z.runde} e={e} akzent={kanal.akzent} />
        </section>
      )}
      <section className="card p-5 flex flex-col gap-2">
        <h2 className="label">Das gibst du weiter</h2>
        <Eingabe key={z.runde} z={z} kanal={kanal} live={live} />
      </section>
    </div>
  );
}

function RundeLehrkraft({ z, live }: { z: Zustand; live: StillepostLive }) {
  const kanal = kanalVon(z.kanal ?? "")!;
  const fehlend = (z.namen ?? []).filter(n => !n.abgegeben);
  return (
    <section className="card sp3-kanal p-5 flex flex-col gap-3" style={farbe(kanal.akzent)}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-muted">Runde {z.runde} von {z.runden}</span>
        <KanalMarke id={kanal.id} />
      </div>
      <p className="text-sm">{kanal.regel}</p>
      <p className="text-xl font-black" aria-live="polite">{z.abgegeben ?? 0} von {z.anzahl} haben abgeschickt</p>
      {fehlend.length > 0 ? (
        <p className="text-sm">
          <span className="font-bold">Es fehlen noch:</span>{" "}
          {fehlend.map(n => `${n.name}${n.da ? "" : " (weg)"}`).join(", ")}
        </p>
      ) : (
        <p className="text-sm font-bold text-ok">Alle sind fertig.</p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={live.weiter}>⏭ Weiter</button>
        <p className="text-xs text-muted">Wer nichts abgeschickt hat, dessen Eintrag wird unverändert weitergereicht.</p>
      </div>
      {z.umlauf && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <h2 className="text-lg font-black">👀 Im Umlauf</h2>
          <p className="text-xs text-muted">Nur du siehst die Namen. Entfernte Einträge sehen die Kinder als ›(Nachricht entfernt)‹.</p>
          <ul className="flex flex-col gap-2">
            {z.umlauf.map(u => (
              <li key={u.kette} className="rounded-lg border border-line bg-surface p-3 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <KanalMarke id={u.kanal} />
                  <span className="text-xs text-muted">von {u.von}, jetzt bei {u.bei}</span>
                  {u.durchgereicht && <span className="text-xs font-bold text-warn">↪ durchgereicht</span>}
                  {!u.entfernt && (
                    <button type="button" className="btn-secondary ml-auto" onClick={() => live.entfernen(u.kette, u.schritt)}>🧹 entfernen</button>
                  )}
                </div>
                <Anzeige art={u.art} inhalt={u.inhalt} entfernt={u.entfernt} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function Runde({ z, live }: { z: Zustand; live: StillepostLive }) {
  if (!z.kanal) return null;
  if (z.rolle === "lehrkraft") return <RundeLehrkraft z={z} live={live} />;
  if (z.rolle === "zuschauer") {
    return (
      <section className="card p-5 flex flex-col gap-2">
        <h2 className="text-lg font-black">Die Partie läuft schon</h2>
        <p className="text-sm">Du spielst in der nächsten Runde mit. Bis dahin schaust du zu.</p>
        <p className="text-sm text-muted">Gerade: Runde {z.runde} von {z.runden}, Kanal <KanalMarke id={z.kanal} /></p>
      </section>
    );
  }
  return <RundePerson z={z} live={live} />;
}
