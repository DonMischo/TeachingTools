"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Zettelbombe from "@/components/zettelbombe/Zettelbombe";
import { RequireAccount } from "@/components/RequireAccount";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { api } from "@/lib/api";
import { zettelbombeAnsicht } from "@/lib/zettelbombe/sitzung";

const ANSICHT = zettelbombeAnsicht();

/** Host-Seite einer Zettelbomben-Sitzung: die Arena mit der Vorlage der Sitzung; QR, Gäste, Dashboard in der Leiste. */
export default function HostPage() {
  const { code } = useParams<{ code: string }>();
  const { data: sitzung, isError } = useQuery({ queryKey: ["tool-session", code], queryFn: () => api.toolSessions.get(code) });
  return (
    <RequireAccount icon="💣" title="Zettelbombe">
      {isError || (sitzung && sitzung.tool_slug !== "zettelbombe") ? <p className="p-6 text-bad">Das ist keine Zettelbomben-Sitzung.</p>
        : !sitzung ? <p className="p-6 text-sm text-muted">Lade …</p>
        : <Zettelbombe lehrkraft sitzung={sitzung}
            action={<ToolSessionBar key={sitzung.code} tool="zettelbombe" title={`Zettelbombe${sitzung.scope_label ? ` (${sitzung.scope_label})` : ""}`}
              sitzung={sitzung} ansicht={ANSICHT} />} />}
    </RequireAccount>
  );
}
