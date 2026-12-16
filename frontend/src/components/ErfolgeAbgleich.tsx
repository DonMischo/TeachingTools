"use client";
/**
 * Schickt neu erreichte Erfolge ins Konto (lib/erfolge/konto.ts), sobald man eine Seite verlässt oder
 * versteckt, auf der welche entstehen. Die Leser aller Werkzeuge werden erst dann geladen, sonst
 * schleppte jede Seite sie mit. /erfolge gleicht selbst ab.
 */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { kontoPerson } from "@/lib/modulSpeicher";
import { personVon } from "@/lib/person";

export const HIER_ENTSTEHEN_ERFOLGE = /^\/(simulationen\/[^/]|play(\/|$)|aktivitaeten\/bestiarium)/;

async function melde(person: string) {
  try {
    const [register, konto] = await Promise.all([import("@/lib/erfolge/register"), import("@/lib/erfolge/konto")]);
    await konto.gleicheAb(person, register.lieseAlle(person));
  } catch { /* nur Komfort: beim nächsten Mal */ }
}

export default function ErfolgeAbgleich() {
  const person = personVon(useAuth().auth);
  const pfad = usePathname() ?? "";
  const vorher = useRef(pfad);

  useEffect(() => {
    const von = vorher.current;
    vorher.current = pfad;
    if (kontoPerson(person) && von !== pfad && HIER_ENTSTEHEN_ERFOLGE.test(von)) void melde(person);
  }, [pfad, person]);

  useEffect(() => {
    if (!kontoPerson(person)) return;
    const verstecken = () => {
      if (document.visibilityState === "hidden" && HIER_ENTSTEHEN_ERFOLGE.test(vorher.current)) void melde(person);
    };
    document.addEventListener("visibilitychange", verstecken);
    return () => document.removeEventListener("visibilitychange", verstecken);
  }, [person]);

  return null;
}
