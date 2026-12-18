"use client";
import { useEffect, useState, type ReactNode } from "react";
import Baukasten from "@/components/physik/baukasten/Baukasten";
import { useAuth } from "@/contexts/AuthContext";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { api } from "@/lib/api";
import { FREI, alsEinstellungen, vorgabeAus, type Vorgabe } from "@/lib/physik/klasse";

/**
 * Das Physiklabor: der Baukasten, gemerkt je Konto (ohne Konto ein gemeinsamer Platz).
 *
 * Mit Sitzung gilt die Freigabe der Lehrkraft (Teile, Baupläne, Aufgaben aus
 * `ToolSession.settings`). Die Lehrkraft bekommt statt dessen das Feld »Für die
 * Klasse«, mit dem sie sie festlegt.
 */
export default function Physiklabor({ action, code: codeProp, lehrkraft = false }: {
  action?: ReactNode;
  /** Sitzungscode der Lehrkraft; Lernende holen ihn aus dem Sitzungskontext. */
  code?: string | null;
  lehrkraft?: boolean;
}) {
  const { auth } = useAuth();
  const zugang = useSimZugang();
  const code = codeProp ?? zugang?.code ?? null;
  const schluessel = auth
    ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
    : "geraet";

  const [vorgabe, setVorgabe] = useState<Vorgabe>(FREI);
  useEffect(() => {
    if (!code) { setVorgabe(FREI); return; }
    let aktiv = true;
    api.toolSessions.get(code).then(s => { if (aktiv) setVorgabe(vorgabeAus(s.settings)); })
      .catch(() => { /* ohne Freigabe geht es auch: dann ist alles frei */ });
    return () => { aktiv = false; };
  }, [code]);

  const festlegen = async (v: Vorgabe) => {
    if (!code) return;
    const s = await api.toolSessions.einstellungen(code, alsEinstellungen(v));
    setVorgabe(vorgabeAus(s.settings));
  };

  return (
    <Baukasten action={action} speicherSchluessel={schluessel}
      vorgabe={lehrkraft ? FREI : vorgabe}
      klasse={lehrkraft && code ? { vorgabe, festlegen } : undefined} />
  );
}
