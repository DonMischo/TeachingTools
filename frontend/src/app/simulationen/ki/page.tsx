"use client";
import KiWerkstatt from "@/components/ki/KiWerkstatt";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { kiAnsicht } from "@/lib/ki/sitzung";

const ansicht = kiAnsicht();

export default function KiPage() {
  return (
    <RequireAccount icon="🤖" title="KI-Werkstatt">
      <KiWerkstatt action={<ToolSessionBar tool="ki" title="KI-Werkstatt" ansicht={ansicht} />} />
    </RequireAccount>
  );
}
