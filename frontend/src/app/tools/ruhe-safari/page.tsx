"use client";
import RuheSafari from "@/components/ruhesafari/RuheSafari";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { useAuth } from "@/contexts/AuthContext";

export default function RuheSafariPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Die Klasse ist freiwillig: eigene Wahl, damit die Leiste nicht beim Öffnen fragt.
  const wahl = useWerkzeugSitzung("ruhe-safari", lehrkraft);
  const id = auth?.teacher?.id ?? auth?.student?.id ?? 0;
  return (
    <RequireAccount icon="🦒" title="Ruhe-Safari">
      <RuheSafari
        konto={`${auth?.user_type ?? "gast"}-${id}`}
        wahl={lehrkraft ? wahl : undefined}
        teacherId={auth?.teacher?.id}
        leiste={anzeige => (
          <ToolSessionBar key={wahl.sitzung?.code ?? "-"} tool="ruhe-safari" title="Ruhe-Safari" anonym
            sitzung={wahl.sitzung ?? undefined} wahl={wahl} anzeige={anzeige} />
        )}
      />
    </RequireAccount>
  );
}
