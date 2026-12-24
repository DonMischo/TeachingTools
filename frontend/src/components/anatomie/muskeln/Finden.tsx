"use client";
/** Blatt »Finde es!« bei den Muskeln: erst die Region wählen, dann Muskeln antippen. */
import { MUSKEL_SAMMLUNG } from "@/lib/anatomie/muskeln/ansichten";
import { SchichtenFinden } from "../SchichtenFinden";

export default function MuskelnFinden() {
  return <SchichtenFinden sammlung={MUSKEL_SAMMLUNG} titel="Muskeln" laden="Die Muskeln werden geladen …" />;
}
