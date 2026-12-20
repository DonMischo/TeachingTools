/**
 * Texte. Kern und Katalog schreiben englische Namen und Beschreibungen (so bleiben sie testbar und
 * ohne Sprachwissen); die Oberfläche übersetzt sie mit `tr()`. Es gibt nur Deutsch (de.json, Schlüssel =
 * englischer Text). Unbekannter Text kommt unverändert zurück. {Platzhalter} werden gefüllt.
 */
import de from "./de.json";

const WOERTER = de as Record<string, string>;

export function tr(en: string, vars?: Record<string, string | number>): string {
  let s = Object.prototype.hasOwnProperty.call(WOERTER, en) ? WOERTER[en] : en;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  return s;
}
