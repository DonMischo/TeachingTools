"use client";
/**
 * Sperrt eine Werkzeugseite auch dann, wenn man ihre Adresse direkt eingibt:
 * ohne das blendet die Verfügbarkeit nur die Karten auf den Übersichten aus.
 * Admins und Abgemeldete (dafür gibt es RequireAccount) bleiben außen vor.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";
import { slugZumPfad } from "@/lib/unterricht/pfade";
import { pruefeSeite } from "@/lib/unterricht/tor";

export function Warten() {
  return <div className="flex-1 flex items-center justify-center p-6 text-sm text-muted">Einen Moment …</div>;
}

export function SeitenTor({ children }: { children: React.ReactNode }) {
  const pfad = usePathname();
  const { auth, ready } = useAuth();
  const { map, fehler, laedtNeu } = useAvailability();

  if (!slugZumPfad(pfad)) return <>{children}</>;
  if (ready && (!auth || auth.role === "admin")) return <>{children}</>;
  // Scheitert die Abfrage, hält die Seite niemanden auf; der Server prüft selbst.
  if (ready && fehler && !map) return <>{children}</>;
  if (!ready || !map) return <Warten />;

  if (pruefeSeite(pfad, map) === "ok") return <>{children}</>;
  // Gerade dazugenommene Werkzeuge: erst die neue Antwort abwarten.
  if (laedtNeu) return <Warten />;
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="card px-6 py-8 max-w-md text-center">
        <div className="text-4xl mb-2">🔒</div>
        <h1 className="text-xl font-black">Nicht freigeschaltet</h1>
        <p className="text-sm text-muted mt-2">Dieses Werkzeug ist für dich nicht freigeschaltet.</p>
        <Link href="/" className="btn-primary inline-block mt-4 text-sm">Zur Startseite</Link>
      </div>
    </div>
  );
}
