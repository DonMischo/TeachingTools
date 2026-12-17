"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RequireAccount } from "@/components/RequireAccount";
import { SatzSeite } from "@/components/karteikarten/SatzSeite";

function Neu() {
  return <SatzSeite id={null} entwurf={useSearchParams().get("entwurf") === "1"} />;
}

export default function NeuerSatzPage() {
  return (
    <RequireAccount icon="🗂️" title="Karteikarten-Builder">
      <Suspense fallback={null}><Neu /></Suspense>
    </RequireAccount>
  );
}
