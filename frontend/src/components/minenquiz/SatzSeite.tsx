"use client";
/**
 * Ein Minen-Quiz-Fragensatz: Titel, Fach, Teilen und die Fragen bearbeiten;
 * darunter die Sitzungen zu diesem Satz (Sitzung anlegen führt auf die Host-Seite).
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SatzSitzungen } from "@/components/aktivitaet/SatzSitzungen";
import { useToast } from "@/contexts/ToastContext";
import { neueId, type Frage } from "@/lib/minenquiz/fragen";
import { BIBLIOTHEK, hostPfad, satzPfad } from "./Bibliothek";
import { Erstellen } from "./Erstellen";

const leereFrage = (): Frage => ({ id: neueId(), text: "", richtig: [], falsch: [], stufe: 2 });

export function SatzSeite({ id }: { id: number | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: satz, isError } = useQuery({ queryKey: ["minenquiz-satz-lesen", id], queryFn: () => api.minenquiz.lies(id!), enabled: id != null });
  const [titel, setTitel] = useState<string | null>(null);
  const [fach, setFach] = useState<string | null>(null);
  const [geteilt, setGeteilt] = useState<boolean | null>(null);
  const start = useMemo(() => (satz ? satz.inhalt.fragen : [leereFrage()]), [satz]);

  if (id != null && isError) return <p className="p-6 text-bad">Der Satz ist nicht zu finden.</p>;
  if (id != null && !satz) return <p className="p-6 text-sm text-muted">Lade …</p>;

  const eigen = id == null || satz?.eigen === true;
  const t = titel ?? satz?.titel ?? "";
  const f = fach ?? satz?.fach ?? "";
  const teilen = geteilt ?? satz?.geteilt ?? false;

  async function speichern(fragen: Frage[]) {
    if (!t.trim()) throw new Error("Gib dem Satz einen Titel.");
    const inhalt = { fragen: fragen.map(({ id: i, text, richtig, falsch, stufe }) => ({ id: i, text, richtig, falsch, stufe })) };
    if (id == null || !eigen) {
      const neu = await api.minenquiz.anlegen({ titel: eigen ? t : `${t} (Kopie)`, fach: f, inhalt, geteilt: false });
      qc.invalidateQueries({ queryKey: ["minenquiz"] });
      toast(eigen ? "Gespeichert" : "Kopie in deiner Bibliothek", "success");
      router.replace(satzPfad(neu.id));
    } else {
      const neu = await api.minenquiz.aendern(id, { titel: t, fach: f, inhalt, geteilt: teilen });
      qc.setQueryData(["minenquiz-satz-lesen", id], neu);
      qc.invalidateQueries({ queryKey: ["minenquiz"] });
      qc.invalidateQueries({ queryKey: ["minenquiz-satz"] });
      setTitel(null); setFach(null); setGeteilt(null);
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <Link href={BIBLIOTHEK} className="text-sm text-muted hover:text-fg">← Bibliothek</Link>
      <h1 className="text-2xl font-black tracking-tight">💣 {id == null ? "Neuer Fragensatz" : t || "Fragensatz"}</h1>
      {!eigen && <p className="text-sm text-muted">Der Satz gehört {satz?.autor || "einer Kollegin"}: ansehen und kopieren geht, ändern nicht.</p>}
      <div className="card p-3 flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1 grow min-w-[12rem]">Titel des Satzes
          <input className="input" value={t} onChange={e => setTitel(e.target.value)} maxLength={120} />
        </label>
        <label className="flex flex-col gap-1 w-48">Fach (optional)
          <input className="input" value={f} onChange={e => setFach(e.target.value)} maxLength={60} />
        </label>
        {eigen && (
          <label className="flex items-center gap-1.5" title="Alle Lehrkräfte sehen und kopieren den Satz; ändern darfst nur du">
            <input type="checkbox" checked={teilen} onChange={e => setGeteilt(e.target.checked)} /> 👥 Mit allen Lehrkräften teilen
          </label>
        )}
      </div>
      <Erstellen key={`${id ?? "neu"}-${satz?.aktualisiert_am ?? ""}`} start={start} onSpeichern={speichern}
        dateiname={`minenquiz-${(t || "satz").toLowerCase().replace(/[^a-z0-9äöüß]+/g, "-")}`}
        speichernText={eigen ? "💾 Speichern" : "📋 Als Kopie in meine Bibliothek"} />
      {id == null
        ? <p className="text-sm text-muted">Speichere den Satz, dann kannst du eine Sitzung für die Klasse starten.</p>
        : <SatzSitzungen tool="minenquiz" refId={id} hostPfad={hostPfad}
            text="Jede Klasse bzw. jeder Kurs bekommt einen eigenen Code und QR. Der Satz gilt so, wie er jetzt gespeichert ist; Feldgröße und Startform stellst du auf der Host-Seite ein." />}
    </div>
  );
}
