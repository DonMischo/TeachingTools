"use client";
import Hacking from "@/components/hacking/Hacking";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { hackingAnsicht } from "@/lib/hacking/sitzung";

const ANSICHT = hackingAnsicht();

export default function HackingPage() {
  return (
    <RequireAccount icon="🕶️" title="Cyberspace – Hacking-Spiele">
      <Hacking action={<ToolSessionBar tool="hacking" title="Cyberspace – Hacking-Spiele" ansicht={ANSICHT} />} />
    </RequireAccount>
  );
}
