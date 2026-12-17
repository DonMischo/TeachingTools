"use client";
import Minenquiz from "@/components/minenquiz/Minenquiz";
import Bibliothek from "@/components/minenquiz/Bibliothek";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useAuth } from "@/contexts/AuthContext";
import { minenquizAnsicht } from "@/lib/minenquiz/sitzung";

const ANSICHT = minenquizAnsicht();

/**
 * Lehrkräfte: Bibliothek der Fragensätze (Satz → Sitzung → Host-Seite).
 * Lernende: das Spiel, in der Sitzung ihrer Klasse oder mit Beispielfragen.
 */
export default function MinenquizPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  return (
    <RequireAccount icon="💣" title="Minen-Quiz">
      {lehrkraft
        ? <Bibliothek />
        : <Minenquiz action={<ToolSessionBar tool="minenquiz" title="Minen-Quiz" ansicht={ANSICHT} />} />}
    </RequireAccount>
  );
}
