"use client";
/**
 * Admin-Ansicht der Tickets als Board: Kennzahlen oben, darunter je Bereich ein
 * Kartenraster. Eine Karte zeigt Status, Dringlichkeit, Stimmen, den Anfang der
 * Beschreibung, offene Notizen und den Fortschritt der Checkliste. Ein Klick
 * öffnet die Schublade, in der der Admin alles pflegt. Karten lassen sich in
 * einen anderen (auch zugeklappten) oder neuen Bereich ziehen. Reihenfolge und
 * Filter kommen von der Seite.
 */
import { useMemo, useState, type DragEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TicketBilder } from "./TicketBilder";
import { api, type TicketArt, type TicketNotiz, type TicketOut, type TicketPrio, type TicketStatus } from "@/lib/api";
import { Schublade } from "@/components/sitzung/Schublade";
import { MarkdownFeld } from "@/components/MarkdownFeld";
import { SitzungAktion } from "@/components/sitzung/SitzungListe";
import { ARTEN, PRIOS, Pille, STATI } from "./ticketArten";
import { UhrAnzeige, Zeiterfassung, dauer } from "./Zeiterfassung";
import { FeatureWahl, useFeatures } from "./FeatureWahl";
import { BereichWahl } from "./BereichWahl";

const OHNE = "Ohne Bereich";
const ZU_SCHLUESSEL = "hp_tickets_zu";
const ZIEH_TYP = "application/x-tt-ticket";

/** Zugeklappte Bereiche, je Browser gemerkt */
function ladeZu(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(ZU_SCHLUESSEL) ?? "[]")); } catch { return new Set(); }
}

/** Markdown grob zu Text für die Vorschau auf der Karte. Der Editor speichert < > & als Entities. */
const klartext = (md: string) => md.replace(/[#>*`_[\]\\]|\(https?:[^)]*\)|^\s*[-*]\s+(\[[ x]\]\s*)?/gm, "").replace(/\s+/g, " ").trim()
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

function Karte({ t, onOeffnen, onZiehen }: { t: TicketOut; onOeffnen: () => void; onZiehen: (an: boolean) => void }) {
  const { name: feature } = useFeatures();
  const status = STATI.find(s => s.id === t.status)!;
  const prio = PRIOS.find(p => p.id === t.prio)!;
  const art = ARTEN.find(a => a.id === t.art)!;
  const fertig = t.notizen.filter(n => n.done).length;
  const offen = t.notizen.filter(n => !n.done && n.t.trim()).slice(0, 3);
  const vorschau = klartext(t.text);
  return (
    <button type="button" onClick={onOeffnen} draggable
      onDragStart={e => { e.dataTransfer.setData(ZIEH_TYP, String(t.id)); e.dataTransfer.effectAllowed = "move"; onZiehen(true); }}
      onDragEnd={() => onZiehen(false)}
      className={`card p-3 cursor-grab active:cursor-grabbing text-left flex flex-col gap-2 min-w-0 transition hover:border-line-active hover:-translate-y-px
        ${t.status === "erledigt" || t.status === "abgelehnt" ? "opacity-70" : ""}`}>
      <div className="flex items-center gap-1.5 flex-wrap">
        <Pille ton={status.ton}>{status.label}</Pille>
        <Pille ton={prio.ton}>{prio.label}</Pille>
        <span className="text-xs text-muted">{art.label}</span>
        <span className="ml-auto text-xs text-muted tabular-nums" title="Stimmen">▲ {t.stimmen}</span>
      </div>
      <h4 className="font-semibold leading-snug break-words">{t.titel}</h4>
      {t.feature && t.bereich && <span className="self-start text-[11px] px-2 py-0.5 rounded-full bg-surface-hover text-muted">{feature(t.feature)}</span>}
      {vorschau && <p className="text-sm text-muted line-clamp-3 break-words">{vorschau}</p>}
      {t.bilder.length > 0 && <span className="text-xs text-muted">📷 {t.bilder.length} Screenshot{t.bilder.length === 1 ? "" : "s"}</span>}
      {offen.length > 0 && (
        <ul className="list-disc pl-5 text-xs text-muted">{offen.map((n, i) => <li key={i} className="break-words">{n.t}</li>)}</ul>
      )}
      <UhrAnzeige t={t} />
      {t.notizen.length > 0 && (
        <div className="mt-auto flex items-center gap-2 text-xs text-muted tabular-nums">
          <div className="flex-1 h-1 rounded bg-line overflow-hidden">
            <div className="h-full bg-accent" style={{ width: `${(fertig / t.notizen.length) * 100}%` }} />
          </div>
          {fertig}/{t.notizen.length}
        </div>
      )}
    </button>
  );
}

function Feld({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="label flex flex-col gap-1">{label}{children}</label>;
}

function TicketPflege({ t, onClose }: { t: TicketOut; onClose: () => void }) {
  const qc = useQueryClient();
  const [e, setE] = useState({
    titel: t.titel, text: t.text, art: t.art as TicketArt, prio: t.prio as TicketPrio, status: t.status,
    bereich: t.bereich, feature: t.feature, antwort: t.antwort, notizen: t.notizen.map(n => ({ ...n })),
  });
  const [neueNotiz, setNeueNotiz] = useState("");
  const geaendert = JSON.stringify(e) !== JSON.stringify({
    titel: t.titel, text: t.text, art: t.art, prio: t.prio, status: t.status, bereich: t.bereich, feature: t.feature, antwort: t.antwort, notizen: t.notizen,
  });
  const neu = () => qc.invalidateQueries({ queryKey: ["tickets"] });
  const speichern = useMutation({
    mutationFn: () => api.tickets.verwalten(t.id, { ...e, notizen: e.notizen.filter(n => n.t.trim()) }),
    onSuccess: () => { neu(); onClose(); },
  });
  const loeschen = useMutation({ mutationFn: () => api.tickets.loeschen(t.id), onSuccess: () => { neu(); onClose(); } });
  const notiz = (i: number, n: Partial<TicketNotiz>) =>
    setE(v => ({ ...v, notizen: v.notizen.map((x, j) => (j === i ? { ...x, ...n } : x)) }));
  const notizDazu = () => {
    if (!neueNotiz.trim()) return;
    setE(v => ({ ...v, notizen: [...v.notizen, { t: neueNotiz.trim(), done: false }] }));
    setNeueNotiz("");
  };

  return (
    <Schublade titel={`Ticket #${t.id}`} onClose={onClose}>
      <p className="text-xs text-muted">
        von {t.autor} · {new Date(t.erstellt_am).toLocaleDateString("de-DE")} · ▲ {t.stimmen} Stimme{t.stimmen === 1 ? "" : "n"}
      </p>
      <Feld label="Titel">
        <input className="input" maxLength={200} value={e.titel} onChange={x => setE({ ...e, titel: x.target.value })} />
      </Feld>
      <div className="grid gap-3 sm:grid-cols-2">
        <Feld label="Status">
          <select className="input" value={e.status} onChange={x => setE({ ...e, status: x.target.value as TicketStatus })}>
            {STATI.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Feld>
        <Feld label="Dringlichkeit">
          <select className="input" value={e.prio} onChange={x => setE({ ...e, prio: x.target.value as TicketPrio })}>
            {PRIOS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </Feld>
        <Feld label="Art">
          <select className="input" value={e.art} onChange={x => setE({ ...e, art: x.target.value as TicketArt })}>
            {ARTEN.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </Feld>
        <Feld label="Bereich">
          <BereichWahl wert={e.bereich} onChange={bereich => setE(v => ({ ...v, bereich }))} />
        </Feld>
        <Feld label="Betrifft Feature">
          <FeatureWahl wert={e.feature} onChange={feature => setE(v => ({ ...v, feature }))} />
        </Feld>
      </div>
      <div className="label">Beschreibung</div>
      <MarkdownFeld label="Beschreibung" wert={e.text} onChange={text => setE(v => ({ ...v, text }))} />
      <TicketBilder bilder={t.bilder} />

      <div className="flex flex-col gap-1">
        <div className="label">Notizen{e.notizen.length > 0 && ` · ${e.notizen.filter(n => n.done).length}/${e.notizen.length}`}</div>
        {e.notizen.length === 0 && <p className="text-sm text-muted">Noch keine Notizen.</p>}
        {e.notizen.map((n, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="checkbox" aria-label="Erledigt" checked={n.done} onChange={x => notiz(i, { done: x.target.checked })}
              className="w-4 h-4 accent-[var(--accent)] shrink-0" />
            <input className={`input py-1 text-sm ${n.done ? "line-through text-muted" : ""}`} aria-label="Notiz" maxLength={500}
              value={n.t} onChange={x => notiz(i, { t: x.target.value })} />
            <button type="button" aria-label="Notiz löschen" className="text-muted hover:text-bad text-lg px-1"
              onClick={() => setE(v => ({ ...v, notizen: v.notizen.filter((_, j) => j !== i) }))}>×</button>
          </div>
        ))}
        <div className="flex gap-2">
          <input className="input py-1 text-sm border-dashed" placeholder="Neue Notiz …" maxLength={500} value={neueNotiz}
            onChange={x => setNeueNotiz(x.target.value)} onKeyDown={x => { if (x.key === "Enter") { x.preventDefault(); notizDazu(); } }} />
          <button type="button" className="btn-secondary text-sm" onClick={notizDazu} disabled={!neueNotiz.trim()}>＋</button>
        </div>
      </div>

      <div className="border-t border-line pt-3"><Zeiterfassung t={t} /></div>

      <Feld label="Antwort an alle (Markdown)">
        <textarea className="input min-h-[80px] text-sm" value={e.antwort} onChange={x => setE({ ...e, antwort: x.target.value })} />
      </Feld>

      <div className="flex items-center gap-3 border-t border-line pt-3 mt-1">
        <SitzungAktion art="gefahr" onClick={() => { if (confirm(`Ticket »${t.titel}« löschen?`)) loeschen.mutate(); }}>Löschen</SitzungAktion>
        {speichern.isError && <span className="text-sm text-bad">Speichern fehlgeschlagen.</span>}
        <button type="button" className="btn-secondary ml-auto" onClick={onClose}>Abbrechen</button>
        <button type="button" className="btn-primary" disabled={!geaendert || !e.titel.trim() || speichern.isPending}
          onClick={() => speichern.mutate()}>Speichern</button>
      </div>
    </Schublade>
  );
}

export function TicketBoard({ tickets, alle }: { tickets: TicketOut[]; alle: TicketOut[] }) {
  const [offenId, setOffenId] = useState<number | null>(null);
  const zahl = (f: (t: TicketOut) => boolean) => alle.filter(f).length;
  const { name: feature } = useFeatures();
  const qc = useQueryClient();
  const [ziehe, setZiehe] = useState(false);
  const [ueber, setUeber] = useState<string | null>(null);
  const verschieben = useMutation({
    mutationFn: ({ id, bereich }: { id: number; bereich: string }) => api.tickets.verwalten(id, { bereich }),
    onMutate: ({ id, bereich }) => {
      qc.setQueryData<TicketOut[]>(["tickets"], l => l?.map(t => (t.id === id ? { ...t, bereich } : t)));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["tickets"] }),
  });
  const ablegen = (e: DragEvent, bereich: string | null) => {
    e.preventDefault();
    setUeber(null); setZiehe(false);
    const id = Number(e.dataTransfer.getData(ZIEH_TYP));
    const t = alle.find(x => x.id === id);
    if (!t) return;
    const ziel = bereich ?? window.prompt("Name des neuen Bereichs:")?.trim().slice(0, 80);
    if (ziel === undefined || ziel === null || (bereich === null && !ziel)) return;
    const neu = ziel === OHNE ? "" : ziel;
    if (neu !== t.bereich) verschieben.mutate({ id, bereich: neu });
  };
  const ziel = (bereich: string | null) => ({
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes(ZIEH_TYP)) return;
      e.preventDefault(); e.dataTransfer.dropEffect = "move";
      if (ueber !== (bereich ?? "")) setUeber(bereich ?? "");
    },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setUeber(null); },
    onDrop: (e: DragEvent) => ablegen(e, bereich),
  });
  const gruppen = useMemo(() => {
    const m = new Map<string, TicketOut[]>();
    // Ohne Bereich ordnet das gewählte Feature ein (z. B. Fehlermeldungen zu »Caputh«)
    for (const t of tickets) {
      const k = t.bereich || feature(t.feature) || OHNE;
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    return [...m.entries()]
      .sort(([a], [b]) => (a === OHNE ? 1 : b === OHNE ? -1 : a.localeCompare(b, "de")));
  }, [tickets, feature]);
  const offen = alle.find(t => t.id === offenId);
  const [zu, setZu] = useState<Set<string>>(ladeZu);
  const zuSetzen = (neu: Set<string>) => {
    setZu(neu);
    try { localStorage.setItem(ZU_SCHLUESSEL, JSON.stringify([...neu])); } catch { /* ohne Speicher eben nur für jetzt */ }
  };
  const umschalten = (b: string) => { const n = new Set(zu); if (n.has(b)) n.delete(b); else n.add(b); zuSetzen(n); };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-4 text-sm text-muted tabular-nums">
        <span><b className="text-fg">{zahl(t => t.status === "offen")}</b> offen</span>
        <span><b className="text-fg">{zahl(t => t.status === "in_arbeit")}</b> in Arbeit</span>
        <span><b className="text-fg">{zahl(t => t.art === "fehler" && (t.status === "offen" || t.status === "in_arbeit"))}</b> offene Fehler</span>
        <span><b className="text-fg">{zahl(t => t.prio === "dringend" && t.status !== "erledigt" && t.status !== "abgelehnt")}</b> dringend</span>
        <span><b className="text-fg">{zahl(t => t.status === "erledigt")}</b> erledigt</span>
        <span>⏱ <b className="text-fg">{dauer(alle.reduce((s, t) => s + t.zeit_minuten, 0))}</b> erfasst</span>
        {gruppen.length > 1 && (
          <span className="ml-auto flex gap-3">
            <button type="button" className="hover:text-fg" onClick={() => zuSetzen(new Set(gruppen.map(([b]) => b)))}>alle zuklappen</button>
            <button type="button" className="hover:text-fg" onClick={() => zuSetzen(new Set())}>alle aufklappen</button>
          </span>
        )}
      </div>
      {gruppen.length === 0 && <p className="text-sm text-muted">Keine Tickets.</p>}
      {gruppen.map(([bereich, liste]) => (
        <section key={bereich} {...ziel(bereich)}
          className={`flex flex-col gap-2 rounded-lg transition ${ueber === bereich ? "outline-2 outline-dashed outline-accent outline-offset-4" : ""}`}>
          <button type="button" onClick={() => umschalten(bereich)} aria-expanded={!zu.has(bereich)}
            className="flex items-baseline gap-2 border-b border-line pb-1 text-left hover:text-accent">
            <span className="text-muted text-xs w-3">{zu.has(bereich) ? "▸" : "▾"}</span>
            <h3 className="font-bold">{bereich}</h3>
            <span className="text-sm text-muted tabular-nums">{liste.length}</span>
          </button>
          {!zu.has(bereich) && (
            <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(270px,1fr))]">
              {liste.map(t => <Karte key={t.id} t={t} onOeffnen={() => setOffenId(t.id)} onZiehen={setZiehe} />)}
            </div>
          )}
        </section>
      ))}
      {ziehe && (
        <div {...ziel(null)}
          className={`rounded-lg border-2 border-dashed p-4 text-center text-sm transition
            ${ueber === "" ? "border-accent text-accent" : "border-line text-muted"}`}>
          ＋ hier ablegen für einen neuen Bereich
        </div>
      )}
      {offen && <TicketPflege key={offen.id} t={offen} onClose={() => setOffenId(null)} />}
    </div>
  );
}
