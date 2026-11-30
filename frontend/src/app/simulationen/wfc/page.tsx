"use client";
import Wellenkollaps from "@/components/wfc/Wellenkollaps";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { wfcAnsicht } from "@/lib/wfc/sitzung";

const ansicht = wfcAnsicht();

export default function WfcPage() {
  return (
    <RequireAccount icon="🧩" title="Wellenfunktionskollaps">
      <Wellenkollaps action={<ToolSessionBar tool="wfc" title="Wellenfunktionskollaps" ansicht={ansicht} />} />
    </RequireAccount>
  );
}
