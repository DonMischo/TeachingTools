"use client";
/**
 * Wiki: Seiten in Markdown, nach Kategorie geordnet. Lehrkräfte legen Seiten an,
 * laden .md- oder .json-Dateien hoch (Vorlage zum Herunterladen) und bearbeiten.
 */
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type WikiSeiteIn } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { RequireAccount } from "@/components/RequireAccount";
import { SimKopf } from "@/components/SimKopf";
import { WikiFormular } from "@/components/wiki/WikiFormular";
import { dateiSpeichern, seitenAusDateien } from "@/components/wiki/wikiDateien";

function Wiki() {
  const { auth } = useAuth();
  const darfSchreiben = auth?.role === "teacher" || auth?.role === "admin";
  const router = useRouter();
  const qc = useQueryClient();
  const datei = useRef<HTMLInputElement>(null);
  const [neu, setNeu] = useState(false);
  const [suche, setSuche] = useState("");
  const [meldung, setMeldung] = useState("");
  const { data: seiten = [], isLoading } = useQuery({ queryKey: ["wiki"], queryFn: api.wiki.liste });

  const anlegen = useMutation({
    mutationFn: api.wiki.anlegen,
    onSuccess: s => { qc.invalidateQueries({ queryKey: ["wiki"] }); router.push(`/wiki/${s.slug}`); },
  });
  const importieren = useMutation({
    mutationFn: (seiten: WikiSeiteIn[]) => api.wiki.importieren({ seiten }),
    onSuccess: r => { setMeldung(`${r.length} Seite(n) übernommen.`); qc.invalidateQueries({ queryKey: ["wiki"] }); },
    onError: (e: Error) => setMeldung(`Hochladen fehlgeschlagen: ${e.message}`),
  });

  async function hochladen(dateien: FileList | null) {
    if (!dateien?.length) return;
    setMeldung("");
    try {
      importieren.mutate(await seitenAusDateien(Array.from(dateien)));
    } catch (e) {
      setMeldung(`Datei nicht lesbar: ${(e as Error).message}`);
    }
  }

  async function vorlage() {
    dateiSpeichern(JSON.stringify(await api.wiki.vorlage(), null, 2), "wiki-vorlage.json", "application/json");
  }

  const kategorien = useMemo(() => [...new Set(seiten.map(s => s.kategorie).filter(Boolean))].sort(), [seiten]);
  const gruppen = useMemo(() => {
    const q = suche.trim().toLowerCase();
    const m = new Map<string, typeof seiten>();
    for (const s of seiten.filter(s => !q || `${s.titel} ${s.kategorie}`.toLowerCase().includes(q))) {
      const k = s.kategorie || "Ohne Kategorie";
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()];
  }, [seiten, suche]);

  return (
    <div className="page">
      <SimKopf titel="📖 Wiki" action={darfSchreiben && (
        <>
          <button className="btn-secondary" onClick={vorlage} title="JSON-Vorlage mit Markdown-Beispiel">⬇ Vorlage</button>
          <button className="btn-secondary" onClick={() => datei.current?.click()} disabled={importieren.isPending}>⬆ Hochladen</button>
          <input ref={datei} type="file" multiple accept=".md,.markdown,.txt,.json,text/markdown,application/json" className="hidden"
            aria-label="Wiki-Dateien hochladen" onChange={e => { hochladen(e.target.files); e.target.value = ""; }} />
          {!neu && <button className="btn-primary" onClick={() => setNeu(true)}>＋ Neue Seite</button>}
        </>
      )}>
        Anleitungen, Tipps und Wissen rund um TT. Seiten in Markdown; hochladen als .md oder .json (siehe Vorlage).
      </SimKopf>

      {meldung && <p className="text-sm text-muted">{meldung}</p>}
      {neu && <WikiFormular start={{ titel: "", kategorie: "", inhalt: "" }} kategorien={kategorien}
        onSpeichern={s => anlegen.mutate(s)} onAbbrechen={() => setNeu(false)} laeuft={anlegen.isPending} />}

      <input className="input max-w-xs" placeholder="Seiten suchen …" value={suche} onChange={e => setSuche(e.target.value)} />

      {isLoading ? <p className="text-sm text-muted">Lädt …</p>
        : gruppen.length === 0 ? <p className="text-sm text-muted">Noch keine Seiten.</p>
        : (
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
            {gruppen.map(([kategorie, liste]) => (
              <section key={kategorie} className="card p-4 flex flex-col gap-1">
                <h2 className="font-semibold text-sm text-muted mb-1">{kategorie}</h2>
                {liste.map(s => (
                  <Link key={s.slug} href={`/wiki/${s.slug}`} className="text-sm hover:text-accent truncate">{s.titel}</Link>
                ))}
              </section>
            ))}
          </div>
        )}
    </div>
  );
}

export default function WikiPage() {
  return <RequireAccount icon="📖" title="Wiki" nurKonto><Wiki /></RequireAccount>;
}
