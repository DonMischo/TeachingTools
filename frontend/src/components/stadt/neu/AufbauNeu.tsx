"use client";
/**
 * Reiter »Aufbau«, Fassung »neu«: Man setzt Marktplatz, Dienste und Betriebe; Häuser mit Gärten und Straßen
 * wachsen darum herum, steigen in Ständen auf und brauchen dafür Warenketten (lib/stadt/neu).
 * 1 Schritt = 1 Sekunde bei Tempo 1. Spielstand im Browser je Spieler und Gelände.
 * Dieselbe Karte trägt auch »Sandkasten« (alles frei) und die Aufträge in »Planen« (NeuPlanen.tsx).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import * as THREE from "three";
import type { Gelaende } from "@/lib/gelaende/gelaende";
import { bau, DOMBAU, RAENGE, STAENDE, WAREN, type BauArt, type Ware } from "@/lib/stadt/neu/regeln";
import { BAU_GRUPPEN, BAU_ZEICHEN, LAGE_TEXT, STAND_FARBE, WARE_NAME, wozu } from "@/lib/stadt/neu/namen";
import { hausInfo, rat, type Punkt } from "@/lib/stadt/neu/rat";
import { ausText, alsText } from "@/lib/stadt/neu/speicher";
import {
  abreissbar, baue, bauland, BAULAND_MIN, bedarf, besetzung, bewohner, naechsteZiele, neueWelt, pruefe, reichweite, reisseAb, schritt,
  type Pruefung, type Welt,
} from "@/lib/stadt/neu/welt";
import { ladeWeltModelle, weltModelle } from "@/components/gebaeude/frei/modelle";
import { hoeheGlatt } from "../aufbau/gelaende";
import { ladeModelle, NeuSzene } from "./szene";
import { steuerung, type Steuerung } from "./kamera";

const chip = (an: boolean) => `px-2.5 py-1 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;
const zahl = (n: number) => Math.floor(n).toLocaleString("de-DE");
const kasten = "rounded-xl border border-line bg-surface/95 shadow-lg backdrop-blur-sm";

const speicherplatz = (wer: string, g: Gelaende, zusatz: string) =>
  `hp_aufbau_neu_${wer}_${g.wahl.art}_${g.wahl.seed}_${g.wahl.relief}_${g.wahl.fluss ? 1 : 0}_${(g.wahl.merkmale ?? []).join("+")}${zusatz && `_${zusatz}`}`;

interface Ziel { art: BauArt; i: number; j: number; pr: Pruefung; x: number; y: number }
type Auswahl = { bau: number } | { haus: number } | null;

export default function AufbauNeu({ g, speicherSchluessel = "geraet", melde, sandkasten = false, platzZusatz = "", tafel }: {
  g: Gelaende; speicherSchluessel?: string; melde?: (text: string) => void;
  /** alles frei und umsonst */
  sandkasten?: boolean;
  /** eigener Spielstand neben dem Aufbau; bei Wechsel die Komponente neu einhängen (key) */
  platzZusatz?: string;
  /** Spalte neben der Karte, bekommt die laufende Stadt */
  tafel?: (welt: Welt) => ReactNode;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const karte = useRef<HTMLDivElement>(null);
  const welt = useRef<Welt>(neueWelt(g, g.wahl.seed, sandkasten));
  const platz = useRef(speicherplatz(speicherSchluessel, g, platzZusatz));
  const drei = useRef<{ szene: NeuSzene; st: Steuerung } | null>(null);
  const signatur = useRef("");
  const bilanz = useRef({ steuern: 0, unterhalt: 0, verkauf: 0 });
  const [, setVersion] = useState(0);
  const neuZeichnen = () => setVersion(v => v + 1);
  const [wahl, setWahl] = useState<BauArt | "abriss" | null>(null);
  const [ziel, setZiel] = useState<Ziel | null>(null);
  const [auswahl, setAuswahl] = useState<Auswahl>(null);
  const [tempo, setTempo] = useState(1);
  const [gruppe, setGruppe] = useState(0);
  const [status, setStatus] = useState<"laedt" | "bereit" | "ohneWebGL" | "fehler">("laedt");
  const [neues, setNeues] = useState<string[]>([]);
  const gesehen = useRef(0);
  const touch = useRef(false);
  const wahlRef = useRef(wahl); wahlRef.current = wahl;
  const zielRef = useRef(ziel); zielRef.current = ziel;
  const auswahlRef = useRef(auswahl); auswahlRef.current = auswahl;
  const tempoRef = useRef(tempo); tempoRef.current = tempo;
  const meldeRef = useRef(melde); meldeRef.current = melde;
  const zuSteil = bauland(g).groesste < BAULAND_MIN;

  const speichern = () => {
    if (!welt.current.bauten.length) return;
    try { localStorage.setItem(platz.current, alsText(welt.current)); } catch { /* voll oder gesperrt */ }
  };

  /** 3D nachziehen, wenn sich Häuser oder Gebäude geändert haben */
  const stelleAuf = (immer = false) => {
    const d = drei.current, w = welt.current;
    if (!d) return;
    let h = w.haeuser.size;
    for (const [id, x] of w.haeuser) h = (h * 31 + id * 4 + x.stand) % 1_000_000_007;
    const s = `${w.bauten.map(b => `${b.id}.${b.art === "dom" ? Math.floor((b.fort ?? 0) * 3) : 0}`).join(",")}|${h}`;
    if (!immer && s === signatur.current) return;
    signatur.current = s;
    d.szene.aktualisiere(w);
  };

  /** Ereignisse seit dem letzten Blick einblenden */
  const hoere = () => {
    const w = welt.current, neu = w.ereignisse.slice(gesehen.current);
    if (!neu.length) return;
    gesehen.current = w.ereignisse.length;
    setNeues(x => [...x, ...neu.map(e => e.was.replace("frei: ", "Neu im Baumenü: "))].slice(-3));
    for (const e of neu) if (e.was.startsWith("Rang:") || e.was.startsWith("Dom:")) meldeRef.current?.(`Aufbau: ${e.was}`);
  };
  useEffect(() => {
    if (!neues.length) return;
    const t = setTimeout(() => setNeues(x => x.slice(1)), 6000);
    return () => clearTimeout(t);
  }, [neues]);

  // Welt bei neuem Gelände oder Spieler: Spielstand laden, sonst neu
  useEffect(() => {
    const p = speicherplatz(speicherSchluessel, g, platzZusatz);
    let text: string | null = null;
    try { text = localStorage.getItem(p); } catch { /* kein Speicher */ }
    const geladen = text ? ausText(text, g) : null;
    welt.current = geladen ?? neueWelt(g, g.wahl.seed, sandkasten);
    platz.current = p;
    gesehen.current = welt.current.ereignisse.length;
    signatur.current = "";
    setWahl(null); setZiel(null); setAuswahl(null);
    setNeues(geladen ? ["💾 Spielstand geladen"] : []);
    neuZeichnen();
  }, [g, speicherSchluessel, platzZusatz, sandkasten]);

  // ── Renderer, Kamera, Schleife ──
  useEffect(() => {
    const el = karte.current;
    if (!el || zuSteil) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { setStatus("ohneWebGL"); return; }
    setStatus("laedt");
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const leinwand = renderer.domElement;
    leinwand.tabIndex = 0;
    leinwand.style.outline = "none";
    leinwand.style.touchAction = "none";
    leinwand.setAttribute("aria-label", "Karte der Stadt");
    el.appendChild(leinwand);
    const szene = new THREE.Scene();
    szene.background = new THREE.Color(0x9fd4f5);
    szene.fog = new THREE.Fog(0xbfe2f5, 1800, 5200);
    const kamera = new THREE.PerspectiveCamera(42, 1, 2, 12000);
    szene.add(new THREE.HemisphereLight(0xfff6e8, 0x7d9a55, 1.35));
    const sonne = new THREE.DirectionalLight(0xfff1d0, 2.1);
    sonne.castShadow = true;
    sonne.shadow.mapSize.set(2048, 2048);
    sonne.shadow.bias = -0.0004;
    szene.add(sonne, sonne.target);
    const groesse = () => { renderer.setSize(el.clientWidth, el.clientHeight); kamera.aspect = el.clientWidth / Math.max(1, el.clientHeight); kamera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(groesse);
    ro.observe(el);
    groesse();

    const strahl = new THREE.Raycaster();
    const ziele = (x: number, y: number) => {
      const r = leinwand.getBoundingClientRect();
      strahl.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), kamera);
      return r;
    };
    const boden = (x: number, y: number) => { ziele(x, y); return drei.current?.szene.boden(strahl) ?? null; };
    const zeigen = (x: number, y: number) => {
      const art = wahlRef.current, d = drei.current;
      if (!d || !art || art === "abriss") return;
      const p = boden(x, y);
      if (!p) return;
      const r = leinwand.getBoundingClientRect();
      const a = bau(art), i = Math.round((p.x + g.breite / 2) / g.zelle - a.w / 2), j = Math.round((p.z + g.breite / 2) / g.zelle - a.h / 2);
      const pr = pruefe(welt.current, art, i, j);
      setZiel({ art, i, j, pr, x: x - r.left, y: y - r.top });
      d.szene.zeigeGeist({ art, i, j, ok: pr.ok });
      // Einzugsbereich: über das Wegenetz; beim ersten Marktplatz gibt es noch keines
      const dienst = a.dienst?.[0];
      const w = welt.current;
      if (dienst && w.bauten.length) d.szene.betone(w, reichweite(w, { i, j, w: a.w, h: a.h }, dienst.radius));
      d.szene.kreis(p.x, p.z, dienst && !w.bauten.length ? dienst.radius * g.zelle * 0.7 : 0);
    };

    let ende = false, letzt = performance.now(), rest = 0, seitSpeichern = 0, bildNr = 0;
    const schleife = (t: number) => {
      if (ende) return;
      const dt = Math.min(0.25, (t - letzt) / 1000);
      letzt = t;
      const d = drei.current, w = welt.current;
      if (d) {
        const lauf = w.bauten.length ? tempoRef.current : 0;
        rest += dt * lauf;
        let geschritten = false;
        while (rest >= 1) { rest -= 1; bilanz.current = schritt(w); geschritten = true; seitSpeichern++; }
        if (geschritten) { stelleAuf(); hoere(); neuZeichnen(); }
        if (seitSpeichern >= 10) { seitSpeichern = 0; speichern(); }
        d.szene.bewege(dt * Math.min(2, lauf));
        d.st.bild(dt, (x, z) => hoeheGlatt(g, x + g.breite / 2, z + g.breite / 2));
        // Schattenfenster folgt dem Blick
        const z = d.st.ziel, weite = Math.max(90, Math.min(900, z.d * 0.75));
        const sk = sonne.shadow.camera;
        sk.left = sk.bottom = -weite; sk.right = sk.top = weite; sk.near = 10; sk.far = weite * 6;
        sk.updateProjectionMatrix();
        sonne.target.position.set(z.x, 0, z.z);
        sonne.position.set(z.x - weite * 1.2, weite * 2.2, z.z + weite * 0.9);
        renderer.shadowMap.autoUpdate = bildNr++ % 3 === 0;
        renderer.render(szene, kamera);
      }
      requestAnimationFrame(schleife);
    };

    let st: Steuerung | null = null;
    Promise.all([ladeModelle(), ladeWeltModelle()]).then(([modelle]) => {
      if (ende) return;
      const neu = new NeuSzene(g, { ...modelle }, weltModelle());
      szene.add(neu.gruppe);
      st = steuerung(leinwand, kamera, {
        zeigen,
        boden,
        rechtsklick: () => { setWahl(null); setAuswahl(null); },
        taste: k => {
          if (k === "escape") { setWahl(null); setAuswahl(null); return true; }
          if (k === " ") { setTempo(x => (x ? 0 : 1)); return true; }
          if (k === "1" || k === "2" || k === "3") { setTempo([1, 2, 4][Number(k) - 1]); return true; }
          if (k === "delete" && auswahlRef.current && "bau" in auswahlRef.current) { abreissenRef.current(auswahlRef.current.bau); return true; }
          return false;
        },
        klick: (x, y, istTouch) => {
          touch.current = istTouch;
          const art = wahlRef.current;
          if (art && art !== "abriss") {
            if (istTouch) { zeigen(x, y); return; }
            zeigen(x, y);
            const p = boden(x, y);
            if (p) { const a = bau(art); setzeRef.current(art, Math.round((p.x + g.breite / 2) / g.zelle - a.w / 2), Math.round((p.z + g.breite / 2) / g.zelle - a.h / 2)); }
            return;
          }
          ziele(x, y);
          const t = drei.current?.szene.treffer(strahl);
          if (art === "abriss") { if (t?.bau !== undefined) abreissenRef.current(t.bau); return; }
          setAuswahl(t?.bau !== undefined ? { bau: t.bau } : t?.haus !== undefined ? { haus: t.haus } : null);
        },
      });
      drei.current = { szene: neu, st };
      // Blick auf die Stadt, sonst auf den Fluss in der Kartenmitte
      const w = welt.current, erster = w.bauten[0], f = g.flussLinie[Math.floor(g.flussLinie.length / 2)];
      st.springe(erster ? { ...neu.mitte(erster), d: 420 } : { x: (f?.x ?? g.breite / 2) - g.breite / 2, z: (f?.y ?? g.breite / 2) - g.breite / 2, d: 850 });
      signatur.current = "";
      stelleAuf(true);
      setStatus("bereit");
    }).catch(() => setStatus("fehler"));
    requestAnimationFrame(schleife);

    const weg = () => speichern();
    window.addEventListener("pagehide", weg);
    return () => {
      ende = true;
      speichern();
      window.removeEventListener("pagehide", weg);
      st?.ende();
      drei.current?.szene.entsorge();
      drei.current = null;
      ro.disconnect();
      renderer.dispose();
      leinwand.remove();
    };
    // Gelände bestimmt die ganze Szene; alles andere läuft über Refs
  }, [g, speicherSchluessel, zuSteil]); // eslint-disable-line react-hooks/exhaustive-deps

  // Werkzeug gewechselt: Geist und Betonung zurücksetzen
  useEffect(() => {
    const d = drei.current;
    setZiel(null);
    if (!d) return;
    d.szene.zeigeGeist(null);
    d.szene.betone(welt.current, null);
    d.szene.kreis(0, 0, 0);
    d.szene.raster = wahl && wahl !== "abriss" ? 1 : 0;
    if (wahl) setAuswahl(null);
  }, [wahl]);

  // Gewähltes markieren und bei Dienstgebäuden den Einzugsbereich zeigen
  useEffect(() => {
    const d = drei.current, w = welt.current;
    if (!d) return;
    const b = auswahl && "bau" in auswahl ? w.bauten.find(x => x.id === auswahl.bau) : undefined;
    const p = auswahl && "haus" in auswahl ? w.nachId.get(auswahl.haus)?.haus : undefined;
    d.szene.markiere(b ?? p ?? null);
    const dienst = b && bau(b.art).dienst?.[0];
    if (!wahlRef.current) d.szene.betone(w, b && dienst ? reichweite(w, b, dienst.radius) : null);
  }, [auswahl]);

  const nachBauen = () => { stelleAuf(); hoere(); speichern(); neuZeichnen(); };
  const setze = (art: BauArt, i: number, j: number) => {
    const b = baue(welt.current, art, i, j);
    if (!b) return;
    // ein Markt und der Dom sind Einzelstücke, Betriebe und Brunnen setzt man oft mehrmals
    if (art === "markt" || art === "dom" || art === "rathaus" || art === "kirche") setWahl(null);
    else drei.current?.szene.zeigeGeist(null);
    setZiel(null);
    nachBauen();
  };
  const abreissen = (id: number) => {
    if (!reisseAb(welt.current, id)) { setNeues(x => [...x, "Der letzte Marktplatz bleibt stehen."].slice(-3)); return; }
    setAuswahl(null);
    nachBauen();
  };
  const setzeRef = useRef(setze); setzeRef.current = setze;
  const abreissenRef = useRef(abreissen); abreissenRef.current = abreissen;

  const neuAnfangen = () => {
    if (!window.confirm("Die Stadt auf diesem Gelände löschen und neu anfangen?")) return;
    try { localStorage.removeItem(platz.current); } catch { /* egal */ }
    welt.current = neueWelt(g, g.wahl.seed, sandkasten);
    gesehen.current = 0;
    signatur.current = "";
    setWahl(null); setAuswahl(null); setNeues([]);
    stelleAuf(true);
    neuZeichnen();
  };
  const vollbild = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void huelle.current?.requestFullscreen(); };

  if (zuSteil) return (
    <div className="card text-sm">
      <p className="font-bold">⛰️ Dieses Gelände ist für den neuen Aufbau zu steil.</p>
      <p className="text-muted">Nimm weniger Relief, forme die Landschaft neu oder wähle Flusstal, Küste, Hügelland oder Ebene — oder wechsle zu »klassisch«.</p>
    </div>
  );

  const w = welt.current;
  const ew = bewohner(w), bes = besetzung(w, ew), alle = ew.reduce((a, x) => a + x, 0);
  const netto = (bilanz.current.steuern + bilanz.current.verkauf - bilanz.current.unterhalt) * 60;
  const will = bedarf(ew);
  const waren = (Object.keys(WAREN) as Ware[]).filter(x => w.lager[x] >= 1 || will[x] > 0 || w.bauten.some(b => bau(b.art).aus?.[x] || bau(b.art).ein?.[x]));
  const ziele = naechsteZiele(w);
  const tipps = rat(w);
  const stoffe = (art: BauArt) => (Object.entries(bau(art).stoffe) as [Ware, number][]).map(([x, n]) => `${WARE_NAME[x][0]} ${n}`).join(" ");
  const gewaehlt = auswahl && "bau" in auswahl ? w.bauten.find(b => b.id === auswahl.bau) : undefined;
  const haus = auswahl && "haus" in auswahl ? w.haeuser.get(auswahl.haus) : undefined;
  const info = auswahl && "haus" in auswahl ? hausInfo(w, auswahl.haus) : null;
  const liste = (punkte: Punkt[]) => (
    <ul className="space-y-0.5">{punkte.map(p => <li key={p.text} className={p.ok ? "text-muted" : "font-bold"}>{p.ok ? "✅" : "❌"} {p.text}</li>)}</ul>
  );

  return (
    <div ref={huelle} className="flex flex-col gap-2 bg-page">
      {/* Kennzahlen */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {sandkasten
          ? <span className="font-bold" title="Alles ist frei und kostet nichts; Waren und Siedler gehen nie aus">🧱 Sandkasten</span>
          : <span className="font-bold" title="Taler — darunter: Veränderung je Minute">🪙 {zahl(w.taler)} <span className={netto < 0 ? "text-bad" : "text-muted"}>({netto >= 0 ? "+" : ""}{zahl(netto)}/min)</span></span>}
        {STAENDE.map((s, k) => (k === 0 || ew[k] > 0) && (
          <span key={s.name} className="flex items-center gap-1" title={`Bewohner: ${s.name}`}>
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: STAND_FARBE[k] }} /> <b>{zahl(ew[k])}</b> <span className="text-muted">{s.name}</span>
          </span>
        ))}
        {!sandkasten && <span title="Stellen ohne Arbeiter" className={bes.offen >= 3 ? "font-bold text-bad" : "text-muted"}>👷 {Math.round(bes.offen)} offen</span>}
        <span className="text-muted">🏅 {w.rang >= 0 ? RAENGE[w.rang].name : "Siedlung"}{RAENGE[w.rang + 1] ? ` · ${RAENGE[w.rang + 1].name} ab ${RAENGE[w.rang + 1].ew} (${zahl(alle)})` : ""}</span>
        <span className="ml-auto inline-flex items-center rounded-xl border border-line bg-surface p-0.5">
          {[[0, "⏸"], [1, "1×"], [2, "2×"], [4, "4×"]].map(([t, label]) => <button key={t} onClick={() => setTempo(t as number)} className={chip(tempo === t)} aria-pressed={tempo === t}>{label}</button>)}
        </span>
        <button className="btn-secondary py-1" onClick={vollbild} title="Vollbild">⛶</button>
        <button className="btn-secondary py-1" onClick={neuAnfangen} title="Stadt löschen und neu anfangen">🗑️</button>
      </div>
      {/* Warenleiste */}
      {!sandkasten && <div className="flex flex-wrap gap-1.5 text-sm min-h-7">
        {waren.map(x => (
          <span key={x} className={`rounded-lg border px-2 py-0.5 ${will[x] > 0 && w.versorgung[x] < 0.9 ? "border-bad text-bad font-bold" : "border-line"}`}
            title={`${WARE_NAME[x][1]}: im Lager ${zahl(w.lager[x])}${will[x] > 0 ? `, Verbrauch ${(will[x] * 60).toFixed(0)}/min` : ""}`}>
            {WARE_NAME[x][0]} {zahl(w.lager[x])}
          </span>
        ))}
      </div>}

      {/* Karte */}
      <div className={tafel ? "grid gap-2 lg:grid-cols-[minmax(0,1fr)_320px]" : ""}>
      <div className="relative h-[68vh] min-h-[420px] overflow-hidden rounded-xl border border-line">
        <div ref={karte} className="absolute inset-0" />
        {status !== "bereit" && <div className="absolute inset-0 grid place-items-center text-muted">{status === "laedt" ? "Modelle werden geladen …" : status === "ohneWebGL" ? "Dieser Browser kann kein 3D (WebGL)." : "Die Modelle konnten nicht geladen werden."}</div>}

        <div className="pointer-events-none absolute left-2 top-2 flex max-w-[min(22rem,70%)] flex-col items-start gap-1 text-xs sm:text-sm">
          {/* mit Begleiterin sagt sie den Rat, ohne sie steht er hier */}
          <Tipp text={tipps.join(" ").replace(/\d+ Häuser haben/g, "Manche Häuser haben") || null}>
            <div className={`${kasten} p-2`}>{tipps.map(x => <p key={x}>💡 {x}</p>)}</div>
          </Tipp>
          {ziele.length > 0 && w.bauten.length > 0 && (
            <p className={`${kasten} p-2 text-muted`}>🎯 {ziele.map(z => bau(z.art).name).join(", ")}: {zahl(ziele[0].hat)} / {ziele[0].ab.ew} {STAENDE[ziele[0].ab.stand].name}</p>
          )}
        </div>
        <div className="pointer-events-none absolute bottom-14 left-1/2 flex w-max max-w-[90%] -translate-x-1/2 flex-col items-center gap-1 sm:bottom-auto sm:top-2">
          {neues.map((t, i) => <div key={`${t}${i}`} className={`${kasten} px-3 py-1 text-sm font-bold`} role="status">🎉 {t}</div>)}
        </div>

        {/* Gewähltes */}
        {(gewaehlt || info) && (
          <div className={`${kasten} absolute right-2 top-2 w-64 space-y-1 p-3 text-sm`}>
            <button className="float-right text-muted hover:text-fg" onClick={() => setAuswahl(null)} aria-label="Schließen">✕</button>
            {gewaehlt && <>
              <p className="font-bold">{BAU_ZEICHEN[gewaehlt.art]} {bau(gewaehlt.art).name}</p>
              <p className="text-muted">{wozu(gewaehlt.art)}</p>
              {bau(gewaehlt.art).arbeit && <p>👷 {Math.round((bes.quote.get(gewaehlt.id) ?? 0) * bau(gewaehlt.art).arbeit!.n)} / {bau(gewaehlt.art).arbeit!.n} {STAENDE[bau(gewaehlt.art).arbeit!.stand].name}</p>}
              {bau(gewaehlt.art).aus && (Object.entries(bau(gewaehlt.art).aus!) as [Ware, number][]).map(([x, n]) => <p key={x}>{WARE_NAME[x][0]} {(n * gewaehlt.guete * (bes.quote.get(gewaehlt.id) ?? 1) * 60).toFixed(0)} {WARE_NAME[x][1]}/min</p>)}
              {bau(gewaehlt.art).lage && <p>📍 Lage {Math.round(gewaehlt.guete * 100)} %</p>}
              {gewaehlt.art === "dom" && <p>🏗️ {(gewaehlt.fort ?? 0) >= 1 ? "Vollendet" : `Baufortschritt ${Math.round((gewaehlt.fort ?? 0) * 100)} % — braucht Ziegel, Stein, Werkzeug und ${DOMBAU.lohn * 60} 🪙/min`}</p>}
              {!sandkasten && <p className="text-muted">Unterhalt {(bau(gewaehlt.art).unterhalt * 60).toFixed(0)} 🪙/min</p>}
              <button className="btn-danger w-full py-1" disabled={!abreissbar(w, gewaehlt)} onClick={() => abreissen(gewaehlt.id)}>Abreißen (Entf)</button>
            </>}
            {haus && info && <>
              <p className="flex items-center gap-1.5 font-bold"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: STAND_FARBE[haus.stand] }} /> {STAENDE[haus.stand].name}-Haus</p>
              <p>👥 {haus.ew} / {STAENDE[haus.stand].plaetze} · zufrieden {Math.round(haus.zufrieden * 100)} %</p>
              {liste(info.jetzt)}
              {info.ziel && <><p className="pt-1 font-bold">Für {info.ziel.name}:</p>{liste(info.ziel.punkte)}</>}
            </>}
          </div>
        )}

        {/* Werte am Bauplatz */}
        {ziel && wahl && wahl !== "abriss" && (
          <div className={`${kasten} pointer-events-none absolute z-10 max-w-60 p-2 text-sm`} style={{ left: Math.max(4, ziel.x + 16), top: Math.max(4, ziel.y + 16) }}>
            <p className="font-bold">{bau(ziel.art).name}</p>
            {!sandkasten && <p>🪙 {bau(ziel.art).taler} {stoffe(ziel.art)}</p>}
            {ziel.pr.zukauf > 0 && <p className="text-bad">Baustoffe fehlen: Zukauf +{ziel.pr.zukauf} 🪙</p>}
            {ziel.pr.ok && bau(ziel.art).lage && <p>📍 Lage {Math.round(ziel.pr.guete * 100)} %</p>}
            {ziel.pr.verdraengt > 0 && <p className="text-muted">{ziel.pr.verdraengt} Leute ziehen um</p>}
            {!ziel.pr.ok && <p className="font-bold text-bad">✋ {ziel.pr.grund}</p>}
          </div>
        )}
        {ziel && touch.current && ziel.pr.ok && (
          <button className="btn-primary absolute bottom-2 left-1/2 -translate-x-1/2" onClick={() => setze(ziel.art, ziel.i, ziel.j)}>✔ Hier bauen</button>
        )}
      </div>

      {tafel?.(w)}
      </div>

      {/* Baumenü */}
      <div className="card space-y-2 p-2">
        <div className="flex flex-wrap items-center gap-1">
          {BAU_GRUPPEN.map((x, k) => (
            <button key={x.name} onClick={() => setGruppe(k)} className={chip(gruppe === k)}>
              <span className="mr-1 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: STAND_FARBE[x.stand] }} />{x.name}
            </button>
          ))}
          <button onClick={() => setWahl(wahl === "abriss" ? null : "abriss")} className={`${chip(wahl === "abriss")} ml-auto`}>🧹 Abreißen</button>
          {wahl && <button onClick={() => setWahl(null)} className="btn-secondary py-1">✕ Abbrechen (Esc)</button>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {BAU_GRUPPEN[gruppe].bauten.map(art => {
            const a = bau(art), frei = w.frei.has(art), ohneMarkt = art !== "markt" && !w.bauten.length;
            return (
              <button key={art} disabled={!frei || ohneMarkt} onClick={() => setWahl(wahl === art ? null : art)} aria-pressed={wahl === art}
                title={`${a.name} — ${wozu(art)}${a.lage ? ` (${LAGE_TEXT[a.lage]})` : ""}`}
                className={`flex w-36 flex-col items-start rounded-lg border p-1.5 text-left text-sm ${wahl === art ? "border-line-active bg-surface-hover" : "border-line hover:bg-surface-hover"} disabled:opacity-45`}>
                <span className="font-bold">{BAU_ZEICHEN[art]} {a.name}</span>
                <span className="text-xs text-muted">{sandkasten ? "frei" : frei ? <>🪙 {a.taler} {stoffe(art)}</> : <>🔒 ab {a.ab!.ew} {STAENDE[a.ab!.stand].name}</>}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted">Ziehen oder W/A/S/D verschiebt · rechte Maustaste oder Q/E dreht · Mausrad zoomt · Leertaste Pause · Klick auf Haus oder Gebäude zeigt, was fehlt.</p>
      </div>
    </div>
  );
}
