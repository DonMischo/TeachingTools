/**
 * Was die Lernenden an einer Sim verstellen, meldet Lexi sich selbst: Regler, Auswahlfelder, Schalter und
 * Farbwähler. Kein Code in der Sim nötig. Der Hörer sitzt einmal am Dokument (BegleiterinContext) und hört
 * auf `change`; bei einem Regler kommt das erst beim Loslassen, nicht bei jedem Pixel der Bewegung.
 *
 * Gemeldet wird nur, WAS verstellt wurde (`geaendert:<kennung>`), nie der Wert und nie, was jemand tippt:
 * Textfelder, Zahlenfelder und Passwörter sind ausgenommen. Alles bleibt im Browser.
 *
 * Die Kennung kommt aus (in dieser Reihenfolge)
 *   1. `data-lexi="farbtiefe"` am Element (oder `data-lexi="aus"` an ihm oder einem Umfeld: dann nichts melden),
 *   2. `aria-label`,
 *   3. dem Text des zugehörigen `<label>` ohne Wert (»Breite = 12« → breite),
 *   4. `name`, dann `id` (ohne die Zufalls-IDs von React).
 * Findet sich nichts Stabiles, wird nichts gemeldet; Rundgänge sollen sich nicht auf Nummern verlassen müssen.
 * Gleiche Beschriftung zweimal auf einem Blatt? Dann `data-lexi` an einen der beiden.
 */

export type Steuerung = "regler" | "auswahl" | "schalter" | "farbe";

/** Wie lange nach der letzten Änderung derselben Kennung gemeldet wird (Pfeiltasten am Regler: ein Ereignis). */
export const BEDENKZEIT_MS = 200;

const KENNUNG_MAX = 40;
const OHNE_ZUFALLS_ID = /^(?::|«|_r_|r\d+$)/;

/** Welche Art Steuerung das ist, oder null (Textfeld, Zahlenfeld, Datei, Knopf …): dann meldet Lexi nichts. */
export function steuerungArt(el: EventTarget | null): Steuerung | null {
  if (typeof HTMLInputElement !== "undefined" && el instanceof HTMLInputElement) {
    switch (el.type) {
      case "range": return "regler";
      case "checkbox": case "radio": return "schalter";
      case "color": return "farbe";
      default: return null;
    }
  }
  if (typeof HTMLSelectElement !== "undefined" && el instanceof HTMLSelectElement) return "auswahl";
  return null;
}

/** »Größe der Pixel« → groesse-der-pixel: klein, Umlaute ausgeschrieben, nur a–z, 0–9 und Bindestrich. */
export function kennungAusText(text: string): string | null {
  const k = text.toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, KENNUNG_MAX).replace(/-+$/, "");
  return k || null;
}

/** Beschriftung eines Elements ohne das Steuerelement selbst und ohne den angezeigten Wert. */
function labelText(el: HTMLInputElement | HTMLSelectElement): string | null {
  const label = el.labels?.[0];
  if (!label) return null;
  const kopie = label.cloneNode(true) as HTMLElement;
  kopie.querySelectorAll("input, select, textarea, output, option, button, strong, b").forEach(n => n.remove());
  // »Breite = 12«, »Qualität: 80 %«: alles ab dem Gleichheitszeichen oder Doppelpunkt ist der Wert
  const text = (kopie.textContent ?? "").split(/[=:]/)[0].replace(/[\s\d.,%×]+$/, "").trim();
  return text || null;
}

/** Die Kennung der Steuerung, oder null (nichts Stabiles, oder ausgeschaltet). */
export function kennungVon(el: HTMLInputElement | HTMLSelectElement): string | null {
  if (el.closest('[data-lexi="aus"]')) return null;
  const eigene = el.getAttribute("data-lexi");
  if (eigene) return kennungAusText(eigene);
  // Eine Radiogruppe ist EIN Ding (»Format«), nicht die einzelne Option (»PNG«).
  const reihe = el instanceof HTMLInputElement && el.type === "radio" ? [el.name] : [];
  const quellen = [
    ...reihe,
    el.getAttribute("aria-label"),
    labelText(el),
    el.name,
    OHNE_ZUFALLS_ID.test(el.id) ? "" : el.id,
  ];
  for (const q of quellen) {
    const k = q ? kennungAusText(q) : null;
    if (k) return k;
  }
  return null;
}

/**
 * Hört auf Änderungen im Inhaltsbereich (`<main>`) und ruft `bei(kennung, art)` je Kennung einmal, wenn sie sich
 * gesetzt haben. Seitenleiste, Sitzungsleiste und Lexi selbst liegen außerhalb und bleiben stumm.
 * Gibt die Abmeldung zurück.
 */
export function hoereAufAenderungen(
  dok: Document,
  bei: (kennung: string, art: Steuerung) => void,
  bedenkzeit = BEDENKZEIT_MS,
): () => void {
  const wartend = new Map<string, ReturnType<typeof setTimeout>>();
  const geaendert = (e: Event) => {
    const el = e.target;
    const art = steuerungArt(el);
    if (!art) return;
    const feld = el as HTMLInputElement | HTMLSelectElement;
    if (!feld.closest("main")) return;
    const kennung = kennungVon(feld);
    if (!kennung) return;
    clearTimeout(wartend.get(kennung));
    wartend.set(kennung, setTimeout(() => { wartend.delete(kennung); bei(kennung, art); }, bedenkzeit));
  };
  dok.addEventListener("change", geaendert, true);
  return () => {
    dok.removeEventListener("change", geaendert, true);
    wartend.forEach(t => clearTimeout(t));
    wartend.clear();
  };
}
