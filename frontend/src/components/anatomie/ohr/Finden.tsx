"use client";
/** Blatt »Finde es!« beim Ohr: gefragt wird aus allen vier Bildern des Aufbaus. */
import { useEffect, useState } from "react";
import { Finden } from "../Finden";
import type { Schicht } from "../PixelAnsicht";
import { BILDER } from "./Aufbau";
import { gemerkt } from "./buehne";

export default function OhrFinden() {
  const [schichten, setSchichten] = useState<Schicht[] | null>(null);
  // Gezeichnet wird erst im Browser.
  useEffect(() => setSchichten(BILDER.map(b => ({ id: b.id, name: b.name, bild: gemerkt(`aufbau-${b.id}`, b.zeichne) }))), []);
  if (!schichten) return <p className="text-sm text-muted">Das Ohr wird gezeichnet …</p>;
  return <Finden schichten={schichten} bereich="Ohr" />;
}
