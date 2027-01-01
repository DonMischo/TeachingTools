"use client";
/**
 * Tiefblau: eine Schule unter dem Meer am Leben halten.
 * Gerechnet wird in lib/tiefblau/ (schritt.ts), hier steht nur die Oberfläche.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useStandMelden } from "@/hooks/useSimStand";
import { messreihe, uhr, zahl } from "@/lib/tiefblau/anzeige";
import { AUFTRAEGE, sterne, type Auftrag } from "@/lib/tiefblau/auftraege";
import { THEMEN } from "@/lib/tiefblau/forschung";
import { darfAnbauen, etappen, forschungOffen, versucheIn } from "@/lib/tiefblau/etappen";
import { hinweis } from "@/lib/tiefblau/hinweise";
import { istLauf, nachrechner, zurueck, type Lauf } from "@/lib/tiefblau/lauf";
import { TAG, TAKT, versorgungJetzt } from "@/lib/tiefblau/schritt";
import { MARKEN, SEEGANG } from "@/lib/tiefblau/see";
import type { Zustand } from "@/lib/tiefblau/typen";
import { VERSUCHE } from "@/lib/tiefblau/versuche";
import { AnbauKarte } from "./AnbauKarte";
import { AutomatikKarte } from "./AutomatikKarte";
import { Auswahl } from "./Auswahl";
import { Bericht } from "./Bericht";
import { bild } from "./bilder";
import { BootKarte } from "./BootKarte";
import { Buehne } from "./Buehne";
import { EtappenKarte } from "./EtappenKarte";
import { EtappenWechsel } from "./EtappenWechsel";
import { ForschungKarte } from "./ForschungKarte";
import { FrageKarte } from "./FrageKarte";
import { FunkKarte } from "./FunkKarte";
import { LuftKurven } from "./Kurve";
import { Logbuch } from "./Logbuch";
import { RaumKarte, type Ansicht } from "./RaumKarte";
import { SeeKarte } from "./SeeKarte";
import { neueKarte, SeeStart } from "./SeeStart";
import { TEMPI, useSpiel } from "./useSpiel";
import { useVorausschau } from "./useVorausschau";
import { VersuchKarte } from "./VersuchKarte";
import { Vorraete } from "./Vorraete";
import { Werkstatt } from "./Werkstatt";

/** Ein angefangener oder beendeter Auftrag. */
interface Akte {
  lauf: Lauf; vorhersage: string | null; erklaert: boolean; fertig?: boolean;
  /** Nur in der Station: wie viele Etappen schon vorgestellt wurden, welche erklärt sind und was vermutet wurde. */
  gesehen?: number; erklaerte?: string[]; vermutet?: Record<string, string>;
  /** Nur in der Offenen See: Wer zurückspult, kennt die Zukunft; der Lauf zählt dann nicht mehr für Rekord und Sterne. */
  gespult?: boolean;
  /** Zählt mit jedem »noch einmal« */
  partie?: number;
}
interface Stand {
  /** Der gerade geöffnete Auftrag; null zeigt die Übersicht. */
  offen: string | null;
  akten: Record<string, Akte>;
  versuche: string[];
  sterne: Record<string, boolean[]>;
  /** Offene See: die meisten Tage je Seegang */
  rekorde: Record<string, number>;
}
const START: Stand = { offen: null, akten: {}, versuche: [], sterne: {}, rekorde: {} };
const objekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
/** Der Stand kommt aus dem Browser: nur übernehmen, was passt. */
function pruefe(s: Stand | null): Stand {
  const akten = objekt(s?.akten) ? Object.entries(s.akten).filter(([id, a]) => objekt(a) && istLauf(a.lauf) && a.lauf.auftrag === id) : [];
  return {
    offen: AUFTRAEGE.some(a => a.id === s?.offen) ? s!.offen : null,
    akten: Object.fromEntries(akten) as Stand["akten"],
    versuche: Array.isArray(s?.versuche) ? s.versuche.filter(v => v in VERSUCHE) : [],
    sterne: objekt(s?.sterne) ? Object.fromEntries(Object.entries(s.sterne).filter(([, x]) => Array.isArray(x))) as Stand["sterne"] : {},
    rekorde: objekt(s?.rekorde) ? Object.fromEntries(Object.entries(s.rekorde).filter(([k, x]) => k in SEEGANG && Number.isFinite(x))) as Stand["rekorde"] : {},
  };
}

const ANSICHTEN: [Ansicht, string][] = [["bild", "Bild"], ["werte", "Werte"], ["rechenweg", "Rechenweg"]];
const TEMPO_NAME: Record<number, string> = { 0: "Pause", 1: "Normal", 3: "Schnell", 10: "Sehr schnell" };
const TEMPO_ZEICHEN: Record<number, string> = { 0: "⏸", 1: "▶", 3: "▶▶", 10: "▶▶▶" };

type Aendern = (x: Partial<Stand> | ((s: Stand) => Partial<Stand>)) => void;
type Melden = ReturnType<typeof useStandMelden>["melden"];

export default function Tiefblau({ action, vorgabe }: { action?: ReactNode; vorgabe?: { auftrag?: string; ansicht?: string } }) {
  const [roh, setRoh, bereit] = useModulSpeicher<Stand>("tiefblau", START);
  const stand = pruefe(roh);
  const fester = AUFTRAEGE.find(a => a.id === vorgabe?.auftrag);
  const auftrag = fester ?? AUFTRAEGE.find(a => a.id === stand.offen);
  const { melden } = useStandMelden("tiefblau", auftrag?.titel);
  const aendern: Aendern = useCallback(x => setRoh(alt => { const s = pruefe(alt); return { ...s, ...(typeof x === "function" ? x(s) : x) }; }), [setRoh]);
  const ansicht = ANSICHTEN.find(([id]) => id === vorgabe?.ansicht)?.[0];
  const akte = auftrag && stand.akten[auftrag.id];
  const uebersicht = fester ? undefined : () => aendern({ offen: null });

  // Ein neuer Bildschirm beginnt oben, nicht dort, wo man auf den Knopf gedrückt hat.
  const schirm = `${auftrag?.id}-${!!akte}-${akte?.partie}`;
  // In TT scrollt nicht das Dokument, sondern der Rahmen (Seite, Mitmachen per Code, TaskCrawler-Station).
  const wurzel = useRef<HTMLDivElement>(null);
  useEffect(() => { const r = wurzel.current?.closest(".app-scroll") ?? document.scrollingElement; if (r) r.scrollTop = 0; }, [schirm]);

  // relative: Sonst hängen die sr-only-Texte am Dokument und machen es länger als den App-Rahmen.
  return (
    <div ref={wurzel} className="page relative">
      <SimKopf titel="🌊 Tiefblau" action={action}>Eine Schule unter dem Meer. Alles hängt zusammen, und nichts verschwindet.</SimKopf>
      {!bereit ? null : !auftrag ? (
        <Auswahl sterne={stand.sterne} rekorde={stand.rekorde} laeuft={id => !!stand.akten[id] && !stand.akten[id].fertig} onWahl={a => aendern({ offen: a.id })} />
      ) : !akte && auftrag.see ? (
        <SeeStart auftrag={auftrag} rekorde={stand.rekorde} onUebersicht={uebersicht} onStart={(saat, stufe) =>
          aendern(s => ({ akten: { ...s.akten, [auftrag.id]: { lauf: { auftrag: auftrag.id, befehle: [], t: 0, saat, stufe }, vorhersage: null, erklaert: false } } }))} />
      ) : !akte && auftrag.frei ? (
        <EtappenWechsel z={auftrag.start()} nr={0} lage={auftrag.lage} erklaert={false} onErklaert={() => {}} onUebersicht={uebersicht} onWeiter={id => {
          const e = etappen()[0];
          if (id) melden.erkundet(`Vermutung zu »${e.titel}«: ${e.vorhersage.wahl.find(w => w.id === id)!.text}`, "vorhersage");
          aendern(s => ({ akten: { ...s.akten, [auftrag.id]: { lauf: { auftrag: auftrag.id, befehle: [], t: 0 }, vorhersage: null, erklaert: false, gesehen: 1, erklaerte: [], vermutet: id ? { [e.id]: id } : {} } } }));
        }} />
      ) : !akte ? (
        <Einstieg key={auftrag.id} auftrag={auftrag} onUebersicht={uebersicht} onStart={id => {
          if (id) melden.erkundet(`Vorhersage zu »${auftrag.titel}«: ${auftrag.vorhersage.wahl.find(w => w.id === id)!.text}`, "vorhersage");
          aendern(s => ({ akten: { ...s.akten, [auftrag.id]: { lauf: { auftrag: auftrag.id, befehle: [], t: 0 }, vorhersage: id, erklaert: false } } }));
        }} />
      ) : (
        <Geladen key={`${auftrag.id}-${akte.partie ?? 0}`} auftrag={auftrag} akte={akte} versuche={stand.versuche} rekorde={stand.rekorde} aendern={aendern} melden={melden} fest={ansicht} onUebersicht={uebersicht} />
      )}
    </div>
  );
}

function Einstieg({ auftrag, onStart, onUebersicht }: { auftrag: Auftrag; onStart: (vorhersage: string | null) => void; onUebersicht?: () => void }) {
  const [wahl, setWahl] = useState<string | null>(null);
  return (
    <section className="card p-0 overflow-hidden max-w-3xl">
      <img src={bild(`auftrag-${auftrag.id}`)} alt="" className="w-full h-44 sm:h-60 object-cover" />
      <div className="p-4 sm:p-6 flex flex-col gap-5">
        <h2 className="text-xl font-black">Auftrag {auftrag.nr}: {auftrag.titel}</h2>
        <div className="flex flex-col gap-2">{auftrag.lage.map(s => <p key={s}>{s}</p>)}<p className="font-bold">🎯 {auftrag.ziel}</p></div>
        <FrageKarte frage={auftrag.vorhersage} gewaehlt={wahl} onWahl={setWahl} />
        <p className="text-sm text-muted">Eine falsche Vorhersage kostet nichts. Am Ende vergleichst du sie mit dem, was geschah.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={!wahl} onClick={() => onStart(wahl)}>Station übernehmen</button>
          {onUebersicht && <button type="button" className="btn-secondary" onClick={onUebersicht}>Zur Übersicht</button>}
        </div>
      </div>
    </section>
  );
}

interface StationProps { auftrag: Auftrag; akte: Akte; versuche: string[]; rekorde: Record<string, number>; fest?: Ansicht; aendern: Aendern; melden: Melden; onUebersicht?: () => void }
/** So viele Takte rechnet der Browser, ohne dass man es merkt. */
const AM_STUECK = 12 * TAG / TAKT;

/** Rechnet den gespeicherten Lauf nach, lange Läufe in Häppchen mit Balken. */
function Geladen(props: StationProps) {
  const [runde, setRunde] = useState({ nr: 0, lauf: props.akte.lauf });
  return <Nachrechnen key={runde.nr} {...props} lauf={runde.lauf} onLang={lauf => setRunde(r => ({ nr: r.nr + 1, lauf }))} />;
}
function Nachrechnen({ lauf, onLang, ...props }: StationProps & { lauf: Lauf; onLang: (l: Lauf) => void }) {
  const [r] = useState(() => nachrechner(lauf));
  const [stand, setStand] = useState(() => (r.rechne(AM_STUECK) ? 1 : r.z.t / lauf.t));
  useEffect(() => {
    if (stand >= 1) return;
    const id = window.setTimeout(() => setStand(r.rechne(300) ? 1 : Math.min(0.99, r.z.t / lauf.t)));
    return () => window.clearTimeout(id);
  }, [stand, r, lauf]);
  if (stand >= 1) return <Station {...props} lauf={lauf} z0={r.z} onLang={onLang} />;
  return (
    <div className="card p-4 flex flex-col gap-2 max-w-md">
      <p className="font-bold">Die Station wird geladen …</p>
      <span className="block h-2 rounded-full bg-page overflow-hidden" role="progressbar" aria-label="Laden" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(stand * 100)}><span className="block h-full bg-accent" style={{ width: `${stand * 100}%` }} /></span>
    </div>
  );
}

function Station({ auftrag, akte, versuche, rekorde, aendern, melden, fest, onUebersicht, lauf: geladen, z0, onLang }: StationProps & { lauf: Lauf; z0: Zustand; onLang: (l: Lauf) => void }) {
  const merke = (x: Partial<Akte>) => aendern(s => (s.akten[auftrag.id] ? { akten: { ...s.akten, [auftrag.id]: { ...s.akten[auftrag.id], ...x } } } : {}));
  const { z, tempo, halt, aenderungen, tu, stelle, spule, lauf: laufJetzt } = useSpiel(geladen, z0, lauf => merke({ lauf }));
  const schau = useVorausschau(z, aenderungen);
  const [raum, setRaum] = useState(z.raeume[0].id);
  const [ansicht, setAnsicht] = useState<Ansicht>(fest ?? "werte");
  const [versuch, setVersuch] = useState<string | null>(null);
  const [platz, setPlatz] = useState<{ spalte: number; zeile: number } | null>(null);
  const u = uhr(z.t);
  // Untereinander (Handy) liegt die Karte weit unter der Bühne: beim Antippen dorthin springen.
  const karte = useRef<HTMLDivElement>(null);
  const zeige = () => { if (window.matchMedia?.("(max-width: 1023px)").matches) requestAnimationFrame(() => karte.current?.scrollIntoView({ block: "start" })); };

  // Sterne zählen über alle Läufe: Einmal erreicht bleibt erreicht.
  const erklaerte = akte.erklaerte ?? [], gesehen = akte.gesehen ?? 1;
  // In der Station hat jede geschaffte Etappe zwei: ohne Hilfe geschafft, richtig erklärt.
  const gespult = !!akte.gespult, tage = Math.floor(z.t / TAG), stufe = z.see?.stufe;
  const erreicht = z.see ? (gespult || tage < MARKEN[0] ? "" : sterne(auftrag, z, false).map(Number).join("")) : z.bau ? etappen().slice(0, z.bau.etappe).flatMap((e, i) => [!z.bau!.hilfen.includes(i), erklaerte.includes(e.id)]).map(Number).join("")
    : z.ende ? sterne(auftrag, z, akte.erklaert).map(Number).join("") : "";
  useEffect(() => {
    if (!erreicht) return;
    aendern(s => { const alt = s.sterne[auftrag.id] ?? []; return { sterne: { ...s.sterne, [auftrag.id]: Array.from({ length: Math.max(erreicht.length, alt.length) }, (_, i) => erreicht[i] === "1" || !!alt[i]) } }; });
  }, [erreicht, auftrag.id, aendern]);
  useEffect(() => {
    if (stufe && !gespult && tage > 0) aendern(s => (tage > (s.rekorde[stufe] ?? 0) ? { rekorde: { ...s.rekorde, [stufe]: tage } } : {}));
  }, [stufe, gespult, tage, aendern]);
  const fertig = !!z.ende;
  useEffect(() => aendern(s => {
    const a = s.akten[auftrag.id];
    return a && !!a.fertig !== fertig ? { akten: { ...s.akten, [auftrag.id]: { ...a, fertig } } } : {};
  }), [fertig, auftrag.id, aendern]);
  // Nur melden, was in dieser Sitzung zu Ende ging, nicht den geladenen Bericht.
  const [gemeldet, setGemeldet] = useState(!!z.ende);
  useEffect(() => {
    if (!z.ende) { if (gemeldet) setGemeldet(false); return; }
    if (gemeldet) return;
    setGemeldet(true);
    if (z.see) { melden.geloest(auftrag.id, z.t >= MARKEN[0] * TAG, `${SEEGANG[z.see.stufe].name}, Seekarte ${z.see.saat}: ${Math.floor(z.t / TAG)} Tage`); return; }
    melden.geloest(auftrag.id, z.ende === "geschafft", `${auftrag.titel}: ${z.ende === "geschafft" ? "geschafft" : "Rettungskapsel"} an Tag ${uhr(z.t).tag}`);
  }, [z.ende, z.t, gemeldet, melden, auftrag]);

  const spulen = (t: number) => { setVersuch(null); setPlatz(null); setRaum(z.raeume[0].id);
    if (z.see) merke({ gespult: true });
    if (t / TAKT <= AM_STUECK) { spule(t); return; }
    const l = zurueck(laufJetzt.current, t);
    merke({ lauf: l });
    onLang(l);
  };
  if (z.ende) {
    const naechster = AUFTRAEGE.find(a => a.nr === auftrag.nr + 1 && !a.see) ?? null;
    return (
      <Bericht gespult={gespult} rekord={stufe ? rekorde[stufe] ?? 0 : 0} z={z} auftrag={auftrag} naechster={naechster} vorhersage={akte.vorhersage} erklaert={akte.erklaert} onSpulen={spulen}
        onUebersicht={onUebersicht} onNaechster={onUebersicht && naechster ? () => aendern({ offen: naechster.id }) : undefined}
        onNochmal={z.see ? andere => aendern(s => ({ akten: { ...s.akten, [auftrag.id]: { lauf: { auftrag: auftrag.id, befehle: [], t: 0, saat: andere ? neueKarte() : z.see!.saat, stufe }, vorhersage: null, erklaert: false, partie: (akte.partie ?? 0) + 1 } } })) : undefined}
        onNeu={() => aendern(s => ({ akten: Object.fromEntries(Object.entries(s.akten).filter(([id]) => id !== auftrag.id)) }))}
        onErklaert={id => {
          const ok = id === auftrag.erklaerung.richtig;
          melden.geloest(`${auftrag.id}-erklaert`, ok, auftrag.erklaerung.wahl.find(w => w.id === id)!.text);
          if (ok) merke({ erklaert: true });
        }} />
    );
  }

  if (z.bau && !z.see && gesehen <= z.bau.etappe) {
    const alt = etappen()[gesehen - 1], neu = etappen()[gesehen];
    return (
      <EtappenWechsel key={gesehen} z={z} nr={gesehen} lage={auftrag.lage} erklaert={erklaerte.includes(alt.id)} vorhersage={akte.vermutet?.[alt.id]} onUebersicht={onUebersicht}
        onErklaert={id => {
          const ok = id === alt.erklaerung.richtig;
          melden.geloest(`etappe-${alt.id}-erklaert`, ok, alt.erklaerung.wahl.find(w => w.id === id)!.text);
          if (ok) merke({ erklaerte: [...new Set([...erklaerte, alt.id])] });
        }}
        onWeiter={id => {
          melden.geloest(`etappe-${alt.id}`, true, `${alt.titel}: geschafft an Tag ${uhr(z.t).tag}`);
          if (!neu) melden.geloest(auftrag.id, true, `Alle Etappen geschafft an Tag ${uhr(z.t).tag}`);
          if (id) melden.erkundet(`Vermutung zu »${neu.titel}«: ${neu.vorhersage.wahl.find(w => w.id === id)!.text}`, "vorhersage");
          stelle(0);
          merke({ gesehen: gesehen + 1, ...(id ? { vermutet: { ...akte.vermutet, [neu.id]: id } } : {}) });
        }} />
    );
  }

  const oeffne = (id: string) => { stelle(0); setPlatz(null); setVersuch(id); zeige(); };
  const reihe = ansicht === "bild" ? null : messreihe(z, raum);
  return (
    <>
      <div className="card p-3 sticky top-2 z-20 flex items-center gap-x-5 gap-y-2 flex-wrap">
          <p className="font-black tabular-nums whitespace-nowrap" aria-label={`Tag ${u.tag}${z.bau ? "" : ` von ${auftrag.tage}`}, ${u.zeit} Uhr`}>Tag {u.tag}{!z.bau && <span className="text-muted font-normal"> von {auftrag.tage}</span>} · {u.zeit}</p>
          <div className="flex gap-1" role="group" aria-label="Geschwindigkeit">
            {TEMPI.map(t => <button key={t} type="button" onClick={() => stelle(t)} aria-pressed={tempo === t} aria-label={TEMPO_NAME[t]} title={TEMPO_NAME[t]} className={`chip ${tempo === t ? "chip-on" : ""}`}>{TEMPO_ZEICHEN[t]}</button>)}
          </div>
      </div>
      <div className="card p-3 flex flex-col gap-3">
        <div className="flex items-center gap-x-5 gap-y-3 flex-wrap">
          <p className="text-sm">🔋 {zahl(z.strom.akku / z.strom.akkuMax * 100, 0)} % <span className="text-muted">({zahl(z.strom.last, 0)} von {zahl(versorgungJetzt(z), 0)} W)</span></p>
          {!fest && (
            <div className="flex gap-1 ml-auto" role="group" aria-label="Ansicht">
              {ANSICHTEN.map(([id, name]) => <button key={id} type="button" onClick={() => setAnsicht(id)} aria-pressed={ansicht === id} className={`chip ${ansicht === id ? "chip-on" : ""}`}>{name}</button>)}
            </div>
          )}
        </div>
        <div className="flex items-center gap-x-5 gap-y-2 flex-wrap">
          <Vorraete z={z} />
          {!z.bau && <p className="text-sm text-muted ml-auto">🎯 {auftrag.ziel}</p>}
        </div>
      </div>

      {halt && (
        <div role="status" className="card p-3 flex items-center gap-3 flex-wrap border-line-active">
          <p className="font-bold">⏸ {halt.text}</p>
          <button type="button" className="btn-primary ml-auto" onClick={() => stelle(1)}>Weiter</button>
        </div>
      )}
      {!halt && tempo === 0 && z.t === (z.bau ? TAG / 2 : 0) && !versuch && <p className="text-sm">Die Zeit steht. Sieh dich um, tippe Räume an, und drück ▶, wenn du bereit bist.</p>}
      {z.see && <FunkKarte z={z} tu={tu} />}
      <Tipp text={hinweis(z, versuche)} />
      {z.see ? <SeeKarte z={z} schau={schau} rekord={rekorde[z.see.stufe] ?? 0} gespult={gespult} /> : z.bau && <EtappenKarte z={z} schau={schau} />}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] items-start">
        <div className="flex flex-col gap-4 min-w-0">
          <Buehne z={z} gewaehlt={raum} onRaum={id => { setRaum(id); setVersuch(null); setPlatz(null); zeige(); }} mitWerten={ansicht !== "bild"}
            onPlatz={darfAnbauen(z) ? p => { setVersuch(null); setPlatz(p); zeige(); } : undefined} />
          {z.bau && <Werkstatt z={z} schau={schau} tu={tu} />}
          {z.bau && z.geraete.some(g => g.art === "steuerrechner") && <AutomatikKarte z={z} tu={tu} />}
          {forschungOffen(z) && (
            <div className={`grid gap-4 items-start ${z.see ? "md:grid-cols-2" : ""}`}>
              {z.see && <BootKarte z={z} tu={tu} />}
              <ForschungKarte z={z} tu={tu} onAntwort={(id, ok, text) => melden.geloest(`forschung-${id}`, ok, `${THEMEN[id].name}: ${text}`)} />
            </div>
          )}
          {reihe && (
            <section className="card p-4 flex flex-col gap-3" aria-label="Messwerte">
              <h2 className="font-bold">📟 Luft im Raum »{z.raeume.find(r => r.id === raum)!.name}«</h2>
              <LuftKurven daten={reihe.filter(m => !z.bau || m.t >= Math.max(0, Math.ceil(z.t / TAG) - 10) * TAG)} tage={z.bau ? Math.max(6, Math.ceil(z.t / TAG)) : auftrag.tage} ab={z.bau ? Math.max(0, Math.ceil(z.t / TAG) - 10) : 0} />
            </section>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {versucheIn(z).map(v => (
              <button key={v} type="button" className="btn-secondary" onClick={() => oeffne(v)}>🧪 Versuch: {VERSUCHE[v].titel}{versuche.includes(v) ? " ✓" : ""}</button>
            ))}
            {onUebersicht && <button type="button" className="btn-secondary ml-auto" onClick={() => { stelle(0); onUebersicht(); }}>Zur Übersicht</button>}
          </div>
          {z.bau && z.ereignisse.length > 0 && (
            <details className="card p-4"><summary className="font-bold cursor-pointer">📖 Logbuch: zurückschauen und zurückspulen</summary><div className="mt-3"><Logbuch ereignisse={z.ereignisse} onSpulen={spulen} neuestes /></div></details>
          )}
        </div>
        <div ref={karte} className="scroll-mt-28 min-w-0">{platz ? (
          <AnbauKarte onZu={() => setPlatz(null)} onWahl={raumart => { if (!tu({ art: "anbauen", raumart, ...platz })) setPlatz(null); }} />
        ) : versuch ? (
          <VersuchKarte key={versuch} versuch={VERSUCHE[versuch]} fertig={versuche.includes(versuch)} onZu={() => setVersuch(null)}
            onFertig={vermutet => {
              if (vermutet) melden.erkundet(`Versuch »${VERSUCHE[versuch].titel}«, Vermutung: ${VERSUCHE[versuch].vorher.wahl.find(w => w.id === vermutet)!.text}`, "versuch");
              aendern(s => ({ versuche: [...new Set([...s.versuche, versuch])] }));
            }} />
        ) : (
          <RaumKarte key={raum} z={z} raum={raum} ansicht={ansicht} versuche={versuche} tu={tu} onVersuch={oeffne} />
        )}</div>
      </div>
    </>
  );
}
