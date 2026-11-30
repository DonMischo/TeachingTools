"use client";
import Koerper from "@/components/koerper/Koerper";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { koerperAnsicht } from "@/lib/koerper/sitzung";

export default function KoerperPage() {
  return (
    <RequireAccount icon="🧊" title="Körper">
      <Koerper action={<ToolSessionBar tool="koerper" title="Körper" ansicht={koerperAnsicht()} />} />
    </RequireAccount>
  );
}
