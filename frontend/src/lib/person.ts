/**
 * Browser-Speicher je Person. Auf einem Schul-PC sitzen nacheinander mehrere Kinder; was eine Sim im
 * localStorage merkt, soll dem gehören, der gerade angemeldet ist (Konto) oder als Gast beigetreten ist.
 *
 * `personVon(auth, gastToken)` → "l12" (Lehrkraft), "s34" (Schüler·in), "g<uuid>" (Gast, aus dem Token)
 * oder "" (weder Konto noch Gast). `personSchluessel(basis)` hängt die aktuelle Person an; ohne Person
 * bleibt der alte Schlüssel — so bleibt ein Stand von vor der Umstellung für die Nutzung ohne Konto da.
 *
 * Die aktuelle Person setzt die Sim beim Rendern (`usePerson`), bevor ihre Blätter laden.
 */
import type { AuthUser } from "@/contexts/AuthContext";

let aktuell = "";

export function setzePerson(p: string) { aktuell = p; }

export const personSchluessel = (basis: string) => (aktuell ? `${basis}__${aktuell}` : basis);

let konto = "";

/** Das angemeldete Konto (»s12«, »l3«, sonst ""); setzt der AuthProvider, bevor eine Sim rendert. */
export function setzeKonto(p: string) { konto = p; }

/**
 * Schlüssel für Stände, deren Erfolge ins Konto wandern (lib/erfolge/register.ts): je Konto, ohne Konto
 * unverändert. Anders als `personSchluessel` braucht die Sim dafür kein `usePerson`.
 */
export const kontoSchluessel = (basis: string) => (konto ? `${basis}__${konto}` : basis);

/** Gast-Id (`sub`) aus dem signierten Gast-Token. Geprüft wird die Signatur nur vom Server — hier geht
 * es bloß darum, wessen Stand im Browser gemeint ist. */
export function gastId(token: string | null | undefined): string | null {
  const teil = token?.split(".")[1];
  if (!teil) return null;
  try {
    const json = atob(teil.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(teil.length / 4) * 4, "="));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

export function personVon(auth: AuthUser | null, gastToken?: string | null): string {
  if (auth?.teacher) return `l${auth.teacher.id}`;
  if (auth?.student) return `s${auth.student.id}`;
  const g = gastId(gastToken);
  return g ? `g${g}` : "";
}
