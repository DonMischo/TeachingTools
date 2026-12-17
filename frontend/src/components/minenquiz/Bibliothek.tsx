"use client";
/** Bibliothek der Minen-Quiz-Fragensätze (Lehrkräfte): Satz wählen → Sitzung anlegen → Host-Seite. */
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { SatzBibliothek } from "@/components/aktivitaet/SatzBibliothek";
import { useToast } from "@/contexts/ToastContext";

export const BIBLIOTHEK = "/simulationen/minenquiz";
export const satzPfad = (id: number | "neu") => `${BIBLIOTHEK}/${id}`;
export const hostPfad = (code: string) => `${BIBLIOTHEK}/host/${code}`;

export default function Bibliothek({ action }: { action?: React.ReactNode }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data = [], isLoading } = useQuery({ queryKey: ["minenquiz"], queryFn: api.minenquiz.liste });
  const loeschen = useMutation({
    mutationFn: (id: number) => api.minenquiz.loeschen(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["minenquiz"] }),
    onError: (e: unknown) => toast(e instanceof Error ? e.message : "Löschen ging nicht", "error"),
  });
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💣 Minen-Quiz" action={action}>
        Minesweeper mit Fragen: Jede Mine wird mit einer richtigen Antwort entschärft. Fragensatz wählen, Sitzung anlegen, starten.
      </SimKopf>
      <SatzBibliothek
        zeilen={data.map(s => ({
          id: s.id, titel: s.titel, fach: s.fach, geteilt: s.geteilt, eigen: s.eigen, autor: s.autor, info: [`${s.fragen} Fragen`],
        }))}
        laedt={isLoading}
        leer="Noch kein Fragensatz. Lege einen an."
        hrefFuer={satzPfad}
        onLoeschen={z => loeschen.mutate(z.id)}
        kopf={<Link href={satzPfad("neu")} className="btn-primary text-sm py-1.5 px-4">＋ Neuer Satz</Link>} />
    </div>
  );
}
