"use client";
/** /admin führt gleich in den ersten Bereich, den man öffnen darf (Liste: layout.tsx). */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { adminBereiche } from "@/lib/adminBereiche";

export default function AdminPage() {
  const { auth, ready: angemeldetGeprueft } = useAuth();
  const router = useRouter();
  const { ready, isAdmin, has } = useAdminAccess();
  const ziel = ready ? adminBereiche(isAdmin, has)[0]?.bereiche[0]?.href ?? "/" : null;
  // Abgemeldet wird `ready` des Rechte-Hooks nie wahr.
  const weiter = angemeldetGeprueft && !auth ? "/" : ziel;

  useEffect(() => {
    if (weiter) router.replace(weiter);
  }, [weiter, router]);

  return null;
}
