"use client";
import Karteikarten from "@/components/karteikarten/Karteikarten";
import { RequireAccount } from "@/components/RequireAccount";

export default function KarteikartenPage() {
  return (
    <RequireAccount icon="🗂️" title="Karteikarten-Builder">
      <Karteikarten />
    </RequireAccount>
  );
}
