"use client";
import Trigonometrie from "@/components/trigonometrie/Trigonometrie";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { trigonometrieAnsicht } from "@/lib/trigonometrie/sitzung";

export default function TrigonometriePage() {
  return (
    <RequireAccount icon="🔺" title="Trigonometrie">
      <Trigonometrie action={<ToolSessionBar tool="trigonometrie" title="Trigonometrie" ansicht={trigonometrieAnsicht()} />} />
    </RequireAccount>
  );
}
