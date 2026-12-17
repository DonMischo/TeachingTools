"use client";
/**
 * Üben: Uhr lesen, Uhr finden, Uhr stellen, Tageszeit, Tätigkeit, AM/PM und Wartezeit.
 * Alles zum Antippen, ohne Zeitdruck. Eine falsche Antwort wird nur grau; nach zwei Fehlversuchen
 * leuchtet die richtige Antwort leise auf. Gezählt wird nur der erste Versuch.
 */
import { useEffect, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { HINWEIS } from "@/lib/uhrzeit/lexi";
import Uhr from "./Uhr";
import { Digital, Stepper, VorlesenKnopf } from "./teile";
import { ZEIGER_MINUTE, ZEIGER_STUNDE } from "./Uhr";
import { ARTEN, STUFEN, erzeuge, frageText, pruefe, stufeVon, type Art, type Aufgabe, type Stufe } from "@/lib/uhrzeit/aufgaben";
import { aktivitaet } from "@/lib/uhrzeit/aktivitaeten";
import type { Einst } from "@/lib/uhrzeit/stand";
import { dauerText, minuteVon, norm, sprechen, stundeVon, teil, text12, zeigeZeit, zeitAus, type TeilId } from "@/lib/uhrzeit/zeit";
import { LEER, zaehle } from "@/components/bausteine/ui";
import { useSimMelden } from "@/hooks/useSimStand";

const START_ARTEN: Art[] = ["lesen", "zuordnen", "stellen", "tagesteil", "aktivitaet"];
type Antwort = number | string;

export default function Ueben({ einst, stufeVorgabe }: { einst: Einst; stufeVorgabe?: Stufe }) {
  const [stufe, setStufe] = useState<Stufe>(stufeVorgabe ?? 2);
  const [arten, setArten] = useState<Art[]>(START_ARTEN);
  // erst im Browser würfeln – sonst passt das Server-HTML nicht dazu
  const [a, setA] = useState<Aufgabe | null>(null);
  const [falsch, setFalsch] = useState<Antwort[]>([]);
  const [geschafft, setGeschafft] = useState(false);
  const [uhr, setUhr] = useState(0);
  const [gezaehlt, setGezaehlt] = useState(false);
  const [gezeigt, setGezeigt] = useState(false);
  const [nr, setNr] = useState(0);
  const [punkte, setPunkte] = useState(LEER);
  const melden = useSimMelden();

  const neu = (st = stufe, ar = arten) => {
    const art = ar[Math.floor(Math.random() * ar.length)];
    const n = erzeuge(art, st);
    setA(n); setFalsch([]); setGeschafft(false); setGezaehlt(false); setGezeigt(false); setNr(x => x + 1);
    setUhr(n.art === "stellen" ? n.start : 0);
  };
  useEffect(() => { neu(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lexi: freut sich über die erste richtige Antwort, bietet nach zwei Fehlern Hilfe an
  const { zeige } = useBegleiterin();
  useEffect(() => {
    if (geschafft && falsch.length === 0) zeige(punkte.serie > 0 && punkte.serie % 5 === 0 ? "staunen" : "freuen");
  }, [geschafft]); // eslint-disable-line react-hooks/exhaustive-deps
  useHilfeAngebot({
    wann: !!a && !geschafft && falsch.length >= 2,
    schluessel: `aufgabe-${nr}`,
    text: a?.art === "stellen" ? "Soll ich dir zeigen, wie die Uhr aussehen muss?" : "Soll ich dir die richtige Antwort zeigen?",
    ja: "▶ Ja, zeig's mir",
    onJa: () => { setGezeigt(true); if (a?.art === "stellen") setUhr(a.zeit); },
  });
  const hinweis = a && falsch.length > 0 && !geschafft
    ? (a.art === "stellen" ? stellenHinweis(a.zeit, falsch[falsch.length - 1] as number) : HINWEIS[a.art])
    : null;

  const anzeige = (m: number) => zeigeZeit(m, einst.anzeige);
  const beschreibe = (x: Aufgabe) => x.art === "ampm" ? `${aktivitaet(x.akt)?.name} um ${anzeige(x.zeit)}`
    : x.art === "spanne" ? `${anzeige(x.zeit)} + ${dauerText(x.minuten)}` : anzeige(x.zeit);

  const antworte = (antwort: Antwort) => {
    if (!a || geschafft) return;
    const ok = pruefe(a, antwort);
    if (!gezaehlt) {
      setGezaehlt(true);
      setPunkte(p => zaehle(p, ok));
      melden.geloest(a.art, ok, `${ARTEN.find(x => x.id === a.art)!.label}: ${beschreibe(a)} ${ok ? "✓" : "✗"}`);
    }
    if (ok) setGeschafft(true); else setFalsch(f => [...f, antwort]);
  };

  const waehleStufe = (s: Stufe) => { setStufe(s); neu(s); };
  const schalteArt = (id: Art) => {
    const n = arten.includes(id) ? arten.filter(x => x !== id) : [...arten, id];
    if (!n.length) return;
    setArten(n); neu(stufe, n);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-3 flex flex-col gap-2">
        {stufeVorgabe === undefined && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Stufe">
            <span className="text-xs text-muted w-16">Stufe</span>
            {STUFEN.map(s => (
              <button key={s.id} type="button" aria-pressed={stufe === s.id} className={`chip ${stufe === s.id ? "chip-on" : ""}`}
                onClick={() => waehleStufe(s.id)}>{s.icon} {s.label}</button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Aufgabenarten">
          <span className="text-xs text-muted w-16">Aufgaben</span>
          {ARTEN.map(x => (
            <button key={x.id} type="button" aria-pressed={arten.includes(x.id)} className={`chip ${arten.includes(x.id) ? "chip-on" : ""}`}
              onClick={() => schalteArt(x.id)}>{x.icon} {x.label}</button>
          ))}
        </div>
      </section>

      {a && (
        <section className="card p-4 sm:p-6 flex flex-col items-center gap-5" aria-live="polite">
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-center">{ARTEN.find(x => x.id === a.art)!.icon} {frageText(a)}</h2>
            <VorlesenKnopf text={frageText(a)} />
          </div>
          <Frage a={a} einst={einst} uhr={uhr} setUhr={setUhr} stufe={stufe} />

          {a.art === "stellen" ? (
            <Stellen a={a} schritt={stufe >= 5 ? 1 : 5} uhr={uhr} setUhr={setUhr} geschafft={geschafft}
              pruefen={() => antworte(uhr)} />
          ) : (
            <div className={`grid gap-3 w-full max-w-3xl ${a.art === "zuordnen" ? "grid-cols-2 sm:grid-cols-4" : a.art === "ampm" ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"}`}>
              {a.optionen.map(o => (
                <Option key={String(o)} a={a} o={o} einst={einst} aus={falsch.includes(o)} richtig={geschafft && o === a.loesung}
                  tipp={!geschafft && (gezeigt || falsch.length >= 3) && o === a.loesung} onClick={() => antworte(o)} />
              ))}
            </div>
          )}

          {hinweis && (
            <Tipp text={hinweis} titel="💡 Tipp">
              <p className="text-base font-bold text-muted max-w-xl text-center">Noch nicht. 🙂 {hinweis}</p>
            </Tipp>
          )}
          {geschafft && (
            <div className="flex flex-col items-center gap-3">
              <p className="text-xl font-black" style={{ color: "#16a34a" }}>🎉 Richtig! {loesungsSatz(a, einst)}</p>
              <button type="button" className="btn-primary !px-8 !py-3 text-lg" onClick={() => neu()}>Weiter ▶</button>
            </div>
          )}
        </section>
      )}

      <p className="text-sm text-muted">
        Richtig beim ersten Versuch: <b>{punkte.richtig}</b> von {punkte.gesamt} · Serie {punkte.serie} (beste {punkte.beste}).
        {" "}Die Stufe »{stufeVon(stufe).label}« bestimmt, welche Zeiten vorkommen.
      </p>
    </div>
  );
}

/** Der Satz nach der richtigen Antwort: die Zeit gesprochen und mit Tageszeit. */
function loesungsSatz(a: Aufgabe, einst: Einst): string {
  switch (a.art) {
    case "tagesteil": return `${teil(a.loesung).icon} ${teil(a.loesung).name}`;
    case "aktivitaet": return `${aktivitaet(a.loesung)?.icon} ${aktivitaet(a.loesung)?.name} um ${sprechen(a.zeit, einst.weise)}`;
    case "ampm": return a.loesung === "AM" ? "Vor 12 Uhr mittags: AM." : "Nach 12 Uhr mittags: PM.";
    case "spanne": return `${sprechen(a.loesung as number, einst.weise)}.`;
    default: return `${sprechen(a.zeit, einst.weise)}.`;
  }
}

/** Das, was man ansieht: Uhr, Digitalzeit oder beides. Der Himmel bleibt weg, wenn er die Antwort verriete. */
function Frage({ a, einst, uhr, setUhr, stufe }: { a: Aufgabe; einst: Einst; uhr: number; setUhr: (m: number) => void; stufe: Stufe }) {
  switch (a.art) {
    case "lesen":
      return <Uhr minuten={a.zeit} hilfen={einst.hilfen} weise={einst.weise} himmel />;
    case "zuordnen":
      return <Digital minuten={a.zeit} anzeige={einst.anzeige} />;
    case "stellen":
      return (
        <div className="flex flex-col items-center gap-2">
          <Digital minuten={a.zeit} anzeige={einst.anzeige} />
          <Uhr minuten={uhr} onAendern={setUhr} raster={stufe >= 5 ? 1 : 5} hilfen={einst.hilfen} weise={einst.weise} himmel={false} />
        </div>
      );
    case "tagesteil":
    case "aktivitaet":
      return (
        <div className="flex flex-col items-center gap-2">
          <Uhr minuten={a.zeit} hilfen={einst.hilfen} weise={einst.weise} himmel={false} />
          <Digital minuten={a.zeit} anzeige={einst.anzeige} klein />
        </div>
      );
    case "ampm":
      return (
        <div className="flex flex-col items-center gap-2">
          <span className="text-6xl" aria-hidden>{aktivitaet(a.akt)?.icon}</span>
          <Uhr minuten={a.zeit} hilfen={einst.hilfen} weise={einst.weise} himmel={false} />
          <span className="text-lg font-bold">{aktivitaet(a.akt)?.name} um {stundeVon(a.zeit) % 12 || 12}:{String(minuteVon(a.zeit)).padStart(2, "0")}</span>
        </div>
      );
    case "spanne":
      return (
        <div className="flex flex-col items-center gap-2">
          <Uhr minuten={a.zeit} hilfen={einst.hilfen} weise={einst.weise} himmel={false} />
          <Digital minuten={a.zeit} anzeige={einst.anzeige} klein />
          <span className="text-lg font-bold">⏳ {dauerText(a.minuten)} später …</span>
        </div>
      );
  }
}

/** Eine Antwortkarte. Groß genug zum Treffen mit dem Finger. */
function Option({ a, o, einst, aus, richtig, tipp, onClick }: {
  a: Aufgabe; o: number | string; einst: Einst; aus: boolean; richtig: boolean; tipp: boolean; onClick: () => void;
}) {
  const rahmen = richtig ? "#16a34a" : tipp ? "#16a34a" : "transparent";
  let inhalt: React.ReactNode;
  let name: string;
  if (a.art === "zuordnen") {
    inhalt = <Uhr minuten={o as number} klein himmel={false} hilfen={einst.hilfen} />;
    name = `Uhr: ${sprechen(o as number)}`;
  } else if (a.art === "tagesteil") {
    const t = teil(o as TeilId);
    inhalt = <><span className="text-5xl">{t.icon}</span><span className="font-black text-lg">{t.name}</span></>;
    name = t.name;
  } else if (a.art === "aktivitaet") {
    const t = aktivitaet(o as string)!;
    inhalt = <><span className="text-5xl">{t.icon}</span><span className="font-black text-base">{t.name}</span></>;
    name = t.name;
  } else if (a.art === "ampm") {
    inhalt = <span className="text-3xl font-black">{o === "AM" ? "☀️ AM" : "🌙 PM"}</span>;
    name = String(o);
  } else {
    inhalt = <span className="font-mono text-3xl font-black tabular-nums">{einst.anzeige === "12" ? text12(o as number) : zeigeZeit(o as number, "24")}</span>;
    name = zeigeZeit(o as number, einst.anzeige);
  }
  return (
    <button type="button" onClick={onClick} disabled={aus || richtig} aria-label={name}
      className="card min-h-24 p-3 flex flex-col items-center justify-center gap-1 transition-transform hover:scale-[1.03] disabled:hover:scale-100"
      style={{ borderWidth: 4, borderColor: rahmen, opacity: aus ? 0.35 : 1 }}>
      {inhalt}
    </button>
  );
}

/** Zusatzbedienung beim Stellen: ▲▼ statt Ziehen, und der Prüfen-Knopf. */
function Stellen({ a, schritt, uhr, setUhr, geschafft, pruefen }: {
  a: Extract<Aufgabe, { art: "stellen" }>; schritt: number; uhr: number; setUhr: (m: number) => void; geschafft: boolean; pruefen: () => void;
}) {
  const h = stundeVon(uhr), mi = minuteVon(uhr);
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex gap-8">
        <Stepper titel="Stunde" wert={String(h % 12 || 12)} farbe={ZEIGER_STUNDE}
          hoch={() => setUhr(zeitAus(h + 1, mi))} runter={() => setUhr(zeitAus(h - 1, mi))} />
        <Stepper titel="Minute" wert={String(mi).padStart(2, "0")} farbe={ZEIGER_MINUTE}
          hoch={() => setUhr(norm(uhr + schritt))} runter={() => setUhr(norm(uhr - schritt))} />
      </div>
      {!geschafft && <button type="button" className="btn-primary !px-8 !py-3 text-lg" onClick={pruefen}>✔ Prüfen</button>}
    </div>
  );
}

/** Was beim Stellen noch nicht stimmt: Stunde oder Minute? */
function stellenHinweis(ziel: number, gestellt: number): string {
  return stundeVon(ziel) % 12 !== stundeVon(gestellt) % 12
    ? "Die Stunde stimmt noch nicht. Schau auf den roten, kurzen Zeiger."
    : "Die Minuten stimmen noch nicht. Schau auf den blauen, langen Zeiger.";
}
