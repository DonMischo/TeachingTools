"use client";
/**
 * Station »Dein Netz« — selbst bauen, selbst trainieren.
 *
 * Nach dem einzelnen Neuron und dem festen Zweier-Netz legen die Lernenden
 * hier fest, wie groß das Netz ist, womit es übt und wie schnell es lernt.
 * Es bekommt eine Aufgabe, bei der man ihm zusehen kann: Pixelgesichter lesen.
 * Jedes Neuron der ersten Schicht ist dabei selbst ein kleines Bild.
 *
 * Fünf Aufträge führen durch das, was beim Training schiefgeht: zu klein, zu
 * hastig, auswendig gelernt, unfair geübt. Erst passiert es, dann repariert
 * man es. Die Werkzeuge dafür sind immer alle da.
 *
 * Alles läuft im Browser. Eigene Zeichnungen bleiben auf dem Gerät (je Person
 * gemerkt), an die Sitzung geht nur, welcher Auftrag geschafft ist.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Buehne, wenigerBewegung, type Puls, type Wahl } from "@/components/ki/netzbau/Buehne";
import { Malfeld, Miniatur } from "@/components/ki/netzbau/Malfeld";
import { Fehlerkurve, duenneAus, type Kurvenpunkt } from "@/components/ki/netzbau/Fehlerkurve";
import { Karte } from "@/components/ki/netzbau/Karte";
import { MitFachworten } from "@/components/ki/Fachwort";
import { Wissen } from "@/components/ki/Wissen";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { useGemerkt, usePerson } from "@/hooks/useGemerkt";
import { useSimMelden } from "@/hooks/useSimStand";
import { istLeer, type Bild } from "@/lib/ki/knn";
import {
  baue, durchgang, landkarte, miss, quote, stellschrauben, vorwaerts, type Fall, type Messung, type Netz,
} from "@/lib/ki/netzbau";
import {
  HAENDE, MIENEN, SEITE, UEBUNG_SEED, alsFall, gesichter, leeresGesicht, pruefungsstapel, punktstapel,
  type Gesicht, type Hand, type Miene,
} from "@/lib/ki/gesichter";
import {
  AUFTRAEGE, MAX_NEURONEN, MAX_SCHICHTEN, MENGEN, NETZ_SEED, RATEN,
  type Aufbau, type Aufgabe, type GemalteHand, type Lage,
} from "@/lib/ki/netzauftraege";
import { erklaere, phasen, schwerstes, sichtbar, zeitlupe, type Zeitlupe } from "@/lib/ki/netzzeitlupe";

/* ───────────────────────────────────────────────────────────── Feste Werte ── */

const TEMPI = [
  { id: "langsam", name: "langsam", ms: 450, max: 1 },
  { id: "normal", name: "normal", ms: 60, max: 1 },
  { id: "schnell", name: "schnell", ms: 50, max: 12 },
] as const;
/** Länger als so viele Millisekunden rechnet ein Takt nie am Stück — die Seite bleibt bedienbar. */
const BUDGET_MS = 12;
/** Ab diesem Fehler ist nichts mehr zu holen, das Training hält an. */
const FERTIG = 0.01;
const SCHLUSS = 3000;
const KARTE = 26;
/** So viele eigene Zeichnungen merkt sich der Browser. */
const MAX_EIGENE = 60;

const PRUEFUNG = pruefungsstapel();
/** Liegt am Anfang im Malfeld. */
const ERSTES = PRUEFUNG.find(g => g.hand === "bo")!;
const AUFGABEN: { id: Aufgabe; name: string }[] = [
  { id: "gesichter", name: "🙂 Gesichter" }, { id: "ring", name: "◎ Ring" }, { id: "spirale", name: "🌀 Spirale" },
];
const AUSGAENGE = {
  gesichter: MIENEN.map(m => ({ icon: m.icon as string, name: m.name as string })),
  ring: [{ icon: "●", name: "innen" }, { icon: "■", name: "außen" }],
  spirale: [{ icon: "●", name: "runder Arm" }, { icon: "■", name: "eckiger Arm" }],
};
const NAME: Record<Hand, string> = { ada: "Ada", bo: "Bo", cem: "Cem", ich: "Du" };

/** Eigene Zeichnung, wie sie im Browser liegt: Kästchen als Text, Miene, Prüfung oder Übungsheft. */
type Eigene = { b: string; m: Miene; p: boolean };
const istEigene = (x: unknown): x is Eigene => {
  const e = x as Partial<Eigene> | null;
  return typeof e?.b === "string" && e.b.length === SEITE * SEITE && (e.m === 0 || e.m === 1 || e.m === 2);
};
const alsGesicht = (e: Eigene): Gesicht => ({ bild: [...e.b].map(c => (c === "1" ? 1 : 0)), miene: e.m, hand: "ich" });

type Lauf = { netz: Netz; seed: number; durchgaenge: number; takt: number; spruenge: number; fehler: number; verlauf: Kurvenpunkt[] };
type Stoff = { uebung: Fall[]; pruefung: Fall[]; uebungBilder: Gesicht[]; pruefungBilder: Gesicht[] };

function stoffFuer(a: Aufbau, eigene: readonly Eigene[]): Stoff {
  if (a.aufgabe !== "gesichter") return { ...punktstapel(a.aufgabe), uebungBilder: [], pruefungBilder: [] };
  const meine = (p: boolean) => eigene.filter(e => e.p === p).map(alsGesicht);
  const uebungBilder = [
    ...gesichter(a.haende.filter((h): h is GemalteHand => h !== "ich"), a.je, UEBUNG_SEED),
    ...(a.haende.includes("ich") ? meine(false) : []),
  ];
  const pruefungBilder = [...PRUEFUNG, ...meine(true)];
  return { uebungBilder, pruefungBilder, uebung: uebungBilder.map(alsFall), pruefung: pruefungBilder.map(alsFall) };
}

const formVon = (a: Aufbau) => (a.aufgabe === "gesichter" ? [SEITE * SEITE, ...a.verdeckt, 3] : [2, ...a.verdeckt, 2]);

function neuerLauf(a: Aufbau, s: Stoff, seed: number): Lauf {
  const netz = baue(formVon(a), seed);
  const u = miss(netz, s.uebung).fehler;
  return { netz, seed, durchgaenge: 0, takt: 0, spruenge: 0, fehler: u, verlauf: [{ d: 0, uebung: u, pruefung: miss(netz, s.pruefung).fehler }] };
}

const pz = (m: Messung | undefined) => (m?.von ? `${Math.round(quote(m) * 100)} %` : "–");
const rateText = (r: number) => r.toLocaleString("de-DE");

/* ───────────────────────────────────────────────────────── Kleine Bausteine ── */

function Chip({ an, onClick, children, ...rest }: { an: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={an} onClick={onClick} {...rest}
      className={`rounded-xl border px-3 py-1.5 text-sm font-bold transition-colors disabled:opacity-40 ${
        an ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:bg-surface-hover"}`}>
      {children}
    </button>
  );
}

const KNOPF = "rounded-xl border border-line bg-surface px-3 py-2 text-sm font-bold hover:bg-surface-hover disabled:opacity-40";

/** Wonach ein Neuron der ersten Schicht sucht, groß. */
function Suchbild({ netz, neuron }: { netz: Netz; neuron: number }) {
  const w = netz.w[0].subarray(neuron * netz.form[0], (neuron + 1) * netz.form[0]);
  const max = w.reduce((m, x) => Math.max(m, Math.abs(x)), 0.6);
  return (
    <svg viewBox={`0 0 ${SEITE} ${SEITE}`} className="w-28 shrink-0 rounded-lg border border-line bg-page" role="img" aria-label="Gewichte dieses Neurons als Bild">
      {Array.from(w, (x, i) => {
        const v = Math.abs(x) / max;
        const m = x > 0 ? 1 : 0.55;
        return v < 0.06 ? null : (
          <rect key={i} x={(i % SEITE) + (1 - m) / 2} y={Math.floor(i / SEITE) + (1 - m) / 2} width={m} height={m}
            style={{ fill: x > 0 ? "var(--accent)" : "var(--info)" }} opacity={v} />
        );
      })}
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────── Die Station ── */

/** Neu montiert, sobald die Person bekannt ist: So lädt jede ihre eigenen Zeichnungen. */
export function NetzBauen() {
  const person = usePerson(useSimZugang()?.token);
  return <Station key={person} />;
}

function Station() {
  const [nr, setNr] = useState(0);
  const auftrag = AUFTRAEGE[nr];
  const [erledigt, setErledigt] = useState(0);
  const [geschafft, setGeschafft] = useGemerkt<string[]>("ki.netzbau.geschafft", []);
  const [gemerkt, setGemerkt] = useGemerkt<Eigene[]>("ki.netzbau.eigene", []);
  const eigene = useMemo(() => gemerkt.filter(istEigene), [gemerkt]);

  const [aufbau, setAufbau] = useState<Aufbau>(auftrag.aufbau);
  const stoff = useMemo(() => stoffFuer(aufbau, eigene), [aufbau, eigene]);
  const [lauf, setLauf] = useState<Lauf>(() => neuerLauf(aufbau, stoff, NETZ_SEED));
  const [laeuft, setLaeuft] = useState(false);
  const [tempo, setTempo] = useState(1);
  const [wahl, setWahl] = useState<Wahl | null>(null);

  // Was gerade im Eingang liegt.
  const [bild, setBild] = useState<Bild>(ERSTES.bild);
  const [herkunft, setHerkunft] = useState<string | null>("Bo, aus der Prüfung");
  const [probe, setProbe] = useState<readonly number[]>([0.1, 0.2]);
  const [inPruefung, setInPruefung] = useState(false);
  const [urteil, setUrteil] = useState<{ ok: boolean; text: string } | null>(null);
  const [eigenesErkannt, setEigenesErkannt] = useState(false);

  const [lupe, setLupe] = useState<{ z: Zeitlupe; phase: number; nr: number; auto: boolean } | null>(null);
  const huelle = useRef<HTMLDivElement>(null);
  const melden = useSimMelden();

  const mitBild = aufbau.aufgabe === "gesichter";
  const ausgaenge = AUSGAENGE[aufbau.aufgabe];
  const namen = ausgaenge.map(a => a.name);

  /* ── Einstellen ─────────────────────────────────────────────────────── */

  function vonVorn(a: Aufbau, seed = lauf.seed) {
    setLaeuft(false);
    setLupe(null);
    setWahl(null);
    setLauf(neuerLauf(a, stoffFuer(a, eigene), seed));
  }
  /** Nur ein neuer Bauplan oder eine neue Aufgabe fängt von vorn an; sonst lernt das Netz weiter. */
  function aendere(teil: Partial<Aufbau>) {
    const a = { ...aufbau, ...teil };
    setAufbau(a);
    if (teil.verdeckt || teil.aufgabe) vonVorn(a);
  }
  function starteAuftrag(i: number) {
    const a = AUFTRAEGE[i].aufbau;
    setNr(i);
    setErledigt(0);
    setEigenesErkannt(false);
    setUrteil(null);
    setAufbau(a);
    vonVorn(a, NETZ_SEED);
  }

  /* ── Training ───────────────────────────────────────────────────────── */

  useEffect(() => {
    if (!laeuft || !stoff.uebung.length) return;
    const t = TEMPI[tempo];
    const id = window.setTimeout(() => {
      // Alle Reiter bleiben montiert: Schaut jemand woandershin, hört das Üben auf.
      if (huelle.current?.closest("[hidden]")) { setLaeuft(false); return; }
      let { netz, durchgaenge } = lauf;
      const ab = performance.now();
      for (let i = 0; i < t.max && (i === 0 || performance.now() - ab < BUDGET_MS); i++) netz = durchgang(netz, stoff.uebung, aufbau.rate, ++durchgaenge);
      const u = miss(netz, stoff.uebung).fehler;
      setLauf({
        netz, seed: lauf.seed, durchgaenge, takt: lauf.takt + 1, fehler: u,
        spruenge: lauf.spruenge + (u > lauf.fehler * 1.15 && u > 0.1 ? 1 : 0),
        verlauf: duenneAus([...lauf.verlauf, { d: durchgaenge, uebung: u, pruefung: miss(netz, stoff.pruefung).fehler }]),
      });
      if ((u < FERTIG && lauf.fehler >= FERTIG) || (durchgaenge >= SCHLUSS && lauf.durchgaenge < SCHLUSS)) setLaeuft(false);
    }, t.ms);
    return () => window.clearTimeout(id);
  }, [laeuft, lauf, stoff, aufbau.rate, tempo]);

  /* ── Messen und Aufträge abhaken ────────────────────────────────────── */

  const stand = useMemo(() => {
    const richtig = stoff.pruefungBilder.map((_, i) => vorwaerts(lauf.netz, stoff.pruefung[i].ein).antwort === stoff.pruefung[i].ziel);
    const jeHand: Lage["jeHand"] = {};
    stoff.pruefungBilder.forEach((g, i) => {
      const m = jeHand[g.hand] ??= { fehler: 0, richtig: 0, von: 0 };
      m.von++;
      if (richtig[i]) m.richtig++;
    });
    return { uebung: miss(lauf.netz, stoff.uebung), pruefung: miss(lauf.netz, stoff.pruefung), jeHand, richtig };
  }, [lauf.netz, stoff]);

  useEffect(() => {
    const s = auftrag.schritte[erledigt];
    if (!s) return;
    const l: Lage = { aufbau, durchgaenge: lauf.durchgaenge, spruenge: lauf.spruenge, eigenesErkannt, ...stand };
    if (!s.wenn(l)) return;
    setErledigt(erledigt + 1);
    if (erledigt + 1 === auftrag.schritte.length) {
      melden.geloest(auftrag.id, true, `Dein Netz: »${auftrag.titel}« geschafft, Prüfung ${pz(stand.pruefung)} ✓`);
      setGeschafft(alt => (alt.includes(auftrag.id) ? alt : [...alt, auftrag.id]));
    }
  }, [auftrag, erledigt, aufbau, lauf, eigenesErkannt, stand, melden, setGeschafft]);

  /* ── Zeitlupe ───────────────────────────────────────────────────────── */

  const reihe = useMemo(() => (lupe ? phasen(lupe.z.vorher) : []), [lupe]);
  const phase = lupe ? reihe[lupe.phase] : null;

  function starteLupe() {
    if (!stoff.uebung.length) return;
    setLaeuft(false);
    setWahl(null);
    setUrteil(null);
    const i = schwerstes(lauf.netz, stoff.uebung);
    if (mitBild) { setBild(stoff.uebungBilder[i].bild); setHerkunft(`${NAME[stoff.uebungBilder[i].hand]}, aus dem Übungsheft`); }
    else setProbe(stoff.uebung[i].ein);
    setLupe({ z: zeitlupe(lauf.netz, stoff.uebung[i], aufbau.rate), phase: 0, nr: (lupe?.nr ?? 0) + 1, auto: false });
  }
  function lupeWeiter() {
    if (!lupe) return;
    if (lupe.phase + 1 >= reihe.length) { starteLupe(); return; }
    if (reihe[lupe.phase + 1].art === "nachstellen") {
      const netz = lupe.z.nachher;
      setLauf(l => ({ ...l, netz, fehler: miss(netz, stoff.uebung).fehler }));
    }
    setLupe({ ...lupe, phase: lupe.phase + 1 });
  }
  const weiter = useRef(lupeWeiter);
  useEffect(() => { weiter.current = lupeWeiter; });
  useEffect(() => {
    if (!lupe?.auto || lupe.phase + 1 >= reihe.length) return;
    const id = window.setTimeout(() => weiter.current(), 3400);
    return () => window.clearTimeout(id);
  }, [lupe, reihe.length]);

  /* ── Was die Bühne zeigt ────────────────────────────────────────────── */

  const eingang = useMemo(() => (mitBild ? alsFall({ bild, miene: 0, hand: "ich" }).ein : probe), [mitBild, bild, probe]);
  const netz = lupe && phase?.art !== "nachstellen" ? lupe.z.vorher : lauf.netz;
  const durchlauf = useMemo(
    () => (lupe && phase ? sichtbar(lupe.z, phase) : vorwaerts(netz, eingang)), [lupe, phase, netz, eingang]);
  const antwort = useMemo(() => vorwaerts(lauf.netz, eingang), [lauf.netz, eingang]);
  const puls: Puls | null = lupe && phase && (phase.art === "vor" || phase.art === "zurueck")
    ? { nr: `${lupe.nr}-${lupe.phase}`, richtung: phase.art, schicht: phase.schicht, staerke: phase.art === "zurueck" ? lupe.z.grad.schuld[phase.schicht] : undefined }
    : null;
  // Die Landkarten sind das Teuerste: beim Üben nur bei jedem dritten Takt neu.
  const kartenTakt = laeuft ? Math.floor(lauf.takt / 3) : lauf.netz;
  const karten = useMemo(
    () => (mitBild ? null : { kante: KARTE, bilder: landkarte(netz, KARTE) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mitBild, kartenTakt, netz.form, lupe?.phase]);

  /* ── Malen ──────────────────────────────────────────────────────────── */

  function neuesBild(b: Bild) {
    setBild(b);
    setHerkunft(null);
    setUrteil(null);
    setLupe(null);
  }
  function einordnen(m: Miene) {
    const vorne = antwort.antwort;
    const ok = vorne === m;
    setUrteil({
      ok,
      text: ok
        ? `Richtig erkannt. Das Bild liegt jetzt ${inPruefung ? "in der Prüfung" : "im Übungsheft"}.`
        : `Das Netz hielt es für »${namen[vorne]}«. ${inPruefung ? "Das zählt jetzt in der Prüfung mit." : "Lass es weiterüben, das Bild liegt jetzt im Übungsheft."}`,
    });
    if (ok) setEigenesErkannt(true);
    setGemerkt(alt => [...alt.filter(istEigene), { b: bild.join(""), m, p: inPruefung }].slice(-MAX_EIGENE));
    setBild(leeresGesicht());
    setHerkunft(null);
  }

  const wahlGewichte = wahl && {
    werte: Array.from({ length: netz.form[wahl.schicht + 1] }, (_, k) => netz.w[wahl.schicht][k * netz.form[wahl.schicht] + wahl.neuron]),
    ziel: (k: number) => (wahl.schicht + 1 === netz.form.length - 1 ? `${ausgaenge[k].icon} ${ausgaenge[k].name}` : `Neuron ${k + 1} in Schicht ${wahl.schicht + 2}`),
  };
  const alles = erledigt >= auftrag.schritte.length;
  const verstellt = auftrag.id === "netz-hastig" && erledigt === 1 && aufbau.rate <= 3 && lauf.spruenge >= 3;
  const meineUebung = eigene.filter(e => !e.p).length;
  const text = lupe && phase ? erklaere(lupe.z, phase, namen, mitBild) : null;

  return (
    <div ref={huelle} className="flex flex-col gap-4">
      {/* ── Auftrag ─────────────────────────────────────────────────── */}
      <div className="card flex flex-col gap-3 p-4">
        <h2 className="font-black">🕸️ Dein Netz</h2>
        <p className="text-sm leading-relaxed text-muted">
          Bau ein eigenes neuronales Netz und bring ihm etwas bei. Es übt mit dem <b>Übungsheft</b>. Ob es
          wirklich etwas kann, zeigt die <b>Prüfung</b> mit Bildern, die es nie zum Üben bekommt.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Auftrag wählen">
          {AUFTRAEGE.map((a, i) => (
            <Chip key={a.id} an={i === nr} onClick={() => starteAuftrag(i)}>
              {a.icon} {a.titel}{geschafft.includes(a.id) && <span aria-label="geschafft"> ✓</span>}
            </Chip>
          ))}
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-page p-3">
          <p className="text-sm font-bold">{auftrag.frage}</p>
          <ol className="flex flex-col gap-1.5">
            {auftrag.schritte.map((s, i) => (
              <li key={s.text} className={`flex gap-2 text-sm ${i < erledigt ? "text-ok" : i === erledigt ? "" : "text-muted opacity-70"}`}>
                <span aria-label={i < erledigt ? "geschafft" : "offen"}>{i < erledigt ? "✅" : i === erledigt ? "👉" : "▫️"}</span>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
          {verstellt && (
            <Tipp text="Das Netz ist vom wilden Üben noch völlig verstellt. Drück »↺ Neu«, dann fängt es mit frischen Gewichten an." titel="Noch ein Handgriff">
              <p className="text-sm font-bold text-warn">💡 Das Netz ist vom wilden Üben noch völlig verstellt. Drück »↺ Neu«, dann fängt es mit frischen Gewichten an.</p>
            </Tipp>
          )}
          {alles && (
            <div className="flex flex-col gap-2 border-t border-line pt-2" role="status">
              <p className="text-sm leading-relaxed"><MitFachworten text={auftrag.fazit} /></p>
              {nr + 1 < AUFTRAEGE.length && (
                <button type="button" className="btn-primary self-start px-4 py-2" onClick={() => starteAuftrag(nr + 1)}>
                  Weiter: {AUFTRAEGE[nr + 1].icon} {AUFTRAEGE[nr + 1].titel} →
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Eingabe, Netz, Kurve ────────────────────────────────────── */}
      <div className="card grid gap-5 p-4 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        <section className="flex flex-col gap-2.5" aria-label="Eingabe">
          {mitBild ? <>
            <h3 className="text-sm font-black">✏️ Zeig ihm ein Gesicht</h3>
            <div className="flex items-start gap-3 lg:flex-col">
              <div className="w-[170px] shrink-0 sm:w-[200px] lg:w-full"><Malfeld bild={bild} onBild={neuesBild} /></div>
              <div className="flex flex-1 flex-col gap-2 text-xs">
                {istLeer(bild)
                  ? <p className="text-muted">Male zwei Augen und einen Mund. Das Netz rät schon beim Malen mit.</p>
                  : <p>Das Netz sagt: <b className="text-sm">{ausgaenge[antwort.antwort].icon} {namen[antwort.antwort]}</b>, {Math.round(antwort.werte[antwort.werte.length - 1][antwort.antwort] * 100)} %
                      {herkunft && <span className="block text-muted">Gemalt von {herkunft}</span>}</p>}
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={`${KNOPF} px-2.5 py-1.5 text-xs`} onClick={() => neuesBild(leeresGesicht())}>🧽 Leeren</button>
                  <button type="button" className={`${KNOPF} px-2.5 py-1.5 text-xs`} onClick={() => {
                    const g = PRUEFUNG[Math.floor(Math.random() * PRUEFUNG.length)];
                    neuesBild(g.bild); setHerkunft(`${NAME[g.hand]}, aus der Prüfung`);
                  }}>🎲 Beispiel</button>
                </div>
              </div>
            </div>
            {herkunft === null && !istLeer(bild) && (
              <div className="flex flex-col gap-1.5 rounded-xl border border-accent bg-accent/10 p-2.5">
                <span className="text-xs font-bold">Was hast du gemalt?</span>
                <div className="flex gap-1.5">
                  {MIENEN.map((m, i) => (
                    <button key={m.name} type="button" className={`${KNOPF} flex-1 px-1 py-1.5 text-xs`} onClick={() => einordnen(i as Miene)}>
                      <span className="block text-lg leading-none">{m.icon}</span>{m.name}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={inPruefung} onChange={e => setInPruefung(e.target.checked)} />
                  in die Prüfung statt ins Übungsheft
                </label>
              </div>
            )}
            {urteil && <p role="status" className={`text-xs font-bold ${urteil.ok ? "text-ok" : "text-warn"}`}>{urteil.ok ? "✓" : "✗"} {urteil.text}</p>}
          </> : <>
            <h3 className="text-sm font-black">🗺️ Was das Netz überall sagt</h3>
            <Karte netz={netz} karte={{ kante: KARTE, werte: karten!.bilder[karten!.bilder.length - 1][1] }} punkte={stoff.uebung}
              probe={probe} onProbe={p => { setProbe(p); setLupe(null); }} />
            <p className="text-xs text-muted">
              ● {namen[0]} · ■ {namen[1]}. Rot umrandet: falsch eingeordnet. Tippe ins Feld, der gestrichelte Kreis ist der Punkt,
              den das Netz gerade prüft.
            </p>
          </>}
        </section>

        <section className="flex min-w-0 flex-col gap-3" aria-label="Das Netz">
          <Buehne netz={netz} durchlauf={durchlauf} bild={mitBild} karten={karten} ausgaenge={ausgaenge}
            wahl={wahl} onWahl={setWahl} strom={laeuft} puls={puls} />
          <p className="text-[11px] text-muted">
            <b className="text-accent">━</b> spricht dafür · <b className="text-info">┅</b> spricht dagegen · dick = großes Gewicht · hell = hier
            läuft gerade viel durch · Zahl = wie laut das Neuron ist (0 bis 100). Tippe ein Neuron an.
          </p>

          {text && lupe ? (
            <div className="flex flex-col gap-2 rounded-xl border border-accent bg-accent/10 p-3">
              <div className="flex items-center gap-1" aria-hidden>
                {reihe.map((p, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= lupe.phase ? (p.art === "zurueck" ? "bg-bad" : "bg-accent") : "bg-surface-hover"}`} />)}
              </div>
              <div role="status" className="min-h-[5.5rem] text-sm leading-relaxed">
                <b className="block">🔍 {text.titel}</b><MitFachworten text={text.text} />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary px-4 py-2" onClick={lupeWeiter}>
                  {lupe.phase + 1 >= reihe.length ? "Noch ein Beispiel" : "Weiter ▸"}
                </button>
                {lupe.phase + 1 < reihe.length && !wenigerBewegung() && (
                  <button type="button" className={KNOPF} aria-pressed={lupe.auto} onClick={() => setLupe({ ...lupe, auto: !lupe.auto })}>
                    {lupe.auto ? "⏸ Selbst weiter" : "▶︎ Von allein"}
                  </button>
                )}
                <button type="button" className={KNOPF} onClick={() => setLupe(null)}>Zeitlupe beenden</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-primary px-4 py-2" disabled={!stoff.uebung.length} onClick={() => { setLupe(null); setLaeuft(l => !l); }}>
                {laeuft ? "⏸ Anhalten" : lauf.durchgaenge ? "▶︎ Weiter üben" : "▶︎ Üben lassen"}
              </button>
              <button type="button" className={KNOPF} onClick={() => vonVorn(aufbau)}>↺ Neu</button>
              <button type="button" className={KNOPF} onClick={() => vonVorn(aufbau, 1 + Math.floor(Math.random() * 99))} title="Andere Startgewichte würfeln">🎲 Startwert {lauf.seed}</button>
              <button type="button" className={KNOPF} disabled={!stoff.uebung.length} onClick={starteLupe}>🔍 Zeitlupe</button>
              <span className="flex items-center gap-1" role="group" aria-label="Tempo">
                {TEMPI.map((t, i) => (
                  <button key={t.id} type="button" aria-pressed={i === tempo} onClick={() => setTempo(i)}
                    className={`rounded-lg px-2 py-1 text-xs font-bold ${i === tempo ? "bg-accent/20 text-fg underline" : "text-muted hover:bg-surface-hover"}`}>{t.name}</button>
                ))}
              </span>
              {!stoff.uebung.length && <span className="text-xs font-bold text-warn">Das Übungsheft ist leer.</span>}
            </div>
          )}

          {wahl && wahlGewichte && (
            <div className="flex items-start gap-3 rounded-xl border border-line bg-page p-3 text-xs leading-relaxed">
              {mitBild && wahl.schicht === 1 && <Suchbild netz={netz} neuron={wahl.neuron} />}
              <div className="flex flex-col gap-1">
                <b className="text-sm">Schicht {wahl.schicht}, Neuron {wahl.neuron + 1}</b>
                <span className="text-muted">
                  {mitBild && wahl.schicht === 1
                    ? "Volle Kästchen machen es lauter, kleine Punkte leiser. So sieht das Muster aus, nach dem es sucht. Niemand hat es ihm vorgegeben."
                    : mitBild ? "Es sieht das Bild nicht mehr, sondern nur, wie laut die Neuronen davor sind."
                    : "Hell ist es dort, wo dieses Neuron anspringt."}
                </span>
                {wahlGewichte.werte.map((w, k) => (
                  <span key={k}>{w >= 0 ? "＋ spricht für" : "− spricht gegen"} <b>{wahlGewichte.ziel(k)}</b> <span className="font-mono text-muted">({w.toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 })})</span></span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="grid content-start gap-3 sm:grid-cols-2 lg:col-span-2 xl:col-span-1 xl:grid-cols-1" aria-label="Wie gut es schon ist">
          <div className="grid grid-cols-2 gap-2">
            {([["📓 Übungsheft", stand.uebung], ["📝 Prüfung", stand.pruefung]] as const).map(([name, m]) => (
              <div key={name} className="flex flex-col rounded-xl border border-line bg-page p-2.5">
                <span className="text-xs text-muted">{name}</span>
                <b className="text-2xl">{pz(m)}</b>
                <span className="text-xs text-muted">{m.richtig} von {m.von} richtig</span>
              </div>
            ))}
          </div>
          <Fehlerkurve verlauf={lauf.verlauf} />
        </section>
      </div>

      {/* ── Baukasten ───────────────────────────────────────────────── */}
      <div className="card grid gap-5 p-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-black">🧱 Bauplan</h3>
          {aufbau.verdeckt.map((n, i) => {
            const setze = (x: number) => aendere({ verdeckt: aufbau.verdeckt.map((v, k) => (k === i ? x : v)) });
            return (
              <div key={i} className="flex items-center gap-2 text-sm">
                <span className="w-20">Schicht {i + 1}</span>
                <button type="button" className={`${KNOPF} px-3 py-1`} aria-label={`Schicht ${i + 1}: ein Neuron weniger`} disabled={n <= 1} onClick={() => setze(n - 1)}>−</button>
                <b className="w-20 text-center">{n} {n === 1 ? "Neuron" : "Neuronen"}</b>
                <button type="button" className={`${KNOPF} px-3 py-1`} aria-label={`Schicht ${i + 1}: ein Neuron mehr`} disabled={n >= MAX_NEURONEN} onClick={() => setze(n + 1)}>+</button>
                {aufbau.verdeckt.length > 1 && (
                  <button type="button" className="px-1 text-muted hover:text-bad" aria-label={`Schicht ${i + 1} entfernen`} onClick={() => aendere({ verdeckt: aufbau.verdeckt.filter((_, k) => k !== i) })}>🗑</button>
                )}
              </div>
            );
          })}
          <button type="button" className={`${KNOPF} self-start`} disabled={aufbau.verdeckt.length >= MAX_SCHICHTEN}
            onClick={() => aendere({ verdeckt: [...aufbau.verdeckt, 4] })}>+ Schicht</button>
          <p className="text-xs text-muted">{stellschrauben(lauf.netz)} Zahlen zum Nachstellen (Gewichte und Schwellen). Ein neuer Bauplan fängt von vorn an.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-black">👣 Lernrate: {rateText(aufbau.rate)}</h3>
          <input type="range" min={0} max={RATEN.length - 1} step={1} value={RATEN.indexOf(aufbau.rate)} aria-label="Lernrate"
            aria-valuetext={rateText(aufbau.rate)} className="w-full accent-[var(--accent)]" onChange={e => aendere({ rate: RATEN[Number(e.target.value)] })} />
          <div className="flex justify-between text-xs text-muted"><span>winzige Schritte</span><span>riesige Sprünge</span></div>
          <p className="text-xs text-muted">Wie weit jedes Gewicht auf einmal rückt.</p>
          <h3 className="mt-1 text-sm font-black">🎯 Aufgabe</h3>
          <div className="flex flex-wrap gap-1.5">
            {AUFGABEN.map(a => (
              <Chip key={a.id} an={aufbau.aufgabe === a.id}
                onClick={() => aendere({ aufgabe: a.id, rate: a.id === "gesichter" ? 0.3 : 1 })}>{a.name}</Chip>
            ))}
          </div>
        </section>

        {mitBild && (
          <section className="flex flex-col gap-2 md:col-span-2 xl:col-span-1">
            <h3 className="text-sm font-black">📓 Übungsheft: {stoff.uebung.length} Zeichnungen</h3>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Wessen Zeichnungen">
              {[...HAENDE, { id: "ich" as const, name: `Du (${meineUebung})`, art: "deine eigenen" }].map(h => (
                <Chip key={h.id} an={aufbau.haende.includes(h.id)} title={h.art} onClick={() => aendere({
                  haende: aufbau.haende.includes(h.id) ? aufbau.haende.filter(x => x !== h.id) : [...aufbau.haende, h.id],
                })}>{h.name}</Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Menge">
              <span className="text-muted">je Person und Miene:</span>
              {MENGEN.map(m => <Chip key={m} an={aufbau.je === m} onClick={() => aendere({ je: m })}>{m}</Chip>)}
            </div>
            <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto rounded-lg border border-line bg-page p-1.5">
              {stoff.uebungBilder.map((g, i) => <Miniatur key={i} bild={g.bild} groesse={24} />)}
            </div>
            <p className="text-xs text-muted">Ada, Bo und Cem sind erfunden, ihre Zeichnungen hat ein Programm gewürfelt. Deine bleiben auf diesem Gerät.</p>
            {eigene.length > 0 && (
              <button type="button" className="self-start text-xs text-muted underline hover:text-bad"
                onClick={() => { if (confirm("Alle deine Zeichnungen löschen?")) setGemerkt([]); }}>🗑 Meine Zeichnungen löschen</button>
            )}
          </section>
        )}
      </div>

      {/* ── Prüfung, Person für Person ──────────────────────────────── */}
      {mitBild && (
        <div className="card flex flex-col gap-3 p-4">
          <h3 className="text-sm font-black">📝 Die Prüfung, für jede Person einzeln</h3>
          <div className="grid gap-3 lg:grid-cols-2">
            {([...HAENDE.map(h => h.id), "ich"] as Hand[]).filter(h => stand.jeHand[h]).map(h => {
              const m = stand.jeHand[h]!;
              return (
                <div key={h} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-sm">
                    <b className="w-10">{NAME[h]}</b>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-hover">
                      <span className="block h-full rounded-full bg-accent transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${quote(m) * 100}%` }} />
                    </span>
                    <b className="w-12 text-right font-mono">{pz(m)}</b>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {stoff.pruefungBilder.map((g, i) => g.hand === h && (
                      <button key={i} type="button" onClick={() => { neuesBild(g.bild); setHerkunft(`${NAME[h]}, aus der Prüfung`); }}
                        aria-label={`${NAME[h]}, ${MIENEN[g.miene].name}: ${stand.richtig[i] ? "richtig" : "falsch"} erkannt`}
                        className={`relative rounded-md border p-0.5 ${stand.richtig[i] ? "border-line" : "border-bad bg-bad/10"}`}>
                        <Miniatur bild={g.bild} groesse={26} />
                        {!stand.richtig[i] && <span className="absolute -right-1 -top-1.5 text-[11px] font-black text-bad" aria-hidden>✗</span>}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted">Tippe ein Bild an, dann siehst du oben, was es im Netz auslöst.</p>
        </div>
      )}

      {/* ── Unterschied zum Sprachmodell ────────────────────────────── */}
      <div className="card flex flex-col gap-2 p-4">
        <h3 className="text-sm font-black">💬 Ist das jetzt so etwas wie ChatGPT?</h3>
        <p className="text-sm leading-relaxed text-muted">
          Der Kern ist derselbe: Gewichte, ein Fehler, rückwärts verteilen, nachstellen. Alles andere ist anders.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead><tr className="border-b border-line"><th className="py-1.5 pr-3" /><th className="pr-3">Dein Netz</th><th>Ein großes Sprachmodell</th></tr></thead>
            <tbody className="align-top">
              {([
                ["Zahlen zum Nachstellen", `${stellschrauben(lauf.netz)}`, "Milliarden (GPT-3 von 2020: 175 Milliarden)"],
                ["Eingang", mitBild ? "100 Kästchen" : "zwei Zahlen", "Tokens, oft viele Tausend auf einmal"],
                ["Antwort", mitBild ? "eine von drei Mienen" : "eine von zwei Gruppen", "das nächste Token, immer wieder, bis ein Text dasteht"],
                ["Übt mit", "Beispielen, bei denen die Antwort dabeisteht", "riesigen Textmengen; die richtige Antwort ist das Token, das dort wirklich als Nächstes steht. Danach kommt ein Feinschliff mit Rückmeldungen von Menschen."],
                ["Bauart", "Schicht hinter Schicht", "Transformer: viele Schichten mit Attention"],
                ["Versteht es etwas?", "Nein, es kennt keine Freude, nur Kästchen.", "Auch dort wird gerechnet. Ob man das je »verstehen« nennen darf, ist umstritten."],
              ] as const).map(([a, b, c]) => (
                <tr key={a} className="border-b border-line/60"><th className="py-1.5 pr-3 font-bold">{a}</th><td className="py-1.5 pr-3">{b}</td><td className="py-1.5"><MitFachworten text={c} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Wissen thema="netzbau" />
    </div>
  );
}
