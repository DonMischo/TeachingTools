"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, WettkampfOut } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";
import { SimKopf } from "@/components/SimKopf";
import { StatusPille, TYP_LABEL } from "./status";

export default function WettkampfListPage() {
  const router = useRouter();
  const { auth } = useAuth();
  const { can } = useAvailability();
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState<number | null>(null);

  const { data: list = [], isLoading } = useQuery({
    queryKey: ["wettkampf"],
    queryFn: api.wettkampf.list,
  });

  async function handleDelete(w: WettkampfOut) {
    if (!confirm(`"${w.title}" wirklich löschen?`)) return;
    setDeleting(w.id);
    try {
      await api.wettkampf.delete(w.id);
      qc.invalidateQueries({ queryKey: ["wettkampf"] });
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="page">
      <div>
        <Link href="/tools" className="text-sm text-muted hover:text-fg">← Tools</Link>
        <SimKopf titel="🏆 Wettkämpfe" action={auth && can("wettkampf", "create") && (
          <button onClick={() => router.push("/tools/wettkampf/new")} className="btn-primary">
            + Neuer Wettkampf
          </button>
        )}>
          Turniere zwischen Klassen oder Teams: K.O., Jeder gegen Jeden oder freie Paarungen. Am Ende gehen die Hauspunkte an die Klassen.
        </SimKopf>
      </div>

      <section className="card divide-y divide-line">
        {isLoading && <p className="p-4 text-sm text-muted">Wird geladen…</p>}
        {!isLoading && list.length === 0 && (
          <p className="p-4 text-sm text-muted">Noch keine Wettkämpfe vorhanden.</p>
        )}
        {list.map((w) => (
          <div
            key={w.id}
            className="flex items-center gap-3 px-4 py-3 hover:bg-surface-hover transition-colors cursor-pointer"
            onClick={() => router.push(`/tools/wettkampf/${w.id}`)}
          >
            <StatusPille status={w.status} />
            <span className="font-semibold truncate">{w.title}</span>
            <span className="text-sm text-muted truncate">
              {TYP_LABEL[w.type] ?? w.type} · {w.participants.length} Teilnehmer
            </span>
            {auth && (
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(w); }}
                disabled={deleting === w.id}
                className="ml-auto text-sm text-bad hover:underline shrink-0"
              >
                Löschen
              </button>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
