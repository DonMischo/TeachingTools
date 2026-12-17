"use client";
/**
 * Ein Kartensatz der Bibliothek: bearbeiten, speichern, teilen und Sitzungen starten.
 * `id` null = neuer Satz, noch nicht gespeichert. Ablauf wie beim TaskCrawler:
 * Satz wählen (Bibliothek) → Sitzung anlegen → Host-Seite.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { SatzSitzungen } from "@/components/aktivitaet/SatzSitzungen";
import Karteikarten from "@/components/karteikarten/Karteikarten";
import { ausText, bereinigt, neueKarte, zumExport, type Kartensatz } from "@/lib/karteikarten/satz";

export const ENTWURF_SCHLUESSEL = "tt-karteikarten-satz";
export const hostPfad = (code: string) => `/aktivitaeten/karteikarten/host/${code}`;
const BIBLIOTHEK = "/aktivitaeten/karteikarten";

const leererSatz = (): Kartensatz => ({ titel: "", fach: "", karten: [neueKarte([], "")] });

/** Der lokale Entwurf aus der Zeit vor der Bibliothek, falls es einen gibt. */
export function lokalerEntwurf(): Kartensatz | null {
  try {
    const roh = localStorage.getItem(ENTWURF_SCHLUESSEL);
    return roh ? ausText(roh).satz : null;
  } catch { return null; }
}

const vergleich = (s: Kartensatz | null) => (s ? JSON.stringify(zumExport(s)) : "ungültig");

export function SatzSeite({ id, entwurf = false }: { id: number | null; entwurf?: boolean }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: gespeichert, isError } = useQuery({
    queryKey: ["karteikarten-satz", id], queryFn: () => api.karteikarten.lies(id!), enabled: id != null,
  });
  const start = useMemo<Kartensatz | null>(() => {
    if (id == null) return (entwurf ? lokalerEntwurf() : null) ?? leererSatz();
    return gespeichert ? { titel: gespeichert.titel, fach: gespeichert.fach, karten: gespeichert.inhalt.karten } : null;
  }, [id, entwurf, gespeichert]);

  const [aktuell, setAktuell] = useState<Kartensatz | null>(null);
  const [geteilt, setGeteilt] = useState<boolean | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  if (id != null && isError) return <p className="p-6 text-bad">Der Satz ist nicht zu finden.</p>;
  if (!start) return <p className="p-6 text-sm text-muted">Lade …</p>;

  const eigen = id == null || gespeichert?.eigen === true;
  const teilen = geteilt ?? gespeichert?.geteilt ?? false;
  const stand = aktuell ?? start;
  const geaendert = id == null
    || vergleich(bereinigt(stand)) !== vergleich(bereinigt(start))
    || teilen !== (gespeichert?.geteilt ?? false);

  async function speichern(alsKopie: boolean) {
    const sauber = bereinigt(stand);
    if (!sauber) { toast("Erst die markierten Angaben ergänzen (Titel, Thema, mindestens ein Fakt je Karte).", "error"); return; }
    const body = { titel: sauber.titel, fach: sauber.fach, inhalt: { karten: sauber.karten }, geteilt: alsKopie ? false : teilen };
    setLaeuft(true);
    try {
      if (id == null || alsKopie) {
        const neu = await api.karteikarten.anlegen(alsKopie ? { ...body, titel: `${body.titel} (Kopie)` } : body);
        qc.invalidateQueries({ queryKey: ["karteikarten"] });
        toast(alsKopie ? "Kopie in deiner Bibliothek" : "Gespeichert", "success");
        router.replace(`${BIBLIOTHEK}/${neu.id}`);
      } else {
        const neu = await api.karteikarten.aendern(id, body);
        qc.setQueryData(["karteikarten-satz", id], neu);
        qc.invalidateQueries({ queryKey: ["karteikarten"] });
        setAktuell(null); setGeteilt(null);
        toast("Gespeichert", "success");
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Speichern ging nicht", "error");
    } finally { setLaeuft(false); }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-seite mx-auto w-full px-4 pt-4">
        <Link href={BIBLIOTHEK} className="text-sm text-muted hover:text-fg">← Bibliothek</Link>
      </div>
      <Karteikarten key={`${id ?? "neu"}-${gespeichert?.id ?? ""}`} start={start} onAendern={setAktuell}
        knoepfe={<>
          {eigen
            ? <button className="btn-primary" disabled={laeuft || !geaendert} onClick={() => speichern(false)}>
                {laeuft ? "Speichert …" : "💾 Speichern"}
              </button>
            : <button className="btn-primary" disabled={laeuft} onClick={() => speichern(true)}
                title="Der Satz gehört einer Kollegin; mit der Kopie änderst du deine eigene Fassung">📋 Kopie in meine Bibliothek</button>}
          {eigen && (
            <label className="flex items-center gap-1.5 text-sm" title="Alle Lehrkräfte sehen und kopieren den Satz; ändern darfst nur du">
              <input type="checkbox" checked={teilen} onChange={e => setGeteilt(e.target.checked)} /> 👥 Mit allen Lehrkräften teilen
            </label>
          )}
        </>} />
      <div className="max-w-seite mx-auto w-full px-4 pb-6 flex flex-col gap-2">
        {id == null ? (
          <p className="text-sm text-muted">Speichere den Satz, dann kannst du eine Sitzung für die Klasse starten.</p>
        ) : <>
          {geaendert && <p className="text-sm text-bad font-bold">Ungespeicherte Änderungen: Die Klasse sieht den zuletzt gespeicherten Stand.</p>}
          <SatzSitzungen tool="karteikarten" refId={id} hostPfad={hostPfad} />
        </>}
      </div>
    </div>
  );
}
