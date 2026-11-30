"use client";
import Bildformate from "@/components/simulationen/Bildformate";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { bildformateAnsicht } from "@/lib/bildformate/sitzung";

const ansicht = bildformateAnsicht();

export default function BildformatePage() {
  return (
    <RequireAccount icon="🖼️" title="Bildformate">
      <Bildformate action={<ToolSessionBar tool="bildformate" title="Bildformate" ansicht={ansicht} />} />
    </RequireAccount>
  );
}
