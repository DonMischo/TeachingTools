"use client";
/**
 * Simulation »Physiklabor« — der Baukasten.
 *
 * Aus wenigen Grundteilen und Verbindern baut man, was der Vorbereitungsraum
 * hergibt: Pendel, Hebel, Wippe, Flaschenzug — und was er nicht hergibt,
 * ein Trebuchet etwa. Zwei Modi, weil Umbauen und Ausprobieren sich im Weg
 * stehen:
 *
 * - **Bauen**: keine Uhr, nichts bewegt sich. Teile hinstellen, drehen,
 *   befestigen; alles bleibt, wo man es hinstellt, auch in der Luft.
 * - **Versuch**: aus dem Aufbau wird *einmal* eine Welt gebaut, und die
 *   läuft. Man greift Teile mit der Hand, löst Verbinder, verstellt Motoren.
 *   Zurück im Bauen steht alles wieder so da, wie man es aufgebaut hat.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  anschluesse, baueAus, baueEin, lageImAufbau, lageImPlan, merke, neuerVerlauf, rolleUnter, schnappe, setze,
  setzeGelenk, setzeLage, setzePlanlage,
  setzeAufhaengung, setzeTeilWerte,
  setzeVerbinderWerte,
  spanne, teileUnter, tue, verbinderUnter, vor, zurueck, zurWelt, type Lage, type Verlauf,
} from "@/lib/physik/kern/bearbeiten";
import {
  entferneVerbinder, fuegeTeilHinzu, neuerAufbau,
  type Aufbau, type TeilArt, type VerbinderArt,
} from "@/lib/physik/kern/modell";
import { Ablauf, spule, wende, type Eingabe } from "@/lib/physik/kern/ablauf";
import { Beobachter, type LaborEreignis } from "@/lib/physik/kern/ereignis";
import { BAUPLAENE, fuegeBauplanEin, umDenUrsprung, type Bauplan } from "@/lib/physik/kern/bauplan";
import { ladeAufbau, ladeBauplaene, speichereAufbau, speichereBauplaene } from "@/lib/physik/kern/speicher";
import { istElektrisch, standardWerteTeil, TEILE } from "@/lib/physik/kern/teile";
import { Aufzeichnung, messgroessen } from "@/lib/physik/kern/messen";
import { VERBINDER, verbinderTyp } from "@/lib/physik/kern/verbinder";
import { TAKT, Welt } from "@/lib/physik/kern/welt";
import { formatiere } from "@/lib/physik/einheiten";
import type { Blick, Punkt } from "@/lib/physik/typen";
import { Buehne, type Auswahl, type Bild, type Tafel } from "./buehne";
import { Buehne3D } from "./buehne3d";
import { EreignisKarte, Pins, Zeitleiste } from "./Ereignisse";
import { Energiebuch } from "./Energiebuch";
import { Aufgaben } from "./Aufgaben";
import { KlassePanel } from "./KlassePanel";
import { Kettenboerse } from "./Kettenboerse";
import { useKettenboerse } from "@/lib/physik/live";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { FREI, aufgabeErlaubt, bauplanErlaubt, teilErlaubt, type Vorgabe } from "@/lib/physik/klasse";
import { pruefe, type Aufgabe, type Pruefung, type Sterne } from "@/lib/physik/aufgaben";
import { useGemerkt } from "@/hooks/useGemerkt";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";
import { useSimStand } from "@/hooks/useSimStand";
import { geloest as standGeloest, leererSimStand, type SimStand } from "@/lib/simStand";
import { mitSternen } from "@/lib/physik/sitzung";
import { klingeln, ton as reinerTon } from "./klang";
import { Inspektor } from "./Inspektor";
import Schreiber from "./Schreiber";

type Werkzeug =
  | { art: "auswahl" }
  | { art: "teil"; teil: TeilArt }
  | { art: "verbinder"; verbinder: VerbinderArt }
  | { art: "bauplan"; plan: Bauplan };

const BILD_TOLERANZ = 8; // Pixel, in denen ein Verbinder als getroffen gilt
const DREHSCHRITT = Math.PI / 12; // 15°

export default function Baukasten({ action, speicherSchluessel = "geraet", vorgabe = FREI, klasse }: {
  action?: ReactNode;
  speicherSchluessel?: string;
  /** Was die Lehrkraft für diese Sitzung freigegeben hat (Schüler·innen); ohne Angabe ist alles frei. */
  vorgabe?: Vorgabe;
  /** Nur für die Lehrkraft: die Vorgabe der Sitzung ansehen und ändern. */
  klasse?: { vorgabe: Vorgabe; festlegen: (v: Vorgabe) => Promise<void> };
}) {
  // Der Verlauf trägt mit, zu welchem Speicherplatz er gehört — sonst
  // überschriebe der Speicher-Effekt unter StrictMode einen gespeicherten
  // Aufbau mit dem leeren Anfangsstand (siehe feedback_strictmode_speicher_race).
  const [stand, setStand] = useState<{ fuer: string | null; verlauf: Verlauf }>(
    () => ({ fuer: null, verlauf: neuerVerlauf(neuerAufbau()) }),
  );
  const aufbau = stand.verlauf.jetzt;
  const aendere = useCallback((f: (v: Verlauf) => Verlauf) => {
    setStand(alt => ({ ...alt, verlauf: f(alt.verlauf) }));
  }, []);

  const [werkzeug, setWerkzeug] = useState<Werkzeug>({ art: "auswahl" });
  const [auswahl, setAuswahl] = useState<Auswahl | null>(null);
  const [schwebt, setSchwebt] = useState<Auswahl | null>(null);
  const [spannStart, setSpannStart] = useState<Punkt | null>(null);
  /** Was der Messschreiber gerade zeigt — bleibt über »Von vorn« hinweg stehen. */
  const [gezeigt, setGezeigt] = useState<string[]>([]);
  /** Die Tafel: dunkle Werkbank zum Bauen, helle Seite zum Zeigen. */
  const [tafel, setTafel] = useState<Tafel>("werkbank");
  const [vollbild, setVollbild] = useState(false);
  /** Werkbank oder Schaltplan — zwei Lagen derselben Teile. */
  const [schaltplan, setSchaltplan] = useState(false);
  const aufzeichnung = useRef<Aufzeichnung | null>(null);
  /** Rollen, über die das Seil schon läuft, während man es aufzieht. */
  const [spannUeber, setSpannUeber] = useState<Punkt[]>([]);
  const [zeiger, setZeiger] = useState<Punkt | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [eigene, setEigene] = useState<Bauplan[]>([]);
  const [planName, setPlanName] = useState("");
  const [blick, setBlick] = useState<Blick>({ mitte: { x: 0, y: 0.7 }, skala: 320, breite: 800, hoehe: 520 });

  // Versuch
  const [versuch, setVersuch] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [durchlauf, setDurchlauf] = useState(0);
  const [takt, setTakt] = useState(0);
  const welt = useRef<Welt | null>(null);
  const geloest = useRef(new Set<string>());
  // Die Übergänge zwischen den Rechenwerken: Pins, Karte, Zeitleiste.
  const [ereignisse, setEreignisse] = useState<LaborEreignis[]>([]);
  const [gewaehlteE, setGewaehlteE] = useState<number | null>(null);
  // Lexis Rundgänge (src/module/physik/lexi.json)
  const lexi = useLexiEreignis();
  useLexiOrt(versuch ? "versuch" : "bauen");
  const [ansicht3d, setAnsicht3d] = useState(false);
  const [feldbild, setFeldbild] = useState(false);
  // Aufgaben: welche gerade gilt, wie die letzte Prüfung ausfiel, und die Sterne je Person.
  const [aufgabenOffen, setAufgabenOffen] = useState(false);
  const [klasseOffen, setKlasseOffen] = useState(false);
  const [boerseOffen, setBoerseOffen] = useState(false);
  const [aufgabe, setAufgabe] = useState<Aufgabe | null>(null);
  const [pruefung, setPruefung] = useState<Pruefung | null>(null);
  const [sterne, setSterne] = useGemerkt<Sterne>("physik-aufgaben-sterne", {});
  // Mit Sitzung sieht die Lehrkraft, wer welche Aufgabe mit wie vielen Sternen geschafft hat.
  const { aendern: meldeStand } = useSimStand<SimStand>("physik", leererSimStand, aufgabe ? `🎯 ${aufgabe.titel}` : null);
  const [elektrofeld, setElektrofeld] = useState(false);
  const elektrofeldRef = useRef(false);
  elektrofeldRef.current = elektrofeld;
  const feldbildRef = useRef(false);
  feldbildRef.current = feldbild;
  const [spulbar, setSpulbar] = useState(true);
  const [ton, setTon] = useState(true);
  const tonRef = useRef(true);
  tonRef.current = ton;
  const beobachter = useRef<Beobachter | null>(null);
  const ablauf = useRef<Ablauf | null>(null);
  const aufbauStart = useRef<Aufbau | null>(null);
  const buehne3d = useRef<Buehne3D | null>(null);

  const huelle = useRef<HTMLDivElement>(null);
  const buehne = useRef<Buehne | null>(null);
  const zieht = useRef<
    | { art: "teil"; id: string; griff: Punkt }
    | { art: "hand"; id: string }
    | { art: "blick"; start: Punkt; mitte: Punkt }
    | null
  >(null);

  // ── Laden und Speichern ─────────────────────────────────────────────────────
  useEffect(() => {
    setStand({ fuer: speicherSchluessel, verlauf: neuerVerlauf(ladeAufbau(speicherSchluessel)) });
    setEigene(ladeBauplaene(speicherSchluessel));
  }, [speicherSchluessel]);
  useEffect(() => {
    if (stand.fuer === speicherSchluessel) speichereAufbau(speicherSchluessel, stand.verlauf.jetzt);
  }, [speicherSchluessel, stand]);

  useEffect(() => {
    if (!fehler) return;
    const t = window.setTimeout(() => setFehler(null), 2800);
    return () => window.clearTimeout(t);
  }, [fehler]);

  // ── Bühne ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    const el = huelle.current;
    if (!el) return;
    let aus = false;
    const r = el.getBoundingClientRect();
    void Buehne.erzeuge(el, r.width, r.height).then(b => {
      if (aus) { b?.zerstoere(); return; }
      buehne.current = b;
      // Während die Bühne anlief, kann sich die Hülle verändert haben — ohne dass
      // der Beobachter etwas gemeldet hätte, weil er die alte Größe nie sah.
      const jetzt = el.getBoundingClientRect();
      b?.groesse(jetzt.width, jetzt.height);
      setTakt(x => x + 1);
    });
    const beobachter = new ResizeObserver(() => {
      const r2 = el.getBoundingClientRect();
      setBlick(b => ({ ...b, breite: Math.round(r2.width), hoehe: Math.round(r2.height) }));
      buehne.current?.groesse(r2.width, r2.height);
      buehne3d.current?.groesse(r2.width, r2.height);
    });
    beobachter.observe(el);
    return () => {
      aus = true;
      beobachter.disconnect();
      buehne.current?.zerstoere();
      buehne.current = null;
    };
  }, []);

  // Die 3D-Bühne gibt es nur zum Zuschauen und nur auf Wunsch: kein WebGL, keine Bühne.
  useEffect(() => {
    const el = huelle.current;
    if (!ansicht3d || !versuch || !el) return;
    let aus = false;
    const r = el.getBoundingClientRect();
    void Buehne3D.erzeuge(el, r.width, r.height).then(b => {
      if (aus) { b?.zerstoere(); return; }
      if (!b) {
        setAnsicht3d(false);
        setFehler("3D braucht WebGL — dieser Browser kann es gerade nicht.");
        return;
      }
      buehne3d.current = b;
      const jetzt = el.getBoundingClientRect();
      b.groesse(jetzt.width, jetzt.height);
      setTakt(x => x + 1);
    });
    return () => {
      aus = true;
      buehne3d.current?.zerstoere();
      buehne3d.current = null;
    };
  }, [ansicht3d, versuch]);

  // ── Versuch ─────────────────────────────────────────────────────────────────
  // Jeder Start und jedes »Von vorn« baut die Welt neu aus dem Aufbau.
  useEffect(() => {
    if (!versuch) return;
    const w = new Welt(aufbau);
    welt.current = w;
    geloest.current = new Set();
    aufzeichnung.current = new Aufzeichnung(messgroessen(aufbau));
    beobachter.current = new Beobachter(aufbau);
    ablauf.current = new Ablauf();
    aufbauStart.current = aufbau;
    setEreignisse([]);
    setGewaehlteE(null);
    setSpulbar(true);
    return () => {
      // Nach dem Spulen steht eine andere Welt im Ref als die, die hier gebaut wurde.
      welt.current?.zerstoere();
      w.zerstoere();
      welt.current = null;
    };
    // Der Aufbau ist im Versuch fest; neu gebaut wird nur bei Start und Neustart.
  }, [versuch, durchlauf]);

  const lageAusWelt: Lage = useCallback(t => {
    const z = welt.current?.zustand(t.id);
    return z ? { pos: { x: z.x, y: z.y }, winkel: z.winkel } : { pos: t.pos, winkel: t.winkel };
  }, []);
  const lage = schaltplan ? lageImPlan : versuch ? lageAusWelt : lageImAufbau;

  /**
   * Wie nah ein Anschluss sein muss, damit der Zeiger einrastet — in Pixeln,
   * nicht in Metern: es ist eine Frage des Zielens, nicht des Aufbaus.
   */
  const SCHNAPP = 14;
  const zeigeAnschluesse = !versuch && werkzeug.art === "verbinder"
    && (verbinderTyp(werkzeug.verbinder)?.punkte ?? 1) === 2;
  const schnapppunkt = useCallback(
    (p: Punkt) => (zeigeAnschluesse ? schnappe(aufbau, p, SCHNAPP / blick.skala, lage)?.welt ?? p : p),
    [aufbau, blick.skala, zeigeAnschluesse, lage],
  );

  const vorschau = useMemo<Bild["vorschau"]>(() => {
    if (versuch || !zeiger) return null;
    if (werkzeug.art === "verbinder" && spannStart) {
      const v = werkzeug.verbinder;
      if (v === "seil" || v === "feder" || v === "kabel") {
        return { art: "spannen", verbinder: v, von: spannStart, ueber: spannUeber, bis: schnapppunkt(zeiger) };
      }
    }
    if (werkzeug.art === "teil") {
      return { art: "teil", teil: { id: "vorschau", art: werkzeug.teil, pos: zeiger, winkel: 0, werte: standardWerteTeil(werkzeug.teil) } };
    }
    if (werkzeug.art === "bauplan") return null;
    return null;
  }, [versuch, zeiger, werkzeug, spannStart, spannUeber, schnapppunkt]);

  const bild = useCallback((): Bild => ({
    aufbau, lage, blick, auswahl, schwebt, vorschau, geloest: geloest.current,
    seillaenge: id => welt.current?.seillaenge(id),
    seilAblauf: id => welt.current?.seilAblauf(id),
    seilBahn: id => welt.current?.seilBahn(id),
    uebertemperatur: id => welt.current?.uebertemperatur(id) ?? 0,
    strahlen: () => welt.current?.strahlen() ?? [],
    feld: feldbildRef.current && welt.current ? p => welt.current!.feldBei(p) : undefined,
    stromstaerke: id => Math.abs(welt.current?.stromMessung(id).strom ?? 0),
    teilWert: (id, k) => welt.current?.teilWert(id, k),
    anschluesse: zeigeAnschluesse ? anschluesse(aufbau, lage).map(a => a.welt) : [],
    tafel,
    schaltplan,
    schall: id => welt.current?.schallLeistung(id),
    seil: id => welt.current?.seil(id),
    wanne: id => welt.current?.wanne(id),
    oszi: id => welt.current?.oszi(id),
    schallwellen: id => welt.current?.schallwellen(id) ?? [],
    empfang: id => welt.current?.empfang(id),
    carnot: id => welt.current?.carnot(id),
    kondensator: id => welt.current?.kondensator(id),
    feldlinien: elektrofeldRef.current && welt.current ? gr => welt.current!.feldlinien(gr) : undefined,
    funken: welt.current ? () => welt.current!.funken() : undefined,
    gas: id => { const z = welt.current?.gas(id); return z && { h: z.h, temperatur: z.temperatur, fluessig: z.dampf ? 1 - z.dampf.nDampf / z.dampf.nWasser : undefined }; },
    ladung: id => welt.current?.ladung(id),
    ausschlag: id => welt.current?.elektroskop(id)?.ausschlag,
    ablesung: id => {
      const t = aufbau.teile.find(x => x.id === id);
      if (!versuch || !welt.current || (t?.art !== "voltmeter" && t?.art !== "amperemeter" && t?.art !== "thermometer" && t?.art !== "zaehler")) return undefined;
      if (t.art === "zaehler") {
        const z = welt.current.zaehler(id);
        return z ? `${formatiere(z.p, "W")} · ${(z.energie / 3600).toFixed(3).replace(".", ",")} Wh` : undefined;
      }
      if (t.art === "thermometer") return `${(welt.current.temperatur(id) - 273.15).toFixed(1).replace(".", ",").replace("-", "−")} °C`;
      const m = welt.current.stromMessung(id);
      return t.art === "voltmeter" ? formatiere(m.spannung, "V") : formatiere(-m.strom || 0, "A");
    },
    leuchten: id => {
      const t = aufbau.teile.find(x => x.id === id);
      if (t?.art !== "lampe" && t?.art !== "led") return 0;
      const p = Math.abs(welt.current?.stromMessung(id).leistung ?? 0);
      return p / Math.max(0.01, t.werte.nennleistung ?? 1);
    },
  }), [aufbau, lage, blick, auswahl, schwebt, vorschau, tafel, zeigeAnschluesse, schaltplan]);
  // Die Schleife liest das jeweils neueste Bild über ein Ref. Hinge sie selbst
  // am Bild, finge sie bei jeder Zeigerbewegung neu an — und verlöre dabei
  // jedes Mal Rechenzeit, gerade wenn man etwas mit der Hand zieht.
  const bildRef = useRef(bild);
  bildRef.current = bild;
  const dreiD = useRef(false);
  dreiD.current = ansicht3d && versuch && !schaltplan;
  const zeichneBild = useCallback((b: Bild) => {
    const b3 = dreiD.current ? buehne3d.current : null;
    if (b3) b3.zeichne(b); else buehne.current?.zeichne(b);
  }, []);

  // Im Bauen wird gezeichnet, wenn sich etwas ändert; im Versuch je Bild.
  useEffect(() => {
    if (!versuch || !laeuft) zeichneBild(bild());
  }, [bild, versuch, laeuft, takt, ansicht3d, zeichneBild]);

  useEffect(() => {
    if (!versuch || !laeuft) return;
    let id = 0, vorher = performance.now(), rest = 0, bilder = 0;
    const rahmen = (jetzt: number) => {
      rest += Math.min(0.1, (jetzt - vorher) / 1000);
      vorher = jetzt;
      const w = welt.current;
      const neu: LaborEreignis[] = [];
      while (w && rest >= TAKT) {
        w.schritt();
        aufzeichnung.current?.nimmAuf(w);
        for (const e of beobachter.current?.beobachte(w) ?? []) {
          if (e.art === "bruch" || e.art === "geloest") geloest.current.add(e.von);
          neu.push(e);
        }
        rest -= TAKT;
      }
      if (neu.length) {
        setEreignisse(alt => [...alt, ...neu]);
        if (tonRef.current) {
          for (const e of neu) {
            const f = e.werte.find(w => w.name === "Tonhöhe")?.wert;
            if (e.art !== "schwingung" || f === undefined) continue;
            // Stimmgabel und Lautsprecher klingen rein, die Glocke mit ihren Obertönen.
            const art = (aufbauStart.current ?? aufbau).teile.find(x => x.id === e.von)?.art;
            if (art === "stimmgabel" || art === "lautsprecher") reinerTon(f); else klingeln(f);
          }
        }
      }
      zeichneBild(bildRef.current());
      // Die Werte im Inspektor laufen mit, aber nicht 60-mal je Sekunde.
      if (++bilder % 15 === 0) setTakt(x => x + 1);
      id = requestAnimationFrame(rahmen);
    };
    id = requestAnimationFrame(rahmen);
    return () => cancelAnimationFrame(id);
  }, [versuch, laeuft, zeichneBild]);

  const starteVersuch = () => {
    setWerkzeug({ art: "auswahl" });
    setSpannStart(null);
    setVersuch(true);
    setLaeuft(true);
    setDurchlauf(d => d + 1);
  };
  const zumBauen = () => {
    welt.current?.lasse();
    setVersuch(false);
    setLaeuft(false);
  };

  // Die Kettenbörse der Sitzung: nur mit Sitzung, sonst gibt es sie nicht.
  const liveZugang = useLiveZugang("physik");
  const boerse = useKettenboerse(liveZugang, (a) => {
    zumBauen();
    setAuswahl(null);
    aendere(v => tue(v, a));
  });

  const waehleAufgabe = (a: Aufgabe) => {
    zumBauen();
    setAufgabe(a);
    setPruefung(null);
    setAuswahl(null);
    aendere(v => tue(v, { ...a.start(), titel: a.titel }));
  };
  const pruefeAufgabe = () => {
    if (!aufgabe) return;
    // Geprüft wird in einem eigenen, frischen Lauf: was man gerade im Versuch
    // gesehen hat, spielt keine Rolle.
    const p = pruefe(aufgabe, aufbau);
    setPruefung(p);
    setSterne(s => (p.sterne > (s[aufgabe.id] ?? 0) ? { ...s, [aufgabe.id]: p.sterne } : s));
    meldeStand(s => mitSternen(
      standGeloest(s, aufgabe.id, p.sterne > 0, `${aufgabe.titel}: ${p.sterne > 0 ? "★".repeat(p.sterne) : "noch nicht geschafft"}`),
      aufgabe.id, p.sterne));
  };

  // ── Zeiger ──────────────────────────────────────────────────────────────────
  const weltpunkt = (e: React.PointerEvent | React.WheelEvent): Punkt => {
    const r = huelle.current!.getBoundingClientRect();
    return zurWelt({ x: e.clientX - r.left, y: e.clientY - r.top }, blick);
  };
  const toleranz = BILD_TOLERANZ / blick.skala;

  /**
   * Was unter dem Finger liegt. Achsen und Schrauben zuerst — sie sitzen *auf*
   * einem Teil und wären sonst nie zu treffen —, dann Teile, zuletzt Seile
   * und Federn. Ein Seil, das über ein Gewicht läuft, soll das Gewicht nicht
   * verdecken.
   */
  const treffer = (p: Punkt): Auswahl | null => {
    const punkt = verbinderUnter(aufbau, p, toleranz, lage, v => v.art === "achse" || v.art === "schraube");
    if (punkt) return { art: "verbinder", id: punkt.id };
    // Etwas Luft um dünne Teile: eine 4-cm-Stange ist beim Herauszoomen kaum
    // einen Bildpunkt breit und wäre sonst nicht zu treffen.
    const [t] = teileUnter(aufbau, p, lage, BILD_TOLERANZ / 2 / blick.skala);
    if (t) return { art: "teil", id: t.id };
    const linie = verbinderUnter(aufbau, p, toleranz, lage);
    return linie ? { art: "verbinder", id: linie.id } : null;
  };

  function beiDruck(e: React.PointerEvent) {
    const p = weltpunkt(e);
    huelle.current?.setPointerCapture?.(e.pointerId);

    if (versuch) {
      const t = treffer(p);
      setAuswahl(t);
      if (t?.art === "teil" && laeuft && welt.current?.greife(t.id, p)) {
        zieht.current = { art: "hand", id: t.id };
        return;
      }
      if (!t) zieht.current = { art: "blick", start: { x: e.clientX, y: e.clientY }, mitte: blick.mitte };
      return;
    }

    if (werkzeug.art === "teil") {
      const r = fuegeTeilHinzu(aufbau, werkzeug.teil, p, standardWerteTeil(werkzeug.teil));
      aendere(v => tue(v, r.aufbau));
      setAuswahl({ art: "teil", id: r.id });
      if (!e.shiftKey) setWerkzeug({ art: "auswahl" });
      return;
    }
    if (werkzeug.art === "bauplan") {
      const r = fuegeBauplanEin(aufbau, werkzeug.plan, p);
      aendere(v => tue(v, r.aufbau));
      setAuswahl(r.neu.length ? { art: "teil", id: r.neu[0] } : null);
      if (!e.shiftKey) setWerkzeug({ art: "auswahl" });
      return;
    }
    if (werkzeug.art === "verbinder") {
      const art = werkzeug.verbinder;
      if (art === "achse" || art === "schraube") {
        const r = setzeGelenk(aufbau, art, p);
        if ("fehler" in r) setFehler(r.fehler);
        else { aendere(v => tue(v, r.aufbau)); setAuswahl({ art: "verbinder", id: r.id }); }
        return;
      }
      if (!spannStart) { setSpannStart(schnapppunkt(p)); setSpannUeber([]); return; }
      // Tippt man ein Seil in die Mitte einer Scheibe, läuft es dort *über*
      // sie und geht weiter — am Rand getroffen wird es angebunden.
      if (art === "seil" && rolleUnter(aufbau, p)) { setSpannUeber([...spannUeber, p]); return; }
      const r = spanne(aufbau, art, spannStart, p, spannUeber, SCHNAPP / blick.skala);
      setSpannStart(null);
      setSpannUeber([]);
      if ("fehler" in r) setFehler(r.fehler);
      else { aendere(v => tue(v, r.aufbau)); setAuswahl({ art: "verbinder", id: r.id }); }
      return;
    }

    const t = treffer(p);
    setAuswahl(t);
    if (t?.art === "teil") {
      const teil = aufbau.teile.find(x => x.id === t.id)!;
      aendere(merke);
      zieht.current = { art: "teil", id: t.id, griff: { x: p.x - teil.pos.x, y: p.y - teil.pos.y } };
    } else if (!t) {
      zieht.current = { art: "blick", start: { x: e.clientX, y: e.clientY }, mitte: blick.mitte };
    }
  }

  function beiBewegung(e: React.PointerEvent) {
    const p = weltpunkt(e);
    setZeiger(p);
    const z = zieht.current;
    if (!z) {
      setSchwebt(treffer(p));
      return;
    }
    if (z.art === "hand") {
      welt.current?.ziehe(p);
      // Erst wer wirklich zieht, macht den Versuch unwiederholbar — ein bloßes Antippen nicht.
      if (ablauf.current?.spulbar) {
        ablauf.current.unspulbar();
        setSpulbar(false);
      }
    } else if (z.art === "teil") {
      const ziel = { x: p.x - z.griff.x, y: p.y - z.griff.y };
      aendere(v => setze(v, schaltplan ? setzePlanlage(v.jetzt, z.id, ziel) : setzeLage(v.jetzt, z.id, ziel)));
    }
    else {
      setBlick(b => ({
        ...b,
        mitte: { x: z.mitte.x - (e.clientX - z.start.x) / b.skala, y: z.mitte.y + (e.clientY - z.start.y) / b.skala },
      }));
    }
  }

  /**
   * Ein Bauteil, das auf einem Kabel liegt, wird eingebaut.
   *
   * Beim Loslassen geprüft, nicht beim Ziehen: sonst schnitte man beim
   * Vorbeiziehen jedes Kabel auf, über das man kommt.
   */
  function baueGegebenenfallsEin(id: string) {
    // Im Verlauf nachsehen, nicht im Zustand dieser Wiedergabe: das Teil ist
    // gerade eben verschoben worden, und davon weiß `aufbau` hier noch nichts.
    aendere(v => {
      const a = v.jetzt;
      const t = a.teile.find(x => x.id === id);
      if (!t || !istElektrisch(t.art)) return v;
      const wo = schaltplan ? lageImPlan : lageImAufbau;
      const kabel = verbinderUnter(a, wo(t).pos, 0.04, wo, x => x.art === "kabel");
      if (!kabel || kabel.a.teil === id || kabel.b.teil === id) return v;
      return tue(v, baueEin(a, id, kabel.id));
    });
  }

  function beiLoslassen() {
    const z = zieht.current;
    if (z?.art === "hand") welt.current?.lasse();
    if (z?.art === "teil") baueGegebenenfallsEin(z.id);
    zieht.current = null;
  }

  /**
   * Zoomen mit dem Rad — um den Zeiger herum, der Punkt darunter bleibt.
   *
   * Von Hand angemeldet und nicht über `onWheel`: React meldet Rad-Ereignisse
   * passiv an, und passiv lässt sich das Blättern der Seite nicht abstellen.
   * Am Rad drehen scrollte dann die Seite, statt die Werkbank zu zoomen.
   */
  useEffect(() => {
    const el = huelle.current;
    if (!el) return;
    const amRad = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setBlick(b => {
        const p = zurWelt({ x: e.clientX - r.left, y: e.clientY - r.top }, b);
        const skala = Math.min(4000, Math.max(30, b.skala * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
        const k = b.skala / skala;
        return { ...b, skala, mitte: { x: p.x + (b.mitte.x - p.x) * k, y: p.y + (b.mitte.y - p.y) * k } };
      });
    };
    el.addEventListener("wheel", amRad, { passive: false });
    return () => el.removeEventListener("wheel", amRad);
  }, []);

  // ── Tastatur ────────────────────────────────────────────────────────────────
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement | null;
      if (ziel && (ziel.tagName === "INPUT" || ziel.tagName === "TEXTAREA" || ziel.tagName === "SELECT")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !versuch) {
        e.preventDefault();
        aendere(e.shiftKey ? vor : zurueck);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !versuch) {
        e.preventDefault();
        aendere(vor);
        return;
      }
      if (e.key === "Escape") {
        if (vollbild) setVollbild(false);
        setWerkzeug({ art: "auswahl" });
        setSpannStart(null);
        setSpannUeber([]);
        return;
      }
      if (versuch) return;
      // Was unter dem Zeiger liegt, geht vor: so wird man ein Kabel los, ohne
      // es erst anzuklicken — hinzeigen und Entf drücken.
      const weg = schwebt ?? auswahl;
      if (weg && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        aendere(v => tue(v, weg.art === "teil" ? baueAus(v.jetzt, weg.id) : entferneVerbinder(v.jetzt, weg.id)));
        if (auswahl && auswahl.id === weg.id) setAuswahl(null);
        setSchwebt(null);
        return;
      }
      if (!auswahl) return;
      if (auswahl.art === "teil" && (e.key === "r" || e.key === "R")) {
        const t = aufbau.teile.find(x => x.id === auswahl.id);
        if (t) aendere(v => tue(v, setzeLage(v.jetzt, t.id, t.pos, t.winkel + (e.shiftKey ? -DREHSCHRITT : DREHSCHRITT))));
      }
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [versuch, auswahl, aufbau, aendere]);

  // ── Aktionen des Inspektors ─────────────────────────────────────────────────
  /** Eine Eingabe im Versuch: wirkt sofort und wird für das Zurückspulen aufgezeichnet. */
  const gib = (e: Eingabe) => {
    const w = welt.current;
    if (!w) return;
    ablauf.current?.nimm(e);
    wende(w, e);
  };

  /** Den Versuch bis zur Zeit `t` neu aufbauen — gleicher Aufbau, gleiche Eingaben, gleicher Verlauf. */
  const springe = (t: number) => {
    const start = aufbauStart.current, a = ablauf.current;
    lexi(ereignisName("erkundet", "spulen"));
    if (!start || !a || !a.spulbar) return;
    setLaeuft(false);
    const aufz = new Aufzeichnung(messgroessen(start));
    const r = spule(start, a.eingaben, t, w => aufz.nimmAuf(w));
    welt.current?.zerstoere();
    welt.current = r.welt;
    beobachter.current = r.beobachter;
    aufzeichnung.current = aufz;
    // Was danach kam, wird neu geschrieben.
    a.eingaben = a.eingaben.filter(e => e.t < r.welt.t - 1e-9);
    geloest.current = new Set(r.ereignisse.filter(e => e.art === "bruch" || e.art === "geloest").map(e => e.von));
    setEreignisse(r.ereignisse);
    setTakt(x => x + 1);
  };

  const aktionen = {
    teilWerte: (id: string, w: Record<string, number>) => {
      aendere(v => tue(v, setzeTeilWerte(v.jetzt, id, w)));
      // Bedienelemente wirken auch im laufenden Versuch: der Schalter legt um,
      // die Spannung steigt, ohne dass der Aufbau neu gebaut wird.
      if (versuch) gib({ t: welt.current?.t ?? 0, art: "wert", teil: id, werte: w });
    },
    verbinderWerte: (id: string, w: Record<string, number>) => {
      aendere(v => tue(v, setzeVerbinderWerte(v.jetzt, id, w)));
      // Bedienelemente wirken auch im laufenden Versuch.
      if (versuch && w.drehzahl !== undefined) gib({ t: welt.current?.t ?? 0, art: "drehzahl", verbinder: id, drehzahl: w.drehzahl });
    },
    drehe: (id: string, winkel: number) => {
      const t = aufbau.teile.find(x => x.id === id);
      if (t) aendere(v => tue(v, setzeLage(v.jetzt, id, t.pos, winkel)));
    },
    anWand: (id: string, art: "schraube" | "achse" | null, stelle = 0) =>
      aendere(v => tue(v, setzeAufhaengung(v.jetzt, id, art, stelle))),
    entferne: (a: Auswahl) => {
      // Ein Bauteil aus der Leitung nehmen schließt sie wieder.
      aendere(v => tue(v, a.art === "teil" ? baueAus(v.jetzt, a.id) : entferneVerbinder(v.jetzt, a.id)));
      setAuswahl(null);
    },
    loese: (id: string) => {
      gib({ t: welt.current?.t ?? 0, art: "loese", verbinder: id });
      geloest.current.add(id);
      setTakt(x => x + 1);
    },
  };

  const hinweis = werkzeug.art === "bauplan"
    ? `${werkzeug.plan.beschreibung} Auf die Wand tippen, wo er hin soll.`
    : werkzeug.art === "verbinder"
    ? (spannStart
        ? (werkzeug.verbinder === "seil"
            ? "Jetzt das Ende antippen — oder die Mitte einer Scheibe, dann läuft das Seil über sie."
            : "Jetzt das Ende antippen.")
        : verbinderTyp(werkzeug.verbinder)?.hinweis)
    : werkzeug.art === "teil"
      ? "Auf die Wand tippen, wo es hin soll. Mit Umschalt bleibt das Werkzeug für das nächste."
      : versuch
        ? "Teile greifen und werfen, Verbinder antippen zum Lösen."
        : schwebt?.art === "verbinder"
          ? "Entf entfernt diese Verbindung."
          : "Teile ziehen, mit R drehen, Entf entfernt (auch das, worauf der Zeiger liegt). Strg+Z macht rückgängig.";

  const messGroessen = useMemo(() => messgroessen(aufbau), [aufbau]);
  const gewaehltesEreignis = ereignisse.find(e => e.nr === gewaehlteE) ?? null;
  // Der erste Stoß, der nicht der Boden ist, hat die Kette angestoßen.
  const ausloeserEnergie = ereignisse.find(e => e.art === "stoss" && e.von !== "boden" && e.nach !== "boden")
    ?.werte.find(w => w.name === "Bewegungsenergie")?.wert;

  const knopf = "rounded-xl border border-[var(--border)] px-3 py-2 text-sm";
  const aktivKnopf = (an: boolean) => `${knopf} ${an ? "border-[var(--accent)] text-[var(--accent)] font-bold" : "text-[var(--text-muted)] hover:text-[var(--text)]"}`;

  return (
    <div className={vollbild
      ? "fixed inset-0 z-50 flex flex-col gap-3 p-3 overflow-auto bg-[var(--bg,#0f172a)]"
      : "flex flex-col gap-4 p-4 sm:p-6 max-w-7xl mx-auto w-full"}>
      <div className={`flex items-start justify-between gap-3 flex-wrap ${vollbild ? "hidden" : ""}`}>
        <div>
          <h1 className="text-2xl font-black tracking-tight">🔬 Physiklabor</h1>
          <p className="text-[var(--text-muted)] text-sm mt-1 max-w-2xl">
            Ein Baukasten aus Brettern, Stangen, Gewichten, Achsen, Seilen und Federn — daraus wird ein Pendel,
            eine Wippe, ein Flaschenzug. Oder ein Trebuchet.
          </p>
        </div>
        <div className="flex items-center gap-2">{action}</div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input
          value={aufbau.titel}
          disabled={versuch}
          onChange={e => aendere(v => setze(v, { ...v.jetzt, titel: e.target.value }))}
          aria-label="Name des Aufbaus"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-bold min-w-48"
        />
        <div className="inline-flex rounded-xl border border-[var(--border)] overflow-hidden" role="group" aria-label="Modus">
          <button onClick={zumBauen} aria-pressed={!versuch}
            className={`px-3 py-2 font-bold ${!versuch ? "bg-[var(--accent)] text-[var(--accent-text,#111)]" : "text-[var(--text-muted)]"}`}
          >🛠️ Bauen</button>
          <button onClick={starteVersuch} aria-pressed={versuch}
            className={`px-3 py-2 font-bold ${versuch ? "bg-[var(--accent)] text-[var(--accent-text,#111)]" : "text-[var(--text-muted)]"}`}
          >🧪 Versuch</button>
        </div>
        {liveZugang && (
          <button onClick={() => setBoerseOffen(o => !o)} aria-pressed={boerseOffen}
            className={`${knopf} ${boerseOffen ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
            title="Ketten mit der Klasse teilen">
            🔗 Ketten
          </button>
        )}
        {klasse && (
          <button onClick={() => setKlasseOffen(o => !o)} aria-pressed={klasseOffen}
            className={`${knopf} ${klasseOffen ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
            title="Teile und Aufgaben für die Klasse freigeben">
            👩‍🏫 Klasse
          </button>
        )}
        <button onClick={() => setAufgabenOffen(o => !o)} aria-pressed={aufgabenOffen}
          className={`${knopf} ${aufgabenOffen ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
          title="Aufgaben mit Zielen und Sternen">
          🎯 Aufgaben
        </button>
        <button onClick={() => setSchaltplan(s => !s)} aria-pressed={schaltplan} className={knopf}
          title="Dieselben Bauteile als Schaltplan — dort liegen sie, wo man sie hinschiebt.">
          {schaltplan ? "🔌 Schaltplan" : "🔧 Aufbau"}
        </button>
        <button onClick={() => setTafel(t => (t === "werkbank" ? "schulbuch" : "werkbank"))}
          aria-pressed={tafel === "schulbuch"} className={knopf}
          title="Zwischen Werkbank und Schulbuchseite umschalten">
          {tafel === "schulbuch" ? "📖 Schulbuch" : "🛠️ Werkbank"}
        </button>
        <button onClick={() => setVollbild(v => !v)} aria-pressed={vollbild} className={knopf}>
          {vollbild ? "✕ Vollbild beenden" : "⛶ Vollbild"}
        </button>
        {versuch ? (
          <>
            <button onClick={() => setLaeuft(l => !l)} aria-pressed={laeuft} className={`${knopf} font-bold`}>
              {laeuft ? "⏸️ Anhalten" : "▶️ Laufen"}
            </button>
            <button onClick={() => { setDurchlauf(d => d + 1); setLaeuft(true); }} className={knopf}>⏮️ Von vorn</button>
            {aufbau.teile.some(t => t.art === "magnet" || t.art === "spule") && (
              <button onClick={() => { if (!feldbild) lexi(ereignisName("erkundet", "feldbild")); setFeldbild(x => !x); }} aria-pressed={feldbild} disabled={schaltplan || ansicht3d}
                className={`${knopf} disabled:opacity-40 ${feldbild ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
                title="Eisenfeilspäne: zeigt das Magnetfeld (2D)">
                🧲 Feld
              </button>
            )}
            {aufbau.teile.some(t => t.art === "ladung" || t.art === "elektroskop") && (
              <button onClick={() => { if (!elektrofeld) lexi(ereignisName("erkundet", "feldlinien")); setElektrofeld(x => !x); }} aria-pressed={elektrofeld} disabled={schaltplan || ansicht3d}
                className={`${knopf} disabled:opacity-40 ${elektrofeld ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
                title="Elektrische Feldlinien: von Plus nach Minus (2D)">
                ⚡ Feldlinien
              </button>
            )}
            <button onClick={() => setTon(x => !x)} aria-pressed={ton} className={knopf}
              title="Glocken und andere Schallquellen klingen lassen">
              {ton ? "🔊 Ton" : "🔇 Ton aus"}
            </button>
            <button onClick={() => setAnsicht3d(a => !a)} aria-pressed={ansicht3d} disabled={schaltplan}
              className={`${knopf} disabled:opacity-40 ${ansicht3d ? "border-[var(--accent)] text-[var(--accent)] font-bold" : ""}`}
              title="Das Diorama in 3D: Licht, Schatten, Glühen. Zum Zuschauen — gebaut wird in 2D.">
              🎬 3D
            </button>
          </>
        ) : (
          <>
            <button onClick={() => aendere(zurueck)} disabled={!stand.verlauf.vorher.length} className={`${knopf} disabled:opacity-40`} title="Strg+Z">↶ Rückgängig</button>
            <button onClick={() => aendere(vor)} disabled={!stand.verlauf.nachher.length} className={`${knopf} disabled:opacity-40`} title="Strg+Y">↷ Wiederholen</button>
            <button onClick={() => { aendere(v => tue(v, { ...neuerAufbau(), titel: v.jetzt.titel })); setAuswahl(null); }} className={aktivKnopf(false)}>
              🧹 Tisch abräumen
            </button>
          </>
        )}
      </div>

      {liveZugang && boerseOffen && (
        <Kettenboerse boerse={boerse} leer={!aufbau.teile.length} onTeilen={() => boerse.teilen(aufbau)} onZu={() => setBoerseOffen(false)} />
      )}
      {klasse && klasseOffen && <KlassePanel vorgabe={klasse.vorgabe} festlegen={klasse.festlegen} onZu={() => setKlasseOffen(false)} />}
      {aufgabenOffen && (
        <Aufgaben aktiv={aufgabe} sichtbar={a => aufgabeErlaubt(vorgabe, a)} sterne={sterne} pruefung={pruefung} beschaeftigt={false}
          onWaehle={waehleAufgabe} onAlle={() => { setAufgabe(null); setPruefung(null); }}
          onPruefe={pruefeAufgabe} onZu={() => setAufgabenOffen(false)} />
      )}

      <div className={`grid grid-cols-1 gap-4 ${vollbild ? "lg:grid-cols-[11rem_1fr_15rem] grow min-h-0" : "lg:grid-cols-[12rem_1fr_17rem]"}`}>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 flex flex-col gap-3 max-h-[80vh] overflow-y-auto">
          {versuch && (
            <p className="rounded-xl bg-[var(--surface-hover)] p-2 text-xs text-[var(--text-muted)]">
              Im Versuch ist der Aufbau fest. <button onClick={zumBauen} className="font-bold text-[var(--accent)] underline">Zum Bauen</button>
            </p>
          )}
          <button onClick={() => setWerkzeug({ art: "auswahl" })} disabled={versuch}
            className={`${aktivKnopf(werkzeug.art === "auswahl" && !versuch)} text-left disabled:opacity-40`}>↖ Auswählen</button>
          <Gruppe titel="Teile">
            {TEILE.filter(t => teilErlaubt(vorgabe, t.art)).map(t => (
              <button key={t.art} disabled={versuch} aria-label={`${t.name} hinstellen`}
                onClick={() => { setWerkzeug({ art: "teil", teil: t.art }); setSpannStart(null); }}
                className={`${aktivKnopf(werkzeug.art === "teil" && werkzeug.teil === t.art)} text-left flex gap-2 disabled:opacity-40`}>
                <span aria-hidden="true">{t.icon}</span>{t.name}
              </button>
            ))}
          </Gruppe>
          <Gruppe titel="Baupläne">
            {[...BAUPLAENE, ...eigene].filter(p => bauplanErlaubt(vorgabe, p)).map(p => (
              <div key={p.id} className="flex gap-1">
                <button
                  disabled={versuch}
                  aria-label={`${p.name} einfügen`}
                  title={p.beschreibung}
                  onClick={() => { setWerkzeug({ art: "bauplan", plan: p }); setSpannStart(null); }}
                  className={`${aktivKnopf(werkzeug.art === "bauplan" && werkzeug.plan.id === p.id)} text-left flex gap-2 grow disabled:opacity-40`}
                >
                  <span aria-hidden="true">{p.icon}</span>{p.name}
                </button>
                {eigene.some(e => e.id === p.id) && (
                  <button
                    disabled={versuch}
                    aria-label={`${p.name} löschen`}
                    onClick={() => {
                      const rest = eigene.filter(e => e.id !== p.id);
                      setEigene(rest);
                      speichereBauplaene(speicherSchluessel, rest);
                    }}
                    className="rounded-xl border border-[var(--border)] px-2 text-[var(--text-muted)] hover:text-bad disabled:opacity-40"
                  >×</button>
                )}
              </div>
            ))}
            {!versuch && aufbau.teile.length > 0 && (
              <div className="flex gap-1 mt-1">
                <input
                  value={planName}
                  onChange={e => setPlanName(e.target.value)}
                  placeholder="Als Bauplan sichern"
                  aria-label="Name für den Bauplan"
                  className="min-w-0 grow rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
                />
                <button
                  aria-label="Aufbau als Bauplan sichern"
                  disabled={!planName.trim()}
                  onClick={() => {
                    const plan: Bauplan = {
                      id: `eigen-${Date.now()}`,
                      name: planName.trim(),
                      icon: "📐",
                      beschreibung: `Eigener Bauplan: ${aufbau.teile.length} Teile.`,
                      aufbau: umDenUrsprung(aufbau),
                    };
                    const rest = [...eigene, plan];
                    setEigene(rest);
                    speichereBauplaene(speicherSchluessel, rest);
                    setPlanName("");
                  }}
                  className="rounded-xl border border-[var(--border)] px-2 py-1 text-xs disabled:opacity-40"
                >💾</button>
              </div>
            )}
          </Gruppe>
          <Gruppe titel="Verbinder">
            {VERBINDER.map(v => (
              <button key={v.art} disabled={versuch} aria-label={`${v.name} setzen`}
                onClick={() => { setWerkzeug({ art: "verbinder", verbinder: v.art }); setSpannStart(null); setSpannUeber([]); }}
                className={`${aktivKnopf(werkzeug.art === "verbinder" && werkzeug.verbinder === v.art)} text-left flex gap-2 disabled:opacity-40`}>
                <span aria-hidden="true">{v.icon}</span>{v.name}
              </button>
            ))}
          </Gruppe>
        </div>

        <div className="flex flex-col gap-2 min-w-0">
          <div
            ref={huelle}
            aria-label="Werkbank"
            role="application"
            className="relative rounded-2xl overflow-hidden border border-[var(--border)] touch-none"
            style={{
              height: vollbild ? "calc(100vh - 9rem)" : "min(80vh, 840px)",
              minHeight: 360,
              background: tafel === "schulbuch" ? "#faf7f0" : "#1c2535",
              cursor: werkzeug.art === "auswahl" ? (schwebt ? "grab" : "default") : "crosshair",
            }}
            onPointerDown={beiDruck}
            onPointerMove={beiBewegung}
            onPointerUp={beiLoslassen}
            onPointerCancel={beiLoslassen}
            onPointerLeave={() => { beiLoslassen(); setZeiger(null); setSchwebt(null); }}
          >
            {fehler && (
              <div role="alert" className="absolute left-1/2 -translate-x-1/2 top-3 rounded-xl bg-surface border border-bad/50 px-4 py-2 text-xs font-bold text-bad">
                {fehler}
              </div>
            )}
            {versuch && (
              <Pins ereignisse={ereignisse} blick={blick} jetzt={welt.current?.t ?? 0}
                gewaehlt={gewaehlteE}
                onWaehle={n => { if (n !== null) lexi(ereignisName("erkundet", "ereignis")); setGewaehlteE(n); }} />
            )}
            {aufbau.teile.length === 0 && !versuch && (
              <p className="absolute inset-0 flex items-center justify-center pointer-events-none text-sm text-muted text-center px-6">
                Die Wand ist leer. Links ein Teil wählen und auf die Wand tippen.
              </p>
            )}
          </div>
          {versuch && (
            <>
              <Zeitleiste ereignisse={ereignisse} jetzt={welt.current?.t ?? 0} gewaehlt={gewaehlteE}
                spulbar={spulbar} onWaehle={setGewaehlteE} onSpringe={springe} />
              {(welt.current?.energie().quelle ?? 0) > 0 && (
                <Energiebuch bilanz={welt.current!.energie()} ausloeser={ausloeserEnergie} />
              )}
              {gewaehltesEreignis && (
                <EreignisKarte ereignis={gewaehltesEreignis} spulbar={spulbar}
                  onSpule={() => springe(gewaehltesEreignis.t)} onZu={() => setGewaehlteE(null)} />
              )}
            </>
          )}
          <p className="text-xs text-[var(--text-muted)]" role="status">{hinweis}</p>
        </div>

        <Inspektor
          aufbau={aufbau}
          auswahl={auswahl}
          versuch={versuch}
          welt={welt.current}
          geloest={geloest.current}
          takt={takt}
          aktionen={aktionen}
        />
      </div>

      {versuch && (
        <Schreiber
          groessen={messGroessen}
          bus={aufzeichnung.current?.bus ?? null}
          gewaehlt={gezeigt}
          onGewaehlt={setGezeigt}
          takt={takt}
        />
      )}
    </div>
  );
}

function Gruppe({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)] mb-1">{titel}</div>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}
