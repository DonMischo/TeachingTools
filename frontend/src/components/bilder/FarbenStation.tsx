"use client";
/** TaskCrawler-Stationen der früheren Sim »Farbmodelle«: Digitale Bilder, Blatt »Farben«. */
import type { Vorgabe } from "@/lib/vorgabe";
import DigitaleBilder from "./DigitaleBilder";

export default function FarbenStation({ vorgabe }: { vorgabe?: Vorgabe }) {
  return <DigitaleBilder vorgabe={vorgabe} start="farben" />;
}
