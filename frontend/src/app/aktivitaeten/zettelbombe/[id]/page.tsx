"use client";
import { useParams } from "next/navigation";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSeite } from "@/components/zettelbombe/SatzSeite";

export default function SatzPage() {
  const { id } = useParams<{ id: string }>();
  return <RequireAccount icon="💣" title="Zettelbombe"><SatzSeite id={Number(id)} /></RequireAccount>;
}
