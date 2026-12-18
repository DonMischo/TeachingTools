"use client";
/**
 * Die Begleiterin unten rechts in Werkzeugen. Sie sagt Tipps der Sims in einer
 * Sprechblase (components/begleiterin/Tipp.tsx). Ein Klick auf sie öffnet ihr
 * Menü: Rundgänge durchs Blatt (src/module/<slug>/lexi.json, Rundgang.tsx), Kurzhilfe
 * zum Werkzeug (lib/featureHelp.ts), den Wiki-Eintrag zum Feature in einer Schublade
 * und den Weg ins Wiki. An/aus in der Seitenleiste, ihr
 * Aussehen (Pixel oder gezeichnet, LexiFigur.tsx) unten in ihrem Menü.
 *
 * Was sie gerade spielt (Bilder: scripts/begleiterin/zeichne.py), in dieser Reihenfolge:
 * 1. eine Aktion: Tipp oder Hilfe-Frage → »Hi! Listen!« (hüpft, Ausrufezeichen, winkt),
 *    Info (Begrüßung) → winkt, Klick auf sie → blättert (viele schnelle Klicks →
 *    schwindelig), »Was kann ich hier machen?« → erklärt, Wiki → blättert,
 *    aus dem Schlaf geweckt → wacht auf, `zeige(aktion)` aus dem Kontext;
 * 2. danach redet sie, solange die Nachricht braucht;
 * 3. sonst ihr Grundzustand: Menü offen → hört zu, Maus über ihr → schmunzelt,
 *    lange keine Eingabe → liest, noch länger → schläft; sonst Ruhe, die Augen
 *    folgen der Maus (ist sie ein paar Sekunden still, schaut sie sich einmal um).
 * Gezeichnet spielt sie dieselben Momente mit ihren Abläufen (ILLUSTRIERT_FUER).
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { hilfeZu } from "@/lib/featureHelp";
import {
  LESEN_AB, SCHLAFEN_AB, UMSCHAUEN_AB, SCHWINDEL_KLICKS, SCHWINDEL_MS, blickZu, redeDauer,
  type AnimationName, type Aussehen, type BegleitAktion, type Blick,
} from "@/lib/begleiterin";
import { useGemerkt } from "@/hooks/useGemerkt";
import { rundgaengeFuer } from "@/lib/lexi/rundgang";
import { Schublade } from "@/components/sitzung/Schublade";
import { WikiAnsicht } from "@/components/wiki/WikiAnsicht";
import { LexiFigur } from "./LexiFigur";
import { RundgangBlase } from "./Rundgang";
import { useRundgaenge } from "./useRundgaenge";

const GRUSS_KEY = "hp_begleiterin_gruss";
const MENUE_FRAGE = "Wobei kann ich helfen?";
const AUSSEHEN_WAHL: { wert: Aussehen; label: string }[] = [
  { wert: "pixel", label: "Pixel" },
  { wert: "illustriert", label: "Gezeichnet" },
];

function schonGegruesst(feature: string): boolean {
  try {
    const liste: string[] = JSON.parse(sessionStorage.getItem(GRUSS_KEY) ?? "[]");
    if (liste.includes(feature)) return true;
    sessionStorage.setItem(GRUSS_KEY, JSON.stringify([...liste, feature]));
  } catch { /* privat: dann eben jedes Mal */ }
  return false;
}

export function Begleiterin() {
  const { bereit, feature, nachricht, sage, verstumme, umschalten, aussehen, setAussehen, aufDerBuehne, wunsch, ort, hoereEreignisse } = useBegleiterin();
  const { auth } = useAuth();
  const [menue, setMenue] = useState<"zu" | "menue" | "hilfe">("zu");
  const [wiki, setWiki] = useState(false);
  /** Läuft gerade ein Rundgang (Kennung); er gehört zum Blatt, auf dem er gestartet wurde. */
  const [rundgangId, setRundgangId] = useState<string | null>(null);
  /** Bubble während eines Rundgangs links statt rechts, damit sie die Bedienelemente der Sim freigibt. */
  const [links, setLinks] = useGemerkt("hp_lexi_links", false);
  const [aktion, setAktion] = useState<{ id: number; name: BegleitAktion } | null>(null);
  /** Nach der laufenden Aktion so lange reden (ms); `redet`: der Mund geht gerade. */
  const [redeMs, setRedeMs] = useState(0);
  const [redet, setRedet] = useState(false);
  const [ruhe, setRuhe] = useState<"wach" | "lesen" | "schlafen">("wach");
  const [maus, setMaus] = useState(false);
  const [blick, setBlick] = useState<Blick | null>(null);
  const zaehler = useRef(0);
  const klicks = useRef<number[]>([]);
  const figur = useRef<HTMLButtonElement>(null);

  const spiele = (name: BegleitAktion) => setAktion({ id: ++zaehler.current, name });
  function aktionZuEnde() {
    setAktion(null);
    if (redeMs > 0) setRedet(true);
  }

  const hilfe = feature ? hilfeZu(feature) : undefined;
  const geladen = useRundgaenge(feature, bereit);
  const alleRundgaenge = geladen ?? [];
  const rundgaenge = rundgaengeFuer(alleRundgaenge, ort);
  const rundgang = rundgaenge.find(r => r.id === rundgangId) ?? null;
  const { data: seite } = useQuery({
    queryKey: ["wiki-feature", feature],
    queryFn: () => api.wiki.zumFeature(feature!),
    enabled: bereit && !!auth && !!feature,
    retry: false,
    staleTime: 5 * 60_000,
  });

  // Neue Nachricht: Tipps und Fragen kündigt sie mit »Hi! Listen!« an, Infos mit Winken; dann redet sie.
  useEffect(() => {
    if (!nachricht) { setRedet(false); setRedeMs(0); return; }
    setAktion({ id: ++zaehler.current, name: nachricht.art === "info" ? "hallo" : "hiListen" });
    setRedet(false);
    setRedeMs(redeDauer(nachricht.text));
  }, [nachricht]);

  // Reden, bis die Zeit um ist.
  useEffect(() => {
    if (!redet) return;
    const t = setTimeout(() => { setRedet(false); setRedeMs(0); }, redeMs);
    return () => clearTimeout(t);
  }, [redet, redeMs]);

  // Wünsche von außen (Sims, Tipp gelöst, Hilfe angenommen).
  useEffect(() => {
    if (wunsch) setAktion({ id: ++zaehler.current, name: wunsch.name });
  }, [wunsch]);

  // Lange keine Eingabe: liest, dann schläft sie. Eine Eingabe weckt sie (aus dem Schlaf mit Schreck).
  // Die Maus bewegt dabei ihre Augen mit.
  useEffect(() => {
    if (!bereit) return;
    let zuletzt = Date.now();
    let schlaeft = false;
    let umgeschaut = false;
    const eingabe = (e: Event) => {
      zuletzt = Date.now();
      umgeschaut = false;
      if (schlaeft) {
        schlaeft = false;
        setAktion({ id: ++zaehler.current, name: "aufwachen" });
      }
      setRuhe("wach");
      // Schaut sie sich gerade um, folgt sie wieder der Maus.
      setAktion(a => (a?.name === "umschauen" ? null : a));
      if (e instanceof MouseEvent && figur.current) {
        const r = figur.current.getBoundingClientRect();
        setBlick(blickZu(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height * 0.45)));
      }
    };
    const uhr = setInterval(() => {
      const still = Date.now() - zuletzt;
      if (still >= UMSCHAUEN_AB && !umgeschaut) {
        umgeschaut = true;
        setBlick(null);
        setAktion(a => a ?? { id: ++zaehler.current, name: "umschauen" });
      }
      const z = still >= SCHLAFEN_AB ? "schlafen" : still >= LESEN_AB ? "lesen" : "wach";
      schlaeft = z === "schlafen";
      setRuhe(z);
    }, 1000);
    const arten = ["pointermove", "pointerdown", "keydown", "wheel"] as const;
    arten.forEach(a => window.addEventListener(a, eingabe, { passive: true }));
    return () => {
      clearInterval(uhr);
      arten.forEach(a => window.removeEventListener(a, eingabe));
    };
  }, [bereit]);

  // Verstellt jemand zum ersten Mal einen Regler oder Schalter, staunt sie mit (einmal je Regler und Werkzeug).
  // Sagt sie gerade etwas (Tipp, Frage, Rundgang, Menü), bleibt sie dabei; die Regler zählen trotzdem als gesehen.
  const beschaeftigt = useRef(false);
  useEffect(() => { beschaeftigt.current = menue !== "zu" || !!rundgangId || (!!nachricht && nachricht.art !== "info"); });
  const verstellt = useRef(new Set<string>());
  useEffect(() => { verstellt.current.clear(); }, [feature]);
  useEffect(() => hoereEreignisse(name => {
    if (!name.startsWith("geaendert:") || verstellt.current.has(name)) return;
    verstellt.current.add(name);
    if (!beschaeftigt.current) setAktion({ id: ++zaehler.current, name: "staunen" });
  }), [hoereEreignisse]);

  // Infos verschwinden von selbst, Tipps bleiben, solange die Sim sie zeigt.
  useEffect(() => {
    if (nachricht?.art !== "info") return;
    const t = setTimeout(() => verstumme(nachricht.id), 7000);
    return () => clearTimeout(t);
  }, [nachricht, verstumme]);

  // Einmal je Tab und Werkzeug sagt sie, dass sie helfen kann.
  useEffect(() => {
    if (!bereit || !feature || geladen === null || (!seite && !hilfe && !geladen.length) || schonGegruesst(feature)) return;
    sage({
      text: geladen.length
        ? "Klick mich an, dann führe ich dich Schritt für Schritt durchs Blatt. Dazu gibt es Tipps und den Wiki-Eintrag."
        : "Brauchst du Hilfe? Klick mich an, dann zeige ich dir Tipps und den Wiki-Eintrag.",
      titel: "Hallo, ich bin Lexi! 👋",
    });
  }, [bereit, feature, seite, hilfe, geladen, sage]);

  useEffect(() => { setMenue("zu"); setWiki(false); }, [feature]);
  // Ein Rundgang endet mit dem Werkzeugwechsel und wenn Lexi ausgeschaltet wird. Einer, der zu einem Blatt
  // gehört, endet auch mit dem Blattwechsel; einer ohne Blatt (Überblick) läuft weiter, wenn man Blätter anklickt.
  useEffect(() => { setRundgangId(null); }, [feature, bereit]);
  useEffect(() => { if (geladen && rundgangId && !rundgang) setRundgangId(null); }, [geladen, rundgangId, rundgang]);

  // Tanzt sie gerade im Play-Along auf der Bühne, steht sie nicht noch einmal unten rechts.
  if (!bereit || aufDerBuehne) return null;

  function wikiAuf() {
    setMenue("zu");
    setWiki(true);
    spiele("blaettern");
  }

  function rundgangStarten(id: string) {
    setMenue("zu");
    setRundgangId(id);
  }

  function hilfeAuf() {
    setMenue("hilfe");
    spiele("erklaeren");
  }

  function angeklickt() {
    const jetzt = Date.now();
    klicks.current = [...klicks.current.filter(t => jetzt - t < SCHWINDEL_MS), jetzt];
    if (klicks.current.length >= SCHWINDEL_KLICKS) {
      klicks.current = [];
      spiele("schwindelig");
    } else {
      // Ist ihr schon schwindelig, dreht es sich weiter.
      setAktion(a => (a?.name === "schwindelig" ? a : { id: ++zaehler.current, name: "blaettern" }));
    }
    setMenue(m => (m === "zu" ? "menue" : "zu"));
  }

  const zeigtMenue = menue !== "zu";
  // Tipps und Fragen der Sim gehen vor; der Rundgang bleibt dahinter stehen und kommt danach zurück.
  const nachrichtZeigen = !!nachricht && !zeigtMenue && (!rundgang || nachricht.art !== "info");
  const rundgangZeigen = !!rundgang && !zeigtMenue && !(nachricht && nachricht.art !== "info");
  const blase = zeigtMenue || nachrichtZeigen || !!rundgang;
  // Tooltip: ihr Name, darunter, was sie gerade sagt.
  const gesagt = zeigtMenue ? MENUE_FRAGE : nachricht?.text;
  const tooltip = gesagt ? `Lexi\n${gesagt}` : "Lexi";
  const grund: AnimationName = zeigtMenue ? "zuhoeren" : maus ? "schmunzeln"
    : ruhe === "schlafen" ? "schlafen" : ruhe === "lesen" ? "lesen" : "idle";
  const anim: AnimationName = aktion?.name ?? (redet ? "reden" : grund);

  return (
    <>
      <div className="fixed bottom-3 right-3 z-80 flex flex-col items-end pointer-events-none max-sm:scale-75 origin-bottom-right">
        {blase && (
          <div role="status" aria-live="polite"
            className={`pointer-events-auto relative mb-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border-2 border-line bg-surface text-fg shadow-xl p-3 text-sm ${
              rundgangZeigen && links ? "sm:fixed sm:left-16 sm:bottom-28 sm:mb-0" : ""}`}>
            <button type="button" aria-label="Sprechblase schließen"
              onClick={() => (zeigtMenue ? setMenue("zu") : rundgangZeigen ? setRundgangId(null) : verstumme(nachricht?.id))}
              className="absolute top-1.5 right-2 text-muted hover:text-fg text-lg leading-none">×</button>

            {menue === "menue" && (
              <div className="flex flex-col gap-1.5 pr-4">
                <p className="font-bold">Lexi: {MENUE_FRAGE}</p>
                {rundgaenge.map(r => (
                  <button key={r.id} type="button" className="text-left text-accent hover:underline" onClick={() => rundgangStarten(r.id)}>🧭 {r.titel}</button>
                ))}
                {hilfe && <button type="button" className="text-left text-accent hover:underline" onClick={hilfeAuf}>💡 Was kann ich hier machen?</button>}
                {seite && <button type="button" className="text-left text-accent hover:underline" onClick={wikiAuf}>📖 Wiki: {seite.titel}</button>}
                {!hilfe && !seite && !rundgaenge.length && <p className="text-muted">Zu diesem Werkzeug habe ich noch nichts gesammelt.</p>}
                {auth && <Link href="/wiki" className="text-accent hover:underline" onClick={() => setMenue("zu")}>🔎 Im Wiki stöbern</Link>}
                <div role="group" aria-label="Aussehen" className="flex items-center gap-1.5 mt-1">
                  <span className="text-xs text-muted">Aussehen:</span>
                  {AUSSEHEN_WAHL.map(w => (
                    <button key={w.wert} type="button" aria-pressed={aussehen === w.wert}
                      className={`chip ${aussehen === w.wert ? "chip-on" : ""}`}
                      onClick={() => { setAussehen(w.wert); spiele("hallo"); }}>{w.label}</button>
                  ))}
                </div>
                <button type="button" className="self-start mt-1 text-xs text-muted hover:text-fg" onClick={umschalten}>
                  Ausschalten (wieder an: mein Gesicht in der Seitenleiste)
                </button>
              </div>
            )}

            {menue === "hilfe" && hilfe && (
              <div className="flex flex-col gap-1.5 pr-4">
                <p className="font-bold">{hilfe.title}</p>
                <p>{hilfe.intro}</p>
                <ul className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
                  {hilfe.sections.map(s => <li key={s.label}><b>{s.label}:</b> {s.text}</li>)}
                </ul>
                <button type="button" className="self-start text-xs text-muted hover:text-fg" onClick={() => setMenue("menue")}>← zurück</button>
              </div>
            )}

            {rundgang && (
              <div className={rundgangZeigen ? undefined : "hidden"}>
                <RundgangBlase key={rundgang.id} rundgang={rundgang} onEnde={() => setRundgangId(null)} links={links} onSeite={() => setLinks(l => !l)} />
              </div>
            )}

            {nachrichtZeigen && nachricht && (
              <div className="flex flex-col gap-1 pr-4">
                <p className="font-bold">{nachricht.titel ?? (nachricht.art === "tipp" ? "💡 Tipp" : "")}</p>
                <p>{nachricht.text}</p>
                {nachricht.aktionen && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {nachricht.aktionen.map((a, i) => (
                      <button key={a.label} type="button"
                        className={`${i === 0 ? "btn-primary" : "btn-secondary"} !py-1 !px-2.5 text-xs`}
                        onClick={() => { verstumme(nachricht.id); a.wirkung(); }}>{a.label}</button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <span aria-hidden className={`absolute -bottom-2 right-14 ${rundgangZeigen && links ? "sm:hidden" : ""} w-4 h-4 rotate-45 bg-surface border-r-2 border-b-2 border-line`} />
          </div>
        )}
        <button ref={figur} type="button" aria-label="Lexi: Hilfe öffnen" aria-expanded={zeigtMenue}
          title={tooltip} onClick={angeklickt}
          onPointerEnter={() => setMaus(true)} onPointerLeave={() => setMaus(false)}
          className="pointer-events-auto rounded-2xl focus-visible:outline-2 focus-visible:outline-accent hover:-translate-y-0.5 transition-transform">
          <LexiFigur key={`${aussehen}-${aktion?.id ?? anim}`} animation={anim} onEnde={aktionZuEnde} blick={anim === "idle" ? blick : null} />
        </button>
      </div>

      {wiki && (
        <Schublade titel="📖 Wiki" onClose={() => setWiki(false)}>
          <WikiAnsicht feature={feature!} />
        </Schublade>
      )}
    </>
  );
}
