"use client";
/**
 * Das blinde Becken mit der Klasse. Auf dem Beamer steht das Becken ohne jede Farbe; jedes Gerät zeigt nur die
 * Farbe des eigenen Indikators. Wer an der Pumpe steht, muss also die anderen fragen.
 */
import { useState } from "react";
import { FENSTER, punkte, sterne } from "@/lib/saeuren/becken";
import { INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { auswerten, fallAus, meineIndikatoren, noetig, verteilung, type Klassenbecken } from "@/lib/saeuren/klassenbecken";
import { Aufloesung } from "./Aufloesung";
import { Dosierung, liter } from "./Dosierung";
import { Guckloch } from "./Guckloch";
import { Karten } from "./Karten";
import { Tank } from "./Tank";

const leute = (n: number) => (n === 1 ? "1 Person" : `${n} Personen`);

export function Klasse({ live, zugang }: { live: Klassenbecken; zugang: boolean }) {
  const [wahl, setWahl] = useState<IndikatorId | null>(null);
  const z = live.zustand;

  if (!zugang) return (
    <section className="card p-4 flex flex-col gap-2">
      <h2 className="text-lg font-extrabold">Hier braucht ihr eine Sitzung</h2>
      <p className="text-sm">
        Die Lehrkraft startet oben rechts eine Sitzung (»📱 Zum Mitmachen«). Alle anderen treten mit dem Code bei und öffnen dieses Blatt.
        Dann schaut jede Person durch einen anderen Indikator, und nur zusammen findet ihr heraus, wie sauer das Becken ist.
      </p>
    </section>
  );
  if (live.fehler) return <p role="alert" className="card p-4 text-sm font-bold text-bad">{live.fehler}</p>;
  if (!z) return <p role="status" className="card p-4 text-sm text-muted">Verbinde mit der Klasse …</p>;

  const fall = fallAus(z.fall);
  if (!fall) return z.leitung ? (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Such ein Becken aus. Der Beamer zeigt keine Farbe, jedes Gerät nur die des eigenen Indikators: Die Klasse muss miteinander reden.
        <b> {leute(z.spieler)} dabei.</b>
      </p>
      {!z.spieler && <p role="status" className="text-sm font-bold text-accent">Noch wartet niemand. Alle öffnen auf ihrem Gerät das Blatt »🌫️ Das blinde Becken«.</p>}
      <Karten gesperrt={!z.spieler} onWahl={f => live.sende({ typ: "start", fall: f.id })} />
    </div>
  ) : <p role="status" className="card p-4 font-bold">Du bist dabei. Gleich sucht deine Lehrkraft ein Becken aus. ({leute(z.spieler)})</p>;

  const a = auswerten(fall, z.ereignisse);
  const meine = z.platz === null ? [] : meineIndikatoren(fall, z.platz, z.plaetze);
  const blick = wahl && meine.includes(wahl) ? wahl : meine[0];
  const p = punkte({ blicke: 0, dosen: a.dosen.length, fehlversuche: a.fehl }, fall.frei);

  const pumpe = z.ichPumpe ? (
    <>
      <p className="font-extrabold text-accent">Du stehst an der Pumpe. Frag die anderen, welche Farbe sie sehen.</p>
      <Dosierung mengen={fall.mengen} onDosis={d => live.sende({ typ: "dosis", ...d })} />
      <button type="button" className="btn-secondary self-start" onClick={() => live.sende({ typ: "weiter" })}>An die nächste Person geben</button>
    </>
  ) : (
    <section className="card p-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-lg"><b>{z.pumpe ?? "Niemand"}</b> steht an der Pumpe.</p>
      {z.leitung && <button type="button" className="btn-secondary" onClick={() => live.sende({ typ: "weiter" })}>An die nächste Person geben</button>}
    </section>
  );

  const abstimmung = (
    <section className="card p-4 flex flex-wrap items-center gap-3" aria-label="Abstimmung über den Schieber">
      {!z.leitung && (
        <button type="button" aria-pressed={z.meineStimme} className={z.meineStimme ? "btn-secondary" : "btn-primary"}
          onClick={() => live.sende({ typ: "stimme", ja: !z.meineStimme })}>
          {z.meineStimme ? "Stimme zurücknehmen" : "Schieber öffnen!"}
        </button>
      )}
      <p className="text-sm">
        <b>{z.stimmen} von {z.spieler}</b> wollen den Schieber öffnen. Nötig sind {noetig(z.spieler)}.
      </p>
      <p role="status" className="basis-full text-sm font-bold text-bad empty:hidden">
        {a.abgewiesen ? `Noch zu ${a.abgewiesen}! Der Schieber geht wieder zu, die Fische drehen ab.` : ""}
      </p>
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold">{fall.icon} {fall.titel}</h2>
          <p className="text-sm text-muted">{fall.text} Erlaubt ist pH {FENSTER[0].toLocaleString("de-DE")} bis {FENSTER[1]}.</p>
        </div>
        {z.leitung && (
          <div className="flex flex-wrap gap-2">
            {!a.offen && <button type="button" className="btn-secondary" onClick={() => live.sende({ typ: "verteilen" })}>Indikatoren neu verteilen</button>}
            <button type="button" className="btn-secondary" onClick={() => live.sende({ typ: "ende" })}>Anderes Becken</button>
          </div>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <Tank dosen={a.dosen} deckel={!a.offen} offenPH={a.offen ? a.ph : null} letzteDosis={a.dosen[a.dosen.length - 1] ?? null}
            schieber={a.offen ? "offen" : a.abgewiesen ? "abgewiesen" : "zu"} versuch={a.fehl} />
          {a.offen ? (
            <section className="card p-4 flex flex-col gap-3 border-ok/40">
              <p role="status" className="font-extrabold text-ok">Der Schieber ist offen: pH {a.ph.toLocaleString("de-DE", { maximumFractionDigits: 1 })}. Die Fische schwimmen weiter.</p>
              <p className="text-lg font-bold">
                {p} Punkte für die Klasse <span className="text-accent" aria-label={`${sterne(p)} von 3 Sternen`}>{"★".repeat(sterne(p))}{"☆".repeat(3 - sterne(p))}</span>
              </p>
              <Aufloesung fall={fall} dosen={a.dosen} />
            </section>
          ) : <>{pumpe}{abstimmung}</>}
        </div>
        <div className="flex flex-col gap-4 min-w-0 max-lg:order-first">
          {!z.leitung && blick && !a.offen && (
            <>
              <Guckloch indikatoren={meine} blick={{ id: blick, ph: a.ph }} onBlick={setWahl} />
              <p className="text-sm text-muted">Nur du siehst diese Farbe. Sag den anderen, was dein Indikator zeigt.</p>
            </>
          )}
          {z.leitung && !a.offen && (
            <section className="card p-4 flex flex-col gap-2">
              <h3 className="font-bold">Wer schaut womit?</h3>
              <ul className="text-sm flex flex-col gap-1">
                {verteilung(fall, z.plaetze).map(v => <li key={v.id}><b>{INDIKATOREN[v.id].name}</b>: {leute(v.n)}</li>)}
              </ul>
            </section>
          )}
          <section className="card p-4 flex flex-col gap-2">
            <h3 className="font-bold">Protokoll</h3>
            <p className="text-xs text-muted">Zugaben: {a.dosen.length} · Fehlversuche: {a.fehl}</p>
            <ol reversed className="max-h-48 overflow-y-auto text-sm flex flex-col gap-0.5" tabIndex={0} aria-label="Protokoll, neueste zuerst">
              {z.ereignisse.map((e, i) => (
                <li key={i}>{e.art === "dosis" ? `${e.von}: + ${liter(e.liter)} ${e.stoff === "hcl" ? "Säure" : "Lauge"}` : "Schieber geöffnet"}</li>
              )).reverse()}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
