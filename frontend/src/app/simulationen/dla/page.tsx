"use client";
import Wachstum from "@/components/dla/Wachstum";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { dlaAnsicht } from "@/lib/dla/sitzung";

const ANSICHT = dlaAnsicht();

export default function DlaPage() {
  return (
    <RequireAccount icon="🪸" title="Fraktales Wachstum">
      <Wachstum action={<ToolSessionBar tool="dla" title="Fraktales Wachstum" ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
