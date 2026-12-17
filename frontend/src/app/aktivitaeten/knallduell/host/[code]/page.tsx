"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import KnallDuell from "@/components/knallduell/KnallDuell";
import { RequireAccount } from "@/components/RequireAccount";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { api } from "@/lib/api";
import { knallduellAnsicht } from "@/lib/knallduell/sitzung";

const ANSICHT = knallduellAnsicht();

/** Host-Seite einer Knall-Duell-Sitzung: Arena mit dem Satz der Sitzung; QR, Gäste, Dashboard in der Leiste. */
export default function HostPage() {
  const { code } = useParams<{ code: string }>();
  const { data: sitzung, isError } = useQuery({ queryKey: ["tool-session", code], queryFn: () => api.toolSessions.get(code) });
  return (
    <RequireAccount icon="💥" title="Knall-Duell">
      {isError || (sitzung && sitzung.tool_slug !== "knallduell") ? <p className="p-6 text-bad">Das ist keine Knall-Duell-Sitzung.</p>
        : !sitzung ? <p className="p-6 text-sm text-muted">Lade …</p>
        : <KnallDuell lehrkraft sitzung={sitzung}
            action={<ToolSessionBar key={sitzung.code} tool="knallduell" title={`Knall-Duell${sitzung.scope_label ? ` (${sitzung.scope_label})` : ""}`}
              sitzung={sitzung} ansicht={ANSICHT} />} />}
    </RequireAccount>
  );
}
