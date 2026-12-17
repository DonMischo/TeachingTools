"use client";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSeite } from "@/components/minenquiz/SatzSeite";

export default function NeuPage() {
  return <RequireAccount icon="💣" title="Minen-Quiz"><SatzSeite id={null} /></RequireAccount>;
}
