"use client";
import Spielalgorithmen from "@/components/spielalgo/Spielalgorithmen";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { RequireAccount } from "@/components/RequireAccount";
import { spielalgoAnsicht } from "@/lib/spielalgo/sitzung";

const ansicht = spielalgoAnsicht();

export default function SpielalgoPage() {
  return (
    <RequireAccount icon="🎲" title="Spielalgorithmen">
      <Spielalgorithmen action={<ToolSessionBar tool="spielalgo" title="Spielalgorithmen" ansicht={ansicht} />} />
    </RequireAccount>
  );
}
