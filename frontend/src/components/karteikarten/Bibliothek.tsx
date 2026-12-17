"use client";
/** Bibliothek der Karteikarten-Sätze (Lehrkräfte): eigene und geteilte, wie die Übersicht des TaskCrawlers. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { SatzBibliothek } from "@/components/aktivitaet/SatzBibliothek";
import { ENTWURF_SCHLUESSEL, lokalerEntwurf } from "@/components/karteikarten/SatzSeite";
import { useToast } from "@/contexts/ToastContext";

export default function Bibliothek() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data = [], isLoading } = useQuery({ queryKey: ["karteikarten"], queryFn: api.karteikarten.liste });
  const loeschen = useMutation({
    mutationFn: (id: number) => api.karteikarten.loeschen(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["karteikarten"] }),
    onError: (e: unknown) => toast(e instanceof Error ? e.message : "Löschen ging nicht", "error"),
  });
  // Der Entwurf aus der Zeit vor der Bibliothek liegt noch im Browser (Effekt: localStorage gibt es nicht beim Rendern auf dem Server)
  const [entwurf, setEntwurf] = useState<string | null>(null);
  useEffect(() => { setEntwurf(lokalerEntwurf()?.titel ?? null); }, []);

  return (
    <div className="max-w-seite mx-auto p-4 space-y-4">
      <SimKopf titel="🗂️ Karteikarten-Builder">
        Lernkarten bauen und in der Bibliothek speichern, ausdrucken oder per QR an die Klasse geben: Satz wählen, Sitzung anlegen, starten.
      </SimKopf>
      <SatzBibliothek
        zeilen={data.map(s => ({
          id: s.id, titel: s.titel, fach: s.fach, geteilt: s.geteilt, eigen: s.eigen, autor: s.autor, info: [`${s.karten} Karten`],
        }))}
        laedt={isLoading}
        leer="Noch kein Satz. Lege einen an oder übernimm deinen Entwurf aus diesem Browser."
        hrefFuer={id => `/aktivitaeten/karteikarten/${id}`}
        onLoeschen={z => loeschen.mutate(z.id)}
        kopf={<Link href="/aktivitaeten/karteikarten/neu" className="btn-primary text-sm py-1.5 px-4">＋ Neuer Satz</Link>}
        vor={entwurf !== null && (
          <div className="card p-3 flex flex-wrap items-center gap-3 text-sm">
            <span>📝 In diesem Browser liegt noch dein Entwurf <b>{entwurf || "(ohne Titel)"}</b>.</span>
            <Link href="/aktivitaeten/karteikarten/neu?entwurf=1" className="text-accent hover:underline">In die Bibliothek übernehmen</Link>
            <button className="text-muted hover:underline" onClick={() => {
              if (!confirm("Den Entwurf aus diesem Browser verwerfen?")) return;
              try { localStorage.removeItem(ENTWURF_SCHLUESSEL); } catch { /* gesperrt */ }
              setEntwurf(null);
            }}>Verwerfen</button>
          </div>
        )} />
    </div>
  );
}
