"use client";
import { useState } from "react";
import Minenquiz from "@/components/minenquiz/Minenquiz";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useAuth } from "@/contexts/AuthContext";
import type { ToolSessionOut } from "@/lib/api";
import { minenquizAnsicht } from "@/lib/minenquiz/sitzung";

const ANSICHT = minenquizAnsicht();

export default function MinenquizPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Klassenwahl wie bei jedem Werkzeug in der Leiste; ihre Sitzung bekommt den Fragensatz
  const [sitzung, setSitzung] = useState<ToolSessionOut | null>(null);
  return (
    <RequireAccount icon="💣" title="Minen-Quiz">
      <Minenquiz lehrkraft={lehrkraft} sitzung={sitzung} onSitzung={setSitzung}
        action={<ToolSessionBar tool="minenquiz" title="Minen-Quiz" ansicht={ANSICHT} onSitzung={setSitzung} />} />
    </RequireAccount>
  );
}
