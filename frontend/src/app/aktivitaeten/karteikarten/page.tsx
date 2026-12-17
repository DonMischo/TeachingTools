"use client";
import Bibliothek from "@/components/karteikarten/Bibliothek";
import Karteikarten from "@/components/karteikarten/Karteikarten";
import { RequireAccount } from "@/components/RequireAccount";
import { useAuth } from "@/contexts/AuthContext";

export default function KarteikartenPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Lehrkräfte: Bibliothek (Satz wählen → Sitzung → Start). Lernende: Entwurf im eigenen Browser.
  return (
    <RequireAccount icon="🗂️" title="Karteikarten-Builder">
      {lehrkraft ? <Bibliothek /> : <Karteikarten />}
    </RequireAccount>
  );
}
