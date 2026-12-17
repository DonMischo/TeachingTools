"use client";
import { useParams } from "next/navigation";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSeite } from "@/components/karteikarten/SatzSeite";

export default function SatzPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAccount icon="🗂️" title="Karteikarten-Builder">
      <SatzSeite id={Number(id)} />
    </RequireAccount>
  );
}
