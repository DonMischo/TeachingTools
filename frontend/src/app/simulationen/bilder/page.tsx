"use client";
import DigitaleBilder from "@/components/bilder/DigitaleBilder";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { bilderAnsicht } from "@/lib/bilder/sitzung";

const ansicht = bilderAnsicht();

export default function DigitaleBilderPage() {
  return (
    <RequireAccount icon="🖼️" title="Digitale Bilder">
      <DigitaleBilder action={<ToolSessionBar tool="bildformate" title="Digitale Bilder" ansicht={ansicht} />} />
    </RequireAccount>
  );
}
