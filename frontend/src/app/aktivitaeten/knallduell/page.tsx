"use client";
import Bibliothek from "@/components/knallduell/Bibliothek";
import KnallDuell from "@/components/knallduell/KnallDuell";
import { RequireAccount } from "@/components/RequireAccount";
import { useAuth } from "@/contexts/AuthContext";

export default function KnallDuellPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Lehrkräfte: Bibliothek (Satz wählen → Sitzung → Host-Seite). Lernende bekommen den Hinweis, wie man hineinkommt.
  return (
    <RequireAccount icon="💥" title="Knall-Duell">
      {lehrkraft ? <Bibliothek /> : <KnallDuell />}
    </RequireAccount>
  );
}
