"use client";
import { useState, type FormEvent } from "react";
import { anmelden, FIXES, punkteStufe, type Antwort, type Modus } from "@/lib/hacking/login";
import { ebeneGeschafft, markiere } from "@/lib/hacking/fortschritt";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const STUFEN: { modus: Modus; titel: string; text: string; tipp: string }[] = [
  { modus: "offen", titel: "Stufe 1 – die offene Tür", text: "Melde dich als admin an. Das Passwort kennst du nicht.",
    tipp: "Ein ' beendet die Zeichenkette für den Namen. Danach machen zwei Bindestriche -- den Rest der Abfrage zum Kommentar. Probiere als Namen: admin' --" },
  { modus: "filter", titel: "Stufe 2 – der Filter", text: "Der Admin hat nachgebessert: -- und # werden jetzt aus den Eingaben gelöscht. Komm trotzdem als admin hinein.",
    tipp: "Ohne Kommentar musst du die Anführungszeichen selbst schließen. Hänge eine Bedingung an, die immer wahr ist, z. B. als Passwort: ' OR '1'='1 – die erste Zeile der Tabelle ist der admin." },
];

const Abfrage = ({ name, pw, modus }: { name: string; pw: string; modus: Modus }) => {
  const f = (s: string) => (modus === "filter" ? s.replace(/--|#/g, "") : s);
  const E = ({ t }: { t: string }) => <span className="text-[#ffd166] bg-[#ffd16618] rounded px-0.5">{t || "​"}</span>;
  return (
    <code className="hx-mono text-sm break-all block">
      SELECT * FROM nutzer WHERE name = &apos;<E t={f(name)} />&apos; AND passwort = &apos;<E t={f(pw)} />&apos;
    </code>
  );
};

export default function Login({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const [stufe, setStufe] = useState(0);
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [versuche, setVersuche] = useState(0);
  const [antwort, setAntwort] = useState<Antwort | null>(null);
  const [punkte, setPunkte] = useState(0);
  const [geschafft, setGeschafft] = useState(false);
  const [fix, setFix] = useState<string | null>(null);
  const [fixVersuche, setFixVersuche] = useState(0);
  const [angriff, setAngriff] = useState<Antwort | null>(null);
  const { erg, melde } = useEnde(onEnde);
  const st = STUFEN[stufe];

  const senden = (e: FormEvent) => {
    e.preventDefault();
    if (geschafft || !st) return;
    const a = anmelden(name, pw, st.modus);
    const v = versuche + 1;
    setVersuche(v); setAntwort(a);
    if (a.ok && a.zeilen[0]?.name === "admin") {
      const pkt = punkteStufe(stufe, v);
      setPunkte(p => p + pkt); setGeschafft(true);
      ebeneGeschafft("login", stufe, pkt);
    }
  };
  const weiter = () => { setStufe(s => s + 1); setVersuche(0); setAntwort(null); setGeschafft(false); setName(""); setPw(""); };
  const waehleFix = (id: string) => {
    if (fix && FIXES.find(x => x.id === fix)?.richtig) return;
    setFix(id); setFixVersuche(v => v + 1);
    if (FIXES.find(x => x.id === id)?.richtig) setAngriff(anmelden("admin' --", "' OR '1'='1", "parameter"));
  };
  const fertig = () => {
    const pkt = fixVersuche === 1 ? 80 : 40;
    ebeneGeschafft("login", 2, pkt);
    markiere("login-repariert");
    melde(true, punkte + pkt, "Zweimal eingebrochen – und die Lücke mit Parametern geschlossen.");
  };

  const ergebnis = (a: Antwort) => {
    if (!a.ok) return <p className="hx-mono text-sm text-[#ff8a9a]">⚠ Datenbankfehler: {a.fehler}</p>;
    if (!a.zeilen.length) return <p className="hx-mono text-sm">✖ Name oder Passwort falsch (0 Treffer).</p>;
    const z = a.zeilen[0];
    return (
      <div className="flex flex-col gap-1">
        <p className="hx-mono text-sm hx-glow font-black">{z.name === "admin" ? "▣" : "▢"} Angemeldet als {z.name} ({z.rolle}) – die Abfrage lieferte {a.zeilen.length} Zeile{a.zeilen.length > 1 ? "n" : ""}, der Server nimmt die erste.</p>
        {z.name !== "admin" && <p className="text-xs opacity-80">Drin, aber nicht als admin. Ziel ist der Admin-Zugang.</p>}
        {a.hinweis && <p className="text-xs opacity-80">{a.hinweis}</p>}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs opacity-75 max-w-3xl">⚖️ Nur hier üben: Fremde Systeme anzugreifen ist verboten (§ 202a StGB). Diese Datenbank ist erfunden und läuft nur in deinem Browser. Wer Lücken versteht, kann sie schließen – darum endet das Spiel mit der Reparatur.</p>
      {st ? (
        <>
          <div className="hx-box p-3 flex flex-col gap-1">
            <div className="hx-mono font-black hx-glow">{st.titel}</div>
            <p className="text-sm">{st.text}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
            <form onSubmit={senden} className="hx-box p-4 flex flex-col gap-2" style={{ background: "#0b1d24" }} aria-label="Anmeldung der Schulwolke">
              <div className="hx-mono font-black text-sm">🏫 SCHULWOLKE · LOGIN</div>
              <label className="text-xs flex flex-col gap-1">Name
                <input className="hx-feld px-2 py-1.5 text-left font-normal" style={{ display: "block" }} value={name} onChange={e => setName(e.target.value)} autoComplete="off" spellCheck={false} disabled={geschafft} />
              </label>
              <label className="text-xs flex flex-col gap-1">Passwort (sichtbar, damit du siehst, was du tippst)
                <input className="hx-feld px-2 py-1.5 text-left font-normal" style={{ display: "block" }} value={pw} onChange={e => setPw(e.target.value)} autoComplete="off" spellCheck={false} disabled={geschafft} />
              </label>
              <button className="hx-btn mt-1" type="submit" disabled={geschafft}>Anmelden</button>
              <span className="hx-mono text-xs opacity-60">Versuche: {versuche}</span>
            </form>
            <div className="hx-box p-3 flex flex-col gap-2">
              <div className="hx-mono text-xs opacity-70">SO BAUT DER SERVER DIE ABFRAGE (deine Eingaben gelb):</div>
              <Abfrage name={name} pw={pw} modus={st.modus} />
              <div className="hx-mono text-xs opacity-70 mt-2">TABELLE nutzer: id · name · passwort · rolle (4 Zeilen, Passwörter geheim)</div>
              {antwort && ergebnis(antwort)}
              {versuche >= 3 && !geschafft && <p className="text-xs">💡 {st.tipp}</p>}
            </div>
          </div>
          {geschafft && (
            <div className="hx-box p-3 flex flex-col gap-2" role="status">
              <div className="hx-mono font-black hx-glow">▣ Admin-Zugang nach {versuche} Versuch{versuche > 1 ? "en" : ""}</div>
              <p className="text-sm">{stufe === 0
                ? "Dein ' hat die Zeichenkette beendet, und -- hat die Passwort-Prüfung zum Kommentar gemacht. Die Datenbank hat nur noch gefragt: Gibt es einen Nutzer namens admin?"
                : "AND bindet stärker als OR: (name = … AND passwort = '') OR '1'='1'. Der zweite Teil ist immer wahr, also passt jede Zeile – und die erste ist der admin. Der Filter hat nichts genützt."}</p>
              <button className="hx-btn self-start" onClick={weiter}>Weiter →</button>
            </div>
          )}
        </>
      ) : !erg && (
        <div className="hx-box p-3 flex flex-col gap-3">
          <div className="hx-mono font-black hx-glow">Stufe 3 – die Reparatur</div>
          <p className="text-sm">Du bist jetzt die Admin. Was schließt die Lücke wirklich?</p>
          <div className="flex flex-col gap-2">
            {FIXES.map(x => {
              const gewaehlt = fix === x.id;
              return (
                <div key={x.id} className="flex flex-col gap-1">
                  <button className={`hx-btn text-left normal-case ${gewaehlt ? (x.richtig ? "hx-glow" : "") : ""}`} style={gewaehlt && !x.richtig ? { ["--hx" as string]: "#ff5c7a" } : undefined} onClick={() => waehleFix(x.id)}>{x.text}</button>
                  {gewaehlt && <p className="text-xs pl-2">{x.richtig ? "✔ " : "✖ "}{x.warum}</p>}
                </div>
              );
            })}
          </div>
          {angriff && (
            <div className="hx-box p-3 flex flex-col gap-1">
              <div className="hx-mono text-xs opacity-70">DIE GESICHERTE ABFRAGE – DEINE ANGRIFFE NOCH EINMAL:</div>
              <code className="hx-mono text-sm">SELECT * FROM nutzer WHERE name = ? AND passwort = ?</code>
              <code className="hx-mono text-xs opacity-80">Parameter: name = »admin&apos; --«, passwort = »&apos; OR &apos;1&apos;=&apos;1«</code>
              {ergebnis(angriff)}
              <p className="text-xs opacity-85">Die Anführungszeichen sind jetzt nur noch Zeichen im Text. Niemand heißt »admin&apos; --« – Tür zu.</p>
              <button className="hx-btn self-start mt-1" onClick={fertig}>Abschließen</button>
            </div>
          )}
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">SQL-Injection steht seit Jahren in der Liste der häufigsten Web-Lücken (OWASP Top 10). Die Regel für alle, die programmieren: Eingaben nie in Befehle kleben, sondern als Parameter übergeben.</p>} />}
    </div>
  );
}
