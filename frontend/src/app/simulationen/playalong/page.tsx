"use client";
import PlayAlong from "@/components/playalong/PlayAlong";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { useWerkzeugSitzung } from "@/components/SitzungWahl";
import { useAuth } from "@/contexts/AuthContext";
import { playalongAnsicht } from "@/lib/playalong/sitzung";

const ANSICHT = playalongAnsicht();

export default function PlayAlongPage() {
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  // Die Bühne spielt im Live-Raum der gewählten Sitzung — dieselbe, deren QR die Leiste zeigt.
  const wahl = useWerkzeugSitzung("playalong", lehrkraft, { vorwaehlen: true });
  const titel = `Play-Along${wahl.sitzung?.scope_label ? ` (${wahl.sitzung.scope_label})` : ""}`;
  return (
    <RequireAccount icon="🥁" title="Play-Along">
      <PlayAlong lehrkraft={lehrkraft} wahl={lehrkraft ? wahl : undefined}
        action={<ToolSessionBar key={wahl.sitzung?.code ?? "-"} tool="playalong" title={titel}
          sitzung={wahl.sitzung ?? undefined} wahl={wahl} ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
