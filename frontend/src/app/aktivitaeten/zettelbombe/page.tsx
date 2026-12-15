"use client";
import Zettelbombe from "@/components/zettelbombe/Zettelbombe";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { useAuth } from "@/contexts/AuthContext";
import { zettelbombeAnsicht } from "@/lib/zettelbombe/sitzung";

const ANSICHT = zettelbombeAnsicht();

export default function ZettelbombePage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Die Arena läuft im Live-Raum der gewählten Sitzung — dieselbe, deren QR die Leiste zeigt.
  const wahl = useWerkzeugSitzung("zettelbombe", lehrkraft, { vorwaehlen: true });
  const titel = `Zettelbombe${wahl.sitzung?.scope_label ? ` (${wahl.sitzung.scope_label})` : ""}`;
  return (
    <RequireAccount icon="💣" title="Zettelbombe">
      <Zettelbombe lehrkraft={lehrkraft} wahl={lehrkraft ? wahl : undefined}
        action={<ToolSessionBar key={wahl.sitzung?.code ?? "-"} tool="zettelbombe" title={titel}
          sitzung={wahl.sitzung ?? undefined} wahl={wahl} ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
