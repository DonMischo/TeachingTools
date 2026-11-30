"use client";
import Vierecke from "@/components/simulationen/Vierecke";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { viereckeAnsicht } from "@/lib/vierecke/sitzung";

export default function ViereckePage() {
  return (
    <RequireAccount icon="📐" title="Vierecke">
      <Vierecke action={<ToolSessionBar tool="vierecke" title="Vierecke" ansicht={viereckeAnsicht()} />} />
    </RequireAccount>
  );
}
