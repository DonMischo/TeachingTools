"use client";
/**
 * Wiki-Eintrag in einer Schublade (☰-Menü der Werkzeuge): zeigt die Seite zum
 * Feature. Verweise auf andere Wiki-Seiten öffnen sich in derselben Schublade,
 * »← zurück« geht den Weg wieder zurück.
 */
import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Markdown } from "@/lib/markdown";

export function WikiAnsicht({ feature }: { feature: string }) {
  const [weg, setWeg] = useState<string[]>([]);  // geöffnete Slugs nach der Startseite
  const slug = weg.at(-1);
  const { data: s, isLoading, isError } = useQuery({
    queryKey: slug ? ["wiki", slug] : ["wiki-feature", feature],
    queryFn: () => (slug ? api.wiki.lesen(slug) : api.wiki.zumFeature(feature)),
    retry: false,
  });

  function klick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest("a");
    const ziel = a?.getAttribute("href")?.match(/^\/wiki\/([^/?#]+)/)?.[1];
    if (!ziel) return;
    e.preventDefault();
    setWeg(w => [...w, decodeURIComponent(ziel)]);
  }

  if (isLoading) return <p className="text-sm text-muted">Lädt …</p>;
  if (isError || !s) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        {weg.length > 0 && <button className="self-start text-muted hover:text-fg" onClick={() => setWeg(w => w.slice(0, -1))}>← zurück</button>}
        <p className="text-muted">Zu diesem Werkzeug gibt es noch keinen Wiki-Eintrag.</p>
        <Link href="/wiki" className="text-accent underline self-start">Zum Wiki</Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-sm">
        {weg.length > 0 && <button className="text-muted hover:text-fg" onClick={() => setWeg(w => w.slice(0, -1))}>← zurück</button>}
        <span className="text-muted">{s.kategorie}</span>
        <Link href={`/wiki/${s.slug}`} className="ml-auto text-accent underline">Im Wiki öffnen</Link>
      </div>
      <h2 className="text-2xl font-black">{s.titel}</h2>
      <div onClick={klick}>
        <Markdown text={s.inhalt} gross einklappbar className="gap-2 leading-relaxed" />
      </div>
    </div>
  );
}
