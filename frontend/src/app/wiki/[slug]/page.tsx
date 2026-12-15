"use client";
/** Eine Wiki-Seite: lesen, bearbeiten (Lehrkräfte), als .md oder .json herunterladen. */
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type WikiSeiteIn } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { RequireAccount } from "@/components/RequireAccount";
import { SimKopf } from "@/components/SimKopf";
import { Markdown } from "@/lib/markdown";
import { WikiFormular } from "@/components/wiki/WikiFormular";
import { dateiSpeichern } from "@/components/wiki/wikiDateien";
import { SitzungAktion } from "@/components/sitzung/SitzungListe";

function Seite() {
  const { slug } = useParams<{ slug: string }>();
  const { auth } = useAuth();
  const darfSchreiben = auth?.role === "teacher" || auth?.role === "admin";
  const router = useRouter();
  const qc = useQueryClient();
  const [bearbeiten, setBearbeiten] = useState(false);
  const { data: s, isLoading, error } = useQuery({ queryKey: ["wiki", slug], queryFn: () => api.wiki.lesen(slug) });
  const { data: alle = [] } = useQuery({ queryKey: ["wiki"], queryFn: api.wiki.liste, enabled: bearbeiten });

  const speichern = useMutation({
    mutationFn: (b: WikiSeiteIn) => api.wiki.aendern(slug, b),
    onSuccess: () => { setBearbeiten(false); qc.invalidateQueries({ queryKey: ["wiki"] }); },
  });
  const loeschen = useMutation({
    mutationFn: () => api.wiki.loeschen(slug),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wiki"] }); router.push("/wiki"); },
  });

  if (isLoading) return <div className="page text-sm text-muted">Lädt …</div>;
  if (error || !s) return <div className="page text-sm text-muted">Seite nicht gefunden. <Link href="/wiki" className="text-accent underline">Zum Wiki</Link></div>;

  const exportJson = async () =>
    dateiSpeichern(JSON.stringify(await api.wiki.exportieren(slug), null, 2), `${slug}.json`, "application/json");

  return (
    <div className="page max-w-4xl">
      <Link href="/wiki" className="text-sm text-muted hover:text-fg">← Wiki{s.kategorie && ` · ${s.kategorie}`}</Link>
      {bearbeiten ? (
        <WikiFormular start={{ titel: s.titel, kategorie: s.kategorie, inhalt: s.inhalt, feature: s.feature }}
          kategorien={[...new Set(alle.map(x => x.kategorie).filter(Boolean))].sort()}
          onSpeichern={b => speichern.mutate(b)} onAbbrechen={() => setBearbeiten(false)} laeuft={speichern.isPending} />
      ) : (
        <>
          <SimKopf titel={s.titel} action={darfSchreiben && <button className="btn-primary" onClick={() => setBearbeiten(true)}>✎ Bearbeiten</button>}>
            {s.autor}{s.geaendert_von && s.geaendert_von !== s.autor && ` · zuletzt ${s.geaendert_von}`} · {new Date(s.geaendert_am).toLocaleDateString("de-DE")}
          </SimKopf>
          <article className="card p-5">
            {s.inhalt.trim() ? <Markdown text={s.inhalt} gross einklappbar className="gap-2 leading-relaxed" /> : <p className="text-sm text-muted">Noch leer.</p>}
          </article>
          <div className="flex gap-3">
            <SitzungAktion onClick={() => dateiSpeichern(s.inhalt, `${slug}.md`, "text/markdown")}>⬇ Markdown</SitzungAktion>
            <SitzungAktion onClick={exportJson}>⬇ JSON</SitzungAktion>
            {s.darf_loeschen && (
              <SitzungAktion art="gefahr" onClick={() => { if (confirm(`Seite »${s.titel}« löschen?`)) loeschen.mutate(); }}>Löschen</SitzungAktion>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function WikiSeitePage() {
  return <RequireAccount icon="📖" title="Wiki" nurKonto><Seite /></RequireAccount>;
}
