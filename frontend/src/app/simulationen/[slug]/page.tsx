"use client";
/**
 * Die Seite für alle Simulationen, die nur Rahmen sind: Anmeldung, Komponente,
 * Sitzungsleiste. Gefunden wird das Modul über seinen `pfad` im Manifest.
 * Wer mehr braucht (eigene Props), legt `simulationen/<name>/page.tsx` an —
 * eine feste Route geht dieser vor.
 */
import { Suspense, lazy } from "react";
import { notFound, useParams } from "next/navigation";
import { RequireAccount } from "@/components/RequireAccount";
import { ToolSessionBar } from "@/components/ToolSessionBar";
import { modulZuPfad, MODULE } from "@/module/register";
import { ANSICHT_LADEN, LADEN } from "@/module/index.gen";
import { mitSpeicher } from "@/module/komponenten";

/** Komponente und Dashboard-Ansicht zusammen laden, erst beim Öffnen. */
const SEITEN = Object.fromEntries(MODULE.filter(m => LADEN[m.slug]).map(m => [m.slug, lazy(async () => {
  const [{ default: Komponente }, ansicht] = await Promise.all([mitSpeicher(m.slug, LADEN[m.slug])(), ANSICHT_LADEN[m.slug]?.()]);
  const Seite = () => <Komponente action={<ToolSessionBar tool={m.slug} title={m.titel} ansicht={ansicht} />} />;
  return { default: Seite };
})]));

export default function SimSeite() {
  const { slug } = useParams<{ slug: string }>();
  const modul = modulZuPfad(`/simulationen/${slug}`);
  const Inhalt = modul && SEITEN[modul.slug];
  if (!modul || !Inhalt) notFound();
  return (
    <RequireAccount icon={modul.icon} title={modul.titel}>
      <Suspense fallback={<p className="p-6 text-sm text-muted">Lade {modul.titel} …</p>}>
        <Inhalt />
      </Suspense>
    </RequireAccount>
  );
}
