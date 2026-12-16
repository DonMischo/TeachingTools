"use client";
/**
 * Rahmen aller Admin-Seiten: links die Bereiche nach Themen, rechts der
 * gewählte Bereich. Auf schmalen Geräten wird aus der Liste ein Auswahlfeld.
 * Wer eine Seite öffnen darf, prüft weiterhin jede Seite selbst.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { adminBereiche } from "@/lib/adminBereiche";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { ready, isAdmin, has } = useAdminAccess();
  const pathname = usePathname();
  const router = useRouter();
  const gruppen = ready ? adminBereiche(isAdmin, has) : [];

  // Ohne einen einzigen Bereich (etwa eine Klassenleitung ohne Rechte) keine Liste.
  // Das Grundgerüst bleibt gleich, damit die Seite beim Eintreffen der Rechte
  // nicht neu aufgebaut wird.
  const mitListe = gruppen.length > 0;

  return (
    <div className="w-full max-w-seite mx-auto flex flex-col md:flex-row md:items-start">
      {mitListe && (
        <label className="md:hidden flex flex-col px-6 pt-4">
          <span className="label">Admin-Bereich</span>
          <select className="input" value={pathname} onChange={e => router.push(e.target.value)}>
            {gruppen.map(g => (
              <optgroup key={g.titel} label={g.titel}>
                {g.bereiche.map(b => <option key={b.href} value={b.href}>{b.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      {mitListe && (
        <nav aria-label="Admin-Bereiche" className="hidden md:flex w-56 shrink-0 flex-col gap-4 py-6 pl-4">
          <p className="px-3 text-lg font-black tracking-tight">⚙️ Admin</p>
          {gruppen.map(g => (
            <div key={g.titel} className="flex flex-col gap-0.5">
              <p className="px-3 pb-1 text-xs font-semibold text-muted uppercase tracking-widest">{g.titel}</p>
              {g.bereiche.map(b => {
                const aktiv = pathname === b.href;
                return (
                  <Link key={b.href} href={b.href} aria-current={aktiv ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                      aktiv ? "bg-accent text-accent-fg" : "text-muted hover:text-fg hover:bg-surface-hover"}`}>
                    <span aria-hidden className="w-5 text-center">{b.icon}</span>{b.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      )}

      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
