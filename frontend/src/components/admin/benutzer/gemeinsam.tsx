"use client";
/**
 * Gemeinsame Teile der Benutzerverwaltung (app/admin/users): Fehlertext aus
 * der API, Hinweis-Blase und die Liste frisch ausgegebener Zugangsdaten.
 */
import { useState } from "react";
import { useToast } from "@/contexts/ToastContext";
import { dateiname, herunterladen, zugangsCsv, type Zugang } from "@/lib/benutzer/zugaenge";
import { KaertchenDruck } from "./KaertchenDruck";

export type UserType = "student" | "teacher" | "admin";

export const TYPE_LABEL: Record<UserType, string> = {
  student: "Schüler:in",
  teacher: "Lehrkraft",
  admin: "Admin",
};

/** apiFetch wirft Error(<Antworttext>); FastAPI antwortet mit {"detail": "…"}. */
export function apiErr(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e ?? "");
  try {
    const detail = JSON.parse(msg)?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  } catch { /* kein JSON */ }
  return msg || "Fehler";
}

export function Hint({ text }: { text: string }) {
  return (
    <span className="relative group inline-flex">
      <span className="w-4 h-4 rounded-full border border-line text-muted text-[10px] flex items-center justify-center cursor-default select-none hover:border-accent hover:text-accent transition-colors">?</span>
      <span className="absolute left-5 top-0 z-50 hidden group-hover:block w-72 bg-surface border border-line rounded-xl p-3 text-xs text-muted shadow-lg leading-relaxed font-normal">
        {text}
      </span>
    </span>
  );
}

/** Abschnitt in einer Schublade: Überschrift, optional Hinweis, Inhalt. */
export function Abschnitt({ titel, hinweis, children }: { titel: string; hinweis?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-sm">{titel}</h2>
        {hinweis && <Hint text={hinweis} />}
      </div>
      {children}
    </section>
  );
}

/**
 * Frisch ausgegebene Zugangsdaten: Tabelle plus »Liste herunterladen« (CSV)
 * und »Kärtchen drucken« (Schülerkarten mit Feldwahl). Passwörter stehen nur hier im Klartext.
 */
export function ZugangsListe({ zeilen, titel = "Zugangsdaten", datei = "zugaenge", maxHoehe = "max-h-[40vh]" }: {
  zeilen: Zugang[];
  titel?: string;
  datei?: string;
  maxHoehe?: string;
}) {
  const { toast } = useToast();
  const [kopiert, setKopiert] = useState(false);
  const [drucken, setDrucken] = useState(false);
  const mitTyp = zeilen.some(z => z.typ);
  const mitName = zeilen.some(z => z.name && z.name !== z.username);
  const mitKlasse = zeilen.some(z => z.klasse);

  async function kopieren() {
    const text = zeilen.map(z => `${z.username}\t${z.password ?? ""}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setKopiert(true);
      setTimeout(() => setKopiert(false), 1500);
    } catch {
      toast("Kopieren nicht möglich", "error");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <button type="button" onClick={() => herunterladen(dateiname(datei), zugangsCsv(zeilen))}
          className="btn-primary text-sm py-1.5 px-3">⬇ Liste herunterladen (CSV)</button>
        <button type="button" onClick={() => setDrucken(d => !d)} aria-expanded={drucken}
          className={`${drucken ? "btn-primary" : "btn-secondary"} text-sm py-1.5 px-3`}>🖨 Kärtchen drucken</button>
        <button type="button" onClick={kopieren} className="btn-secondary text-sm py-1.5 px-3">
          {kopiert ? "✓ Kopiert" : "⧉ Kopieren"}
        </button>
      </div>
      {drucken && <KaertchenDruck zeilen={zeilen} titel={titel} onClose={() => setDrucken(false)} />}
      <div className={`overflow-auto rounded-lg border border-line ${maxHoehe}`}>
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 bg-surface z-10">
            <tr className="border-b border-line text-xs text-muted text-left">
              {mitTyp && <th className="py-2 px-3 font-medium">Typ</th>}
              {mitName && <th className="py-2 px-3 font-medium">Name</th>}
              {mitKlasse && <th className="py-2 px-3 font-medium">Klasse</th>}
              <th className="py-2 px-3 font-medium">Benutzername</th>
              <th className="py-2 px-3 font-medium">Passwort</th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z, i) => (
              <tr key={`${z.username}-${i}`} className="border-b border-line/50 last:border-b-0">
                {mitTyp && <td className="py-1.5 px-3 text-muted text-xs">{z.typ}</td>}
                {mitName && <td className="py-1.5 px-3">{z.name}</td>}
                {mitKlasse && <td className="py-1.5 px-3 font-mono text-xs">{z.klasse}</td>}
                <td className="py-1.5 px-3 font-mono">{z.username}</td>
                <td className="py-1.5 px-3 font-mono">{z.password ?? <span className="text-muted text-xs">eigenes Passwort</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
