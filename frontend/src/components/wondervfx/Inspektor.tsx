"use client";
/** Rechte Spalte: alles, was man an einem Ding ändern kann (Form, Verteilung, Aussehen, Zeit, Kräfte). */
import { useState } from "react";
import { LAYER_PARAMS, SHAPES, SPAWNS, shapeParams } from "@/lib/wondervfx/core/catalog";
import type { Op, Result, Store } from "@/lib/wondervfx/core/ops";
import { POWERS } from "@/lib/wondervfx/core/powers";
import { LIMITS } from "@/lib/wondervfx/core/types";
import type { Layer, ParamValue, PowerInst } from "@/lib/wondervfx/core/types";
import { fileToAsset } from "@/lib/wondervfx/images";
import { tr } from "@/lib/wondervfx/tr";
import { KraftWaehler, FormWaehler, VerteilLeiste } from "./Waehler";
import { ParamListe, type Kontext } from "./Regler";

export type Lauf = (op: Op, opts?: { gruppe?: boolean }) => Result;

type Props = {
  store: Store;
  layer: Layer;
  lauf: Lauf;
  mathe: boolean;
  melde: (text: string) => void;
  erkundet: (text: string, zaehler: string) => void;
  fehler: (text: string) => void;
  /** Lexi: eigene Bedienelemente */
  geaendert: (name: string) => void;
  /** das Ding wurde ausgewählt/neu angelegt (nach Bildupload) */
  neuLaden: () => void;
};

const KAPITEL = "card p-3 flex flex-col gap-2.5";
const KOPF = "text-sm font-black";
const KLEIN = "text-xs text-muted";

export function Inspektor({ store, layer: l, lauf, mathe, melde, erkundet, fehler, geaendert, neuLaden }: Props) {
  const [dialog, setDialog] = useState<"form" | "kraft" | null>(null);
  const loop = store.doc.stage.loop;
  const ctx = (op: (key: string, value: ParamValue) => Op): Kontext => ({
    setze: (key, value) => lauf(op(key, value), { gruppe: true }),
    mathe, schleife: loop, geaendert,
  });
  const ebenenCtx = ctx((key, value) => ({ op: "setParam", layer: l.id, key, value }));
  const spawnCtx = ctx((key, value) => ({ op: "setSpawnParam", layer: l.id, key, value }));

  const sh = SHAPES[l.shape];
  const sp = SPAWNS[l.spawn.mode];
  const lookSpecs = LAYER_PARAMS.filter(p => !["x", "y", "z", "turn", "fillImage"].includes(p.key) && p.group !== "time" && !(p.key === "thickness" && sh?.group === "solid"));
  const posSpecs = LAYER_PARAMS.filter(p => ["x", "y", "z", "turn"].includes(p.key));
  const fillAt = lookSpecs.findIndex(p => p.key === "fillScroll") + 1;
  const zeitSpecs = LAYER_PARAMS.filter(p => p.group === "time");
  const zeitAktiv = zeitSpecs.some(p => (l.params[p.key] ?? p.default) !== p.default);
  const wuerfel = sp.params.filter(p => p.group === "dice");
  const wuerfelAn = wuerfel.some(p => (l.spawn.params[p.key] ?? p.default) !== p.default);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-2xl" aria-hidden>{sh?.icon}</span>
        <input className="input font-black" maxLength={40} aria-label={tr("Thing name")} value={l.name}
          onChange={e => lauf({ op: "setLayer", layer: l.id, name: e.target.value }, { gruppe: true })} />
      </div>

      <section className={KAPITEL}>
        <h3 className={KOPF}>{tr("🔷 What it is")}</h3>
        <button type="button" className="btn-secondary justify-start text-left" onClick={() => setDialog("form")}>
          <span className="text-xl mr-2" aria-hidden>{sh?.icon}</span><b>{tr(sh?.name ?? "")}</b>
          <small className="ml-2 text-muted">{tr("tap to change shape")}</small>
        </button>
        <ParamListe specs={shapeParams(l.shape)} werte={l.params} ctx={ebenenCtx} />
      </section>

      <section className={KAPITEL}>
        <h3 className={KOPF}>{tr("📍 How many & where")}</h3>
        <VerteilLeiste wahl={l.spawn.mode} onWahl={mode => lauf({ op: "setSpawn", layer: l.id, mode })} />
        <p className={KLEIN}>{tr(sp.desc)}</p>
        <ParamListe specs={sp.params.filter(p => !p.group)} werte={l.spawn.params} ctx={spawnCtx} />
        {wuerfel.length > 0 && (
          <details className="rounded-lg border border-line p-2" open={wuerfelAn}>
            <summary className="cursor-pointer text-sm font-bold">{tr("🎲 Dice: a little different every time")}</summary>
            <div className="flex flex-col gap-2.5 mt-2">
              <p className={KLEIN}>{tr("The shape stays the same, but the copies find new places.")}</p>
              <ParamListe specs={wuerfel} werte={l.spawn.params} ctx={spawnCtx} />
              <button type="button" className="btn-secondary" title={tr("Pick a new random number for the whole stage")}
                onClick={() => lauf({ op: "setStage", key: "seed", value: Math.floor(Math.random() * 1000) })}>{tr("🎲 Roll new places")}</button>
            </div>
          </details>
        )}
      </section>

      <section className={KAPITEL}>
        <h3 className={KOPF}>{tr("🎨 How it looks")}</h3>
        <ParamListe specs={lookSpecs.slice(0, fillAt)} werte={l.params} ctx={ebenenCtx} />
        {l.params.fill === "image" && <Bilder store={store} layer={l} lauf={lauf} melde={melde} fehler={fehler} neuLaden={neuLaden} />}
        <ParamListe specs={lookSpecs.slice(fillAt)} werte={l.params} ctx={ebenenCtx} />
      </section>

      <details className={KAPITEL}>
        <summary className={`${KOPF} cursor-pointer`}>{tr("🧭 Move the whole thing")}</summary>
        <div className="flex flex-col gap-2.5 mt-2"><ParamListe specs={posSpecs} werte={l.params} ctx={ebenenCtx} /></div>
      </details>

      <details className={KAPITEL} open={zeitAktiv}>
        <summary className={`${KOPF} cursor-pointer`}>{tr("⏱ Timing")}</summary>
        <div className="flex flex-col gap-2.5 mt-2">
          <p className={KLEIN}>{tr("Start later, stop early, or fade. Build a sequence out of layers!")}</p>
          <ParamListe specs={zeitSpecs} werte={l.params} ctx={ebenenCtx} />
        </div>
      </details>

      <section className={KAPITEL}>
        <h3 className={KOPF}>{tr("⚡ Powers")}</h3>
        <p className={KLEIN}>{tr("Powers run from top to bottom. Try reordering!")}</p>
        {l.powers.map((p, i) => <KraftKarte key={p.id} layer={l} p={p} i={i} lauf={lauf} ctxVon={ctx} />)}
        <button type="button" className="btn-primary" onClick={() => setDialog("kraft")}>{tr("＋ Teach a power")}</button>
      </section>

      {dialog === "form" && <FormWaehler zu={() => setDialog(null)} onWahl={shape => lauf({ op: "setShape", layer: l.id, shape })} />}
      {dialog === "kraft" && <KraftWaehler zu={() => setDialog(null)} onWahl={type => { const r = lauf({ op: "addPower", layer: l.id, type }); if (r.ok) erkundet(`Kraft: ${tr(POWERS[type]?.name ?? type)}`, "kraefte"); }} />}
    </div>
  );
}

function KraftKarte({ layer: l, p, i, lauf, ctxVon }: { layer: Layer; p: PowerInst; i: number; lauf: Lauf; ctxVon: (op: (k: string, v: ParamValue) => Op) => Kontext }) {
  const def = POWERS[p.type];
  if (!def) return null;
  const ctx = ctxVon((key, value) => ({ op: "setPowerParam", layer: l.id, power: p.id, key, value }));
  const knopf = (titel: string, zeichen: string, ae: () => void, aus?: boolean, gefahr?: boolean) => (
    <button type="button" className={`chip ${gefahr ? "text-bad" : ""}`} title={titel} aria-label={titel} disabled={aus} onClick={ae}>{zeichen}</button>
  );
  return (
    <div className={`rounded-xl border border-line p-2 flex flex-col gap-2 ${p.on ? "" : "opacity-60"}`}>
      <div className="flex items-center gap-2">
        <span aria-hidden>{def.icon}</span>
        <b className="flex-1 text-sm" title={tr(def.desc)}>{tr(def.name)}</b>
        {knopf(tr("Earlier"), "▲", () => lauf({ op: "movePower", layer: l.id, power: p.id, to: i - 1 }), i === 0)}
        {knopf(tr("Later"), "▼", () => lauf({ op: "movePower", layer: l.id, power: p.id, to: i + 1 }), i === l.powers.length - 1)}
        {knopf(p.on ? tr("Turn off") : tr("Turn on"), p.on ? "⏻" : "○", () => lauf({ op: "setPower", layer: l.id, power: p.id, on: !p.on }))}
        {knopf(tr("Remove"), "🗑", () => lauf({ op: "removePower", layer: l.id, power: p.id }), false, true)}
      </div>
      <p className={KLEIN}>{tr(def.desc)}</p>
      <ParamListe specs={def.params} werte={p.params} ctx={ctx} />
    </div>
  );
}

/** Bilder für die Füllung: hochladen, wählen, löschen. Sie liegen im Zauber selbst. */
function Bilder({ store, layer: l, lauf, melde, fehler, neuLaden }: Pick<Props, "store" | "layer" | "lauf" | "melde" | "fehler" | "neuLaden">) {
  const assets = store.doc.assets;
  const ids = Object.keys(assets);
  const hoch = async (f: File | undefined) => {
    if (!f) return;
    try {
      const data = await fileToAsset(f);
      const res = store.batch([{ op: "addImage", data }, { op: "setParam", layer: l.id, key: "fill", value: "image" }]);
      const neu = res[0];
      if (!neu || !neu.ok) { fehler(tr(neu && !neu.ok ? neu.error : "Could not add the picture")); return; }
      store.dispatch({ op: "setParam", layer: l.id, key: "fillImage", value: neu.id! });
      neuLaden();
      melde(tr("🖼 Picture added! It travels inside your spell."));
    } catch (e) { fehler(tr(e instanceof Error ? e.message : String(e))); }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-bold">{tr("Picture")}</span>
      <div className="flex flex-wrap gap-2 items-center">
        {ids.map(id => (
          <span key={id} className={`relative rounded-lg border-2 ${l.params.fillImage === id ? "border-accent" : "border-line"}`}>
            <button type="button" title={tr("Use this picture")} onClick={() => lauf({ op: "setParam", layer: l.id, key: "fillImage", value: id })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={assets[id]} alt={tr("Your picture")} className="size-12 object-cover rounded-md bg-page" />
            </button>
            <button type="button" className="absolute -top-2 -right-2 chip text-bad" title={tr("Delete this picture")} aria-label={tr("Delete this picture")}
              onClick={() => lauf({ op: "removeImage", id })}>✕</button>
          </span>
        ))}
        <label className="btn-secondary cursor-pointer">
          {tr("＋ Upload")}
          <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" aria-label={tr("Upload a picture")}
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void hoch(f); }} />
        </label>
      </div>
      <p className={KLEIN}>{ids.length ? tr("Tip: set Color to white to see the picture’s true colors.") : `Bilder werden mit dem Zauber gespeichert und kleingerechnet. Bis zu ${LIMITS.assets}.`}</p>
    </div>
  );
}

