"use client";
import { RequireAccount } from "@/components/RequireAccount";
import Vokabeln from "@/components/vokabeln/Vokabeln";
import { useAuth } from "@/contexts/AuthContext";

export default function VokabelnPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  return (
    <RequireAccount icon="🔤" title="Vokabeltrainer">
      <Vokabeln lehrkraft={lehrkraft} />
    </RequireAccount>
  );
}
