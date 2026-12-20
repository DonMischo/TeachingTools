"use client";
/**
 * WonderVFX: eigene Effekte bauen, in 2D, isometrisch und 3D. Formen stapeln, ihnen Kräfte geben,
 * Kameralinsen darüberlegen, und wer will, rechnet mit Formeln. Ein Zauber ist ein Dokument
 * (lib/wondervfx/core), die Bühne zeichnet es mit three.js (lib/wondervfx/render).
 */
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { Fenster } from "@/components/bausteine/Dialog";
import { SimKopf } from "@/components/SimKopf";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useStandMelden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import { SHAPES, SPAWNS, type ParamSpec } from "@/lib/wondervfx/core/catalog";
import { newDoc, sanitizeDoc } from "@/lib/wondervfx/core/doc";
import { FILTERS } from "@/lib/wondervfx/core/filters";
import { Store, type Op, type Result } from "@/lib/wondervfx/core/ops";
import { remixOps } from "@/lib/wondervfx/core/remix";
import { surpriseOps } from "@/lib/wondervfx/core/surprise";
import { decodeSpell, encodeSpell } from "@/lib/wondervfx/core/spellcode";
import { getTemplate } from "@/lib/wondervfx/core/templates";
import type { Doc, FilterInst, ViewMode } from "@/lib/wondervfx/core/types";
import { dateiname, herunterladen, nimmAuf, pngBytes, zauberAusPng } from "@/lib/wondervfx/export";
import { Stage3D } from "@/lib/wondervfx/render/stage3d";
import { tr } from "@/lib/wondervfx/tr";
import { Inspektor } from "./Inspektor";
import { ParamListe, Segment, type Kontext } from "./Regler";
import { FormWaehler, LinsenWaehler, ZauberBuch } from "./Waehler";

export const REITER = [["dinge", "🧩 Dinge"], ["buehne", "🎬 Bühne & Linsen"]] as const;
type Reiter = (typeof REITER)[number][0];
const ANSICHTEN = { flach: "2d", iso: "iso", "3d": "3d" } as const;

type Vorgabe = { vorlage?: string; ansicht?: string; reiter?: string };

/** Vorlagen sind englisch geschrieben; angezeigt wird Deutsch. */
function eindeutschen(d: Doc): Doc {
  d.name = tr(d.name);
  for (const l of d.layers) l.name = tr(l.name);
  return d;
}

const startZauber = (vorgabe?: Vorgabe): Doc => {
  const d = eindeutschen((getTemplate(vorgabe?.vorlage ?? "sparkle") ?? getTemplate("sparkle")!).build());
  const v = vorgabe?.ansicht ? ANSICHTEN[vorgabe.ansicht as keyof typeof ANSICHTEN] : undefined;
  if (v) d.stage.view = v;
  return d;
};

export default function Wondervfx({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const fest = REITER.find(([id]) => id === vorgabe?.reiter)?.[0];
  const [gewaehlt, setGewaehlt] = useState<Reiter>("dinge");
  const reiter = fest ?? gewaehlt;

  const { melden } = useStandMelden("wondervfx", reiter === "dinge" ? "Dinge" : "Bühne & Linsen");
  useLexiOrt(reiter);
  const lexi = useLexiEreignis();
  const erkundet = useCallback((text: string, zaehler: string) => { melden.erkundet(text, zaehler); lexi(ereignisName("erkundet", zaehler)); }, [melden, lexi]);
  const geaendert = useCallback((name: string) => lexi(ereignisName("geaendert", name)), [lexi]);

  // ---- Dokument und Rückgängig-Speicher
  const [store, setStore] = useState(() => new Store(startZauber(vorgabe)));
  const [, neuZeichnen] = useReducer((n: number) => n + 1, 0);
  const [gewaehltesDing, setGewaehltesDing] = useState<string | null>(() => store.doc.layers[0]?.id ?? null);
  const [mathe, setMathe] = useState(false);
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);
  const [dialog, setDialog] = useState<null | "buch" | "teilen" | "speichern" | "form" | "linse">(null);
  const meldeTimer = useRef(0);

  const hinweis = useCallback((text: string, fehler = false) => {
    setMeldung({ text, fehler });
    clearTimeout(meldeTimer.current);
    meldeTimer.current = window.setTimeout(() => setMeldung(null), fehler ? 7000 : 3000);
  }, []);

  useEffect(() => store.on(() => neuZeichnen()), [store]);
  useEffect(() => () => clearTimeout(meldeTimer.current), []);

  // ---- Stand im Konto: der Zauber wandert mit (Bilder inklusive)
  const [stand, setStand, bereit] = useModulSpeicher<{ doc: Doc | null }>("wondervfx", { doc: null });
  const geladen = useRef(false);
  useEffect(() => {
    if (!bereit || geladen.current) return;
    geladen.current = true;
    if (vorgabe?.vorlage || !stand.doc || !Array.isArray((stand.doc as Doc).layers)) return;
    try {
      const s = new Store(sanitizeDoc(stand.doc));
      setStore(s);
      setGewaehltesDing(s.doc.layers[0]?.id ?? null);
    } catch { /* kaputter Stand: beim Start bleiben */ }
    // nur beim ersten Laden
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bereit]);
  const speicherTimer = useRef(0);
  useEffect(() => {
    if (!geladen.current) return;
    clearTimeout(speicherTimer.current);
    speicherTimer.current = window.setTimeout(() => setStand({ doc: store.doc }), 800);
    return () => clearTimeout(speicherTimer.current);
  }, [store.rev, store, setStand]);

  const doc = store.doc;
  const ding = doc.layers.find(l => l.id === gewaehltesDing) ?? doc.layers[0];
  useEffect(() => { if (ding && ding.id !== gewaehltesDing) setGewaehltesDing(ding.id); }, [ding, gewaehltesDing]);

  // ---- Bühne
  const buehneRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage3D | null>(null);
  const [kaputt, setKaputt] = useState<string | null>(null);
  const t = useRef(0);
  const spielt = useRef(true);
  const tempo = useRef(1);
  const [spieltAnzeige, setSpieltAnzeige] = useState(true);
  const aufnahme = useRef(false);
  const runde = useRef(0);
  const nonce = useRef(Math.floor(Math.random() * 100000));
  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    const host = buehneRef.current;
    if (!host) return;
    let stage: Stage3D;
    try { stage = new Stage3D(host); } catch (e) {
      setKaputt(e instanceof Error ? e.message : String(e));
      return;
    }
    stageRef.current = stage;
    stage.variation = nonce.current;
    stage.setView(storeRef.current.doc.stage.view, true);
    stage.sync(storeRef.current.doc);
    let id = 0, letzte = performance.now();
    const bild = (jetzt: number) => {
      const dt = Math.min(0.1, (jetzt - letzte) / 1000);
      letzte = jetzt;
      const s = storeRef.current.doc.stage;
      if (spielt.current && !aufnahme.current) {
        t.current += dt * tempo.current;
        if (s.loop > 0 && t.current >= s.loop) { t.current -= s.loop * Math.floor(t.current / s.loop); stage.variation = nonce.current + ++runde.current; }
      }
      if (!document.hidden) stage.render(t.current);
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => { cancelAnimationFrame(id); stage.dispose(); stageRef.current = null; };
  }, []);

  // Dokument oder Ansicht hat sich geändert: die Bühne nachführen
  useEffect(() => {
    const s = stageRef.current;
    if (!s) return;
    s.sync(doc);
    if (s.view !== doc.stage.view) s.setView(doc.stage.view);
  });

  // ---- Operationen
  const lauf = useCallback((op: Op, opts: { gruppe?: boolean } = {}): Result => {
    const gruppe = opts.gruppe ? `zug:${JSON.stringify([op.op, op.layer, op.power, op.filter, op.key])}` : undefined;
    const r = store.dispatch(op, { group: gruppe });
    if (!r.ok) hinweis("🙈 " + tr(r.error), true);
    return r;
  }, [store, hinweis]);

  const neuLaden = useCallback(() => neuZeichnen(), []);

  const waehleErstes = (s: Store) => setGewaehltesDing(s.doc.layers[0]?.id ?? null);

  const ueberraschung = () => {
    const res = store.batch(surpriseOps());
    const erstes = res.find(r => r.ok && r.id);
    if (erstes && erstes.ok) setGewaehltesDing(erstes.id!);
    hinweis(tr("🎲 Surprise! Press Undo if you don’t like it."));
    erkundet("Überraschung gewürfelt", "zauber");
  };
  const remix = () => {
    if (!doc.layers.length) { hinweis(tr("Add something first, then remix it!")); return; }
    const res = store.batch(remixOps(doc));
    if (res.some(r => !r.ok)) { hinweis(tr("That remix did not work. Try again!"), true); return; }
    hinweis(tr("🎛 Remixed! Press Undo to go back."));
    erkundet("Zauber abgewandelt (Remix)", "zauber");
  };
  const ladeVorlage = (id: string) => {
    const v = getTemplate(id);
    if (!v) return;
    store.load(eindeutschen(v.build()), "template");
    waehleErstes(store);
    stageRef.current?.setView(store.doc.stage.view);
    t.current = 0;
    erkundet(`Zauber aus dem Zauberbuch: ${tr(v.name)}`, "zauber");
  };
  const neu = () => { store.load(newDoc(tr("My spell")), "new"); setGewaehltesDing(null); };
  const ladeCode = async (code: string): Promise<boolean> => {
    try {
      const d = await decodeSpell(code);
      store.load(d, "code");
      waehleErstes(store);
      stageRef.current?.setView(d.stage.view);
      hinweis(tr("✨ Spell loaded!"));
      erkundet("Zauber aus einem Code geladen", "zauber");
      return true;
    } catch (e) { hinweis("🙈 " + tr(e instanceof Error ? e.message : String(e)), true); return false; }
  };
  const ansicht = (v: ViewMode) => { lauf({ op: "setStage", key: "view", value: v }); stageRef.current?.setView(v); geaendert("ansicht"); };
  const spielPause = useCallback(() => { spielt.current = !spielt.current; setSpieltAnzeige(spielt.current); }, []);

  // ---- Tasten und Ablegen
  useEffect(() => {
    const hoer = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const feld = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (feld && !(e.ctrlKey || e.metaKey)) return;
      if ((e.target as HTMLElement)?.closest?.("[role=dialog]")) return;
      if (e.code === "Space" && tag !== "BUTTON" && !feld) { e.preventDefault(); spielPause(); }
      else if ((e.ctrlKey || e.metaKey) && !(feld && (tag === "TEXTAREA" || (e.target as HTMLInputElement).type === "text"))) {
        // in Textfeldern gilt das Rückgängig des Browsers
        const k = e.key.toLowerCase();
        if (k === "z") { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); }
        else if (k === "y") { e.preventDefault(); store.redo(); }
      }
    };
    window.addEventListener("keydown", hoer);
    return () => window.removeEventListener("keydown", hoer);
  }, [store, spielPause]);

  const ablegen = async (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    if (f.type === "image/png") {
      const code = zauberAusPng(new Uint8Array(await f.arrayBuffer()));
      if (code) await ladeCode(code); else hinweis(tr("🙈 That picture has no spell inside."), true);
    } else if (f.name.endsWith(".json")) {
      try { store.load(JSON.parse(await f.text()), "file"); waehleErstes(store); hinweis(tr("✨ Spell loaded!")); } catch { hinweis(tr("🙈 I could not read that file."), true); }
    }
  };

  // ---- Bühne-Reiter
  const buehneCtx: Kontext = {
    setze: (key, value) => lauf({ op: "setStage", key, value }, { gruppe: true }), mathe, schleife: doc.stage.loop, geaendert,
  };
  const buehneSpecs: ParamSpec[] = [
    { key: "bg", label: tr("Background (edge)"), type: "color", default: "#0b0820" },
    { key: "bg2", label: tr("Background (middle)"), type: "color", default: "#1b1450" },
    { key: "loop", label: tr("Loop length (s)"), type: "num", default: 4, min: 0, max: 30, step: 0.5, hint: tr("0 = never repeat") },
    { key: "grid", label: tr("Guide grid"), type: "select", default: "none", options: [["none", tr("None")], ["floor", tr("Floor")], ["wall", tr("Wall")], ["both", tr("Both")]].map(([value, label]) => ({ value, label })) },
    { key: "seed", label: tr("Random seed"), type: "int", default: 7, min: 0, max: 999, step: 1, hint: tr("Change it for a different random look") },
  ];

  const speichern = {
    png: async () => {
      const s = stageRef.current;
      if (!s) return;
      try {
        herunterladen(new Blob([await pngBytes(s, doc, t.current) as unknown as BlobPart], { type: "image/png" }), `${dateiname(doc.name)}.png`);
        hinweis(tr("🖼 Saved! The spell is hidden inside the picture."));
        erkundet("Zauber als Bild gespeichert", "speichern");
      } catch (e) { hinweis(tr("🙈 Could not save: {why}", { why: tr(e instanceof Error ? e.message : String(e)) }), true); }
    },
    video: async () => {
      const s = stageRef.current;
      if (!s) return;
      const sek = doc.stage.loop > 0 ? doc.stage.loop : 5;
      try {
        hinweis(tr("🎬 Recording {s}s…", { s: sek }));
        const blob = await nimmAuf(s, sek, an => { aufnahme.current = an; });
        herunterladen(blob, `${dateiname(doc.name)}.webm`);
        hinweis(tr("🎬 Video saved!"));
        erkundet("Zauber als Video gespeichert", "speichern");
      } catch (e) { hinweis("🙈 " + tr(e instanceof Error ? e.message : String(e)), true); }
    },
    datei: () => {
      herunterladen(new Blob([JSON.stringify(doc, null, 1)], { type: "application/json" }), `${dateiname(doc.name)}.wondervfx.json`);
      erkundet("Zauber als Datei gespeichert", "speichern");
    },
  };

  const knopf = "btn-secondary";
  return (
    <div className="page" onDragOver={e => e.preventDefault()} onDrop={e => void ablegen(e)}>
      <SimKopf titel="✨ WonderVFX" action={action}>
        Baue eigene Effekte, flach, isometrisch und in 3D: Formen stapeln, ihnen Kräfte geben, Kameralinsen darüberlegen. Zieh an einem Regler oder würfle dir eine Überraschung. Alles lässt sich rückgängig machen.
      </SimKopf>

      <div className="card p-2 flex flex-wrap items-center gap-2">
        <input className="input w-48 font-black" maxLength={60} aria-label={tr("Spell name")} value={doc.name}
          onChange={e => lauf({ op: "setName", name: e.target.value }, { gruppe: true })} />
        <Segment wahl={doc.stage.view} onWahl={ansicht}
          werte={[{ id: "2d", label: `▭ ${tr("Flat")}` }, { id: "iso", label: `◆ ${tr("Iso")}` }, { id: "3d", label: `🧊 ${tr("3D")}` }]} />
        <button type="button" className={knopf} title="Mit einem leeren Zauber neu anfangen" onClick={neu}>＋ Neu</button>
        <button type="button" className={knopf} title={tr("Undo (Ctrl+Z)")} aria-label={tr("Undo (Ctrl+Z)")} disabled={!store.canUndo} onClick={() => store.undo()}>↶</button>
        <button type="button" className={knopf} title={tr("Redo (Ctrl+Y)")} aria-label={tr("Redo (Ctrl+Y)")} disabled={!store.canRedo} onClick={() => store.redo()}>↷</button>
        <span className="flex-1" />
        <button type="button" className={knopf} title={tr("Add a random surprise!")} onClick={ueberraschung}>🎲 {tr("Surprise me")}</button>
        <button type="button" className={knopf} title={tr("Change colors, sizes and speeds a little. Same spell, new feel.")} onClick={remix}>🎛 {tr("Remix")}</button>
        <button type="button" className={knopf} title={tr("Spell book: starter spells to remix")} onClick={() => setDialog("buch")}>📚 {tr("Spell book")}</button>
        <button type="button" className={`chip ${mathe ? "chip-on" : ""}`} aria-pressed={mathe} title={tr("Show the math behind everything")}
          onClick={() => { setMathe(m => !m); geaendert("mathe"); }}>🔍 {tr("Show math")}</button>
        <button type="button" className={knopf} title={tr("Share a spell code")} onClick={() => setDialog("teilen")}>🔗 {tr("Share")}</button>
        <button type="button" className="btn-primary" title={tr("Save as picture, video or file")} onClick={() => setDialog("speichern")}>📸 {tr("Save")}</button>
      </div>

      {meldung && <p className={`text-sm font-bold ${meldung.fehler ? "text-bad" : "text-ok"}`} role={meldung.fehler ? "alert" : "status"}>{meldung.text}</p>}
      <Tipp text={kaputt} titel="✋ Keine 3D-Bühne">
        <p className="text-sm font-bold text-bad" role="alert">✋ Die 3D-Bühne startet nicht: {kaputt}. Dein Gerät oder Browser braucht WebGL.</p>
      </Tipp>

      <div className="grid gap-4 xl:grid-cols-[18rem_minmax(0,1fr)_21rem] items-start">
        {/* links: Dinge oder Bühne */}
        <aside className="flex flex-col gap-3 min-w-0">
          {!fest && (
            <Segment wahl={reiter} onWahl={setGewaehlt} werte={REITER.map(([id, n]) => ({ id, label: n }))} />
          )}
          {reiter === "dinge" ? (
            <>
              <div className="flex flex-col gap-1.5">
                {[...doc.layers].reverse().map(l => {
                  const idx = doc.layers.indexOf(l);
                  const sh = SHAPES[l.shape], sp = SPAWNS[l.spawn.mode];
                  const kn = (titel: string, z: string, ae: () => void, aus = false, gefahr = false) => (
                    <button type="button" className={`chip ${gefahr ? "text-bad" : ""}`} title={titel} aria-label={titel} disabled={aus}
                      onClick={e => { e.stopPropagation(); ae(); }}>{z}</button>
                  );
                  return (
                    <div key={l.id} role="button" tabIndex={0} aria-pressed={l.id === ding?.id} onClick={() => setGewaehltesDing(l.id)}
                      onKeyDown={e => { if (e.key === "Enter") setGewaehltesDing(l.id); }}
                      className={`card p-2 flex items-center gap-2 cursor-pointer ${l.id === ding?.id ? "border-line-active bg-accent/10" : ""} ${l.visible ? "" : "opacity-50"}`}>
                      <span className="text-xl" aria-hidden>{sh?.icon ?? "❓"}</span>
                      <div className="flex-1 min-w-0">
                        <b className="block text-sm truncate">{l.name}</b>
                        <small className="text-xs text-muted">{tr(sp?.name ?? "")}{l.powers.length ? ` · ${l.powers.length === 1 ? tr("1 power") : tr("{n} powers", { n: l.powers.length })}` : ""}</small>
                      </div>
                      <div className="flex flex-wrap gap-0.5 justify-end max-w-24">
                        {kn(l.visible ? tr("Hide") : tr("Show"), l.visible ? "👁" : "🚫", () => lauf({ op: "setLayer", layer: l.id, visible: !l.visible }))}
                        {kn(tr("Move forward"), "▲", () => lauf({ op: "moveLayer", layer: l.id, to: idx + 1 }), idx === doc.layers.length - 1)}
                        {kn(tr("Move back"), "▼", () => lauf({ op: "moveLayer", layer: l.id, to: idx - 1 }), idx === 0)}
                        {kn(tr("Copy"), "⧉", () => { const r = lauf({ op: "duplicateLayer", layer: l.id }); if (r.ok && r.id) setGewaehltesDing(r.id); })}
                        {kn(tr("Delete"), "🗑", () => lauf({ op: "removeLayer", layer: l.id }), false, true)}
                      </div>
                    </div>
                  );
                })}
              </div>
              <button type="button" className="btn-primary" onClick={() => setDialog("form")}>{tr("＋ Add a thing")}</button>
              {!doc.layers.length && (
                <div className="text-center text-muted text-sm py-4">
                  <div className="text-4xl" aria-hidden>🪄</div>
                  <p>{tr("Nothing here yet!")}</p>
                  <p>{tr("Add a thing, press 🎲 Surprise me, or open the 📚 Spell book.")}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <section className="card p-3 flex flex-col gap-2.5">
                <h3 className="text-sm font-black">{tr("🎬 Stage")}</h3>
                <ParamListe specs={buehneSpecs} werte={doc.stage as unknown as Record<string, never>} ctx={buehneCtx} />
              </section>
              <section className="card p-3 flex flex-col gap-2.5">
                <h3 className="text-sm font-black">{tr("🔭 Lenses")}</h3>
                <p className="text-xs text-muted">{tr("Lenses change the whole picture, like camera filters. They stack from top to bottom.")}</p>
                {doc.stage.filters.map((f, i) => (
                  <LinsenKarte key={f.id} f={f} i={i} n={doc.stage.filters.length} lauf={lauf} mathe={mathe} schleife={doc.stage.loop} geaendert={geaendert} />
                ))}
                <button type="button" className="btn-primary" onClick={() => setDialog("linse")}>{tr("＋ Add a lens")}</button>
              </section>
            </>
          )}
        </aside>

        {/* Mitte: Bühne */}
        <main className="flex flex-col gap-2 min-w-0 order-first xl:order-none">
          <div className="relative rounded-xl overflow-hidden border border-line bg-page aspect-video">
            <div ref={buehneRef} className="absolute inset-0 [&>canvas]:size-full" />
            <p className="absolute bottom-1 left-2 text-xs text-white/70 pointer-events-none">{tr("Drag = move camera · Wheel = zoom · Double-click = reset")}</p>
          </div>
          <Zeitleiste t={t} loop={doc.stage.loop} spielt={spieltAnzeige} onSpiel={spielPause} onTempo={v => { tempo.current = v; }}
            onSpringe={z => { t.current = z; stageRef.current?.render(z); }} />
        </main>

        {/* rechts: das gewählte Ding */}
        <section className="min-w-0">
          {ding ? (
            <Inspektor key={ding.id} store={store} layer={ding} lauf={lauf} mathe={mathe} geaendert={geaendert} neuLaden={neuLaden} erkundet={erkundet}
              melde={text => hinweis(text)} fehler={text => hinweis("🙈 " + text, true)} />
          ) : (
            <div className="card p-6 text-center text-muted text-sm"><div className="text-4xl" aria-hidden>👈</div><p>{tr("Pick a thing on the left to change it.")}</p></div>
          )}
        </section>
      </div>

      {dialog === "buch" && <ZauberBuch zu={() => setDialog(null)} onWahl={ladeVorlage} />}
      {dialog === "form" && (
        <FormWaehler zu={() => setDialog(null)} onWahl={shape => {
          const burst = ["circle", "star", "spark", "heart", "drop"].includes(shape);
          const r = lauf({ op: "addLayer", shape, name: tr(SHAPES[shape]?.name ?? shape), spawn: burst ? "ring" : "one", ...(burst ? { spawnParams: { count: 12 } } : {}) });
          if (r.ok && r.id) { setGewaehltesDing(r.id); erkundet(`Ding hinzugefügt: ${tr(SHAPES[shape]?.name ?? shape)}`, "dinge"); }
        }} />
      )}
      {dialog === "linse" && (
        <LinsenWaehler zu={() => setDialog(null)} onWahl={type => { const r = lauf({ op: "addFilter", type }); if (r.ok) erkundet(`Linse: ${tr(FILTERS[type]?.name ?? type)}`, "linsen"); }} />
      )}
      {dialog === "teilen" && <Teilen doc={doc} zu={() => setDialog(null)} laden={ladeCode} hinweis={hinweis} />}
      {dialog === "speichern" && (
        <Fenster titel={tr("📸 Save your spell")} schliessen={() => setDialog(null)}>
          {([
            ["🖼", tr("Picture (PNG)"), tr("with the spell hidden inside"), speichern.png],
            ["🎬", tr("Video (WebM)"), tr("records one loop"), speichern.video],
            ["📄", tr("Spell file"), tr("a .wondervfx file"), speichern.datei],
          ] as [string, string, string, () => void][]).map(([ic, titel, sub, fn]) => (
            <button key={titel} type="button" className="card p-3 text-left flex items-center gap-3 hover:bg-surface-hover" onClick={() => { setDialog(null); void fn(); }}>
              <span className="text-2xl" aria-hidden>{ic}</span><span><b className="block">{titel}</b><small className="text-muted">{sub}</small></span>
            </button>
          ))}
        </Fenster>
      )}
    </div>
  );
}

function LinsenKarte({ f, i, n, lauf, mathe, schleife, geaendert }: {
  f: FilterInst; i: number; n: number; lauf: (op: Op, o?: { gruppe?: boolean }) => Result; mathe: boolean; schleife: number; geaendert: (n: string) => void;
}) {
  const def = FILTERS[f.type];
  const ctx: Kontext = { setze: (key, value) => lauf({ op: "setFilterParam", filter: f.id, key, value }, { gruppe: true }), mathe, schleife, geaendert };
  const kn = (titel: string, z: string, ae: () => void, aus = false, gefahr = false) => (
    <button type="button" className={`chip ${gefahr ? "text-bad" : ""}`} title={titel} aria-label={titel} disabled={aus} onClick={ae}>{z}</button>
  );
  return (
    <div className={`rounded-xl border border-line p-2 flex flex-col gap-2 ${f.on ? "" : "opacity-60"}`}>
      <div className="flex items-center gap-2">
        <span aria-hidden>{def.icon}</span><b className="flex-1 text-sm">{tr(def.name)}</b>
        {kn(tr("Up"), "▲", () => lauf({ op: "moveFilter", filter: f.id, to: i - 1 }), i === 0)}
        {kn(tr("Down"), "▼", () => lauf({ op: "moveFilter", filter: f.id, to: i + 1 }), i === n - 1)}
        {kn(f.on ? tr("Turn off") : tr("Turn on"), f.on ? "⏻" : "○", () => lauf({ op: "setFilter", filter: f.id, on: !f.on }))}
        {kn(tr("Remove"), "🗑", () => lauf({ op: "removeFilter", filter: f.id }), false, true)}
      </div>
      <ParamListe specs={def.params} werte={f.params} ctx={ctx} />
    </div>
  );
}

/** Abspielen, Zeit ziehen, Tempo. Die Uhr läuft ohne Neuzeichnen der ganzen Sim. */
function Zeitleiste({ t, loop, spielt, onSpiel, onTempo, onSpringe }: {
  t: React.RefObject<number>; loop: number; spielt: boolean; onSpiel: () => void; onTempo: (v: number) => void; onSpringe: (t: number) => void;
}) {
  const regler = useRef<HTMLInputElement>(null);
  const uhr = useRef<HTMLSpanElement>(null);
  const spanne = loop > 0 ? loop : 10;
  useEffect(() => {
    let id = 0;
    const lauf = () => {
      if (uhr.current) uhr.current.textContent = `${t.current.toFixed(1)}s / ${spanne.toFixed(0)}s`;
      if (regler.current && document.activeElement !== regler.current) regler.current.value = String(Math.round((t.current / spanne) * 1000));
      id = requestAnimationFrame(lauf);
    };
    id = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(id);
  }, [t, spanne]);
  return (
    <div className="card p-2 flex items-center gap-2">
      <button type="button" className="chip" title={tr("Back to start")} aria-label={tr("Back to start")} onClick={() => onSpringe(0)}>⏮</button>
      <button type="button" className="btn-primary" title={tr("Play / pause (Space)")} aria-label={tr("Play / pause (Space)")} onClick={onSpiel}>{spielt ? "⏸" : "▶"}</button>
      <input ref={regler} className="flex-1" type="range" min={0} max={1000} defaultValue={0} aria-label={tr("Time")}
        onChange={e => onSpringe((+e.target.value / 1000) * spanne)} />
      <span ref={uhr} className="font-mono text-xs text-muted w-20 text-right" />
      <select className="input w-20 py-1" aria-label={tr("Speed")} defaultValue="1" onChange={e => onTempo(+e.target.value)}>
        {[0.25, 0.5, 1, 2].map(s => <option key={s} value={s}>{s}×</option>)}
      </select>
    </div>
  );
}

function Teilen({ doc, zu, laden, hinweis }: { doc: Doc; zu: () => void; laden: (code: string) => Promise<boolean>; hinweis: (t: string, f?: boolean) => void }) {
  const [code, setCode] = useState("");
  const [fremd, setFremd] = useState("");
  useEffect(() => { void encodeSpell(doc).then(setCode); }, [doc]);
  return (
    <Fenster titel={tr("🔗 Share a spell")} schliessen={zu} breite="max-w-xl">
      <p className="text-sm">{tr("Send this magic code to a friend. They can paste it into their WonderVFX to get your spell!")}</p>
      <textarea className="input font-mono text-xs" readOnly rows={5} value={code} aria-label={tr("Spell code")} onFocus={e => e.currentTarget.select()} />
      <button type="button" className="btn-primary self-start" disabled={!code}
        onClick={() => { void navigator.clipboard.writeText(code).then(() => hinweis(tr("📋 Copied!"))); }}>{tr("📋 Copy code")}</button>
      <hr className="border-line" />
      <p className="text-sm">{tr("📥 Got a code from a friend?")}</p>
      <textarea className="input font-mono text-xs" rows={3} value={fremd} onChange={e => setFremd(e.target.value)} aria-label={tr("Paste a spell code")}
        placeholder={tr("Paste a spell code here (starts with SPARK1.)")} />
      <button type="button" className="btn-secondary self-start" onClick={async () => { if (await laden(fremd)) zu(); }}>{tr("✨ Load this spell")}</button>
      <p className="text-xs text-muted">{tr("Tip: a picture saved with 📸 Save has the spell hidden inside. Drop it on this window to load it.")}</p>
    </Fenster>
  );
}
