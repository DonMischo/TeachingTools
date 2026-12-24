"use client";
/** Eigene Seite der Sim »Anatomie«: wie `[slug]`, dazu die Einstellungen der Sitzung in der Leiste. */
import { Suspense, lazy } from "react";
import { RequireAccount } from "@/components/RequireAccount";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { ANSICHT_LADEN, LADEN } from "@/module/index.gen";
import { mitSpeicher } from "@/module/komponenten";
import { MODUL } from "@/module/register";

const { icon, titel } = MODUL.anatomie;

/** Sim, Dashboard-Ansicht und Einstellungen erst beim Öffnen laden. */
const Inhalt = lazy(async () => {
  const [{ default: Sim }, ansicht, { default: Optionen }] = await Promise.all([
    mitSpeicher("anatomie", LADEN.anatomie)(), ANSICHT_LADEN.anatomie(), import("@/components/anatomie/SitzungOptionen"),
  ]);
  const Seite = () => (
    <Sim action={<ToolSessionBar tool="anatomie" title={titel} ansicht={ansicht} optionen={s => <Optionen key={s.code} session={s} />} />} />
  );
  return { default: Seite };
});

export default function AnatomiePage() {
  return (
    <RequireAccount icon={icon} title={titel}>
      <Suspense fallback={<p className="p-6 text-sm text-muted">Lade {titel} …</p>}>
        <Inhalt />
      </Suspense>
    </RequireAccount>
  );
}
