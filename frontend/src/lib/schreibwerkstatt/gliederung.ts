/** Kapitel (#) und Abschnitte (##) aus dem Markdown-Text, daraus Gliederung und Inhaltsverzeichnis. */

export type Gliederungspunkt = {
  ebene: 1 | 2;
  text: string;
  /** »1«, »1.1« … */
  nummer: string;
  /** Platz unter allen Überschriften der Ebenen 1–3 (damit die Gliederung die Stelle im Text findet) */
  platz: number;
};

/** Markdown-Zeichen am Rand einer Überschrift (fett, kursiv, durchgestrichen) fallen weg. */
const sauber = (t: string) => t.replace(/\\([\\`*_{}\[\]()#+\-.!~])/g, "$1").replace(/(\*\*|__|\*|_|~~)/g, "").trim();

export function gliederung(text: string): Gliederungspunkt[] {
  const aus: Gliederungspunkt[] = [];
  let kapitel = 0, abschnitt = 0, platz = 0, zaun = false;
  for (const zeile of text.split("\n")) {
    if (/^\s*```/.test(zeile)) { zaun = !zaun; continue; }
    if (zaun) continue;
    const m = /^(#{1,3})\s+(.*?)\s*#*\s*$/.exec(zeile);
    if (!m) continue;
    const ebene = m[1].length;
    const mein = platz++;
    if (ebene > 2) continue;
    if (ebene === 1) { kapitel++; abschnitt = 0; } else abschnitt++;
    aus.push({
      ebene: ebene as 1 | 2,
      text: sauber(m[2]),
      nummer: ebene === 1 ? `${kapitel}` : `${kapitel || 0}.${abschnitt}`,
      platz: mein,
    });
  }
  return aus;
}
