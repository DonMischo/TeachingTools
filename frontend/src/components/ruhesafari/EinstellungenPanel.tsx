"use client";
/** Alle Einstellungen der Ruhe-Safari, dazu Export/Import als JSON. */
import { useRef, useState, type ReactNode } from "react";
import { exportieren, importieren, standard } from "@/lib/ruhesafari/einstellungen";
import type { Einstellungen } from "@/lib/ruhesafari/typen";

type Aendern = (f: (e: Einstellungen) => Einstellungen) => void;

function Zeile({ titel, hilfe, children }: { titel: string; hilfe?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="label">{titel}</span>
      {children}
      {hilfe && <span className="text-xs text-muted">{hilfe}</span>}
    </div>
  );
}

function Schalter({ an, onChange, children }: { an: boolean; onChange: (an: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-sm cursor-pointer">
      <input type="checkbox" checked={an} onChange={e => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function Regler({ wert, min, max, schritt = 1, einheit, onChange, label }: {
  wert: number; min: number; max: number; schritt?: number; einheit: string; onChange: (v: number) => void; label: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <input type="range" aria-label={label} className="flex-1" min={min} max={max} step={schritt} value={wert}
        onChange={e => onChange(Number(e.target.value))} />
      <span className="text-sm tabular-nums w-20 text-right">{wert} {einheit}</span>
    </div>
  );
}

function Wahl<T extends string>({ wert, optionen, onChange }: { wert: T; optionen: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {optionen.map(([v, text]) => (
        <button key={v} type="button" className={`chip ${wert === v ? "chip-on" : ""}`} aria-pressed={wert === v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export function EinstellungenPanel({ cfg, aendern, onTon }: { cfg: Einstellungen; aendern: Aendern; onTon: () => void }) {
  const datei = useRef<HTMLInputElement>(null);
  const [meldung, setMeldung] = useState("");
  const setze = <K extends keyof Einstellungen>(k: K, v: Einstellungen[K]) => aendern(e => ({ ...e, [k]: v }));

  function herunterladen() {
    const url = URL.createObjectURL(new Blob([exportieren(cfg)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "ruhe-safari-einstellungen.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function hochladen(f: File | undefined) {
    if (!f) return;
    try {
      const neu = importieren(await f.text(), cfg);
      aendern(() => neu);
      setMeldung("✓ Einstellungen übernommen.");
    } catch (e) {
      setMeldung((e as Error).message);
    }
    if (datei.current) datei.current.value = "";
  }

  return (
    <section className="card p-4 flex flex-col gap-5" aria-label="Einstellungen">
      <h2 className="text-lg font-bold">⚙ Einstellungen</h2>

      <div className="grid gap-5 md:grid-cols-2">
        <Zeile titel="Empfindlichkeit" hilfe="Höher heißt: Die Szene reagiert schon bei leiseren Geräuschen.">
          <Regler label="Empfindlichkeit" wert={cfg.empfindlichkeit} min={-20} max={20} einheit="dB" onChange={v => setze("empfindlichkeit", v)} />
        </Zeile>
        <Zeile titel="Karenz" hilfe="So lange muss es am Stück zu laut sein, bevor die Szene reagiert.">
          <Regler label="Karenz" wert={cfg.karenzS} min={0} max={15} einheit="s" onChange={v => setze("karenzS", v)} />
        </Zeile>
        <Zeile titel="Erholung" hilfe="So viele Sekunden Ruhe braucht es nach »zu laut«, bis wieder Tiere kommen.">
          <Regler label="Erholung" wert={cfg.erholungS} min={0} max={120} einheit="s" onChange={v => setze("erholungS", v)} />
        </Zeile>
        <Zeile titel="Takt" hilfe="Erstes Tier nach Ruhe zwischen den beiden Werten, danach im Abstand.">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            erstes nach
            <input type="number" className="input w-16 py-1" aria-label="Erstes Tier frühestens (s)" min={1} max={600} value={cfg.ersteTierMinS}
              onChange={e => aendern(c => ({ ...c, ersteTierMinS: Math.max(1, Number(e.target.value) || 1), ersteTierMaxS: Math.max(c.ersteTierMaxS, Number(e.target.value) || 1) }))} />
            –
            <input type="number" className="input w-16 py-1" aria-label="Erstes Tier spätestens (s)" min={cfg.ersteTierMinS} max={900} value={cfg.ersteTierMaxS}
              onChange={e => setze("ersteTierMaxS", Math.max(cfg.ersteTierMinS, Number(e.target.value) || cfg.ersteTierMinS))} />
            s, dann alle
            <input type="number" className="input w-16 py-1" aria-label="Abstand (min)" min={0.5} max={30} step={0.5} value={cfg.tierAbstandS / 60}
              onChange={e => setze("tierAbstandS", Math.max(10, Math.round((Number(e.target.value) || 5) * 60)))} />
            min
          </div>
        </Zeile>
        <Zeile titel="Seltenheit" hilfe="Chance je neues Tier; der Rest ist häufig. Je länger es am Stück ruhig ist, desto öfter kommt Seltenes (nach 10 min doppelt, nach 20 min dreifach so oft).">
          {([["ungewoehnlich", "◆ ungewöhnlich", 60], ["selten", "✨ selten", 30], ["episch", "🌟 episch", 10]] as const).map(([k, text, max]) => (
            <div key={k} className="flex items-center gap-2 text-sm">
              <span className="w-28 shrink-0">{text}</span>
              <Regler label={`Chance ${text}`} wert={Math.round(cfg.chancen[k] * 100)} min={0} max={max} einheit="%"
                onChange={v => setze("chancen", { ...cfg.chancen, [k]: v / 100 })} />
            </div>
          ))}
        </Zeile>
        <Zeile titel="Wenn es zu laut ist">
          <Wahl wert={cfg.zuLaut} onChange={v => setze("zuLaut", v)}
            optionen={[["pause", "Szene pausiert"], ["weglaufen", "Tiere laufen weg"]]} />
        </Zeile>
        <Zeile titel="Nachsicht" hilfe="Kurze Ausrutscher, die verziehen werden, bevor sich die Szene trübt.">
          <Schalter an={cfg.nachsicht.an} onChange={an => setze("nachsicht", { ...cfg.nachsicht, an })}>Ausrutscher erlauben</Schalter>
          {cfg.nachsicht.an && (
            <div className="flex items-center gap-2 text-sm">
              <input type="number" className="input w-16 py-1" aria-label="Ausrutscher" min={1} max={10} value={cfg.nachsicht.anzahl}
                onChange={e => setze("nachsicht", { ...cfg.nachsicht, anzahl: Math.max(1, Number(e.target.value) || 1) })} />
              Ausrutscher pro
              <input type="number" className="input w-16 py-1" aria-label="Minuten" min={1} max={60} value={cfg.nachsicht.fensterMin}
                onChange={e => setze("nachsicht", { ...cfg.nachsicht, fensterMin: Math.max(1, Number(e.target.value) || 1) })} />
              Minuten
            </div>
          )}
        </Zeile>
        <Zeile titel="Zeit zählt" hilfe="»Im Ruhebereich«: Die Uhr läuft nur, solange es leise genug ist.">
          <Wahl wert={cfg.zeitModus} onChange={v => setze("zeitModus", v)} optionen={[["uhr", "wie die Uhr"], ["ruhe", "nur im Ruhebereich"]]} />
        </Zeile>
        <Zeile titel="Zeitanzeige">
          <Wahl wert={cfg.zeitAnzeige} onChange={v => setze("zeitAnzeige", v)} optionen={[["himmel", "Sonne/Mond wandert"], ["bogen", "dünner Bogen"]]} />
          <Schalter an={cfg.digitaleZeit} onChange={v => setze("digitaleZeit", v)}>Restzeit zusätzlich als Zahl in der Ecke</Schalter>
        </Zeile>
        <Zeile titel="Darstellung">
          <Wahl wert={cfg.stil} onChange={v => setze("stil", v)} optionen={[["svg", "Vektor"], ["pixel", "Pixel"]]} />
          {cfg.stil === "pixel" && (
            <div className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="text-muted">Pixel-Auflösung:</span>
              {([[1, "grob"], [2, "mittel"], [4, "fein"]] as const).map(([f, text]) => (
                <button key={f} type="button" aria-pressed={cfg.pixelStufe === f} className={`chip ${cfg.pixelStufe === f ? "chip-on" : ""}`}
                  onClick={() => setze("pixelStufe", f)}>{text}</button>
              ))}
            </div>
          )}
          <Schalter an={cfg.nacht} onChange={v => setze("nacht", v)}>Nachtvariante</Schalter>
          <Schalter an={cfg.sammlung} onChange={v => setze("sammlung", v)}>Tiersammlung zeigen</Schalter>
          <Schalter an={cfg.pegelAnzeige} onChange={v => setze("pegelAnzeige", v)}>Lautstärke mit Grenze in der Szene zeigen</Schalter>
          <Schalter an={cfg.beamerModus} onChange={v => setze("beamerModus", v)}>Beamer-Modus: Knöpfe nach 3 s ohne Maus ausblenden</Schalter>
        </Zeile>
        <Zeile titel="Ton am Ende">
          <Schalter an={cfg.endTon.an} onChange={an => setze("endTon", { ...cfg.endTon, an })}>leiser Gong, wenn die Zeit um ist</Schalter>
          {cfg.endTon.an && (
            <div className="flex items-center gap-2">
              <Regler label="Lautstärke Gong" wert={Math.round(cfg.endTon.lautstaerke * 100)} min={5} max={100} einheit="%"
                onChange={v => setze("endTon", { ...cfg.endTon, lautstaerke: v / 100 })} />
              <button type="button" className="btn-secondary text-sm" onClick={onTon}>▶ Probe</button>
            </div>
          )}
        </Zeile>
        <Zeile titel="TT-Anbindung" hilfe="Alles aus, bis du es einschaltest. Hauspunkte und Verlauf brauchen eine verknüpfte Klasse.">
          <Schalter an={cfg.tt.erfolge} onChange={v => setze("tt", { ...cfg.tt, erfolge: v })}>Erfolge sammeln (/erfolge)</Schalter>
          <Schalter an={cfg.tt.verlauf} onChange={v => setze("tt", { ...cfg.tt, verlauf: v })}>Zusammenfassung in der Klassensitzung speichern</Schalter>
          <Schalter an={cfg.tt.punkte.an} onChange={v => setze("tt", { ...cfg.tt, punkte: { ...cfg.tt.punkte, an: v } })}>Hauspunkte anbieten</Schalter>
          {cfg.tt.punkte.an && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <input type="number" className="input w-16 py-1" aria-label="Hauspunkte" min={1} max={50} value={cfg.tt.punkte.punkte}
                onChange={e => setze("tt", { ...cfg.tt, punkte: { ...cfg.tt.punkte, punkte: Math.max(1, Number(e.target.value) || 1) } })} />
              Punkte ab
              <input type="number" className="input w-16 py-1" aria-label="ab Minuten" min={1} max={240} value={cfg.tt.punkte.abMinuten}
                onChange={e => setze("tt", { ...cfg.tt, punkte: { ...cfg.tt.punkte, abMinuten: Math.max(1, Number(e.target.value) || 1) } })} />
              ruhigen Minuten (du bestätigst jedes Mal)
            </div>
          )}
        </Zeile>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <button type="button" className="btn-secondary text-sm" onClick={herunterladen}>⬇ Exportieren</button>
        <button type="button" className="btn-secondary text-sm" onClick={() => datei.current?.click()}>⬆ Importieren</button>
        <input ref={datei} type="file" accept="application/json,.json" className="hidden" aria-label="Einstellungen importieren"
          onChange={e => hochladen(e.target.files?.[0])} />
        <button type="button" className="text-sm text-muted hover:text-fg ml-auto"
          onClick={() => { if (window.confirm("Alle Einstellungen auf die Vorgaben zurücksetzen?")) aendern(e => ({ ...standard(), mikrofonId: e.mikrofonId })); }}>
          Zurücksetzen
        </button>
        {meldung && <span className="text-sm w-full" role="status">{meldung}</span>}
      </div>
    </section>
  );
}
