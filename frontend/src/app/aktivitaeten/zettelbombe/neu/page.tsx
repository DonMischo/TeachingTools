"use client";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSeite } from "@/components/zettelbombe/SatzSeite";

export default function NeuPage() {
  return <RequireAccount icon="💣" title="Zettelbombe"><SatzSeite id={null} /></RequireAccount>;
}
