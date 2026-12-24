"use client";
/** Blatt »Finde es!« bei den Organen: erst das Organsystem wählen, dann Teile antippen. */
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { SchichtenFinden } from "../SchichtenFinden";

export default function OrganeFinden() {
  return <SchichtenFinden sammlung={ORGAN_SAMMLUNG} titel="Organe" laden="Die Organe werden geladen …" />;
}
