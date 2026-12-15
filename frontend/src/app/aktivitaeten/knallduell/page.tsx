"use client";
import KnallDuell from "@/components/knallduell/KnallDuell";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { useAuth } from "@/contexts/AuthContext";
import { knallduellAnsicht } from "@/lib/knallduell/sitzung";

const ANSICHT = knallduellAnsicht();

export default function KnallDuellPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Die Arena läuft im Live-Raum der gewählten Sitzung — dieselbe, deren QR die Leiste zeigt.
  const wahl = useWerkzeugSitzung("knallduell", lehrkraft, { vorwaehlen: true });
  const titel = `Knall-Duell${wahl.sitzung?.scope_label ? ` (${wahl.sitzung.scope_label})` : ""}`;
  return (
    <RequireAccount icon="💥" title="Knall-Duell">
      <KnallDuell lehrkraft={lehrkraft} wahl={lehrkraft ? wahl : undefined}
        action={<ToolSessionBar key={wahl.sitzung?.code ?? "-"} tool="knallduell" title={titel}
          sitzung={wahl.sitzung ?? undefined} wahl={wahl} ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
