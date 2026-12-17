"use client";
import { useParams } from "next/navigation";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSeite } from "@/components/minenquiz/SatzSeite";

export default function SatzPage() {
  const { id } = useParams<{ id: string }>();
  return <RequireAccount icon="💣" title="Minen-Quiz"><SatzSeite id={Number(id)} /></RequireAccount>;
}
