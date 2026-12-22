"use client";
/**
 * Meine Sitzungen: alle eigenen und mit mir geteilten Sitzungen über alle
 * Werkzeuge auf einer Seite (Sidebar → 📋). Mehrere anhaken, dann schließen
 * oder löschen; Löschen erst, wenn »löschen« eingetippt ist.
 *
 * Schließen geht nur dort, wo es keine Nebenwirkungen hat (`schliessbar`):
 * Werkzeugsitzungen, TaskCrawler, Exit-Ticket, Umfrage. Caputh, Bingo & Co.
 * beendet man auf ihrer Host-Seite — Bingo verteilt dabei Punkte.
 * Löschen darf nur die Besitzerin; geteilte Sitzungen bleiben stehen.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type PlaySessionRow } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { SitzungListe, SitzungAktion, type SitzungEintrag } from "@/components/sitzung/SitzungListe";
import { Fenster } from "@/components/bausteine/Dialog";
import { pfadZumSlug } from "@/lib/unterricht/pfade";

const KEY = ["meine-sitzungen"];
const BESTAETIGUNG = ["löschen", "delete"];

/** Host-Seiten der Werkzeuge mit eigenem Spielverlauf */
const HOST: Record<string, string> = {
  caputh: "/aktivitaeten/caputh/host/",
  bingo: "/aktivitaeten/bingo/host/",
  "exit-ticket": "/tools/exit-ticket/host/",
  barometer: "/tools/barometer/host/",
  auction: "/tools/auction/host/",
  exitgame: "/aktivitaeten/taskcrawler/host/",
  lueckentext: "/aktivitaeten/lueckentext/host/",
};
/** Werkzeugsitzungen mit eigener Host-Seite */
const SIM_HOST: Record<string, string> = {
  karteikarten: "/aktivitaeten/karteikarten/host/",
  knallduell: "/aktivitaeten/knallduell/host/",
  wissenswand: "/aktivitaeten/wissenswand/host/",
  zettelbombe: "/aktivitaeten/zettelbombe/host/",
  minenquiz: "/simulationen/minenquiz/host/",
};

const schluessel = (s: PlaySessionRow) => `${s.tool}:${s.code}`;

export function oeffnenPfad(s: PlaySessionRow): string {
  if (HOST[s.tool]) return HOST[s.tool] + s.code;
  if (s.tool === "simulation" && s.tool_slug) {
    if (SIM_HOST[s.tool_slug]) return SIM_HOST[s.tool_slug] + s.code;
    if (s.bereich) return pfadZumSlug(s.tool_slug, s.bereich);
  }
  return s.join_url;
}

const darfSchliessen = (s: PlaySessionRow) => !!s.schliessbar && !s.beendet && (s.mine || !!s.geteilt);
const darfLoeschen = (s: PlaySessionRow) => s.mine;

type Filter = "offen" | "beendet" | "alle";

export function MeineSitzungen() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: alle = [], isLoading } = useQuery<PlaySessionRow[]>({ queryKey: KEY, queryFn: api.play.meine });

  const [filter, setFilter] = useState<Filter>("offen");
  const [werkzeug, setWerkzeug] = useState("");
  const [auswahl, setAuswahl] = useState<Set<string>>(new Set());
  const [loeschen, setLoeschen] = useState<PlaySessionRow[] | null>(null);

  const name = (s: PlaySessionRow) => s.werkzeug ?? s.label;
  const werkzeuge = [...new Set(alle.map(name))].sort((a, b) => a.localeCompare(b, "de"));
  const anzahl = { offen: alle.filter(s => !s.beendet).length, beendet: alle.filter(s => s.beendet).length, alle: alle.length };
  const sichtbar = alle.filter(s =>
    (filter === "alle" || (filter === "beendet") === !!s.beendet) && (!werkzeug || name(s) === werkzeug));
  // Nur sichtbare Zeilen zählen: nach einem Filterwechsel wirkt nichts Verstecktes mit
  const gewaehlt = sichtbar.filter(s => auswahl.has(schluessel(s)));

  const neuLaden = () => {
    qc.invalidateQueries({ queryKey: KEY });
    qc.invalidateQueries({ queryKey: ["tool-sessions-list"] });
  };

  /** Jede Sitzung einzeln; Fehler einzelner bremsen die anderen nicht. */
  const fuerAlle = async (zeilen: PlaySessionRow[], tun: (s: PlaySessionRow) => Promise<unknown>, verb: string) => {
    const ergebnisse = await Promise.allSettled(zeilen.map(tun));
    const fehler = ergebnisse.filter(e => e.status === "rejected").length;
    neuLaden();
    setAuswahl(new Set());
    const ok = zeilen.length - fehler;
    if (ok) toast(`${ok} ${ok === 1 ? "Sitzung" : "Sitzungen"} ${verb}`, "success");
    if (fehler) toast(`${fehler} ${fehler === 1 ? "Sitzung konnte" : "Sitzungen konnten"} nicht ${verb} werden`, "error");
  };

  const schliessen = useMutation({
    mutationFn: (zeilen: PlaySessionRow[]) => fuerAlle(zeilen, s => api.play.close(s.tool, s.code), "geschlossen"),
  });
  const oeffnen = useMutation({
    mutationFn: (s: PlaySessionRow) => api.play.reopen(s.tool, s.code),
    onSuccess: neuLaden,
    onError: (e: unknown) => toast((e as Error).message ?? "Fehler", "error"),
  });
  const weg = useMutation({
    mutationFn: (zeilen: PlaySessionRow[]) => fuerAlle(zeilen, s => api.play.loeschen(s.tool, s.code), "gelöscht"),
    onSettled: () => setLoeschen(null),
  });

  const zuSchliessen = gewaehlt.filter(darfSchliessen);
  const zuLoeschen = gewaehlt.filter(darfLoeschen);
  const beschaeftigt = schliessen.isPending || weg.isPending;

  const kopf = gewaehlt.length > 0 && (
    <div className="flex items-center gap-2 flex-wrap text-sm" role="region" aria-label="Auswahl">
      <strong>{gewaehlt.length} ausgewählt</strong>
      <button type="button" className="btn-secondary text-xs py-1 px-2.5" disabled={beschaeftigt || !zuSchliessen.length}
        title={zuSchliessen.length < gewaehlt.length ? "Bereits beendete und Spiele wie Caputh oder Bingo werden übersprungen" : undefined}
        onClick={() => schliessen.mutate(zuSchliessen)}>
        Schließen ({zuSchliessen.length})
      </button>
      <button type="button" className="btn-danger text-xs py-1 px-2.5" disabled={beschaeftigt || !zuLoeschen.length}
        title={zuLoeschen.length < gewaehlt.length ? "Mit dir geteilte Sitzungen kann nur die Besitzerin löschen" : undefined}
        onClick={() => setLoeschen(zuLoeschen)}>
        Löschen ({zuLoeschen.length})
      </button>
      <button type="button" className="text-xs text-muted hover:text-fg" onClick={() => setAuswahl(new Set())}>Auswahl aufheben</button>
    </div>
  );

  const eintraege = sichtbar.map((s): SitzungEintrag => ({
    code: s.code,
    key: schluessel(s),
    status: s.beendet
      ? { label: s.closed ? "geschlossen" : "beendet", ton: "aus" }
      : { label: "offen", ton: "live" },
    klasse: s.scope_label ?? null,
    info: [
      name(s),
      ...(s.ref_title ? [s.ref_title] : []),
      ...(s.geteilt ? [`👥 geteilt von ${s.owner ?? "Kolleg·in"}`] : []),
      ...(s.mine && s.freigaben ? [`👥 geteilt mit ${s.freigaben}`] : []),
      ...(s.created_at ? [new Date(s.created_at).toLocaleDateString("de-DE")] : []),
    ],
    aktionen: (
      <>
        <SitzungAktion art="haupt" href={oeffnenPfad(s)}>Öffnen</SitzungAktion>
        {darfSchliessen(s) && (
          <SitzungAktion disabled={beschaeftigt} onClick={() => schliessen.mutate([s])} title="Schließen — der Code bleibt gültig">
            Schließen
          </SitzungAktion>
        )}
        {s.schliessbar && s.beendet && (s.mine || s.geteilt) && (
          <SitzungAktion disabled={oeffnen.isPending} onClick={() => oeffnen.mutate(s)} title="Wieder öffnen — der Code bleibt derselbe">
            Wieder öffnen
          </SitzungAktion>
        )}
        {darfLoeschen(s) && (
          <SitzungAktion art="gefahr" disabled={beschaeftigt} onClick={() => setLoeschen([s])}>Löschen</SitzungAktion>
        )}
      </>
    ),
  }));

  return (
    <div className="page">
      <div>
        <h1 className="text-2xl font-black">📋 Meine Sitzungen</h1>
        <p className="text-sm text-muted mt-1 max-w-2xl">
          Alle deine Sitzungen aus Simulationen, Aktivitäten und Tools an einem Ort, dazu die mit dir geteilten.
          Hake mehrere an, um sie zusammen zu schließen oder zu löschen.
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Filter">
        {(["offen", "beendet", "alle"] as const).map(f => (
          <button key={f} type="button" aria-pressed={filter === f}
            className={`chip ${filter === f ? "chip-on" : ""}`}
            onClick={() => { setFilter(f); setAuswahl(new Set()); }}>
            {f === "offen" ? "Offen" : f === "beendet" ? "Beendet" : "Alle"} ({anzahl[f]})
          </button>
        ))}
        <select className="input w-auto py-1.5 text-sm" aria-label="Werkzeug" value={werkzeug}
          onChange={e => { setWerkzeug(e.target.value); setAuswahl(new Set()); }}>
          <option value="">Alle Werkzeuge</option>
          {werkzeuge.map(w => <option key={w} value={w}>{w}</option>)}
        </select>
      </div>

      <SitzungListe
        titel={filter === "offen" ? "Offene Sitzungen" : filter === "beendet" ? "Beendete Sitzungen" : "Alle Sitzungen"}
        laedt={isLoading}
        leer={alle.length === 0 ? "Du hast noch keine Sitzungen." : "Keine Sitzungen für diesen Filter."}
        kopf={kopf || undefined}
        auswahl={{ keys: auswahl, setzen: setAuswahl }}
        eintraege={eintraege}
      />

      {loeschen && (
        <LoeschenFenster zeilen={loeschen} laeuft={weg.isPending}
          abbrechen={() => setLoeschen(null)} bestaetigen={() => weg.mutate(loeschen)} />
      )}
    </div>
  );
}

function LoeschenFenster({ zeilen, laeuft, abbrechen, bestaetigen }: {
  zeilen: PlaySessionRow[]; laeuft: boolean; abbrechen: () => void; bestaetigen: () => void;
}) {
  const [wort, setWort] = useState("");
  const passt = BESTAETIGUNG.includes(wort.trim().toLowerCase());
  const n = zeilen.length;
  return (
    <Fenster titel={n === 1 ? `Sitzung ${zeilen[0].code} löschen?` : `${n} Sitzungen löschen?`} schliessen={abbrechen}>
      <div className="text-sm flex flex-col gap-2">
        <p>
          {n === 1 ? "Die Sitzung wird" : "Die Sitzungen werden"} mit allen Teilnehmenden, Antworten und Ständen
          gelöscht. Das lässt sich nicht rückgängig machen. Ausgedruckte Codes und QR-Codes gelten danach nicht mehr.
        </p>
        {n > 1 && (
          <ul className="text-xs text-muted max-h-32 overflow-y-auto">
            {zeilen.map(s => <li key={schluessel(s)}><span className="font-mono">{s.code}</span> · {s.werkzeug ?? s.label}</li>)}
          </ul>
        )}
      </div>
      <form className="flex flex-col gap-1" onSubmit={e => { e.preventDefault(); if (passt && !laeuft) bestaetigen(); }}>
        <label className="text-sm" htmlFor="loeschen-wort">Tippe <strong>löschen</strong> zur Bestätigung:</label>
        <input id="loeschen-wort" className="input" value={wort} onChange={e => setWort(e.target.value)} autoComplete="off" />
      </form>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={abbrechen}>Abbrechen</button>
        <button type="button" className="btn-danger" disabled={!passt || laeuft} onClick={bestaetigen}>
          {laeuft ? "Löscht …" : n === 1 ? "Löschen" : `${n} löschen`}
        </button>
      </div>
    </Fenster>
  );
}
