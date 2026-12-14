"use client";
import { useMemo, useState } from "react";
import { BESTANDEN, bewerte, ICH, postfach, teile, type Teil, type Urteil } from "@/lib/hacking/phishing";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Phishing({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const mails = useMemo(() => postfach(zufall(neuerSeed())), []);
  const [nr, setNr] = useState(0);
  const [markiert, setMarkiert] = useState<string[]>([]);
  const [urteile, setUrteile] = useState<(Urteil | null)[]>(() => mails.map(() => null));
  const [ziel, setZiel] = useState<string | null>(null);
  const { erg, melde } = useEnde(onEnde);
  const m = mails[nr];
  const u = urteile[nr];

  const klick = (x: Teil) => { if (u) return; setMarkiert(a => (a.includes(x.id) ? a.filter(i => i !== x.id) : [...a, x.id])); };
  const entscheide = (phishing: boolean) => {
    if (u) return;
    const neu = urteile.map((v, k) => (k === nr ? bewerte(m, phishing, markiert) : v));
    setUrteile(neu);
  };
  const weiter = () => {
    if (nr < mails.length - 1) { setNr(nr + 1); setMarkiert([]); setZiel(null); return; }
    const fertig = urteile.filter((x): x is Urteil => !!x);
    const richtig = fertig.filter(x => x.richtig).length;
    const p = fertig.reduce((n, x) => n + x.punkte, 0);
    const alleWarn = fertig.every((x, k) => mails[k].echt || x.gefunden === x.warnungen) && fertig.every(x => x.fehlalarm === 0);
    if (richtig === mails.length) markiere("phishing-alle");
    if (richtig === mails.length && alleWarn) markiere("phishing-adlerauge");
    melde(richtig >= BESTANDEN, p, `${richtig} von ${mails.length} Mails richtig eingeordnet${richtig >= BESTANDEN ? "" : ` – nötig sind ${BESTANDEN}`}.`);
  };

  const stil = (x: Teil) => {
    const an = markiert.includes(x.id);
    if (!u) return an ? "outline outline-2 outline-[#ff5c7a] bg-[#ff5c7a22] rounded" : "hover:bg-white/5 rounded";
    if (x.warn) return `outline outline-2 rounded ${an ? "outline-[#7dff9a] bg-[#7dff9a18]" : "outline-[#ffd166] bg-[#ffd16618]"}`;
    return an ? "outline outline-2 outline-dashed outline-[#ff5c7a] rounded" : "rounded";
  };
  const stueck = (x: Teil, className = "") => (
    <button key={x.id} type="button" onClick={() => klick(x)} className={`text-left px-1 -mx-1 ${stil(x)} ${className}`} aria-pressed={markiert.includes(x.id)} disabled={!!erg}>
      {x.text}
    </button>
  );
  const erklaert = u ? teile(m).filter(x => x.warn || markiert.includes(x.id)) : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-[14rem_1fr]">
        <ul className="hx-box p-2 flex flex-col gap-1 list-none m-0" aria-label="Posteingang">
          {mails.map((x, k) => {
            const v = urteile[k];
            return (
              <li key={x.id} className={`hx-mono text-xs p-2 rounded ${k === nr ? "hx-feld an" : ""}`} style={{ opacity: k > nr ? 0.5 : 1 }}>
                <div className="truncate font-bold">{v ? (v.richtig ? "✔ " : "✖ ") : k === nr ? "▶ " : "✉ "}{x.absender.text.split(" <")[0]}</div>
                <div className="truncate opacity-75">{x.betreff.text}</div>
              </li>
            );
          })}
        </ul>
        <article className="hx-box p-4 flex flex-col gap-2 text-sm" style={{ background: "#0b1d24" }}>
          <div className="flex flex-col gap-0.5">
            <div><span className="opacity-60 inline-block w-14">Von:</span>{stueck(m.absender, "font-bold")}</div>
            <div><span className="opacity-60 inline-block w-14">An:</span><span className="opacity-80">{ICH.name} &lt;{ICH.adresse}&gt;</span></div>
            <div><span className="opacity-60 inline-block w-14">Betreff:</span>{stueck(m.betreff, "font-bold")}</div>
          </div>
          <hr className="border-white/10" />
          <div>{stueck(m.anrede)}</div>
          {m.saetze.map(x => <div key={x.id}>{stueck(x)}</div>)}
          {m.link && (
            <div onMouseEnter={() => setZiel(m.link!.ziel)} onMouseLeave={() => setZiel(null)} onFocus={() => setZiel(m.link!.ziel)} onBlur={() => setZiel(null)}>
              {stueck(m.link, "underline text-[#6fc3ff] font-bold")}
            </div>
          )}
          {m.anhang && <div>{stueck(m.anhang, "hx-mono")}</div>}
          <div className="hx-mono text-xs mt-2 p-1.5 rounded bg-black/40 min-h-7 break-all" aria-live="polite">
            {ziel ? <>🔗 Linkziel: {ziel}</> : m.link ? "Fahre mit der Maus über den Link (ohne zu klicken), um zu sehen, wohin er wirklich führt." : " "}
          </div>
        </article>
      </div>

      {!u && !erg && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="hx-mono text-xs opacity-75">MAIL {nr + 1}/{mails.length} · {markiert.length} markiert</span>
          <button className="hx-btn ml-auto" onClick={() => entscheide(false)}>✔ Echt</button>
          <button className="hx-btn" style={{ ["--hx" as string]: "#ff5c7a" }} onClick={() => entscheide(true)}>🎣 Phishing</button>
        </div>
      )}
      {u && !erg && (
        <div className="hx-box p-3 flex flex-col gap-2" role="status" style={u.richtig ? undefined : { ["--hx" as string]: "#ff5c7a" }}>
          <div className="hx-mono font-black hx-glow">{u.richtig ? "✔ Richtig" : "✖ Falsch"} – diese Mail ist {m.echt ? "echt" : "Phishing"}. +{u.punkte} Punkte</div>
          {!m.echt && <p className="text-xs opacity-80">Warnzeichen gefunden: {u.gefunden} von {u.warnungen}{u.fehlalarm ? ` · ${u.fehlalarm} falscher Alarm` : ""}</p>}
          {m.echt && u.fehlalarm > 0 && <p className="text-xs opacity-80">{u.fehlalarm} Stelle{u.fehlalarm > 1 ? "n" : ""} markiert, die harmlos {u.fehlalarm > 1 ? "sind" : "ist"}.</p>}
          <ul className="text-sm flex flex-col gap-1 list-none p-0 m-0">
            {erklaert.map(x => <li key={x.id}>{x.warn ? "⚠️" : "✓"} <b>{x.text.length > 50 ? `${x.text.slice(0, 50)}…` : x.text}</b> – {x.warn ?? "harmlos"}</li>)}
          </ul>
          <p className="text-sm">💡 {m.fazit}</p>
          <button className="hx-btn self-start" onClick={weiter}>{nr < mails.length - 1 ? "Nächste Mail →" : "Auswertung"}</button>
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Die fünf Fragen bei jeder Mail: Kenne ich den Absender (ganze Adresse)? Erwarte ich diese Mail? Werde ich unter Druck gesetzt? Wohin führt der Link wirklich? Will jemand Passwörter, Codes oder Geld? Im Zweifel auf einem anderen Weg nachfragen.</p>} />}
    </div>
  );
}
