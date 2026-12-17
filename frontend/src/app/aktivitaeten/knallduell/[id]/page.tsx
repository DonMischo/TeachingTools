"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSitzungen } from "@/components/aktivitaet/SatzSitzungen";
import { SAETZE_SCHLUESSEL } from "@/components/knallduell/Fragen";
import { hostPfad } from "@/components/knallduell/Bibliothek";
import { api } from "@/lib/api";

/** Ein Fragensatz mit seinen Sitzungen: Sitzung anlegen führt auf die Host-Seite. */
export default function SatzPage() {
  const { id } = useParams<{ id: string }>();
  const satzId = Number(id);
  const { data: saetze, isLoading } = useQuery({ queryKey: SAETZE_SCHLUESSEL, queryFn: api.knallduell.liste });
  const satz = saetze?.find(s => s.id === satzId);
  return (
    <RequireAccount icon="💥" title="Knall-Duell">
      <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <Link href="/aktivitaeten/knallduell" className="text-sm text-muted hover:text-fg">← Bibliothek</Link>
        {isLoading ? <p className="text-sm text-muted">Lade …</p>
          : !satz ? <p className="text-bad">Der Fragensatz ist nicht zu finden.</p>
          : <>
              <div>
                <h1 className="text-2xl font-black tracking-tight">💥 {satz.titel}</h1>
                <p className="text-sm text-muted mt-1">
                  {satz.fragen} Fragen{satz.geteilt ? " · 👥 geteilt" : ""}{!satz.mein && satz.von ? ` · von ${satz.von}` : ""}
                  {" · "}Bearbeiten, Kopieren und Hochladen unter <Link href="/aktivitaeten/knallduell" className="underline">Bibliothek</Link>.
                </p>
              </div>
              <SatzSitzungen tool="knallduell" refId={satz.id} hostPfad={hostPfad}
                text="Jede Klasse bzw. jeder Kurs bekommt einen eigenen Code und QR. Auf der Host-Seite startest du die Duelle." />
            </>}
      </div>
    </RequireAccount>
  );
}
