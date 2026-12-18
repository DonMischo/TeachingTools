"use client";
/**
 * Geschichte der Medien — von der Höhlenwand bis zum Chatbot.
 * Leitfrage überall: Wie kommt eine Information weiter, schneller,
 * haltbarer oder zu mehr Menschen?
 *
 * Kennenlernen: Zeitreise (Stationen nacheinander freischalten), Vergleich, Flop-Museum, Galerie
 * Anwenden:     Eilbote (welches Medium passt?), Wer war zuerst? (sortieren),
 *               Wer sendet, wer zahlt? (Medienarten: rezeptiv/interaktiv, Geld)
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, type MausZugang } from "@/lib/api";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { MEDIEN } from "@/lib/medien/medien";
import { GALERIE, BEREICHE, nachweisFuer } from "@/lib/medien/galerie";
import { leer, lies, mitErprobt, sauber, schreibe, vereinige, type Aenderung, type Fortschritt } from "@/lib/medien/fortschritt";
import { ErprobtKontext, type ErprobtId } from "@/lib/medien/erprobt";
import { ERFOLGE, erreichte } from "@/lib/medien/erfolge";
import Erfolge from "./Erfolge";
import FotoGalerie from "@/components/galerie/FotoGalerie";
import Zeitreise from "./Zeitreise";
import Vergleich from "./Vergleich";
import FlopMuseum from "./FlopMuseum";
import Eilbote from "./Eilbote";
import WerWarZuerst from "./WerWarZuerst";
import WerSendet from "./WerSendet";
import Posteingang from "./Posteingang";
import { MedienLiveKontext, useMedienLive, type LiveZugang } from "@/lib/medien/live";
import { useAuth } from "@/contexts/AuthContext";
import { SimKopf } from "@/components/SimKopf";
import { useSimStand, mitLog } from "@/hooks/useSimStand";
import { leererMedienStand, medienTexte, mitFortschritt } from "@/lib/medien/sitzung";
import { kontoSchluessel } from "@/lib/person";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

/** Lehrkraft: alles freischalten gilt nur für diese Browser-Sitzung (Tab), gespeichert wird nichts */
const ALLES_FREI = "hp_medien_alles_frei";

export const REITER = [
  { id: "zeitreise", ebene: "kennen", icon: "🕰️", label: "Zeitreise" },
  { id: "vergleich", ebene: "kennen", icon: "📈", label: "Vergleich" },
  { id: "flops", ebene: "kennen", icon: "🪦", label: "Flop-Museum" },
  { id: "galerie", ebene: "kennen", icon: "📷", label: "Galerie" },
  { id: "eilbote", ebene: "anwenden", icon: "🏃", label: "Eilbote" },
  { id: "sortieren", ebene: "anwenden", icon: "🧩", label: "Wer war zuerst?" },
  { id: "sender", ebene: "anwenden", icon: "📡", label: "Wer sendet, wer zahlt?" },
  { id: "erfolge", ebene: "anwenden", icon: "🏆", label: "Erfolge" },
] as const;

/** Für die Übersicht /erfolge: Stand je Identität spiegeln (nur gelesen, nie zurückgeladen) */
const SPIEGEL = "hp_medien_spiegel:";
type Reiter = (typeof REITER)[number]["id"];

const chip = (an: boolean) =>
  `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;

/**
 * `speicher`: wo der Fortschritt liegt — wie beim TaskCrawler am Server:
 * "konto" für Angemeldete, der Gast-Zugang (Code + Token) für Gäste. Ohne
 * (Offline-Datei, TaskCrawler-Station) bleibt er in diesem Browser.
 *
 * `vorgabe` (TaskCrawler-Station, Link ?station=): { reiter?: "zeitreise" | "vergleich" | "flops" | "galerie" | "eilbote" | "sortieren" | "sender",
 *   station?: Id einer Station — die Zeitreise öffnet dort, auch wenn sie noch gesperrt wäre }
 */
export default function Medien({ action, vorgabe, speicher, live, sitzungFrei }: {
  action?: ReactNode; vorgabe?: Vorgabe; speicher?: "konto" | MausZugang; live?: LiveZugang;
  /** Die Lehrkraft hat in der Sitzung »Alle Stationen freischalten« gesetzt — gilt für alle, die beigetreten sind */
  sitzungFrei?: boolean;
}) {
  // Live-Raum der Sitzung: Nachrichten an andere, gemeinsame Höhlenwand (nur mit Code)
  const raum = useMedienLive(live ?? null);
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  const [allesFrei, setAllesFrei] = useState(false);
  useEffect(() => { try { setAllesFrei(sessionStorage.getItem(ALLES_FREI) === "1"); } catch { /* egal */ } }, []);
  const offen = (lehrkraft && allesFrei) || !!sitzungFrei;
  const umschalten = () => {
    const neu = !allesFrei;
    setAllesFrei(neu);
    try { if (neu) sessionStorage.setItem(ALLES_FREI, "1"); else sessionStorage.removeItem(ALLES_FREI); } catch { /* egal */ }
  };
  // Nur zum Zeigen: Stationen, Fotos und Flops offen — der echte Fortschritt bleibt unberührt
  const sichtbar = offen ? MEDIEN.map(m => m.id) : null;
  const fest = wahl(vorgabe, "reiter", REITER.map(r => r.id));
  const station = wahl(vorgabe, "station", MEDIEN.map(m => m.id));
  const [reiter, setReiter] = useState<Reiter>(fest ?? "zeitreise");
  useLexiOrt(reiter); // Lexis Rundgänge (src/module/medien/lexi.json)
  const [f, setF] = useState<Fortschritt>(leer);
  const aktuell = useRef(f);
  const [status, setStatus] = useState<"laedt" | "ok" | "fehler">("laedt");
  const zugang = typeof speicher === "object" ? speicher : undefined;
  const schluessel = speicher === undefined ? "browser" : zugang ? `${zugang.code}:${zugang.token ?? ""}` : "konto";

  // Lernende melden Stationen, Demos und Rekorde an die Sitzung (Lehrkräfte haben keinen Zugang).
  const { aendern: melde } = useSimStand("medien", leererMedienStand, REITER.find(r => r.id === reiter)?.label);
  useEffect(() => { melde(s => mitFortschritt(s, f)); }, [melde, f]);

  const [neuerErfolg, setNeuerErfolg] = useState<(typeof ERFOLGE)[number] | null>(null);
  const zeige = (neu: Fortschritt) => {
    aktuell.current = neu; setF(neu);
    if (speicher !== undefined) { try { localStorage.setItem(kontoSchluessel(SPIEGEL + schluessel), JSON.stringify(neu)); } catch { /* egal */ } }
  };
  // Laden: nur lesen. Geschrieben wird in aendere()/zuruecksetzen() — kein Speicher-Effekt.
  useEffect(() => {
    if (speicher === undefined) { zeige(lies()); setStatus("ok"); return; }
    let aus = false;
    setStatus("laedt");
    api.medien.stand(zugang)
      .then(s => { if (!aus) { zeige(vereinige(aktuell.current, sauber(s))); setStatus("ok"); } })
      .catch(() => { if (!aus) setStatus("fehler"); });
    return () => { aus = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel]);

  const sende = (body: Fortschritt & { zuruecksetzen?: boolean }) => {
    api.medien.speichern(body, zugang)
      // Der Server vereinigt; seine Antwort kommt zum Stand hier dazu (nichts geht verloren, falls schon weitergeklickt wurde)
      .then(s => { zeige(body.zuruecksetzen ? sauber(s) : vereinige(aktuell.current, sauber(s))); setStatus("ok"); })
      .catch(() => setStatus("fehler"));
  };
  const aendere = (aenderung: Aenderung) => {
    const vorher = erreichte(aktuell.current);
    const aktuellVorher = aktuell.current;
    const neu = aenderung(aktuellVorher);
    if (neu === aktuell.current) return;
    // Neu erreichter Erfolg? Kurz einblenden.
    const frisch = ERFOLGE.find(e => !vorher.has(e.id) && e.wert(neu) >= e.ziel);
    if (frisch) { setNeuerErfolg(frisch); window.setTimeout(() => setNeuerErfolg(x => (x?.id === frisch.id ? null : x)), 5000); }
    zeige(neu);
    const texte = medienTexte(aktuellVorher, neu);
    if (texte.length) melde(s => texte.reduce((x, t) => mitLog(x, t, true), s));
    if (speicher === undefined) schreibe(neu); else sende(neu);
  };
  const zuruecksetzen = () => {
    zeige(leer());
    if (speicher === undefined) schreibe(leer()); else sende({ ...leer(), zuruecksetzen: true });
  };

  const frei = GALERIE.filter(b => f.geschafft.includes(b.medium)).length;
  return (
    <MedienLiveKontext.Provider value={live ? raum : null}>
    <ErprobtKontext.Provider value={(id: ErprobtId) => aendere(mitErprobt(id))}>
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-seite mx-auto w-full" data-sim="medien">
      <SimKopf titel="📜 Geschichte der Medien" action={action}>
        Wie kommt eine Nachricht von A nach B — weiter, schneller, haltbarer, zu mehr Menschen? 40 000 Jahre in {MEDIEN.length} Stationen,
        mit Flops, Kuriosem und Fotos zum Freischalten.
      </SimKopf>
      <div className="flex flex-wrap items-center gap-3">
        {!fest && <div className="inline-flex flex-wrap rounded-xl border border-line p-1 bg-surface gap-1">
          <span className="self-center px-2 text-xs font-bold text-muted uppercase">Kennenlernen</span>
          {REITER.filter(r => r.ebene === "kennen").map(r => <button key={r.id} onClick={() => setReiter(r.id)} className={chip(reiter === r.id)}>{r.icon} {r.label}</button>)}
          <span className="self-center px-2 text-xs font-bold text-muted uppercase border-l border-line ml-1">Anwenden</span>
          {REITER.filter(r => r.ebene === "anwenden").map(r => <button key={r.id} onClick={() => setReiter(r.id)} className={chip(reiter === r.id)}>{r.icon} {r.label}</button>)}
        </div>}
        <div className="ml-auto flex gap-2 text-sm">
          {live && <Posteingang />}
          {sitzungFrei && <span className="chip chip-on" title="Die Lehrkraft hat in dieser Sitzung alle Stationen freigeschaltet">🔓 Alles frei (Sitzung)</span>}
          {lehrkraft && !sitzungFrei && (
            <button className={`chip ${offen ? "chip-on" : ""}`} onClick={umschalten}
              title="Nur für Lehrkräfte: alle Stationen, Fotos und Flops öffnen — bis dieser Tab geschlossen wird. Der Fortschritt bleibt unverändert.">
              {offen ? "🔓 Alles frei (Lehrkraft)" : "🔒 Alles freischalten"}
            </button>
          )}
          <span className="chip" title="Geschaffte Stationen">🏁 {f.geschafft.length} / {MEDIEN.length}</span>
          <span className="chip" title="Freigeschaltete Fotos">📷 {frei} / {GALERIE.length}</span>
          <button className="chip" title="Erfolge" onClick={() => setReiter("erfolge")}>🏆 {erreichte(f).size} / {ERFOLGE.length}</button>
          <span className={`chip ${status === "fehler" ? "text-bad" : ""}`} title="Wo dein Fortschritt gespeichert ist">
            {speicher === undefined ? "💾 nur in diesem Browser" : status === "fehler" ? "⚠️ nicht gespeichert" : status === "laedt" ? "☁️ lädt …" : zugang?.token ? "☁️ gespeichert (Gast)" : "☁️ am Konto gespeichert"}
          </span>
        </div>
      </div>

      {reiter === "zeitreise" && <Zeitreise fortschritt={f} aendere={aendere} zuruecksetzen={zuruecksetzen} start={station} allesOffen={offen} />}
      {reiter === "vergleich" && <Vergleich />}
      {reiter === "flops" && <FlopMuseum geschafft={sichtbar ?? f.geschafft} />}
      {reiter === "galerie" && (
        <FotoGalerie bilder={GALERIE} bereiche={BEREICHE} nachweisFuer={nachweisFuer}
          gesperrt={b => {
            const m = MEDIEN.find(x => x.id === (b as (typeof GALERIE)[number]).medium);
            return m && !offen && !f.geschafft.includes(m.id) ? `Schaff die Station ${m.icon} ${m.name} in der Zeitreise.` : null;
          }}
          einleitung={<>Echte Fotos der Medien aus {MEDIEN.length} Stationen. Jedes Foto wird freigeschaltet, sobald du die passende Station der Zeitreise geschafft hast. Bisher: <b>{frei} von {GALERIE.length}</b>.</>} />
      )}
      {reiter === "eilbote" && <Eilbote rekord={f.eilbote} aendere={aendere} />}
      {reiter === "sortieren" && <WerWarZuerst rekord={f.sortieren} aendere={aendere} />}
      {reiter === "sender" && <WerSendet />}
      {reiter === "erfolge" && <Erfolge f={f} />}
      {neuerErfolg && (
        <button onClick={() => { setReiter("erfolge"); setNeuerErfolg(null); }} className="fixed bottom-4 left-4 z-50 card p-3 shadow-xl text-sm text-left max-w-xs border-2 border-accent">
          🏆 <b>Erfolg:</b> {neuerErfolg.icon} {neuerErfolg.name}
          <div className="text-xs text-muted">{neuerErfolg.text}</div>
        </button>
      )}
    </div>
    </ErprobtKontext.Provider>
    </MedienLiveKontext.Provider>
  );
}
