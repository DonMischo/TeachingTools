"use client";
/** Spickzettel: Elemente und ihre Eigenschaften, Markdown, Vorlagen. */
const ZEILEN: [string, string, string][] = [
  ["Überschrift", "Ebene 1, 2 oder 3", "# Kapitel · ## Abschnitt · ### Unterabschnitt"],
  ["Absatz", "Schrift, Größe, Farbe (Vorlage »Text«)", "eine Leerzeile trennt Absätze"],
  ["Hervorhebung", "fett, kursiv, durchgestrichen", "**fett** · *kursiv* · ~~weg~~"],
  ["Aufzählung", "mit Punkten oder mit Zahlen", "- Punkt · 1. Zahl"],
  ["Tabelle", "Spalten, Zeilen, Kopfzeile", "| Figur | Leben |"],
  ["Zitat", "eingerückt, mit Strich", "> Zitat"],
  ["Bild", "Beschreibung (Alt-Text), Größe", "![Beschreibung](Bild)"],
];
export default function Spick() {
  return (
    <div className="grid gap-3">
      <section className="card overflow-x-auto p-3">
        <h2 className="mb-2 text-lg font-black">Elemente und ihre Eigenschaften</h2>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-line"><th className="p-2">Element</th><th className="p-2">Eigenschaften</th><th className="p-2">In Markdown</th></tr></thead>
          <tbody>{ZEILEN.map(([a, b, c]) => <tr key={a} className="border-b border-line"><th className="p-2">{a}</th><td className="p-2">{b}</td><td className="p-2 font-mono">{c}</td></tr>)}</tbody>
        </table>
      </section>
      <section className="card grid gap-1 p-3 text-sm">
        <h2 className="text-lg font-black">Formatvorlagen</h2>
        <p>Eine <b>Formatvorlage</b> legt fest, wie alle Stellen einer Art aussehen. Änderst du »Überschrift 1« einmal, ändern sich alle Kapitel. So bleibt dein Text einheitlich, und du musst nicht jede Überschrift einzeln färben.</p>
        <p>Markdown kennt keine Schriften und Farben. Sie stehen deshalb in den Vorlagen am Anfang der Datei.</p>
      </section>
      <section className="card grid gap-1 p-3 text-sm">
        <h2 className="text-lg font-black">Rechtschreibung</h2>
        <p>Dein Browser unterstreicht Wörter, die er nicht kennt (rot oder wellig). Ein Rechtsklick zeigt Vorschläge.</p>
        <p>Er merkt nicht, wenn ein Wort richtig geschrieben, aber falsch gewählt ist: <b>das/dass</b>, <b>wieder/wider</b>, <b>Seite/Saite</b>, <b>wenn/wen</b>. Auch große und kleine Buchstaben bei Verben prüfst du selbst. Lies deinen Text deshalb am Ende noch einmal laut.</p>
      </section>
    </div>
  );
}
