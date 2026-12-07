"use client";
/**
 * Pixel-Studio: Klassen-Challenge. Die Lehrkraft stellt in ihrer Sitzung ein Thema mit fester Größe (und
 * höchstens N Farben oder einer festen Palette); Lernende reichen je ein Bild ein. Danach stimmt die Klasse in
 * einer anonymen Galerie ab (eine Stimme, nicht fürs eigene Bild); am Ende stehen Namen und Stimmen da.
 */
import { useCallback, useEffect, useState } from "react";
import { api, type MausZugang, type PixelChallenge, type PixelProjektKurz } from "@/lib/api";
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { neuesProjekt, PALETTEN, zuDaten, type PixelDaten } from "@/lib/pixel/dokument";
import { meldung, SCHACH } from "./PixelStudio";
import { useDialog } from "./Dialog";

const STATUS: Record<PixelChallenge["status"], string> = { offen: "📥 Einreichen", abstimmung: "🗳️ Abstimmung", beendet: "🏁 Beendet" };
const MEDAILLEN = ["🥇", "🥈", "🥉"];

/** Palette zum Mitmachen: die der Challenge, sonst TT 16 auf die erlaubte Anzahl gekürzt */
export function challengePalette(c: Pick<PixelChallenge, "palette" | "max_farben">): string[] {
  const p = c.palette ?? PALETTEN[0].farben;
  return c.max_farben ? p.slice(0, c.max_farben) : [...p];
}

export function Challenges({ sitzung, lehrkraft, eigene, anlegen }: {
  /** Zugang der Lernenden (Code + Token); Lehrkräfte wählen hier selbst ihre Sitzung */
  sitzung?: MausZugang; lehrkraft: boolean; eigene: PixelProjektKurz[] | null;
  anlegen: (daten: PixelDaten, name: string) => void;
}) {
  const wahl = useWerkzeugSitzung("pixel", lehrkraft, { vorwaehlen: true });
  const z: MausZugang | undefined = lehrkraft ? (wahl.sitzung ? { code: wahl.sitzung.code, token: null } : undefined) : sitzung;
  const [liste, setListe] = useState<PixelChallenge[]>([]);
  const [fehler, setFehler] = useState("");
  const laden = useCallback(() => {
    if (z) api.pixel.challenges(z).then(setListe).catch(e => setFehler(meldung(e)));
    else setListe([]);
    // z ist je Render neu, zählt aber nur über Code und Token
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [z?.code, z?.token]);
  useEffect(laden, [laden]);

  const tun = async (f: () => Promise<unknown>) => {
    setFehler("");
    try { await f(); laden(); } catch (e) { setFehler(meldung(e)); }
  };

  if (!lehrkraft && (!sitzung || liste.length === 0)) return null;
  const sitzungen = [...wahl.meine, ...wahl.geteilte];
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-bold">🏆 Challenges</h2>
      {lehrkraft && <p className="text-muted text-sm">Stell deiner Klasse ein Thema: alle zeichnen in derselben Größe, reichen ein Bild ein und stimmen dann anonym ab. Namen und Stimmen siehst du immer, die Klasse erst am Ende.</p>}
      {fehler && <p className="text-bad text-sm">{fehler}</p>}
      {lehrkraft && (sitzungen.length === 0
        ? <p className="text-sm text-muted">Starte oben über die Sitzungsleiste eine Sitzung für deine Klasse — Challenges gehören zu einer Sitzung.</p>
        : <>
          {sitzungen.length > 1 && <label className="flex items-center gap-2 text-sm">Sitzung
            <select className="input py-0.5" value={wahl.sitzung?.code ?? ""} onChange={e => wahl.waehle(e.target.value)}>
              {sitzungen.map(s => <option key={s.code} value={s.code}>{s.scope_label || "ohne Klasse"} · {s.code}</option>)}
            </select></label>}
          {z && <NeueChallenge neu={body => tun(() => api.pixel.challengeNeu(z, body))} />}
        </>)}
      {z && liste.map(c => <ChallengeKarte key={c.id} c={c} lehrkraft={lehrkraft} eigene={eigene ?? []}
        status={s => tun(() => api.pixel.challengeStatus(z, c.id, s))}
        loeschen={() => tun(() => api.pixel.challengeLoeschen(z, c.id))}
        einreichen={pid => tun(() => api.pixel.einreichen(z, c.id, pid))}
        zurueckziehen={() => tun(() => api.pixel.zurueckziehen(z, c.id))}
        abstimmen={eid => tun(() => api.pixel.abstimmen(z, c.id, eid))}
        mitmachen={() => anlegen(zuDaten(neuesProjekt(c.breite, c.hoehe, challengePalette(c))), c.thema.slice(0, 80))} />)}
    </section>
  );
}

function NeueChallenge({ neu }: { neu: (body: { thema: string; breite: number; hoehe: number; max_farben: number; palette: string[] | null }) => void }) {
  const [f, setF] = useState({ thema: "", breite: 32, hoehe: 32, max_farben: 0, palette: "" });
  const zahl = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(+v) || lo));
  return (
    <form className="card p-3 flex flex-wrap gap-3 items-end" onSubmit={e => {
      e.preventDefault();
      if (!f.thema.trim()) return;
      neu({ thema: f.thema.trim(), breite: f.breite, hoehe: f.hoehe, max_farben: f.max_farben, palette: PALETTEN.find(p => p.id === f.palette)?.farben ?? null });
      setF({ ...f, thema: "" });
    }}>
      <label className="flex flex-col gap-1 text-sm grow">Thema
        <input className="input" value={f.thema} maxLength={120} placeholder="z. B. Ein Drache in 32×32" onChange={e => setF({ ...f, thema: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Breite
        <input type="number" className="input w-20" min={1} max={512} value={f.breite} onChange={e => setF({ ...f, breite: zahl(e.target.value, 1, 512) })} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Höhe
        <input type="number" className="input w-20" min={1} max={512} value={f.hoehe} onChange={e => setF({ ...f, hoehe: zahl(e.target.value, 1, 512) })} />
      </label>
      <label className="flex flex-col gap-1 text-sm" title="0 = beliebig viele">Höchstens Farben
        <input type="number" className="input w-20" min={0} max={255} value={f.max_farben} onChange={e => setF({ ...f, max_farben: zahl(e.target.value, 0, 255) })} />
      </label>
      <label className="flex flex-col gap-1 text-sm">Palette
        <select className="input" value={f.palette} onChange={e => setF({ ...f, palette: e.target.value })}>
          <option value="">frei</option>
          {PALETTEN.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <button className="btn-primary" disabled={!f.thema.trim()}>Challenge stellen</button>
    </form>
  );
}

function ChallengeKarte({ c, lehrkraft, eigene, status, loeschen, einreichen, zurueckziehen, abstimmen, mitmachen }: {
  c: PixelChallenge; lehrkraft: boolean; eigene: PixelProjektKurz[];
  status: (s: PixelChallenge["status"]) => void; loeschen: () => void; einreichen: (projektId: number) => void;
  zurueckziehen: () => void; abstimmen: (einreichungId: number) => void; mitmachen: () => void;
}) {
  const passend = eigene.filter(p => p.breite === c.breite && p.hoehe === c.hoehe);
  const [wahl, setWahl] = useState<number | "">("");
  const dlg = useDialog();
  const gewaehlt = wahl !== "" && passend.some(p => p.id === wahl) ? wahl : passend[0]?.id;
  const regeln = [`${c.breite}×${c.hoehe} Pixel`, c.max_farben ? `höchstens ${c.max_farben} Farben` : null,
    c.palette ? `nur Farben aus der vorgegebenen Palette (${c.palette.length})` : null].filter(Boolean).join(" · ");
  return (
    <div className="card p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{c.thema}</span>
        <span className="chip text-xs py-0">{STATUS[c.status]}</span>
        <span className="text-xs text-muted">{regeln} · {c.anzahl} {c.anzahl === 1 ? "Bild" : "Bilder"}</span>
        {c.palette && <span className="flex gap-px">{c.palette.slice(0, 32).map((f, i) => <span key={i} className="w-3 h-3" style={{ background: f }} />)}</span>}
        {lehrkraft && <span className="ml-auto flex gap-1">
          {(["offen", "abstimmung", "beendet"] as const).map(s => (
            <button key={s} className={`chip text-xs ${c.status === s ? "chip-on" : ""}`} onClick={() => status(s)}>{STATUS[s]}</button>))}
          <button className="chip text-xs" title="Challenge mit allen Bildern und Stimmen löschen" onClick={async () => { if (await dlg.bestaetigen(`»${c.thema}« löschen?`, "Alle eingereichten Bilder und Stimmen sind danach weg.", { ok: "Löschen", gefahr: true })) loeschen(); }}>🗑</button>
        </span>}
      </div>

      {!lehrkraft && c.status === "offen" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button className="btn-secondary" onClick={mitmachen} title="legt ein leeres Projekt in der richtigen Größe und mit den erlaubten Farben an">✏️ Mitmachen</button>
          {passend.length > 0 ? <>
            <select className="input py-0.5" value={gewaehlt} onChange={e => setWahl(+e.target.value)} aria-label="Projekt zum Einreichen">
              {passend.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button className="btn-primary" onClick={() => gewaehlt != null && einreichen(gewaehlt)}>{c.eingereicht ? "Neu einreichen" : "📤 Einreichen"}</button>
            {c.eingereicht && <button className="btn-secondary" onClick={zurueckziehen}>Zurückziehen</button>}
          </> : <span className="text-muted">Noch kein Projekt in {c.breite}×{c.hoehe} — »Mitmachen« legt eins an.</span>}
          <span className="text-xs text-muted">Eingereicht wird der Stand beim Klick; ändern kannst du danach, dann neu einreichen.</span>
        </div>
      )}
      {!lehrkraft && c.status === "abstimmung" && <p className="text-sm text-muted">{c.meine_stimme ? "Danke! Du kannst deine Stimme noch ändern." : "Klick auf dein Lieblingsbild — eine Stimme, nicht fürs eigene."}</p>}

      {dlg.element}
      {c.eintraege.length > 0 && (
        <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))" }}>
          {c.eintraege.map(e => {
            const stimmbar = !lehrkraft && c.status === "abstimmung" && !e.meins;
            const platz = c.status === "beendet" && e.stimmen ? MEDAILLEN[c.eintraege.findIndex(x => x.stimmen === e.stimmen)] : undefined;
            return (
              <button key={e.id} disabled={!stimmbar} onClick={() => abstimmen(e.id)}
                className={`card p-2 flex flex-col gap-1 items-center text-left ${c.meine_stimme === e.id ? "border-line-active ring-2 ring-[var(--accent)]" : ""} ${stimmbar ? "hover:border-line-active" : "cursor-default"}`}>
                <span className="w-full aspect-square rounded-lg flex items-center justify-center" style={SCHACH}>
                  <img src={e.vorschau} alt={e.name} style={{ imageRendering: "pixelated", width: "90%", height: "90%", objectFit: "contain" }} />
                </span>
                <span className="text-xs font-semibold truncate w-full">{platz} {e.meins ? "⭐ " : ""}{e.name}</span>
                {(e.autor || e.stimmen != null) && <span className="text-xs text-muted w-full flex justify-between gap-1">
                  <span className="truncate">{e.autor}{e.klasse ? ` (${e.klasse})` : ""}</span>
                  {e.stimmen != null && <span>{e.stimmen} 🗳️</span>}
                </span>}
                {c.meine_stimme === e.id && <span className="text-xs">✅ deine Stimme</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
