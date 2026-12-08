"use client";
import Bestiarium from "@/components/bestiarium/Bestiarium";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { bestiariumAnsicht } from "@/lib/bestiarium/sitzung";

const ANSICHT = bestiariumAnsicht();

export default function BestiariumPage() {
  return (
    <RequireAccount icon="📖" title="Das zerstreute Bestiarium">
      <Bestiarium action={<ToolSessionBar tool="bestiarium" title="Das zerstreute Bestiarium" ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
