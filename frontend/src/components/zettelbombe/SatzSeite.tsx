"use client";
/** Eine Zettelbomben-Vorlage: Editor (Titel, Fach, Paare), Teilen und darunter die Sitzungen zu dieser Vorlage. */
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SatzSitzungen } from "@/components/aktivitaet/SatzSitzungen";
import { useToast } from "@/contexts/ToastContext";
import { neuerSatz } from "@/lib/zettelbombe/satz";
import type { Satz } from "@/lib/zettelbombe/typen";
import { BIBLIOTHEK, alsBody, hostPfad, satzPfad } from "./Bibliothek";
import { Editor } from "./Vorlagen";

export function SatzSeite({ id }: { id: number | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: satz, isError } = useQuery({ queryKey: ["zettelbombe-satz-lesen", id], queryFn: () => api.zettelbombe.lies(id!), enabled: id != null });
  const [geteilt, setGeteilt] = useState<boolean | null>(null);
  const start = useMemo<Satz>(
    () => (satz ? { version: 1, titel: satz.titel, ...(satz.fach ? { fach: satz.fach } : {}), paare: satz.inhalt.paare } : neuerSatz()),
    [satz],
  );

  if (id != null && isError) return <p className="p-6 text-bad">Die Vorlage ist nicht zu finden.</p>;
  if (id != null && !satz) return <p className="p-6 text-sm text-muted">Lade …</p>;
  const eigen = id == null || satz?.eigen === true;
  const teilen = geteilt ?? satz?.geteilt ?? false;

  async function speichern(s: Satz) {
    try {
      if (id == null || !eigen) {
        const neu = await api.zettelbombe.anlegen(alsBody(eigen ? s : { ...s, titel: `${s.titel} (Kopie)` }));
        qc.invalidateQueries({ queryKey: ["zettelbombe"] });
        toast(eigen ? "Gespeichert" : "Kopie in deiner Bibliothek", "success");
        router.replace(satzPfad(neu.id));
      } else {
        const neu = await api.zettelbombe.aendern(id, alsBody(s, teilen));
        qc.setQueryData(["zettelbombe-satz-lesen", id], neu);
        qc.invalidateQueries({ queryKey: ["zettelbombe"] });
        setGeteilt(null);
        toast("Gespeichert", "success");
      }
    } catch (e) { toast(e instanceof Error ? e.message : "Speichern ging nicht", "error"); }
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <Link href={BIBLIOTHEK} className="text-sm text-muted hover:text-fg">← Bibliothek</Link>
      <h1 className="text-2xl font-black tracking-tight">💣 {id == null ? "Neue Vorlage" : satz?.titel}</h1>
      {!eigen && <p className="text-sm text-muted">Die Vorlage gehört {satz?.autor || "einer Kollegin"}: ansehen und kopieren geht, ändern nicht. »Speichern« legt eine Kopie an.</p>}
      {eigen && (
        <label className="flex items-center gap-1.5 text-sm w-fit" title="Alle Lehrkräfte sehen und kopieren die Vorlage; ändern darfst nur du">
          <input type="checkbox" checked={teilen} onChange={e => setGeteilt(e.target.checked)} /> 👥 Mit allen Lehrkräften teilen
          {id != null && teilen !== (satz?.geteilt ?? false) && <span className="text-muted">(wirkt mit »Speichern«)</span>}
        </label>
      )}
      <Editor key={`${id ?? "neu"}-${satz?.aktualisiert_am ?? ""}`} start={start} onAbbrechen={() => router.push(BIBLIOTHEK)} onSpeichern={speichern} />
      {id == null
        ? <p className="text-sm text-muted">Speichere die Vorlage, dann kannst du eine Sitzung für die Klasse starten.</p>
        : <SatzSitzungen tool="zettelbombe" refId={id} hostPfad={hostPfad}
            text="Jede Klasse bzw. jeder Kurs bekommt einen eigenen Code und QR. Auf der Host-Seite startest du die Runde." />}
    </div>
  );
}
