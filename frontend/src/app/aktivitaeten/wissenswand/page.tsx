"use client";
/**
 * Wissenswand-Bibliothek: Wände anlegen, als JSON hoch- und herunterladen,
 * im Raster bearbeiten, Sitzungen starten. Eine Wand ist ein Caputh mit
 * `type: "wissenswand"` (api/wissenswand.py) — Sitzungen, Beitritt und
 * Auswertung teilen beide.
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type QuizOut } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";
import { useToast } from "@/contexts/ToastContext";
import { SimKopf } from "@/components/SimKopf";
import { UploadErrorDialog } from "@/components/UploadErrorDialog";
import { parseUploadError, type UploadError } from "@/lib/uploadError";
import { VorlageDialog, vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";
import { VorlagenEditor } from "@/components/vorlagen/VorlagenEditor";
import { CaputhSitzungen } from "@/components/caputh/CaputhSitzungen";
import { WandForm } from "@/components/wissenswand/WandForm";
import { ART, leereWand, type WandJson } from "@/lib/wissenswand/raster";

const KNOPF = "px-3 py-1.5 text-sm border border-line rounded-lg text-muted hover:border-accent hover:text-accent transition-colors";

export default function WissenswandPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { auth } = useAuth();
  const { can } = useAvailability();
  const { data: alle = [], isLoading } = useQuery({ queryKey: ["capuths"], queryFn: api.capuths.list });
  const waende = alle.filter(q => q.quiz_type === ART);
  const fileRef = useRef<HTMLInputElement>(null);
  const [laedt, setLaedt] = useState(false);
  const [uploadError, setUploadError] = useState<UploadError | null>(null);
  const [vorlage, setVorlage] = useState(false);
  const loeschen = useMutation({
    mutationFn: (id: number) => api.capuths.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["capuths"] }),
  });

  if (!auth) return <div className="p-8 text-muted">Bitte einloggen.</div>;
  const lehrkraft = auth.role === "teacher" || auth.role === "admin";
  const darfHochladen = lehrkraft && can("caputh", "upload");

  /** Hochladen geht über den Caputh-Import; eine JSON-Datei ohne `type` wird hier zur Wand. */
  async function hochladen(datei: File) {
    setLaedt(true);
    try {
      if (datei.name.endsWith(".json")) {
        try {
          const roh = JSON.parse(await datei.text());
          if (roh && typeof roh === "object" && !roh.type && !roh.quiz_type) {
            datei = new File([JSON.stringify({ ...roh, type: ART })], datei.name, { type: "application/json" });
          }
        } catch { /* kaputtes JSON: der Server sagt, wo */ }
      }
      const created = await api.capuths.upload(datei);
      qc.invalidateQueries({ queryKey: ["capuths"] });
      if (created.quiz_type !== ART) {
        setUploadError({ message: `Die Datei ist ein Caputh (type »${created.quiz_type}«) und liegt jetzt in der Caputh-Bibliothek. Für eine Wand: "type": "wissenswand".`, errors: [] });
        return;
      }
      router.push(`/aktivitaeten/wissenswand/${created.id}`);
    } catch (err) {
      setUploadError(parseUploadError(err));
    } finally {
      setLaedt(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function neu() {
    const datei = new File([JSON.stringify(leereWand())], "wissenswand.json", { type: "application/json" });
    await hochladen(datei);
  }

  return (
    <div className="p-6 max-w-seite mx-auto w-full flex flex-col gap-5">
      <Link href="/aktivitaeten" className="text-sm text-muted hover:text-fg">← Aktivitäten</Link>
      <SimKopf titel="🧱 Wissenswand" action={lehrkraft && <>
        <button onClick={() => setVorlage(true)} className={KNOPF} title="JSON-Vorlage mit KI-Anleitung">📄 Vorlage</button>
        {darfHochladen && (
          <label className={`${KNOPF} cursor-pointer`} title="Wissenswand als .json oder .zip (mit gfx/) importieren">
            {laedt ? "Lädt…" : "⬆ JSON importieren"}
            <input ref={fileRef} type="file" accept=".json,.zip" className="hidden" disabled={laedt}
              onChange={e => { const f = e.target.files?.[0]; if (f) void hochladen(f); }} />
          </label>
        )}
        {darfHochladen && <button onClick={neu} disabled={laedt} className="btn-primary px-3 py-1.5 text-sm">+ Neue Wand</button>}
      </>}>
        Kategorien als Spalten, Punktwerte als Felder: du wählst am Beamer ein Feld, die Klasse antwortet auf dem eigenen Gerät.
        Jede Frage kann ein Werkzeug (Simulation) oder eine Szene mitbringen — wie in Caputh.
      </SimKopf>

      {vorlage && (
        <VorlageDialog titel="Wissenswand-Vorlage für die KI"
          immer="Kategorien und Werte, Joker, Minuspunkte, Auswahl-, Wahr/Falsch- und Sortierfragen, Bilder und Formeln."
          optionen={api.capuths.templateOptionen} onClose={() => setVorlage(false)}
          onDownload={async a => { setVorlage(false); vorlageSpeichern(await api.capuths.template(a, ART), "wissenswand_vorlage.json"); }} />
      )}

      {isLoading ? <p className="text-muted">Wird geladen…</p>
        : waende.length === 0 ? (
          <div className="card p-8 text-center text-muted flex flex-col items-center gap-2">
            <p className="text-4xl">🧱</p>
            <p>Noch keine Wissenswand.</p>
            {lehrkraft && <p className="text-sm">Lege eine neue an, importiere eine JSON-Datei oder lass dir eine aus der Vorlage von einer KI füllen.</p>}
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {waende.map(w => <WandKarte key={w.id} wand={w} lehrkraft={lehrkraft}
              onLoeschen={() => { if (confirm(`»${w.title}« löschen? Sitzungen und Auswertungen gehen mit.`)) loeschen.mutate(w.id); }} />)}
          </ul>
        )}

      <UploadErrorDialog error={uploadError} onClose={() => setUploadError(null)} />
    </div>
  );
}

function WandKarte({ wand, lehrkraft, onLoeschen }: { wand: QuizOut; lehrkraft: boolean; onLoeschen: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [bearbeiten, setBearbeiten] = useState(0);
  const [sitzungen, setSitzungen] = useState(false);
  const { data: katalog } = useQuery({ queryKey: ["exitgame-katalog"], queryFn: api.exitgame.katalog, staleTime: Infinity, enabled: lehrkraft });

  return (
    <li className="card p-4 flex flex-col gap-2">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <p className="font-semibold truncate">{wand.title}</p>
          {wand.description && <p className="text-sm text-muted truncate">{wand.description}</p>}
          <p className="text-xs text-muted mt-0.5">
            {wand.question_count} Felder · max. {wand.max_points} Hauspunkte
            {wand.grades.length > 0 && ` · Kl. ${Math.min(...wand.grades)}–${Math.max(...wand.grades)}`}
            {wand.tags.length > 0 && ` · ${wand.tags.join(", ")}`}
          </p>
        </div>
        {lehrkraft && (
          <div className="flex gap-2 shrink-0 flex-wrap">
            <button onClick={() => setSitzungen(v => !v)} className={`${KNOPF} ${sitzungen ? "border-accent text-accent" : ""}`}>Sitzungen {sitzungen ? "▴" : "▾"}</button>
            <button onClick={() => setBearbeiten(n => n + 1)} className={KNOPF}>✎ Bearbeiten</button>
            <Link href={`/aktivitaeten/wissenswand/${wand.id}`} className="btn-primary px-3 py-1.5 text-sm">Starten</Link>
            <button onClick={onLoeschen} className="px-3 py-1.5 text-sm border border-bad/40 text-bad rounded-lg hover:bg-bad/10">Löschen</button>
          </div>
        )}
      </div>
      {lehrkraft && (
        <div className="empty:hidden">
          <VorlagenEditor
            title="Wissenswand bearbeiten"
            oeffnen={bearbeiten}
            load={() => api.capuths.exportJson(wand.id) as Promise<WandJson>}
            render={(v, set) => <WandForm value={v} onChange={set} katalog={katalog} upload={file => api.capuths.uploadAsset(wand.id, file)} />}
            save={data => api.capuths.update(wand.id, data)}
            fileName={`wissenswand_${wand.id}.json`}
            onSaved={r => {
              qc.invalidateQueries({ queryKey: ["caputh", wand.id] });
              qc.invalidateQueries({ queryKey: ["capuths"] });
              toast(r.warning ?? "Gespeichert", r.warning ? "error" : "success");
            }}
          />
        </div>
      )}
      {sitzungen && <CaputhSitzungen quizId={wand.id} basis="/aktivitaeten/wissenswand" />}
    </li>
  );
}
