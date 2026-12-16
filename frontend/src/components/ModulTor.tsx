"use client";
/**
 * Auch die direkte Adresse eines ausgeschalteten Moduls führt nirgends hin.
 * Steht als layout.tsx über /simulationen, /aktivitaeten und /tools.
 */
import { usePathname } from "next/navigation";
import { SimAusHinweis } from "@/components/SimAusHinweis";
import { useSimAus } from "@/hooks/useSimAus";
import { modulZuPfad } from "@/module/register";

export default function ModulTor({ children }: { children: React.ReactNode }) {
  const modul = modulZuPfad(usePathname() ?? "");
  const { aus, laedt } = useSimAus();
  // Übersichten filtern selbst; Seiten ohne Manifest sind kein Modul.
  if (!modul) return <>{children}</>;
  if (laedt) return <p className="p-6 text-sm text-muted">Einen Moment …</p>;
  if (aus(modul.slug)) return <SimAusHinweis titel={modul.titel} />;
  return <>{children}</>;
}
