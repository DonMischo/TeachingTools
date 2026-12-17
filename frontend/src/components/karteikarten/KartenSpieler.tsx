"use client";
/** Spielansicht einer Karteikarten-Sitzung: Der Satz hinter dem Code, zum Durchklicken (wie »Lernen« im Builder). */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Lernen } from "@/components/karteikarten/Karteikarten";

export default function KartenSpieler({ code, token }: { code: string; token?: string | null }) {
  const { data: satz, isError, error } = useQuery({
    queryKey: ["karteikarten-spiel", code], queryFn: () => api.karteikarten.satz(code, token),
  });
  if (isError) {
    const geschlossen = error instanceof Error && /geschlossen/.test(error.message);
    return <p className="card p-6 text-center text-bad font-bold" role="alert">
      {geschlossen ? "Diese Sitzung ist geschlossen." : "Die Karten ließen sich nicht laden."}
    </p>;
  }
  if (!satz) return <p className="p-6 text-center text-sm text-muted">Lade …</p>;
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-black">🗂️ {satz.titel}</h1>
      <Lernen satz={{ titel: satz.titel, fach: satz.fach, karten: satz.karten }} />
    </div>
  );
}
