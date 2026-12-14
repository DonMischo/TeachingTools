"use client";
/**
 * Das Buch des Bestiariums als Symbol: Zeigt, ob ein Wesen schon im Sammelbuch steht, und ziert den Reiter »Sammelbuch«.
 *  - gesammelt: aufgeschlagenes Buch mit goldenem Lesezeichen und Haken
 *  - studiert: aufgeschlagen, mit goldenem Stern auf der Seite
 *  - Gerücht: geschlossenes Buch mit Fragezeichen auf dem Deckel
 *  - noch nicht: geschlossenes, blasses Buch mit gestricheltem Rand
 *  - ohne Angabe (Reiter): aufgeschlagenes Buch in der Farbe der Schrift
 */
import type { Stufe } from "@/lib/bestiarium/stand";

export function BuchIcon({ stufe, groesse = 20, ganz }: { stufe?: Stufe | "leer"; groesse?: number; /** ohne Zustand: Reiter-Symbol */ ganz?: boolean }) {
  const offen = ganz || stufe === "getroffen" || stufe === "studiert";
  const farbe = stufe === "studiert" ? "#d97706" : stufe === "getroffen" ? "#15803d" : stufe === "geruecht" ? "#7c3aed" : "currentColor";
  const blass = stufe === "leer" || stufe === "geruecht";
  const titel = stufe === "studiert" ? "Studiert" : stufe === "getroffen" ? "Im Sammelbuch" : stufe === "geruecht" ? "Nur ein Gerücht" : stufe === "leer" ? "Noch nicht gesammelt" : "Sammelbuch";
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 24 24" role="img" aria-label={titel} className="inline-block align-[-4px]" style={{ opacity: blass ? 0.8 : 1 }}>
      <title>{titel}</title>
      {offen ? (
        <>
          <path d="M12 6.2C10.2 4.9 7.2 4.4 3.5 5v13.2c3.7-.6 6.7-.1 8.5 1.2 1.8-1.3 4.8-1.8 8.5-1.2V5c-3.7-.6-6.7-.1-8.5 1.2z" fill="#fff8e6" stroke={farbe} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12 6.2v13.2" stroke={farbe} strokeWidth="1.3" />
          <path d="M5.8 8.4c1.6-.2 3-.1 4.2.4M5.8 11.2c1.6-.2 3-.1 4.2.4M14 8.8c1.2-.5 2.6-.6 4.2-.4M14 11.6c1.2-.5 2.6-.6 4.2-.4" stroke={farbe} strokeWidth="1" strokeLinecap="round" opacity=".55" fill="none" />
          {stufe === "getroffen" && <path d="M15.2 14.6l1.5 1.6 3-3.4" stroke="#15803d" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
          {stufe === "studiert" && <path d="M17 12.3l.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.2z" fill="#f59e0b" stroke="#b45309" strokeWidth=".6" />}
          {stufe && <path d="M18.4 4.2v5.4l-1.4-1.1-1.4 1.1V4.4" fill="#dc2626" opacity=".9" />}
        </>
      ) : (
        <>
          <rect x="5" y="3" width="14.5" height="18" rx="1.6" fill={stufe === "leer" ? "#f1efe9" : "#ede9fe"} stroke={farbe} strokeWidth="1.5" strokeDasharray={stufe === "leer" ? "2.6 2" : undefined} />
          <path d="M8 3v18" stroke={farbe} strokeWidth="1.2" opacity=".6" />
          {stufe === "geruecht" && <text x="13.7" y="16" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#7c3aed" fontFamily="system-ui, sans-serif">?</text>}
        </>
      )}
    </svg>
  );
}

/** Beschriftung zum Zustand: für Dialoge und Tooltips */
export function buchText(stufe: Stufe | undefined, sprache: "de" | "en", kopien = 0): string {
  const de = sprache === "de";
  if (stufe === "studiert") return de ? "Im Sammelbuch · studiert" : "In your collection · studied";
  if (stufe === "getroffen") return (de ? "Im Sammelbuch" : "In your collection") + (kopien > 0 ? ` · ×${kopien + 1}` : "");
  if (stufe === "geruecht") return de ? "Nur ein Gerücht gehört" : "Only a rumour so far";
  return de ? "Noch nicht gesammelt" : "Not collected yet";
}
