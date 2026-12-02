"use client";
/** Vor dem Start: Szene, Zeit, Lautstärkeziel, Phasen, Mikrofon, Klasse. */
import type { ReactNode } from "react";
import { DAUER_VORGABEN } from "@/lib/ruhesafari/einstellungen";
import { grenzeFuer, ZIEL_NAMEN } from "@/lib/ruhesafari/laut";
import { SZENEN } from "@/lib/ruhesafari/szenen";
import type { Einstellungen, Phase, Ziel } from "@/lib/ruhesafari/typen";
import { ToolSessionList } from "@/components/ToolSessionList";
import type { SitzungWahl } from "@/components/SitzungWahl";
import type { StilDef } from "./stile/typen";
import { MIKRO_MELDUNG, type Geraet, type MikroStatus } from "./useMikrofon";

type Aendern = (f: (e: Einstellungen) => Einstellungen) => void;

export interface VerlaufEintrag { d: string; rm: number; t: number; s: number; ls: number }

function Block({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-label={titel}>
      <h2 className="text-sm font-bold uppercase tracking-wider text-muted">{titel}</h2>
      {children}
    </section>
  );
}

function ZielWahl({ ziel, onChange }: { ziel: Ziel; onChange: (z: Ziel) => void }) {
  const eigen = typeof ziel === "number";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(["stumm", "einzel", "partner"] as const).map(z => (
        <button key={z} type="button" className={`chip ${ziel === z ? "chip-on" : ""}`} aria-pressed={ziel === z} onClick={() => onChange(z)}>
          {ZIEL_NAMEN[z]}
        </button>
      ))}
      <button type="button" className={`chip ${eigen ? "chip-on" : ""}`} aria-pressed={eigen} onClick={() => onChange(eigen ? ziel : 55)}>Eigener Pegel</button>
      {eigen && (
        <label className="flex items-center gap-2 text-sm">
          <input type="range" min={20} max={90} value={ziel} aria-label="Eigener Pegel" onChange={e => onChange(Number(e.target.value))} />
          <span className="tabular-nums">{ziel}</span>
        </label>
      )}
    </div>
  );
}

function PhasenEditor({ cfg, aendern }: { cfg: Einstellungen; aendern: Aendern }) {
  const setze = (i: number, p: Partial<Phase>) =>
    aendern(e => ({ ...e, phasen: e.phasen.map((q, j) => (j === i ? { ...q, ...p } : q)) }));
  function alsVorlage() {
    const name = window.prompt("Name der Vorlage", "Meine Stunde")?.trim();
    if (!name) return;
    aendern(e => ({ ...e, vorlagen: [...e.vorlagen.filter(v => v.name !== name), { name, phasen: e.phasen.map(p => ({ ...p })) }] }));
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input py-1 text-sm w-auto" aria-label="Vorlage laden" value=""
          onChange={e => {
            const v = cfg.vorlagen.find(x => x.name === e.target.value);
            if (v) aendern(c => ({ ...c, phasen: v.phasen.map(p => ({ ...p })) }));
          }}>
          <option value="">Vorlage laden …</option>
          {cfg.vorlagen.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
        <button type="button" className="text-sm text-muted hover:text-fg" onClick={alsVorlage}>💾 Als Vorlage speichern</button>
        {cfg.vorlagen.length > 0 && (
          <select className="input py-1 text-sm w-auto" aria-label="Vorlage löschen" value=""
            onChange={e => {
              const n = e.target.value;
              if (n && window.confirm(`Vorlage »${n}« löschen?`)) aendern(c => ({ ...c, vorlagen: c.vorlagen.filter(v => v.name !== n) }));
            }}>
            <option value="">🗑 Vorlage löschen …</option>
            {cfg.vorlagen.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
          </select>
        )}
      </div>
      <ol className="flex flex-col gap-2">
        {cfg.phasen.map((p, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2">
            <span className="text-sm text-muted w-5">{i + 1}.</span>
            <input className="input py-1 text-sm w-40" aria-label={`Name Phase ${i + 1}`} value={p.name} onChange={e => setze(i, { name: e.target.value })} />
            <input type="number" className="input py-1 text-sm w-16" aria-label={`Minuten Phase ${i + 1}`} min={1} max={240} value={p.minuten ?? ""}
              placeholder="∞" onChange={e => setze(i, { minuten: e.target.value === "" ? null : Math.max(1, Number(e.target.value)) })} />
            <span className="text-sm text-muted">min</span>
            <select className="input py-1 text-sm w-auto" aria-label={`Ziel Phase ${i + 1}`} value={typeof p.ziel === "number" ? "eigen" : p.ziel}
              onChange={e => setze(i, { ziel: e.target.value === "eigen" ? 55 : e.target.value as Ziel })}>
              <option value="stumm">Stumm</option>
              <option value="einzel">Einzelarbeit</option>
              <option value="partner">Partnerarbeit</option>
              <option value="eigen">Eigener Pegel</option>
            </select>
            {typeof p.ziel === "number" && (
              <input type="number" className="input py-1 text-sm w-16" aria-label={`Pegel Phase ${i + 1}`} min={20} max={90} value={p.ziel}
                onChange={e => setze(i, { ziel: Number(e.target.value) })} />
            )}
            <button type="button" className="ml-auto text-sm text-muted hover:text-bad" aria-label={`Phase ${i + 1} entfernen`}
              disabled={cfg.phasen.length <= 1} onClick={() => aendern(e => ({ ...e, phasen: e.phasen.filter((_, j) => j !== i) }))}>🗑</button>
          </li>
        ))}
      </ol>
      <button type="button" className="text-sm text-accent self-start" disabled={cfg.phasen.length >= 12}
        onClick={() => aendern(e => ({ ...e, phasen: [...e.phasen, { name: "Stillarbeit", minuten: 5, ziel: "stumm" }] }))}>+ Phase</button>
    </div>
  );
}

export function Einrichtung({ cfg, aendern, stil, mikro, pegel, kalibriert, onKalibrieren, wahl, verlauf, onStart }: {
  cfg: Einstellungen;
  aendern: Aendern;
  stil: StilDef;
  mikro: { status: MikroStatus; geraete: Geraet[]; starten: (id?: string | null) => void };
  /** geglätteter Pegel, solange das Mikrofon an ist */
  pegel: number | null;
  /** Restsekunden der laufenden Kalibrierung, null = keine */
  kalibriert: number | null;
  onKalibrieren: () => void;
  wahl?: SitzungWahl;
  verlauf: VerlaufEintrag[];
  onStart: () => void;
}) {
  const grenze = grenzeFuer(cfg.phasenAn ? cfg.phasen[0]?.ziel ?? cfg.ziel : cfg.ziel, cfg);
  const fehler = mikro.status in MIKRO_MELDUNG ? MIKRO_MELDUNG[mikro.status as keyof typeof MIKRO_MELDUNG] : null;
  const eigeneDauer = cfg.minuten != null && !(DAUER_VORGABEN as readonly number[]).includes(cfg.minuten);
  const anzeigePegel = pegel == null ? null : pegel + cfg.empfindlichkeit;

  return (
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
      <div className="card p-4 flex flex-col gap-5">
        <Block titel="Szene">
          <div className="grid gap-3 sm:grid-cols-3">
            {SZENEN.map(s => (
              <button key={s.id} type="button" onClick={() => aendern(e => ({ ...e, szene: s.id }))} aria-pressed={cfg.szene === s.id}
                className={`rounded-2xl overflow-hidden border-2 text-left transition-colors ${cfg.szene === s.id ? "border-accent" : "border-line hover:border-muted"}`}>
                <div className="aspect-video pointer-events-none">
                  <stil.Buehne szene={s} tiere={[]} geflohen={[]} trueb={false} nacht={cfg.nacht} himmel={0.35} ruhig />
                </div>
                <div className="p-2">
                  <div className="font-bold">{s.icon} {s.name}</div>
                  <div className="text-xs text-muted">{s.tiere.length} Tiere, davon {s.tiere.filter(t => t.seltenheit === "selten").length} seltene</div>
                </div>
              </button>
            ))}
          </div>
        </Block>

        <Block titel="Zeit für die Stille">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={cfg.phasenAn} onChange={e => aendern(c => ({ ...c, phasenAn: e.target.checked }))} />
            Mehrere Phasen mit eigenem Lautstärkeziel
          </label>
          {cfg.phasenAn ? <PhasenEditor cfg={cfg} aendern={aendern} /> : (
            <div className="flex flex-wrap items-center gap-1.5">
              {DAUER_VORGABEN.map(m => (
                <button key={m} type="button" className={`chip ${cfg.minuten === m ? "chip-on" : ""}`} aria-pressed={cfg.minuten === m}
                  onClick={() => aendern(c => ({ ...c, minuten: m }))}>{m} min</button>
              ))}
              <label className={`chip flex items-center gap-1 ${eigeneDauer ? "chip-on" : ""}`}>
                <input type="number" min={1} max={240} aria-label="Eigene Dauer in Minuten" className="w-12 bg-transparent text-center outline-none"
                  value={eigeneDauer ? cfg.minuten ?? "" : ""} placeholder="…"
                  onChange={e => { const v = Number(e.target.value); if (v > 0) aendern(c => ({ ...c, minuten: Math.min(240, v) })); }} />
                min
              </label>
              <button type="button" className={`chip ${cfg.minuten == null ? "chip-on" : ""}`} aria-pressed={cfg.minuten == null}
                onClick={() => aendern(c => ({ ...c, minuten: null }))}>ohne Zeitlimit</button>
            </div>
          )}
        </Block>

        {!cfg.phasenAn && (
          <Block titel="Lautstärkeziel">
            <ZielWahl ziel={cfg.ziel} onChange={z => aendern(c => ({ ...c, ziel: z }))} />
          </Block>
        )}

        <Block titel="Start">
          <div className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 5].map(m => (
              <button key={m} type="button" className={`chip ${cfg.startInMin === m ? "chip-on" : ""}`} aria-pressed={cfg.startInMin === m}
                onClick={() => aendern(c => ({ ...c, startInMin: m }))}>{m === 0 ? "sofort" : `in ${m} min`}</button>
            ))}
          </div>
        </Block>

        <button type="button" className="btn-primary text-lg py-3" onClick={onStart}>▶ Safari starten</button>
      </div>

      <div className="flex flex-col gap-4">
        <div className="card p-4 flex flex-col gap-3">
          <Block titel="Mikrofon">
            <p className="text-xs text-muted">Gemessen wird nur die Lautstärke, direkt in diesem Browser. Nichts wird aufgenommen, gespeichert oder verschickt.</p>
            {fehler && <p className="text-sm text-bad" role="alert">{fehler}</p>}
            {mikro.status !== "an"
              ? <button type="button" className="btn-secondary self-start" disabled={mikro.status === "fragt"} onClick={() => mikro.starten()}>
                  🎙 Mikrofon einschalten
                </button>
              : (
                <>
                  {mikro.geraete.length > 1 && (
                    <select className="input py-1 text-sm" aria-label="Mikrofon wählen" value={cfg.mikrofonId ?? ""}
                      onChange={e => { const id = e.target.value || null; aendern(c => ({ ...c, mikrofonId: id })); mikro.starten(id); }}>
                      <option value="">Standard-Mikrofon</option>
                      {mikro.geraete.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  )}
                  {anzeigePegel != null && (
                    <div className="flex flex-col gap-1" aria-label="Pegel zum Einrichten">
                      <div className="relative h-3 rounded-full bg-surface-hover overflow-hidden">
                        <div className={`absolute inset-y-0 left-0 ${anzeigePegel > grenze ? "bg-bad" : "bg-ok"}`}
                          style={{ width: `${Math.max(0, Math.min(100, anzeigePegel))}%`, transition: "width 0.2s" }} />
                        <div className="absolute inset-y-0 w-0.5 bg-fg" style={{ left: `${grenze}%` }} title="Grenze" />
                      </div>
                      <span className="text-xs text-muted">Pegel {Math.round(anzeigePegel)} · Grenze {Math.round(grenze)} (nur hier sichtbar, nicht in der Szene)</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="btn-secondary text-sm" disabled={kalibriert != null} onClick={onKalibrieren}>
                      {kalibriert != null ? `Kalibriere … ${kalibriert} s` : "🎚 Raum kalibrieren (10 s)"}
                    </button>
                    {cfg.kalibrierung != null && (
                      <>
                        <span className="text-xs text-muted">Ruhepegel {cfg.kalibrierung}</span>
                        <button type="button" className="text-xs text-muted hover:text-fg" onClick={() => aendern(c => ({ ...c, kalibrierung: null }))}>löschen</button>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-muted">Zum Kalibrieren 10 Sekunden so leise sein wie in der Stillarbeit. Die Ziele richten sich dann nach diesem Raum.</p>
                </>
              )}
          </Block>
        </div>

        {wahl && (
          <div className="card p-4 flex flex-col gap-2">
            <Block titel="Klasse (optional)">
              {wahl.sitzung ? (
                <>
                  <p className="text-sm">Verknüpft mit <b>{wahl.sitzung.scope_label ?? "ohne Klasse"}</b> · Code <span className="font-mono">{wahl.sitzung.code}</span></p>
                  <button type="button" className="text-sm text-muted hover:text-fg self-start" onClick={() => wahl.setze(null)}>Verknüpfung lösen</button>
                  {verlauf.length > 0 && (
                    <ul className="text-xs text-muted flex flex-col gap-0.5" aria-label="Bisherige Safaris">
                      {[...verlauf].reverse().slice(0, 6).map((v, i) => (
                        <li key={i}>{new Date(v.d).toLocaleDateString("de-DE")}: {v.rm} ruhige Minuten, {v.t} Tiere{v.s ? `, ${v.s} seltene` : ""}</li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs text-muted">Nur nötig für Hauspunkte und den Verlauf der Klasse (Einstellungen → TT-Anbindung).</p>
                  <ToolSessionList slug="ruhe-safari" wahl={wahl} titel="Sitzungen" />
                </>
              )}
            </Block>
          </div>
        )}
      </div>
    </div>
  );
}
