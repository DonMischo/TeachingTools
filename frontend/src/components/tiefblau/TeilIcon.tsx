/** Die fünf Bauteile als kleine Zeichnungen: Bei 24 Pixeln erkennt man sie so besser als auf einem Bild. */
import type { ReactNode } from "react";
import type { Teil } from "@/lib/tiefblau/typen";

const FORM: Record<Teil, ReactNode> = {
  platte: <><path d="M3 9l13-5 5 4-13 5z" fill="#c9d6de" /><path d="M3 9v5l5 4v-5z" fill="#8fa3b0" /><path d="M8 13v5l13-5V8z" fill="#a9bac5" /><g fill="#5c707d"><circle cx="8" cy="9.4" r=".9" /><circle cx="16" cy="6.4" r=".9" /></g></>,
  rohr: <g fill="none" stroke="#d98249" strokeWidth="2.6" strokeLinecap="round"><path d="M3 6h14a3 3 0 010 6H7a3 3 0 000 6h14" /><path d="M4 5.3h13" stroke="#f3b587" strokeWidth=".8" /></g>,
  glas: <><rect x="6" y="4" width="12" height="16" rx="2" fill="#bfe8f7" fillOpacity=".75" stroke="#7fb9cf" /><path d="M9 7v10" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /><path d="M5 4h14M5 20h14" stroke="#8fa3b0" strokeWidth="2.4" strokeLinecap="round" /></>,
  motor: <><rect x="4" y="6" width="12" height="12" rx="2" fill="#8fa3b0" /><g stroke="#d98249" strokeWidth="1.8"><path d="M7 7v10M10 7v10M13 7v10" /></g><path d="M16 12h6" stroke="#c9d6de" strokeWidth="2.6" strokeLinecap="round" /><path d="M5 20h10" stroke="#5c707d" strokeWidth="2" strokeLinecap="round" /></>,
  platine: <><rect x="3" y="5" width="18" height="14" rx="1.6" fill="#2f8a57" /><rect x="9" y="9" width="6" height="6" rx=".8" fill="#1c2b33" /><g stroke="#e9c65b" strokeWidth="1.1" fill="none"><path d="M9 11H5M9 13H6v3M15 11h4M15 13h3v3M12 9V6.5M12 15v2.5" /></g></>,
};
export const TeilIcon = ({ teil, gross }: { teil: Teil; gross?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${gross ? "size-9" : "size-5"}`}>{FORM[teil]}</svg>;
