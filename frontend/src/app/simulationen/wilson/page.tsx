"use client";
import WilsonZyklus from "@/components/wilson/WilsonZyklus";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { wilsonAnsicht } from "@/lib/wilson/sitzung";

export default function WilsonPage() {
  return (
    <RequireAccount icon="🌋" title="Wilson-Zyklus">
      <WilsonZyklus action={<ToolSessionBar tool="wilson" title="Wilson-Zyklus" ansicht={wilsonAnsicht()} />} />
    </RequireAccount>
  );
}
