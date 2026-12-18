"use client";
import { useEffect, useState } from "react";
import Physiklabor from "@/components/physik/Physiklabor";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { physikAnsicht } from "@/lib/physik/sitzung";

const ANSICHT = physikAnsicht();

export default function PhysikPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Die Lehrkraft hat ihren Code (derselbe wie hinter »Zum Mitmachen«); an ihm
  // hängt die Freigabe von Teilen und Aufgaben für die Klasse.
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (!lehrkraft) return;
    api.toolSessions.create("physik").then(s => setCode(s.code)).catch(() => setCode(null));
  }, [lehrkraft]);

  return (
    <RequireAccount icon="🔬" title="Physiklabor">
      <Physiklabor action={<ToolSessionBar tool="physik" title="Physiklabor" ansicht={ANSICHT} />} code={code} lehrkraft={lehrkraft} />
    </RequireAccount>
  );
}
