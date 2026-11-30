"use client";
import Baumleben from "@/components/baum/Baumleben";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { baumAnsicht } from "@/lib/baum/sitzung";

const ANSICHT = baumAnsicht();

export default function BaumPage() {
  return (
    <RequireAccount icon="🌳" title="Baumleben">
      <Baumleben action={<ToolSessionBar tool="baum" title="Baumleben" ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
