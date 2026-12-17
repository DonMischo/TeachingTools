"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Minenquiz from "@/components/minenquiz/Minenquiz";
import { RequireAccount } from "@/components/RequireAccount";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { api, type ToolSessionOut } from "@/lib/api";
import { minenquizAnsicht } from "@/lib/minenquiz/sitzung";

const ANSICHT = minenquizAnsicht();

/** Host-Seite einer Minen-Quiz-Sitzung: Optionen, Ausprobieren, QR/Gäste und Dashboard in der Leiste. */
function Host() {
  const { code } = useParams<{ code: string }>();
  const qc = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ["tool-session", code], queryFn: () => api.toolSessions.get(code) });
  const [neu, setNeu] = useState<ToolSessionOut | null>(null);
  const sitzung = neu ?? data;
  if (isError || (sitzung && sitzung.tool_slug !== "minenquiz")) return <p className="p-6 text-bad">Das ist keine Minen-Quiz-Sitzung.</p>;
  if (!sitzung) return <p className="p-6 text-sm text-muted">Lade …</p>;
  return (
    <>
      {sitzung.ref_id != null && (
        <div className="max-w-seite mx-auto w-full px-4 pt-4 sm:px-6">
          <Link href={`/simulationen/minenquiz/${sitzung.ref_id}`} className="text-sm text-muted hover:text-fg">← Zum Fragensatz</Link>
        </div>
      )}
      <Minenquiz lehrkraft sitzung={sitzung}
        onSitzung={s => { setNeu(s); qc.setQueryData(["tool-session", code], s); }}
        action={<ToolSessionBar key={sitzung.code} tool="minenquiz" title={`Minen-Quiz${sitzung.scope_label ? ` (${sitzung.scope_label})` : ""}`}
          sitzung={sitzung} ansicht={ANSICHT} />} />
    </>
  );
}

export default function HostPage() {
  return <RequireAccount icon="💣" title="Minen-Quiz"><Host /></RequireAccount>;
}
