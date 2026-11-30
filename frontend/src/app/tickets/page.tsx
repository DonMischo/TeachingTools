"use client";
/**
 * Tickets: Fehler, Wünsche, Verbesserungen und Fragen zu TT.
 * Jedes Konto legt Tickets an und stimmt ab (▲). Status und Antwort setzt ein Admin.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type TicketArt, type TicketIn, type TicketOut, type TicketPrio, type TicketStatus } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { RequireAccount } from "@/components/RequireAccount";
import { SimKopf } from "@/components/SimKopf";
import { Markdown } from "@/lib/markdown";
import { MarkdownFeld } from "@/components/MarkdownFeld";
import { SitzungAktion } from "@/components/sitzung/SitzungListe";
import { ARTEN, PRIOS, PRIO_RANG, Pille, STATI } from "@/components/tickets/ticketArten";
import { TicketBoard } from "@/components/tickets/TicketBoard";
import { TicketAbgleich } from "@/components/tickets/TicketAbgleich";
import { FeatureWahl, useFeatures } from "@/components/tickets/FeatureWahl";

type Sortierung = "stimmen" | "prio" | "neu";

const LEER: TicketIn = { art: "fehler", prio: "normal", titel: "", text: "", bereich: "", feature: "" };

function TicketFormular({ start, onSpeichern, onAbbrechen, laeuft }: {
  start: TicketIn; onSpeichern: (t: TicketIn) => void; onAbbrechen: () => void; laeuft: boolean;
}) {
  const [t, setT] = useState<TicketIn>(start);
  return (
    <form className="card p-4 flex flex-col gap-3" onSubmit={e => { e.preventDefault(); if (t.titel.trim()) onSpeichern(t); }}>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Art">
        {ARTEN.map(a => (
          <button key={a.id} type="button" onClick={() => setT({ ...t, art: a.id })}
            className={`chip ${t.art === a.id ? "chip-on" : ""}`}>{a.label}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Dringlichkeit">
        <span className="text-xs text-muted mr-1">Dringlichkeit:</span>
        {PRIOS.map(p => (
          <button key={p.id} type="button" onClick={() => setT({ ...t, prio: p.id })}
            className={`chip ${t.prio === p.id ? "chip-on" : ""}`}>{p.label}</button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <label className="label">Titel
          <input className="input" required maxLength={200} value={t.titel} onChange={e => setT({ ...t, titel: e.target.value })} />
        </label>
        <label className="label">{t.art === "wunsch" ? "Gehört zu (optional)" : "Betrifft"}
          <FeatureWahl wert={t.feature} onChange={feature => setT({ ...t, feature })} />
        </label>
      </div>
      <div className="label">Beschreibung</div>
      <MarkdownFeld label="Beschreibung" wert={t.text} onChange={text => setT(v => ({ ...v, text }))} />
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn-secondary" onClick={onAbbrechen}>Abbrechen</button>
        <button type="submit" className="btn-primary" disabled={laeuft || !t.titel.trim()}>Speichern</button>
      </div>
    </form>
  );
}

function TicketZeile({ t, admin }: { t: TicketOut; admin: boolean }) {
  const qc = useQueryClient();
  const { name: feature } = useFeatures();
  const [offen, setOffen] = useState(false);
  const [bearbeiten, setBearbeiten] = useState(false);
  const [antwort, setAntwort] = useState(t.antwort);
  const neu = () => qc.invalidateQueries({ queryKey: ["tickets"] });
  const stimme = useMutation({ mutationFn: () => api.tickets.stimme(t.id), onSuccess: neu });
  const aendern = useMutation({ mutationFn: (b: TicketIn) => api.tickets.aendern(t.id, b), onSuccess: () => { setBearbeiten(false); neu(); } });
  const verwalten = useMutation({ mutationFn: (b: Parameters<typeof api.tickets.verwalten>[1]) => api.tickets.verwalten(t.id, b), onSuccess: neu });
  const loeschen = useMutation({ mutationFn: () => api.tickets.loeschen(t.id), onSuccess: neu });
  const prio = PRIOS.find(p => p.id === t.prio)!;
  const status = STATI.find(s => s.id === t.status)!;
  const art = ARTEN.find(a => a.id === t.art)!;

  if (bearbeiten) {
    return <TicketFormular start={{ art: t.art as TicketArt, prio: t.prio as TicketPrio, titel: t.titel, text: t.text, bereich: t.bereich, feature: t.feature }}
      onSpeichern={b => aendern.mutate(b)} onAbbrechen={() => setBearbeiten(false)} laeuft={aendern.isPending} />;
  }

  return (
    <li className="card p-3 flex gap-3">
      <button onClick={() => stimme.mutate()} disabled={stimme.isPending}
        title={t.gestimmt ? "Stimme zurücknehmen" : "Dafür stimmen"} aria-pressed={t.gestimmt}
        className={`shrink-0 w-12 h-14 rounded-lg border flex flex-col items-center justify-center transition-colors
          ${t.gestimmt ? "border-accent bg-accent text-accent-fg" : "border-line text-muted hover:border-accent hover:text-fg"}`}>
        <span className="text-sm leading-none">▲</span>
        <span className="text-sm font-bold tabular-nums">{t.stimmen}</span>
      </button>
      <div className="min-w-0 flex-1 flex flex-col gap-1">
        <button className="text-left font-semibold hover:text-accent" onClick={() => setOffen(v => !v)}>
          {art.label.split(" ")[0]} {t.titel}
        </button>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <Pille ton={status.ton}>{status.label}</Pille>
          <Pille ton={prio.ton}>{prio.label}</Pille>
          <span>{art.label.split(" ").slice(1).join(" ")}</span>
          {t.feature && <span>· {feature(t.feature)}</span>}
          {t.bereich && <span>· {t.bereich}</span>}
          <span>· {t.autor} · {new Date(t.erstellt_am).toLocaleDateString("de-DE")}</span>
          {t.antwort && !offen && <span>· 💬 Antwort</span>}
        </div>
        {offen && (
          <div className="flex flex-col gap-2 mt-1">
            {t.text ? <Markdown text={t.text} className="text-sm" /> : <p className="text-sm text-muted">Keine Beschreibung.</p>}
            {t.antwort && !admin && (
              <div className="border-l-2 border-accent pl-3 text-sm">
                <div className="text-xs text-muted mb-1">Antwort</div>
                <Markdown text={t.antwort} />
              </div>
            )}
            {admin && (
              <div className="flex flex-col gap-2 border-t border-line pt-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted mr-1">Status:</span>
                  {STATI.map(s => (
                    <button key={s.id} className={`chip ${t.status === s.id ? "chip-on" : ""}`}
                      onClick={() => verwalten.mutate({ status: s.id })}>{s.label}</button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted mr-1">Dringlichkeit:</span>
                  {PRIOS.map(p => (
                    <button key={p.id} className={`chip ${t.prio === p.id ? "chip-on" : ""}`}
                      onClick={() => verwalten.mutate({ prio: p.id })}>{p.label}</button>
                  ))}
                </div>
                <label className="label">Antwort (Markdown)
                  <textarea className="input min-h-[70px] text-sm" value={antwort} onChange={e => setAntwort(e.target.value)} />
                </label>
                {antwort !== t.antwort && (
                  <button className="btn-primary self-start text-sm" onClick={() => verwalten.mutate({ antwort })}>Antwort speichern</button>
                )}
              </div>
            )}
            {(t.eigen || admin) && (
              <div className="flex gap-3">
                <SitzungAktion onClick={() => setBearbeiten(true)}>Bearbeiten</SitzungAktion>
                <SitzungAktion art="gefahr" onClick={() => { if (confirm(`Ticket »${t.titel}« löschen?`)) loeschen.mutate(); }}>Löschen</SitzungAktion>
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function Tickets() {
  const { auth } = useAuth();
  const admin = auth?.role === "admin";
  const qc = useQueryClient();
  const [neu, setNeu] = useState(false);
  const [status, setStatus] = useState<TicketStatus | "alle" | "aktiv">("aktiv");
  const [art, setArt] = useState<TicketArt | "alle">("alle");
  const [sort, setSort] = useState<Sortierung>("stimmen");
  const [suche, setSuche] = useState("");
  const [ansicht, setAnsicht] = useState<"board" | "liste">("board");
  const [featureFilter, setFeatureFilter] = useState("");
  const { name: featureName } = useFeatures();
  const board = admin && ansicht === "board";
  const { data: tickets = [], isLoading } = useQuery({ queryKey: ["tickets"], queryFn: api.tickets.liste });
  const genutzt = useMemo(() => [...new Set(tickets.map(t => t.feature).filter(Boolean))]
    .sort((a, b) => featureName(a).localeCompare(featureName(b), "de")), [tickets, featureName]);
  const anlegen = useMutation({
    mutationFn: api.tickets.anlegen,
    onSuccess: () => { setNeu(false); qc.invalidateQueries({ queryKey: ["tickets"] }); },
  });

  const liste = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return tickets
      .filter(t => status === "alle" || (status === "aktiv" ? t.status === "offen" || t.status === "in_arbeit" : t.status === status))
      .filter(t => art === "alle" || t.art === art)
      .filter(t => !featureFilter || t.feature === featureFilter)
      .filter(t => !q || `${t.titel} ${t.text} ${t.bereich} ${featureName(t.feature)}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "neu" ? b.erstellt_am.localeCompare(a.erstellt_am)
        : sort === "prio" ? PRIO_RANG[a.prio] - PRIO_RANG[b.prio] || b.stimmen - a.stimmen
        : b.stimmen - a.stimmen || PRIO_RANG[a.prio] - PRIO_RANG[b.prio]);
  }, [tickets, status, art, sort, suche, featureFilter, featureName]);

  return (
    <div className="page">
      <SimKopf titel="🎫 Tickets"
        action={<>
          {admin && <TicketAbgleich />}
          {!neu && <button className="btn-primary" onClick={() => setNeu(true)}>＋ Neues Ticket</button>}
        </>}>
        Fehler melden, Wünsche und Verbesserungen vorschlagen. Mit ▲ stimmst du für ein Ticket.
      </SimKopf>

      {neu && <TicketFormular start={LEER} onSpeichern={b => anlegen.mutate(b)} onAbbrechen={() => setNeu(false)} laeuft={anlegen.isPending} />}

      {admin && (
        <div className="inline-flex self-start rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label="Ansicht">
          {([["board", "▦ Board"], ["liste", "☰ Liste"]] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={ansicht === id} onClick={() => setAnsicht(id)}
              className={`px-3 py-1 rounded-lg text-sm ${ansicht === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{label}</button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {([["aktiv", "offen + in Arbeit"], ...STATI.map(s => [s.id, s.label]), ["alle", "alle"]] as [typeof status, string][]).map(([id, label]) => (
          <button key={id} className={`chip ${status === id ? "chip-on" : ""}`} onClick={() => setStatus(id)}>{label}</button>
        ))}
        <span className="w-px h-5 bg-line mx-1" />
        {([{ id: "alle", label: "alle Arten" }, ...ARTEN] as { id: TicketArt | "alle"; label: string }[]).map(a => (
          <button key={a.id} className={`chip ${art === a.id ? "chip-on" : ""}`} onClick={() => setArt(a.id)}>{a.label}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder="Suchen …" value={suche} onChange={e => setSuche(e.target.value)} />
        {genutzt.length > 0 && (
          <select className="input w-auto" aria-label="Feature" value={featureFilter} onChange={e => setFeatureFilter(e.target.value)}>
            <option value="">alle Features</option>
            {genutzt.map(id => <option key={id} value={id}>{featureName(id)}</option>)}
          </select>
        )}
        <label className="text-sm text-muted flex items-center gap-2">Sortieren:
          <select className="input w-auto" value={sort} onChange={e => setSort(e.target.value as Sortierung)}>
            <option value="stimmen">meiste Stimmen</option>
            <option value="prio">Dringlichkeit</option>
            <option value="neu">neueste</option>
          </select>
        </label>
        <span className="text-sm text-muted ml-auto">{liste.length} von {tickets.length}</span>
      </div>

      {isLoading ? <p className="text-sm text-muted">Lädt …</p>
        : liste.length === 0 && !board ? <p className="text-sm text-muted">Keine Tickets.</p>
        : board ? <TicketBoard tickets={liste} alle={tickets} />
        : <ul className="flex flex-col gap-2">{liste.map(t => <TicketZeile key={t.id} t={t} admin={admin} />)}</ul>}
    </div>
  );
}

export default function TicketsPage() {
  return <RequireAccount icon="🎫" title="Tickets" nurKonto><Tickets /></RequireAccount>;
}
