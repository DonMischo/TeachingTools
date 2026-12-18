"use client";
import type { ReactNode } from "react";
import Baukasten from "@/components/physik/baukasten/Baukasten";
import { useAuth } from "@/contexts/AuthContext";

/** Das Physiklabor: der Baukasten, gemerkt je Konto (ohne Konto ein gemeinsamer Platz). */
export default function Physiklabor({ action }: { action?: ReactNode }) {
  const { auth } = useAuth();
  const schluessel = auth
    ? `konto-${auth.user_type}-${auth.student?.id ?? auth.teacher?.id ?? 0}`
    : "geraet";
  return <Baukasten action={action} speicherSchluessel={schluessel} />;
}
