"use client";
import Bibliothek from "@/components/zettelbombe/Bibliothek";
import Zettelbombe from "@/components/zettelbombe/Zettelbombe";
import { RequireAccount } from "@/components/RequireAccount";
import { useAuth } from "@/contexts/AuthContext";

export default function ZettelbombePage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Lehrkräfte: Bibliothek (Vorlage → Sitzung → Host-Seite). Lernende bekommen den Hinweis, wie man hineinkommt.
  return (
    <RequireAccount icon="💣" title="Zettelbombe">
      {lehrkraft ? <Bibliothek /> : <Zettelbombe />}
    </RequireAccount>
  );
}
