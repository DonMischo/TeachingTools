"use client";
/** Blatt »Finde es!« beim Auge. */
import { useEffect, useState } from "react";
import { augeSchichten } from "@/lib/anatomie/auge/schichten";
import { Finden } from "../Finden";
import type { Schicht } from "../PixelAnsicht";

export default function AugeFinden() {
  const [schichten, setSchichten] = useState<Schicht[] | null>(null);
  // Gezeichnet wird erst im Browser.
  useEffect(() => setSchichten(augeSchichten()), []);
  if (!schichten) return <p className="text-sm text-muted">Das Auge wird gezeichnet …</p>;
  return <Finden schichten={schichten} bereich="Auge" />;
}
