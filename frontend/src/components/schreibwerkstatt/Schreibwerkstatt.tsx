"use client";
/**
 * Schreibwerkstatt (MBI Kl. 5/6): ein Text allein schreiben, als Markdown-Datei speichern und öffnen, mit
 * Tabellen, Bildern und Formatvorlagen, dazu geführte Übungen. Aufbau: docs/sim-integration.md.
 *   Schreiben   »Meine Dokumente« (Dateiverwaltung) und das Schreibblatt mit Menüleiste
 *   Übungen     Textelemente, Tabelle, Formatvorlage, Gliedern, Rechtschreibung
 *   Spick       Elemente, Eigenschaften, Markdown
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { usePerson } from "@/hooks/useGemerkt";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { dateiname, speichereText } from "@/lib/dateiSpeichern";
import { ereignisName } from "@/lib/lexi/rundgang";
import { alsDatei, leeresDokument, type Dokument } from "@/lib/schreibwerkstatt/datei";
import { gliederung } from "@/lib/schreibwerkstatt/gliederung";
import { konzeptDokument } from "@/lib/schreibwerkstatt/konzept";
import { dupliziere, lade, liste, loesche, neu, projektName, speichere, uebernimmAlt, umbenennen, type ProjektKurz } from "@/lib/schreibwerkstatt/projekte";
import Dokumente from "./Dokumente";
import Schreibblatt from "./Schreibblatt";
import Spick from "./Spick";
import Uebungen, { ALLE_UEBUNGEN } from "./Uebungen";

const REITER = [["schreiben", "✍️ Schreiben"], ["uebungen", "🎓 Übungen"], ["spick", "📘 Spick"]] as const;
type Reiter = (typeof REITER)[number][0];

export default function Schreibwerkstatt({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  usePerson(useSimZugang()?.token);
  const fest = REITER.find(([id]) => id === vorgabe?.reiter)?.[0];
  const [gewaehlt, setGewaehlt] = useState<Reiter>("schreiben");
  const reiter = fest ?? gewaehlt;
  const [uebung, setUebung] = useState<string>(ALLE_UEBUNGEN[0].id);

  // Meine Dokumente: Laden im Effekt (die Person steht erst dann fest), Schreiben nur bei Änderungen
  const [projekte, setProjekte] = useState<ProjektKurz[] | null>(null);
  const [offen, setOffen] = useState<{ id: string; dok: Dokument } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const schmutzig = useRef(false);
  const offenRef = useRef(offen);
  offenRef.current = offen;
  useEffect(() => { uebernimmAlt(); setProjekte(liste()); }, []);
  const neuLaden = useCallback(() => setProjekte(liste()), []);

  const [stand, setStand] = useModulSpeicher("schreibwerkstatt", { geschafft: {} as Record<string, boolean> });

  const ort = reiter === "uebungen" ? `uebung-${uebung}` : reiter;
  useLexiOrt(ort);
  const lexi = useLexiEreignis();
  const aktuell = reiter === "schreiben" ? "Schreibt am Spielkonzept" : reiter === "uebungen" ? `Übung: ${ALLE_UEBUNGEN.find(u => u.id === uebung)?.titel}` : "Spick";
  const { melden: fuerSitzung } = useStandMelden("schreibwerkstatt", aktuell);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: (id, punkte, text) => fuerSitzung.gespielt(id, punkte, text),
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  // Automatisch speichern: kurz nach der letzten Änderung, und beim Verlassen sofort
  const sichern = useCallback(() => {
    const o = offenRef.current;
    if (!o || !schmutzig.current) return;
    schmutzig.current = false;
    setStatus(speichere(o.id, o.dok) ? "✔ gespeichert" : "⚠ Browser-Speicher voll: speichere das Dokument als Datei");
  }, []);
  useEffect(() => {
    if (!offen || !schmutzig.current) return;
    setStatus("…");
    const t = setTimeout(sichern, 500);
    return () => clearTimeout(t);
  }, [offen, sichern]);
  useEffect(() => () => sichern(), [sichern]);

  // Kennzahlen: drei Kapitel geschafft → Lexi
  const kapitel = offen ? gliederung(offen.dok.text).filter(p => p.ebene === 1).length : 0;
  useEffect(() => { if (kapitel >= 3) lexi(ereignisName("erkundet", "kapitel")); }, [kapitel, lexi]);

  const oeffneProjekt = (id: string) => {
    const d = lade(id);
    if (!d) { setHinweis("Das Dokument ließ sich nicht laden."); return; }
    schmutzig.current = false; setStatus("✔ gespeichert"); setHinweis(null);
    setOffen({ id, dok: d });
  };
  const anlegen = (d: Dokument, text?: string) => {
    const id = neu(d);
    if (!id) { setHinweis("Der Browser-Speicher ist voll. Lösche ein altes Dokument oder speichere es als Datei."); return; }
    neuLaden();
    if (text) setHinweis(text);
    oeffneProjekt(id);
  };
  const zurueck = () => { sichern(); setOffen(null); neuLaden(); };
  const setDok = useCallback((f: (d: Dokument) => Dokument) => {
    schmutzig.current = true;
    setOffen(o => (o ? { ...o, dok: f(o.dok) } : o));
  }, []);

  const aktionen = {
    neu: (geruest: boolean) => { melden.erkundet(geruest ? "Neues Dokument mit Gerüst" : "Neues Dokument", "neu"); anlegen(geruest ? konzeptDokument() : leeresDokument()); },
    oeffnen: oeffneProjekt,
    datei: async (f: File) => {
      if (f.size > 3_000_000) { setHinweis(`»${f.name}« ist zu groß für die Schreibwerkstatt.`); return; }
      const { ausDatei } = await import("@/lib/schreibwerkstatt/datei");
      const d = ausDatei(await f.text());
      melden.erkundet("Datei geöffnet", "oeffnen");
      anlegen({ ...d, titel: d.titel || f.name.replace(/\.[^.]+$/, "") }, `»${f.name}« ist geöffnet und liegt jetzt in »Meine Dokumente«.`);
    },
    umbenennen: (id: string, name: string) => { umbenennen(id, name); neuLaden(); },
    kopieren: (id: string) => { dupliziere(id); neuLaden(); },
    herunterladen: async (id: string) => {
      const d = lade(id);
      if (!d) return;
      const r = await speichereText(dateiname(projektName(d), "Dokument"), alsDatei(d));
      if (r) { setHinweis(r.wie === "gewaehlt" ? `»${r.name}« ist gespeichert.` : `»${r.name}« liegt im Ordner »Downloads«.`); melden.erkundet("Datei gespeichert", "speichern"); }
    },
    loeschen: (id: string) => { loesche(id); neuLaden(); },
  };

  const dateiMenue = offen ? [
    { text: "Neues Dokument", tun: () => { zurueck(); aktionen.neu(false); } },
    { text: "Meine Dokumente", tun: zurueck },
  ] : [];

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="✍️ Schreibwerkstatt" action={action}>
          Schreibe allein am Computer, ordne deinen Text in Kapitel und gestalte ihn mit Vorlagen. Deine Dokumente bleiben hier, und als Datei nimmst du sie mit.
        </SimKopf>

        {!fest && (
          <div className="inline-flex self-start rounded-xl border border-line bg-surface p-1">
            {REITER.map(([id, name]) => (
              <button key={id} type="button" onClick={() => setGewaehlt(id)} aria-pressed={reiter === id}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                {name}
              </button>
            ))}
          </div>
        )}

        {reiter === "schreiben" && (offen
          ? (
            <div className="grid gap-2">
              <div><button type="button" className="btn-secondary" onClick={zurueck}>← Meine Dokumente</button></div>
              <Schreibblatt key={offen.id} dok={offen.dok} setDok={setDok} dateiMenue={dateiMenue} status={status}
                beiDatei={(d, n) => { sichern(); void aktionen.datei(new File([alsDatei(d)], n)); }}
                zumSpick={() => setGewaehlt("spick")} />
            </div>
          )
          : <Dokumente liste={projekte} meldung={hinweis} {...aktionen} />)}
        {reiter === "uebungen" && (
          <Uebungen geschafft={stand.geschafft} gewaehlt={uebung} setGewaehlt={setUebung}
            setGeschafft={id => setStand(s => (s.geschafft[id] ? s : { ...s, geschafft: { ...s.geschafft, [id]: true } }))} />
        )}
        {reiter === "spick" && <Spick />}
      </div>
    </SimMelden.Provider>
  );
}
