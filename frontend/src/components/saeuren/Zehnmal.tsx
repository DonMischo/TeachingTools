"use client";
/** Blatt »Zehnmal mehr«: Ein pH-Schritt ist ein Faktor zehn. */
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Quiz } from "./zehnmal/Quiz";
import { Verduennen } from "./zehnmal/Verduennen";
import { Wuerfel } from "./zehnmal/Wuerfel";

export default function Zehnmal(_: BlattProps) {
  return (
    <div className="flex flex-col gap-4">
      <Wuerfel />
      <Verduennen />
      <Quiz />
    </div>
  );
}
