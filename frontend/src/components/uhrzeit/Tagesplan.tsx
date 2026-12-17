"use client";
/**
 * Blatt »Tag«: den ganzen Tag planen und ein Gefühl für Zeit bekommen – nach dem Vorbild des Dayroutinators.
 * Jeder Schritt hat ein Symbol, eine Farbe, einen Beginn und eine Dauer. Die Uhr zeigt die Schritte als Farbbögen
 * am Rand, die Zeitscheibe zeigt, wie viel Zeit noch bleibt, und »Jetzt« und »Als Nächstes« sagen, was gerade dran ist.
 */
import { useEffect, useMemo, useState } from "react";
import Uhr, { ZEIGER_MINUTE, ZEIGER_STUNDE, type Ring } from "./Uhr";
import Tagesband, { type BandBlock } from "./Tagesband";
import { Digital, Sanduhr, Stepper, VorlesenKnopf, Wahl } from "./teile";
import { AKTIVITAETEN, aktivitaet } from "@/lib/uhrzeit/aktivitaeten";
import {
  DAUERN, MAX_EINTRAEGE, VORLAGEN, aendern, ausVorlage, ende, entfernen, hinzufuegen, laeuft, naechster, passend,
  restAnteil, sortiert, ueberlappen, zustand, type Eintrag,
} from "@/lib/uhrzeit/plan";
import type { Einst, Stand } from "@/lib/uhrzeit/stand";
import { TAGESTEILE, dauerText, minuteVon, norm, sprechen, stundeVon, teilVon, zeigeZeit, zeitAus } from "@/lib/uhrzeit/zeit";
import { useSimMelden } from "@/hooks/useSimStand";
import { useBegleiterin } from "@/contexts/BegleiterinContext";

type Bearbeiten = { id?: string; akt: string; start: number; dauer: number };
const heute = () => new Date().toLocaleDateString("sv-SE");
const jetztMinuten = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

export default function Tagesplan({ einst, stand, setStand }: {
  einst: Einst; stand: Stand; setStand: (f: (s: Stand) => Stand) => void;
}) {
  const melden = useSimMelden();
  const { zeige } = useBegleiterin();
  const [echt, setEcht] = useState<number | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [probe, setProbe] = useState<number | null>(null);
  const [ringArt, setRingArt] = useState<"60" | "720">("60");
  const [bearb, setBearb] = useState<Bearbeiten | null>(null);

  // Die echte Zeit erst im Browser holen (sonst passt das Server-HTML nicht), dann alle 20 Sekunden.
  useEffect(() => {
    const los = () => { setEcht(jetztMinuten()); setTag(heute()); };
    los();
    const id = setInterval(los, 20_000);
    return () => clearInterval(id);
  }, []);

  const plan = stand.plan;
  const jetzt = probe ?? echt;
  const erledigt = useMemo(() => new Set(stand.erledigt.tag === tag ? stand.erledigt.ids : []), [stand.erledigt, tag]);
  const doppelt = useMemo(() => ueberlappen(plan), [plan]);
  const setPlan = (f: (p: Eintrag[]) => Eintrag[]) => setStand(s => ({ ...s, plan: f(s.plan) }));
  const haken = (id: string) => {
    if (!tag) return;
    setStand(s => {
      const ids = s.erledigt.tag === tag ? s.erledigt.ids : [];
      return { ...s, erledigt: { tag, ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] } };
    });
    if (!erledigt.has(id)) { melden.erkundet("Schritt abgehakt", "abgehakt"); zeige("freuen"); }
  };

  const nimmVorlage = (id: string) => {
    const v = VORLAGEN.find(x => x.id === id)!;
    if (plan.length && !confirm(`Den Plan durch »${v.name}« ersetzen?`)) return;
    setStand(s => ({ ...s, plan: ausVorlage(v), erledigt: { tag: "", ids: [] } }));
    melden.erkundet(`Vorlage ${v.name} geladen`, "plan");
  };

  const speichere = () => {
    if (!bearb) return;
    if (bearb.id) setPlan(p => aendern(p, bearb.id!, { akt: bearb.akt, start: bearb.start, dauer: bearb.dauer }));
    else { setPlan(p => hinzufuegen(p, bearb.akt, bearb.start, bearb.dauer)); melden.erkundet("Schritt geplant", "plan"); }
    setBearb(null);
  };

  const vorbereitet = plan.map(e => ({ e, a: aktivitaet(e.akt) })).filter(x => x.a);
  const bloecke: BandBlock[] = vorbereitet.map(({ e, a }) => ({
    id: e.id, von: e.start, bis: ende(e), farbe: a!.farbe, icon: a!.icon, name: a!.name,
    stark: jetzt !== null && zustand(e, jetzt) === "jetzt", warn: doppelt.has(e.id),
  }));
  const ring: Ring | undefined = jetzt === null ? undefined : (() => {
    const spanne = Number(ringArt);
    const von = spanne === 60 ? Math.floor(jetzt / 60) * 60 : jetzt >= 720 ? 720 : 0;
    return {
      von, spanne,
      bloecke: vorbereitet.map(({ e, a }) => ({
        von: e.start, bis: ende(e), farbe: a!.farbe, icon: a!.icon,
        stark: zustand(e, jetzt) === "jetzt", leise: zustand(e, jetzt) === "vorbei",
      })),
    };
  })();

  const laufend = jetzt === null ? undefined : laeuft(plan, jetzt);
  const danach = jetzt === null ? undefined : naechster(plan, jetzt);
  const akt = laufend && aktivitaet(laufend.akt);
  const akt2 = danach && aktivitaet(danach.akt);
  const von_bis = (e: Eintrag) => `${zeigeZeit(e.start, einst.anzeige)} – ${zeigeZeit(ende(e), einst.anzeige)}`;
  const gruppen = TAGESTEILE.map(t => ({ t, liste: sortiert(plan).filter(e => teilVon(e.start).id === t.id) })).filter(g => g.liste.length);
  const neuStart = () => Math.round((jetzt ?? 480) / 5) * 5;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_1fr] items-start">
        <section className="card p-4 flex flex-col items-center gap-3">
          {jetzt !== null ? <Uhr minuten={jetzt} ring={ring} hilfen={einst.hilfen} weise={einst.weise} />
            : <div className="w-full max-w-[26rem] aspect-square" aria-hidden />}
          <Wahl titel="Ring zeigt" wert={ringArt} setze={setRingArt}
            optionen={[{ id: "60", label: "diese Stunde" }, { id: "720", label: "12 Stunden" }]} />
          <p className="text-xs text-muted text-center max-w-xs">
            Der bunte Ring ist dein Plan: Ein voller Kreis sind {ringArt === "60" ? "60 Minuten" : "12 Stunden"}.
            Wo der Zeiger gerade steht, läuft der Schritt.
          </p>
        </section>

        <div className="flex flex-col gap-4 min-w-0">
          <section className="card p-4 flex flex-wrap items-center gap-4" aria-label="Jetzt">
            {jetzt === null ? <span className="text-muted">…</span> : (
              <>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted">{probe === null ? "Jetzt ist es" : "Die Probezeit"}</span>
                  <Digital minuten={jetzt} anzeige={einst.anzeige} klein />
                  <span className="flex items-center gap-1 text-sm font-bold">{sprechen(jetzt, einst.weise)} <VorlesenKnopf text={sprechen(jetzt, einst.weise)} /></span>
                </div>
                {laufend && akt ? (
                  <div className="flex items-center gap-3 rounded-xl p-3" style={{ background: `${akt.farbe}33`, border: `3px solid ${akt.farbe}` }}>
                    <span className="text-6xl" aria-hidden>{akt.icon}</span>
                    <div className="flex flex-col">
                      <span className="text-xs text-muted">Jetzt</span>
                      <span className="text-2xl font-black">{akt.name}</span>
                      <span className="text-sm">bis {zeigeZeit(ende(laufend), einst.anzeige)} · noch {dauerText(Math.max(1, ende(laufend) - jetzt))}</span>
                      <button type="button" className={`mt-1 self-start ${erledigt.has(laufend.id) ? "btn-secondary" : "btn-primary"} !py-2`}
                        onClick={() => haken(laufend.id)}>{erledigt.has(laufend.id) ? "✔ erledigt" : "Fertig? ⭐"}</button>
                    </div>
                    <Sanduhr anteil={restAnteil(laufend, jetzt)} farbe={akt.farbe} label={`Noch ${dauerText(Math.max(1, ende(laufend) - jetzt))}`} />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <span className="text-5xl" aria-hidden>{teilVon(jetzt).icon}</span>
                    <div className="flex flex-col"><span className="text-xs text-muted">Jetzt</span><span className="text-xl font-black">Freie Zeit</span></div>
                  </div>
                )}
                {danach && akt2 && (
                  <div className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <span className="text-4xl" aria-hidden>{akt2.icon}</span>
                    <div className="flex flex-col">
                      <span className="text-xs text-muted">Als Nächstes</span>
                      <span className="text-lg font-black">{akt2.name}</span>
                      <span className="text-sm">um {zeigeZeit(danach.start, einst.anzeige)} · in {dauerText(Math.max(1, danach.start - jetzt))}</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          <section className="card p-4 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <h2 className="font-bold">Der ganze Tag</h2>
              <span className="flex flex-wrap items-center gap-1.5">
                {probe !== null && <button type="button" className="chip" onClick={() => setProbe(null)}>⏱ zurück zur echten Zeit</button>}
                <button type="button" className="chip" onClick={() => setProbe(echt ?? 480)}>🧪 Zeit selbst wählen</button>
              </span>
            </div>
            <Tagesband minuten={jetzt ?? 0} bloecke={bloecke} anzeige={einst.anzeige} onWaehlen={m => setProbe(m)} />
            {probe !== null && (
              <input type="range" min={0} max={1435} step={5} value={probe} onChange={e => setProbe(Number(e.target.value))}
                aria-label="Probezeit" className="w-full" />
            )}
          </section>
        </div>
      </div>

      <section className="card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-bold mr-auto">Mein Tag {plan.length > 0 && `· ⭐ ${plan.filter(e => erledigt.has(e.id)).length} von ${plan.length}`}</h2>
          {VORLAGEN.map(v => <button key={v.id} type="button" className="chip" onClick={() => nimmVorlage(v.id)}>{v.icon} {v.name}</button>)}
          {plan.length > 0 && <button type="button" className="chip" onClick={() => { if (confirm("Den ganzen Plan leeren?")) setPlan(() => []); }}>🗑 leeren</button>}
          <button type="button" className="btn-primary !py-2" disabled={plan.length >= MAX_EINTRAEGE}
            onClick={() => setBearb({ akt: "spielen", ...passend(neuStart(), 30) })}>＋ Etwas planen</button>
        </div>

        {bearb && <Editor b={bearb} setB={setBearb} einst={einst} speichern={speichere} abbrechen={() => setBearb(null)} />}

        {plan.length === 0 && !bearb && (
          <p className="text-muted">Noch nichts geplant. Nimm eine Vorlage (Schultag, Wochenende) oder tippe auf »＋ Etwas planen«.</p>
        )}

        {gruppen.map(({ t, liste }) => (
          <div key={t.id} className="flex flex-col gap-2">
            <h3 className="font-bold flex items-center gap-2 rounded-lg px-2 py-1" style={{ background: `linear-gradient(90deg, ${t.oben}66, ${t.unten}33)` }}>
              <span aria-hidden>{t.icon}</span> {t.name}
            </h3>
            {liste.map(e => {
              const a = aktivitaet(e.akt);
              if (!a) return null;
              const z = jetzt === null ? "gleich" : zustand(e, jetzt);
              return (
                <div key={e.id} className="flex items-center gap-3 rounded-xl border border-line p-2 pl-3"
                  style={{ borderLeft: `8px solid ${a.farbe}`, opacity: z === "vorbei" && !erledigt.has(e.id) ? 0.6 : 1, background: z === "jetzt" ? `${a.farbe}22` : undefined }}>
                  <span className="text-4xl" aria-hidden>{a.icon}</span>
                  <div className="flex flex-col min-w-0 mr-auto">
                    <span className="font-black text-lg truncate">{a.name}</span>
                    <span className="text-sm text-muted font-mono">{von_bis(e)} · {dauerText(e.dauer)}</span>
                    {doppelt.has(e.id) && <span className="text-xs font-bold" style={{ color: "#dc2626" }}>⚠ gleichzeitig mit einem anderen Schritt</span>}
                  </div>
                  {z === "jetzt" && <span className="text-xs font-black rounded-full px-2 py-0.5" style={{ background: a.farbe, color: "#fff" }}>jetzt</span>}
                  <button type="button" className={erledigt.has(e.id) ? "btn-primary !px-3" : "btn-secondary !px-3"}
                    aria-pressed={erledigt.has(e.id)} aria-label={`${a.name} erledigt`} onClick={() => haken(e.id)}>{erledigt.has(e.id) ? "⭐" : "☐"}</button>
                  <button type="button" className="btn-secondary !px-3" aria-label={`${a.name} ändern`} onClick={() => setBearb({ id: e.id, akt: e.akt, start: e.start, dauer: e.dauer })}>✏️</button>
                  <button type="button" className="btn-secondary !px-3" aria-label={`${a.name} löschen`} onClick={() => setPlan(p => entfernen(p, e.id))}>🗑</button>
                </div>
              );
            })}
          </div>
        ))}
      </section>
    </div>
  );
}

/** Schritt anlegen oder ändern: Symbol wählen, Beginn an der Uhr stellen, Dauer antippen. */
function Editor({ b, setB, einst, speichern, abbrechen }: {
  b: Bearbeiten; setB: (b: Bearbeiten) => void; einst: Einst; speichern: () => void; abbrechen: () => void;
}) {
  const a = aktivitaet(b.akt)!;
  const st = (m: number) => setB({ ...b, start: norm(m) });
  const bis = Math.min(1440, b.start + b.dauer);
  return (
    <div className="rounded-xl border-2 border-line-active p-3 flex flex-col gap-3" role="group" aria-label={b.id ? "Schritt ändern" : "Neuer Schritt"}>
      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
        {AKTIVITAETEN.map(x => (
          <button key={x.id} type="button" aria-pressed={b.akt === x.id} onClick={() => setB({ ...b, akt: x.id })}
            className="card flex flex-col items-center gap-0.5 p-2 text-center" style={{ borderWidth: 3, borderColor: b.akt === x.id ? x.farbe : "transparent" }}>
            <span className="text-3xl" aria-hidden>{x.icon}</span>
            <span className="text-[11px] font-bold leading-tight">{x.name}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-6 items-start">
        <div className="w-60"><Uhr minuten={b.start} onAendern={m => st(m)} raster={5} hilfen={einst.hilfen} weise={einst.weise} /></div>
        <div className="flex gap-6">
          <Stepper titel="Stunde" wert={String(stundeVon(b.start)).padStart(2, "0")} farbe={ZEIGER_STUNDE}
            hoch={() => st(zeitAus(stundeVon(b.start) + 1, minuteVon(b.start)))} runter={() => st(zeitAus(stundeVon(b.start) - 1, minuteVon(b.start)))} />
          <Stepper titel="Minute" wert={String(minuteVon(b.start)).padStart(2, "0")} farbe={ZEIGER_MINUTE}
            hoch={() => st(b.start + 5)} runter={() => st(b.start - 5)} />
        </div>
        <div className="flex flex-col gap-2 min-w-0">
          <span className="text-xs text-muted">Wie lange?</span>
          <div className="flex flex-wrap gap-1.5 max-w-sm">
            {DAUERN.map(d => (
              <button key={d} type="button" aria-pressed={b.dauer === d} className={`chip ${b.dauer === d ? "chip-on" : ""}`}
                onClick={() => setB({ ...b, dauer: d })}>{dauerText(d)}</button>
            ))}
          </div>
          <p className="font-bold">{a.icon} {a.name}: {zeigeZeit(b.start, einst.anzeige)} – {zeigeZeit(bis, einst.anzeige)}</p>
          <p className="text-sm text-muted">Das sind {sprechen(b.start, einst.weise)} bis {sprechen(bis, einst.weise)}.</p>
          <div className="flex gap-2">
            <button type="button" className="btn-primary" onClick={speichern}>✔ {b.id ? "Speichern" : "Hinzufügen"}</button>
            <button type="button" className="btn-secondary" onClick={abbrechen}>Abbrechen</button>
          </div>
        </div>
      </div>
    </div>
  );
}
