"use client";
/**
 * Sitzungen zu einem Satz: der zweite und dritte Schritt des gemeinsamen
 * Ablaufs (Satz wählen → **Sitzung anlegen** → **starten**). »Neue Sitzung«
 * legt je Klasse bzw. Kurs einen eigenen Code an und führt auf die Host-Seite;
 * die Liste zeigt die Sitzungen dieses Satzes mit Öffnen, Schließen, Teilen.
 *
 * Gilt für alle Aktivitäten, die ihre Sitzung in der gemeinsamen Tabelle
 * (ToolSession) führen. Aktivitäten mit eigener Sitzungstabelle (TaskCrawler)
 * bauen dieselbe `SitzungListe` aus ihren eigenen Daten.
 */
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { ToolSessionList } from "@/components/ToolSessionList";
import { useAuth } from "@/contexts/AuthContext";

export function SatzSitzungen({ tool, refId, hostPfad, text }: {
  tool: string;
  refId: number;
  hostPfad: (code: string) => string;
  text?: string;
}) {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  const wahl = useWerkzeugSitzung(tool, lehrkraft, { refId });
  if (!lehrkraft) {
    return <p className="text-sm text-muted">Sitzungen starten Lehrkräfte.</p>;
  }
  return <>
    <ToolSessionList slug={tool} wahl={wahl} hostPfad={hostPfad} titel="Sitzungen zu diesem Satz"
      text={text ?? "Jede Klasse bzw. jeder Kurs bekommt einen eigenen Code und QR. Der Satz gilt so, wie er jetzt gespeichert ist."} />
    {wahl.fehler && <p className="text-sm text-bad" role="alert">{wahl.fehler}</p>}
  </>;
}
