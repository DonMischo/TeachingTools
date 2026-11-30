"use client";
import Rechenzeichen from "@/components/rechenzeichen/Rechenzeichen";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { rechenzeichenAnsicht } from "@/lib/rechenzeichen/sitzung";

export default function RechenzeichenPage() {
  return (
    <RequireAccount icon="➗" title="Rechenzeichen">
      <Rechenzeichen action={<ToolSessionBar tool="rechenzeichen" title="Rechenzeichen" ansicht={rechenzeichenAnsicht()} />} />
    </RequireAccount>
  );
}
