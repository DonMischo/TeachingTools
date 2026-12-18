"use client";
/** Kanal-Labor: ohne Sitzung und offline ausprobieren, was jeder Kanal mit einem Satz macht. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { BLITZ_SEKUNDEN, kanalVon, kuerzen, rauschen, type KanalId } from "@/lib/stillepost/kanaele";
import { EmojiTastatur, Zeichenfeld } from "./Eingaben";
import { Anzeige, KanalMarke, Wellen, farbe } from "./stil";

const START = "Der dicke Igel backt heute drei Kuchen für seine Freunde.";

function Karte({ id, children }: { id: KanalId; children: ReactNode }) {
  const k = kanalVon(id)!;
  return (
    <section className="card sp3-kanal p-5 flex flex-col gap-3" style={farbe(k.akzent)} aria-label={k.name}>
      <div className="flex flex-wrap items-center gap-2">
        <KanalMarke id={id} />
        <span className="text-sm text-muted">{k.regel}</span>
      </div>
      {children}
      <p className="text-sm"><b>Das kann dieser Kanal nicht:</b> {k.kann}</p>
    </section>
  );
}

function BlitzLabor({ satz, probiert }: { satz: string; probiert: () => void }) {
  const [rest, setRest] = useState(0);
  const [war, setWar] = useState(false);
  useEffect(() => {
    if (rest <= 0) return;
    const t = setTimeout(() => setRest(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [rest]);
  return (
    <div className="flex flex-col gap-2">
      <div>
        <button type="button" className="btn-secondary" disabled={rest > 0 || !satz.trim()}
          onClick={() => { setRest(BLITZ_SEKUNDEN); setWar(true); probiert(); }}>⚡ Blitz zeigen</button>
      </div>
      <p className="text-lg font-bold min-h-[1.75rem]" aria-live="polite">
        {rest > 0 ? satz : <span className="text-muted">{war ? "💨 Weg! Hast du alles behalten?" : "Drücke auf »Blitz zeigen« und merke dir den Satz."}</span>}
      </p>
    </div>
  );
}

export default function Labor() {
  const melden = useSimMelden();
  const [satz, setSatz] = useState(START);
  const [seed, setSeed] = useState(1);
  const [emojis, setEmojis] = useState<string[]>([]);
  const [bild, setBild] = useState<string | null>(null);
  const gemeldet = useRef(new Set<string>());

  const probiert = (id: KanalId) => {
    if (gemeldet.current.has(id)) return;
    gemeldet.current.add(id);
    melden.erkundet(`Kanal ausprobiert: ${kanalVon(id)!.name}`, "labor");
  };
  const laenge = Array.from(satz).length;
  const t = kuerzen(satz, 20);

  return (
    <div className="flex flex-col gap-4">
      <section className="card sp3-buehne p-5 flex flex-col gap-2">
        <Wellen />
        <div className="relative flex flex-col gap-2">
          <h2 className="text-lg font-black">Dein Satz</h2>
          <p className="text-sm text-muted">Tippe einen Satz. Darunter siehst du, was jeder Kanal daraus macht.</p>
          <label className="label" htmlFor="sp3-labor-satz">Satz zum Ausprobieren</label>
          <input id="sp3-labor-satz" className="input" value={satz} maxLength={120} onChange={e => setSatz(e.target.value)} />
          <p className="text-xs text-muted">{laenge} Zeichen</p>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Karte id="blitz">
          <BlitzLabor satz={satz} probiert={() => probiert("blitz")} />
        </Karte>

        <Karte id="telegramm">
          <p className="text-lg font-bold break-words" data-testid="labor-telegramm">{t || "…"}</p>
          <p className="text-xs text-muted">
            {laenge > 20 ? `Von ${laenge} Zeichen kommen nur 20 an.` : "Das passt noch ins Telegramm."}
          </p>
          <TelegrammMelder satz={satz} probiert={() => probiert("telegramm")} />
        </Karte>

        <Karte id="rauschen">
          <p className="text-lg font-bold break-words" data-testid="labor-rauschen">{rauschen(satz, seed) || "…"}</p>
          <div>
            <button type="button" className="btn-secondary" onClick={() => { setSeed(s => s + 1); probiert("rauschen"); }}>🎲 Anders rauschen</button>
          </div>
        </Karte>

        <Karte id="emoji">
          <p className="text-sm">Erzähle den Satz nur mit Emojis nach:</p>
          <EmojiTastatur wert={emojis} onAendern={w => { setEmojis(w); probiert("emoji"); }} />
          <p className="text-sm text-muted">Würde jemand daraus deinen Satz erraten?</p>
        </Karte>

        <Karte id="bild">
          <p className="text-sm">Zeichne den Satz:</p>
          <Zeichenfeld onAendern={u => { setBild(u); probiert("bild"); }} />
          {bild && <p className="text-xs text-ok font-bold">Gemalt. So bekäme es die nächste Person.</p>}
          {bild && <Anzeige art="bild" inhalt={bild} />}
        </Karte>
      </div>

      <section className="card p-5 flex flex-col gap-2">
        <h2 className="text-lg font-black">Im Gespräch hättest du nachgefragt</h2>
        <p className="text-sm">
          Im Gespräch hättest du jetzt <b>»Wie bitte?«</b> gesagt, <b>»Wer?«</b> gefragt oder <b>»Meinst du …?«</b> gerufen.
          Bei Stille Post geht das nicht: Du bekommst nur, was durch den Kanal passt.
          Darum geht so viel verloren, und niemand merkt es sofort.
        </p>
        <p className="text-sm text-muted">Probiere alle fünf Kanäle aus und überlege: Welcher hat deinen Satz am meisten kaputt gemacht?</p>
      </section>
    </div>
  );
}

/** Meldet »Telegramm ausprobiert«, sobald jemand den Satz ändert (der Kanal rechnet ja von allein). */
function TelegrammMelder({ satz, probiert }: { satz: string; probiert: () => void }) {
  const erst = useRef(true);
  useEffect(() => {
    if (erst.current) { erst.current = false; return; }
    probiert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satz]);
  return null;
}
