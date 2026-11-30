"use client";
import Farbmodelle from "@/components/farbmodelle/Farbmodelle";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { farbmodelleAnsicht } from "@/lib/farbmodelle/sitzung";

const ansicht = farbmodelleAnsicht();

export default function FarbmodellePage() {
  return (
    <RequireAccount icon="🎨" title="Farbmodelle">
      <Farbmodelle action={<ToolSessionBar tool="farbmodelle" title="Farbmodelle" ansicht={ansicht} />} />
    </RequireAccount>
  );
}
