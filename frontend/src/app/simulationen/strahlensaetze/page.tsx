"use client";
import Strahlensaetze from "@/components/strahlensaetze/Strahlensaetze";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { strahlensaetzeAnsicht } from "@/lib/strahlensaetze/sitzung";

export default function StrahlensaetzePage() {
  return (
    <RequireAccount icon="📏" title="Strahlensätze">
      <Strahlensaetze action={<ToolSessionBar tool="strahlensaetze" title="Strahlensätze" ansicht={strahlensaetzeAnsicht()} />} />
    </RequireAccount>
  );
}
