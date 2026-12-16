// Kurze Hilfetexte je Feature, angezeigt über das (?)-Symbol auf den Karten.
// Bei Modulen steht der Text im Manifest (src/module/<slug>/modul.json → "hilfe");
// hier stehen nur die Werkzeuge ohne Modul. Nachschlagen immer über hilfeZu(slug).
import { MODUL } from "@/module/register";

export type HelpSection = { label: string; text: string };
export type FeatureHelp = { title: string; intro: string; sections: HelpSection[] };

/** Kurzhilfe zu einem Werkzeug (Karten-Slug): erst das Manifest, sonst die Liste hier. */
export function hilfeZu(slug: string): FeatureHelp | undefined {
  const m = MODUL[slug];
  return m?.hilfe ? { ...m.hilfe, title: m.hilfe.title ?? m.titel } : FEATURE_HELP[slug];
}

export const FEATURE_HELP: Record<string, FeatureHelp> = {
  caputh: {
    title: "Caputh",
    intro: "Quiz-System mit mehreren Modi (Klassisch, TÜ, Test, Wettbewerb). Schüler treten live über einen Code bei.",
    sections: [
      { label: "▶️ Starten", text: "Quiz aus der Caputh-Bibliothek wählen, Session für eine Klasse erstellen — es entsteht ein Beitritts-Code und der Host-Screen öffnet sich. Teammodus ist optional." },
      { label: "👥 Beitreten", text: "Schüler öffnen die Beitritts-Seite und geben den Code ein." },
      { label: "⬆️ Hochladen", text: "Eigene Quizze über »+ Hochladen« als .json oder .zip importieren." },
      { label: "📄 Vorlage", text: "»Vorlage« öffnet einen Dialog: Fragetypen (Umrechnen, Zeitstrahl, Karte) und Werkzeuge (Simulationen) wählen, dann lädt caputh_vorlage.json herunter — Beispiel plus gegliederte KI-Anleitung, die nur das Gewählte erklärt. Eine Frage mit »sim« zeigt Schülern beim Antworten einen Knopf, der das Werkzeug öffnet; im Bearbeiten-Modus wählst du es je Frage." },
      { label: "🧑‍🏫 Selbst mitspielen", text: "»▶ Selbst mitspielen« in der Lobby öffnet das Spiel in einem neuen Tab, ohne Beitrittsformular: dein Name kommt vom Konto. Der Beamer-Tab bleibt die Steuerung. Unten links auf deinem Platz steht eine Steuerleiste (Starten, Weiter, ⏩ Auto), so kannst du auch vom Handy aus lenken. Der Knopf steht auch mitten im Spiel in der Kopfzeile. Hauspunkte bekommst du nie; ins Ranking kommst du nur mit dem Schalter »🧑‍🏫 im Ranking« am Beamer, dort mit 🧑‍🏫 markiert." },
      { label: "⏩ Auto-Modus", text: "»⏩ Auto« am Beamer: Ist die Antwortzeit um, kommt die Auflösung, nach ein paar Sekunden das Ranking und dann die nächste Frage, ohne Klick. Der Server taktet, es läuft also auch weiter, wenn der Beamer-Tab kurz weg ist. »Weiter« von Hand geht jederzeit." },
      { label: "🔒 Schließen", text: "»🔓 offen« in der Lobby oder »Schließen« in der Sitzungsliste: Niemand Neues kann beitreten. Wer schon mitspielt, kommt nach einem Abriss wieder rein." },
      { label: "🧊 3D-Bühne", text: "In der Lobby laufen die Avatare der Beigetretenen auf eine Wiese, am Ende steht eine Siegertreppe. »🧊 3D aus« spart Ladezeit auf schwachen Rechnern; dann gibt es die einfache Liste." },
      { label: "✎ Bearbeiten", text: "»✎ Bearbeiten« steht direkt an der Karte in der Caputh-Bibliothek, neben »Starten«." },
      { label: "📐 Szene statt Bild", text: "Im Bearbeiten-Modus je Frage »Szene statt Bild« wählen: eine Geometrie-Skizze (Geraden, Strahlen, Punkte, Kreise, Winkel …), einen Funktionsgraphen, einen Küstenquerschnitt (Kliff, Hohlkehle, Düne, Watt …), das Periodensystem, ein Diagramm (auch Klimadiagramm), PC-Bauteile, einen Vulkanquerschnitt — oder ein eigenes Bild, auf dem du Klickflächen zeichnest; aus einer Vorlage oder Zeile für Zeile. Teile mit »id« sind Klickziele: Bekommt jede Antwort ein 🎯-Ziel, tippen die Lernenden die Antwort direkt in der Zeichnung an. Bei der Auflösung leuchten die richtigen Teile grün." },
    ],
  },
  wissenswand: {
    title: "Wissenswand",
    intro: "Eine Wand aus Kategorien (Spalten) und Punktwerten (Feldern). Du wählst am Beamer ein Feld, alle beantworten die Frage dahinter auf dem eigenen Gerät und bekommen den Feldwert.",
    sections: [
      { label: "▶️ Starten", text: "Wand in der Bibliothek wählen, »Starten«, Sitzung für Klasse oder Kurs erstellen. Lernende treten mit Code oder QR bei wie bei Caputh. Nach »Wissenswand starten« steht die Wand am Beamer: Feld anklicken, Frage zeigen, auflösen, »Zurück zur Wand«." },
      { label: "🧮 Punkte", text: "Richtig = Feldwert, Teilpunkte bei Mehrfachauswahl, Sortieren, Zeitstrahl und Karte. Ein 🃏 Joker zählt doppelt und zeigt sich erst beim Aufdecken. Mit »Minuspunkte« kostet eine ganz falsche Antwort den Feldwert; wer nicht antwortet, verliert nichts. Hauspunkte bekommt die Klasse nach dem Anteil der richtig beantworteten Punktwerte." },
      { label: "✎ Bearbeiten", text: "»✎ Bearbeiten« zeigt die Wand als Raster: Kategorie umbenennen, verschieben, »+ Feld«, »+ Kategorie« (höchstens 6 × 6). Ein Klick auf ein Feld öffnet die Frage mit allen Caputh-Fragetypen, Bildern, Szenen und Werkzeugen. »📥 Frage aus Caputh übernehmen« holt Fragen aus einem bestehenden Caputh." },
      { label: "🧪 Werkzeuge", text: "Jede Frage kann ein Werkzeug (Simulation) mitbringen: Die Lernenden öffnen es beim Antworten im Vollbild, z. B. die Gleichungswaage oder das Periodensystem. Szenen (Skizze, Graph, Periodensystem …) zeigen die Frage als Zeichnung, auf Wunsch mit Antwort per Klick." },
      { label: "📄 JSON", text: "»⬆ JSON importieren« nimmt .json oder .zip (mit gfx/). »📄 Vorlage« lädt eine Beispielwand mit KI-Anleitung. Im Bearbeiten-Modus: »⬇ Herunterladen« sichert die Wand, »{ } Expertenmodus« zeigt das JSON. Format: ein Caputh mit \"type\": \"wissenswand\", jede Frage mit \"kategorie\" und \"wert\" (optional \"joker\": true); statt \"questions\" geht auch \"kategorien\": [{\"name\", \"fragen\": [...]}]." },
      { label: "🏁 Ende", text: "Sind alle Felder gespielt, kommt die Siegertreppe. »🏁 Beenden« an der Wand schließt früher; dann zählen nur die gespielten Felder." },
    ],
  },
  bingo: {
    title: "Bingo",
    intro: "Bingo mit Caller/Antwort-Paaren. Jeder Schüler erhält eine individuelle Karte.",
    sections: [
      { label: "▶️ Starten", text: "Runde unter »Neu« anlegen (Rastergröße + Caller/Antwort-Paare) und in einem Schritt hosten — Code + Host-Screen." },
      { label: "👥 Beitreten", text: "Schüler treten über den Code bei und bekommen ihre eigene Karte." },
      { label: "⬆️ Hochladen", text: "Fertige Runden über »JSON importieren« laden." },
      { label: "📄 Vorlage", text: "»Vorlage« lädt eine leere bingo_vorlage.json zum Ausfüllen herunter." },
      { label: "🤖 KI-Nutzung", text: "»Mit KI erstellen« zeigt einen fertigen Prompt. Diesen in ChatGPT/Claude einfügen, das erzeugte JSON zurückkopieren und importieren. (Keine KI direkt in der App.)" },
      { label: "🧑‍🏫 Selbst mitspielen", text: "»▶ Selbst mitspielen« an der Steuerung öffnet dasselbe Spiel wie bei den Schülern. Über »← Steuerung« geht es zurück, der eigene Stand bleibt erhalten. Für die Klasse bist du unsichtbar: keine Rangliste, keine Lobby, keine Hauspunkte; nur in der eigenen Auswertung stehst du, markiert als »Lehrkraft«." },
    ],
  },
  exitgame: {
    title: "TaskCrawler",
    intro: "Der TaskCrawler: Schüler lösen Aufgaben im eigenen Tempo, du siehst den Fortschritt live.",
    sections: [
      { label: "📄 Ergebnissicherung", text: "Jede Folie kann einen Merksatz tragen: \"ergebnissicherung\": \"…\" (Regel, Formel in $…$, Stichpunkte mit »- «). Am Ende laden die Schüler alle als gestaltetes PDF herunter — nach Abschnitten sortiert, mit Namen und Datum. Die Merksätze kommen erst nach dem Spiel beim Schüler an, dürfen also die Lösung enthalten." },
      { label: "▶️ Starten", text: "Einen TaskCrawler hochladen und freigeben — Schüler spielen ihn über einen Code selbstständig." },
      { label: "👥 Beitreten", text: "Schüler starten das Spiel über den Code." },
      { label: "⬆️ Hochladen", text: "»+ TaskCrawler hochladen« akzeptiert .json oder .zip." },
      { label: "📄 Vorlage", text: "»Vorlage« öffnet einen Dialog: Bausteine (Zeitstrahl, Differenzierung, Karte, Boss, Aussehen, Gebäude/Verlies/3D-Welt) und Werkzeuge (Simulationen, filterbar nach Fach) wählen. Die Datei enthält ein Beispielspiel mit genau diesen Bausteinen und eine gegliederte KI-Anleitung (Auftrag, Ausgabe, Felder, Bausteine, Werkzeuge mit Einbindung und Einstellungen, Prüfliste). Mit »Gebäude, Verlies & 3D-Welt« wird das Beispiel ein spielbares Verlies, dazu »_katalog« mit allen Ansichten, Stilen, Objekten und Minispielen." },
      { label: "🔑 Türcodes", text: "Aufgaben können Codeschnipsel vergeben; an der Tür setzen die Schüler sie zusammen. Wer eine Aufgabe überspringt, dem fehlt dort ein Schnipsel — die Tür verlinkt zurück." },
      { label: "🏢 Gebäude", text: "Im Spiel schaltet »📄 Folien / 🏢 Gebäude« auf ein isometrisches Haus um: jeder Abschnitt ein Stockwerk, jede Folie ein Zimmer, jede Tür das verschlossene Treppenhaus. Laufen per Klick oder Pfeiltasten; geprüft wird genauso wie in der Folienansicht. Alle mit demselben Code laufen durch dasselbe Haus. Dazu »🗝️ Verlies« (Ebenen hinab, nur die aktuelle zu sehen, dunkel mit Fackel; Monster in den Zimmern, ein Boss bewacht jede Treppe — gelöst liegen sie besiegt am Boden) und »🗺️ Ebene« (alle Abschnitte nebeneinander, verbunden durch Türen). Zurück geht es jederzeit über die Treppe bzw. Tür, durch die man gekommen ist. Zifferntasten 1–9 laufen zum Zimmer mit dieser Nummer, 0 zur Treppe bzw. Tür. Ein Link mit ?ansicht=gebaeude|verlies|ebene|frei startet gleich dort; »gebaeude« im Spiel-JSON legt die Startansicht fest. Ein Klick auf Schild, Objekt oder Zimmer schickt die Figur dorthin; in den Zimmern stehen Computer, Kuckucksuhr, Globus, Tresor & Co. — passend zur Aufgabe oder per \"station\" im JSON festgelegt." },
      { label: "🌲 3D-Welt", text: "»🌲 3D-Welt« ist eine gemalte Landschaft zum freien Durchlaufen, die Kamera folgt der Figur über die Schulter. W/S oder ↑/↓ laufen, A/D oder ←/→ drehen, Umschalt rennt; Maus ziehen dreht die Kamera, das Mausrad zoomt. Ein Klick auf den Boden oder eine Station läuft hin, ebenso die Ziffern 1–9 (0 = Tor); E öffnet, was vor einem steht. Auf Tablets gibt es unten links einen Steuerknüppel. Unten rechts zeigt eine Karte Wege, Stationen und Tor; ein Klick darauf läuft hin. Der Knopf »🗺️ 2D« oben rechts (oder V) zeigt dieselbe Welt von oben: W/A/S/D laufen dann in Bildschirmrichtung, um die Figur herum sind Baumkronen und Mauern ausgeschnitten; »🧍 3D« führt zurück. Vor jeder Aufgabe läuft ein kurzes Geschicklichkeitsspiel — das, was der TaskCrawler für die Aufgabe festlegt, sonst reihum: Konter (drücken, wenn der Ring im Grünen ist), Ausweichen (schnell in Pfeilrichtung, mit Reaktionszeit), Kombo (Pfeilfolge), Schildblock (E halten und im Grünen loslassen) und Schwachstelle (die leuchtende Seite treffen). Der Boss am verschlossenen Tor verlangt Runen (Reihenfolge merken und nachmachen) oder Kräftemessen (im ruhigen Takt drücken). Am Erz schwingt ein Zeiger: ein Hieb in der Mitte zählt doppelt. Die Schwierigkeit (Aus, Leicht, Mittel, Schwer) wählt jeder beim ersten Betreten und stellt sie oben in der Seitenleiste um; wer verliert, muss es noch einmal versuchen (»🔁 E · Nochmal versuchen«) — erst ein Sieg öffnet Aufgabe, Info oder Tor. Für Kämpfe, Bosse und Sammelspiele gibt es 15 Erfolge (Leiste: »🏆 Erfolge«, auch auf /erfolge). Hat die Lehrkraft die Minispiele im TaskCrawler ausgeschaltet, kommen die Aufgaben direkt. Jede Aufgabe ist ein kleiner Kampf: Das Monster greift an, dann kommt die Frage — jede falsche Antwort ist sein Gegenschlag, die richtige der Sieg; verschlossene Tore bewacht ein Boss. Erklärungen stecken als Info-Splitter in blauem Erz: dreimal E (oder der Knopf) baut es ab — oder, wenn der TaskCrawler es festlegt, ein kurzes Sammelspiel ohne Gegner (»📜 Info bergen«); misslingt es, versucht man es noch einmal. Der Stil bestimmt die Welt: »Wald« (Standard), »Winterwald«, »Oase«, »Leuchtpilzwald«, »Gartenpalast« als Garten mit Hecken und Kieswegen, die Höhlenstile (Tropfsteinhöhle, Steinzeit, Lava), alle anderen ein möbliertes Gebäude in diesem Baustil. Oben rechts stellt »🎨 gemalt / 🖌️ leicht gemalt / ⚡ schnell« die Darstellung ein; ruckelt es, schaltet sie von selbst herunter. Ohne WebGL bleiben die anderen Ansichten." },
      { label: "🧰 Werkzeuge", text: "Eine Aufgabe kann eine Simulation als Werkzeug öffnen (\"sim\": {\"tool\": …, \"config\": …}), z. B. die Gleichungswaage mit genau einer Gleichung oder Funktionen mit einem festen Term. Die Simulation lässt dann nur diese Aufgabe zu; die Antwort tippen die Schüler wie gewohnt ein und sie wird auf dem Server geprüft. Welche Vorgaben es gibt, steht in der Vorlage (KI-Anleitung)." },
      { label: "📐 Szene statt Bild", text: "Statt eines Bildes kann eine Folie oder Aufgabe eine Szene zeigen: eine Geometrie-Skizze, einen Funktionsgraphen, eine Küste, das Periodensystem, ein Diagramm, PC-Bauteile, einen Vulkan oder ein eigenes Bild mit Klickflächen, das TT selbst zeichnet (im Bearbeiten-Modus »Szene statt Bild«). Bekommt an einer Auswahlaufgabe jede Antwort ein 🎯-Klickziel, tippen die Lernenden die Antwort direkt in der Zeichnung an." },
      { label: "🤖 KI-Nutzung", text: "Im Generatoren-Panel »In AI-Prompt kopieren« nutzen, den Text einer externen KI geben und das Ergebnis als Aufgaben einbauen. (Keine KI direkt in der App.)" },
      { label: "🧑‍🏫 Selbst mitspielen", text: "»▶ Selbst mitspielen« an der Steuerung öffnet dasselbe Spiel wie bei den Schülern. Über »← Steuerung« geht es zurück, der eigene Stand bleibt erhalten. Für die Klasse bist du unsichtbar: keine Rangliste, keine Lobby, keine Hauspunkte; nur in der eigenen Auswertung stehst du, markiert als »Lehrkraft«." },
    ],
  },
  lueckentext: {
    title: "Lückentext",
    intro: "Lückentexte mit Wortbank, Freitext und Multiple Choice — mit Live-Rangliste.",
    sections: [
      { label: "▶️ Starten", text: "Aus der Bibliothek eine Live-Runde hosten (Code). Auch als Einzelübung, PDF-Export oder eingebettet in Caputh & TaskCrawler nutzbar." },
      { label: "👥 Beitreten", text: "Schüler spielen bzw. korrigieren über den Code." },
      { label: "⬆️ Hochladen", text: "»+ Lückentext hochladen« importiert eine .json-Datei." },
      { label: "📄 Vorlage", text: "»Vorlage« lädt eine leere lueckentext-vorlage.json herunter. Zusätzlich: PDF-Export (leer oder gefüllt)." },
      { label: "🧪 Werkzeug an der Lücke", text: "Jede Lücke kann eine Simulation als Hilfsmittel bekommen (im Editor »Werkzeug zum Ausprobieren«, dieselbe Liste wie im TaskCrawler). Neben der Lücke steht dann ihr Symbol: Es öffnet die Simulation im Vollbild, oben steht der Satz mit der Lücke. »✓ Zurück zur Lücke« (oder Esc) führt zurück, dann wird die Lücke gefüllt." },
      { label: "🧑‍🏫 Selbst mitspielen", text: "»▶ Selbst mitspielen« an der Steuerung öffnet dasselbe Spiel wie bei den Schülern. Über »← Steuerung« geht es zurück, der eigene Stand bleibt erhalten. Für die Klasse bist du unsichtbar: keine Rangliste, keine Lobby, keine Hauspunkte; nur in der eigenen Auswertung stehst du, markiert als »Lehrkraft«." },
    ],
  },
  karteikarten: {
    title: "Karteikarten-Builder",
    intro: "Lernkarten bauen und ausdrucken. Jede Karte hat ein Thema (bestimmt die Farbe), eine optionale Überschrift und kurze Fakten. Sechs Karten passen auf eine A4-Seite.",
    sections: [
      { label: "✏️ Karten", text: "Titel und Fach oben eintragen, dann je Karte Symbol, Thema, Überschrift und die Fakten (ein Fakt pro Zeile). Karten mit gleichem Thema haben dieselbe Farbe. Mit ↑ ↓ verschieben, ⧉ duplizieren, ✕ löschen. Der Satz bleibt in diesem Browser gespeichert." },
      { label: "√ Formeln", text: "Überschrift und Fakten dürfen LaTeX enthalten: $a^2 + b^2 = c^2$ im Satz, $$\\frac{1}{2}$$ in eigener Zeile. Ein echtes Dollarzeichen als \\$ schreiben. Vorschau, Lern-HTML, PDF und Word setzen die Formeln; die Vorlage für die KI erklärt die Schreibweise." },
      { label: "👀 Vorschau", text: "Zeigt die A4-Seiten mit je sechs Karten, so wie sie gedruckt werden." },
      { label: "🎓 Lernen", text: "Karten durchklicken: Vorderseite zeigt Thema und Überschrift, Tippen oder Leertaste deckt die Fakten auf. »Gewusst« (2) und »Nochmal« (1) sortieren, am Ende lassen sich die Nochmal-Karten wiederholen. Themen filtern, mischen, ←/→ blättern. »⬇ Lern-HTML« speichert dasselbe als eine Datei, die Lernende ohne Internet auf ihrem Gerät öffnen." },
      { label: "{ } JSON", text: "»Übernehmen« prüft alles auf einmal und übernimmt nichts, solange ein Fehler offen ist. »Datei importieren« liest eine JSON-Datei, »Als JSON sichern« speichert den Satz, »Vorlage für die KI« lädt ein Beispiel mit Anleitung." },
      { label: "⬇ PDF und Word", text: "Beide Knöpfe oben drucken dieselben Seiten (2 × 3 Karten). Das PDF passt die Schrift je Karte an; in Word lassen sich die Karten danach noch bearbeiten." },
    ],
  },
  schreibraum: {
    title: "Schreibraum",
    intro: "Kollaborativer Schreibraum — die Klasse schreibt gemeinsam an einem Text.",
    sections: [
      { label: "▶️ Starten", text: "»+ Neuer Raum«: Titel + Modus wählen (Nächste freie Zeile / Zeile hinzufügen / Wortstaffel), optional dauerhaft — es entsteht ein Raum-Code." },
      { label: "👥 Beitreten", text: "Schüler treten über den Raum-Code bei und schreiben gemeinsam." },
    ],
  },
  barometer: {
    title: "Umfrage",
    intro: "Anonyme Abstimmungen und Meinungsbilder live in der Klasse.",
    sections: [
      { label: "▶️ Starten", text: "Fragetypen Skala (auch als Smiley-Skala), Auswahl (Dropdown, mit Vorlagen wie Geschlecht/Alter/Klassenstufe oder eigenen Optionen), Mehrfachauswahl, Zahl und Freitext; Ablauf Live oder Selbst ausfüllen; Darstellung pro Frage wählbar. Ein Aussagen-Block bündelt mehrere Aussagen mit einer gemeinsamen Skala. »Auf derselben Folie wie davor« gruppiert Fragen zu einer Folie, »Nur zeigen, wenn …« macht eine Frage zur Folgefrage einer Auswahl-Antwort." },
      { label: "👥 Beitreten", text: "Schüler antworten anonym über den Code." },
      { label: "🔗 Teilen", text: "Mit dem Schalter »Öffentlich« wird die Umfrage für Kolleg·innen sichtbar." },
      { label: "📄 Vorlage", text: "»Vorlage« lädt umfrage-vorlage.json mit Beispielfragen und KI-Anleitung herunter; »Hochladen« importiert eine fertige .json-Datei als neue Umfrage." },
      { label: "📊 Ergebnisse", text: "Diagrammart pro Frage umschaltbar, »Ergebnisse (JSON)« lädt alle Ergebnisse anonym herunter, »Ergebnisse teilen« zeigt einen QR auf eine öffentliche Ergebnisseite (ohne Freitext-Antworten)." },
      { label: "🤖 KI-Auswertung", text: "Prompt kopieren oder die Datei »Ergebnisse (JSON)« an eine externe KI geben (der Auftrag steht ganz oben). Die KI fasst die Freitext-Antworten jeder Frage zu kurzen Antworten mit Anzahl zusammen; die JSON-Antwort hochladen — sie erscheint bei genau dieser Umfrage als Balkendiagramm, auch auf der geteilten Ergebnisseite. Keine KI direkt in der App." },
    ],
  },
  "exit-ticket": {
    title: "Exit Ticket",
    intro: "Anonymes Schnell-Feedback am Ende einer Stunde.",
    sections: [
      { label: "▶️ Starten", text: "Ticket anlegen (Titel + Frage, optional 1–5 Sterne) — Code + Host-Screen." },
      { label: "👥 Beitreten", text: "Schüler geben ihr Feedback anonym über den Code." },
    ],
  },
  auktion: {
    title: "Auktion",
    intro: "Lehrer legt Items auf, Haussprecher bieten mit Hauspunkten.",
    sections: [
      { label: "▶️ Starten", text: "Auktion anlegen (Titel, Beschreibung, Preis) — Code + Host-Screen. Zustände: wartend, offen, abgeschlossen." },
      { label: "👥 Beitreten", text: "Nur Haussprecher treten über den Code bei und geben Gebote ab." },
    ],
  },
  classroom: {
    title: "Tafelorganizer",
    intro: "Anzeige-Screen für Beamer/Board mit frei platzierbaren Widgets.",
    sections: [
      { label: "🎯 Nutzung", text: "Widgets ein-/ausblenden und frei anordnen: Uhr, Timer, Stoppuhr, Arbeitsform, Notizen." },
      { label: "🦒 Hintergrund", text: "Unter ⚙ Widgets lässt sich die Ruhe-Safari als Hintergrund wählen: Die Szene liegt hinter den Widgets, die Karte unten rechts startet und pausiert sie. Ziele, Kalibrierung, Phasen und Stil stellst du in der Ruhe-Safari selbst ein, sie gelten hier mit." },
      { label: "⏱ Timer", text: "Stunden, Minuten und Sekunden je zweistellig; Pfeiltasten zählen hoch und runter." },
      { label: "↘ Größe", text: "Die Ecke ◢ unten rechts ziehen vergrößert oder verkleinert ein Widget samt Schrift (halb bis vierfach). Doppelklick auf die Ecke = normale Größe." },
      { label: "📝 Notizen", text: "Notizen sind Markdown: **fett**, *kursiv*, ~~durchgestrichen~~, Überschriften, Listen, Aufgabenlisten (- [ ]), Tabellen und Code – die Knöpfe setzen die Zeichen. »👁 Ansicht« zeigt das Ergebnis, Doppelklick darauf bearbeitet wieder." },
      { label: "💾 Layout", text: "Die Anordnung wird lokal im Browser gespeichert." },
    ],
  },
  ueberblick: {
    title: "Was kann TT?",
    intro: "Die vollständige Funktionsliste von TT, dieselbe wie features.yml im Projekt. Nur lesen, nichts wird gespeichert.",
    sections: [
      { label: "🔎 Suchen", text: "Mehrere Wörter grenzen ein (»Quiz Bilder«). Beim Suchen sind alle Treffer aufgeklappt. Die Chips oben zeigen nur einen Bereich, etwa Simulationen." },
      { label: "▸ Aufklappen", text: "Ein Eintrag zeigt aufgeklappt, was das Werkzeug kann. »Alle auf« und »Alle zu« schalten alle sichtbaren Einträge." },
      { label: "🤖 Für KI", text: "»Für KI kopieren« legt die angezeigten Einträge als Markdown mit einer kurzen Anleitung in die Zwischenablage. In einen KI-Chat einfügen und fragen, etwa »Was passt für Chemie in Klasse 9?« oder »Was kann die Gleichungswaage?«. Jeder Eintrag hat einen eigenen Knopf. In TT selbst steckt keine KI." },
      { label: "⬇ Markdown", text: "Lädt dieselbe Auswahl als Datei herunter, etwa für Projektanträge oder zum Weitergeben." },
    ],
  },
  kompendium: {
    title: "Methoden-Kompendium",
    intro: "Nachschlagewerk mit Methoden aus Didaktik, Pädagogik und Psychologie — jede mit Ablauf, Stolpersteinen, Evidenzstufe und Quellen.",
    sections: [
      { label: "🔎 Finden", text: "Unter »Methoden« nach Kategorie, Phase (Einstieg, Hauptteil, Abschluss), Setting, Zielgruppe, Anwendungsgebiet, Evidenz oder Qualifikation filtern; eine Karte aufklappen zeigt den Ablauf." },
      { label: "📊 Evidenz", text: "Stark = mehrere Metaanalysen; mittel = positive Befunde mit Einschränkungen; begrenzt = wenig Forschung; Praxis = bewährtes Format ohne eigene Studien; umstritten = widersprüchliche Befunde." },
      { label: "★ Markieren", text: "Jede Karte lässt sich als ★ Favorit, 📌 Einarbeiten oder 🚫 Brauch ich nicht markieren (erneut klicken hebt auf). »Brauch ich nicht« wird ausgeblendet; der Filter »Meine Markierung« zeigt sie wieder. Markierungen werden im Konto gespeichert und sind auf jedem Gerät gleich." },
      { label: "⚠️ Qualifikation", text: "Methoden mit »Fachkraft« gehören in die Hand von Schulpsychologie oder Therapie; Lehrkräfte unterstützen und vermitteln." },
      { label: "📖 Mehr", text: "»Grundlagen« erklärt Planungsmodelle und Theorie, »Grafiken« zeigt die Übersichten, »Mythen-Check« räumt mit Lernstilen & Co. auf, »Quellen« listet alle Belege mit DOI." },
    ],
  },
  curriculum: {
    title: "Curriculinator",
    intro: "Das schulinterne Curriculum zwischen altem und neuem Lehrplan, je Klasse als Tabelle: Unterrichtseinheiten als Spalten, Kompetenzniveaus als Zeilen.",
    sections: [
      { label: "🗂️ Aufbau", text: "Je Klasse eine Tabelle: Spalten sind die Unterrichtseinheiten (mit Wochen), oben die Karten des alten Lehrplans (aufklappbar), dann die Zeilen G (dunkelrot), R (blau), H (grün), LB und GE mit unserem Inhalt und den zugeordneten neuen Karten, unten die Vorschläge aus dem neuen Lehrplan. Gelb = geändert (durchgestrichen fällt weg, blau kommt dazu), lila gestrichelt = liegt neu in einer anderen Klasse. Unter jedem Block: neue Inhalte, die noch keine Einheit hat." },
      { label: "🔎 Filter", text: "»Karten:« zeigt Karten beider Schularten, nur Regelschule oder nur Gymnasium — überall (alte Karten, Niveau-Zeilen, Vorschläge, Offen). »Bereiche« schränkt auf Bereiche ein (Physik z. B. Mechanik, Optik; Mathe z. B. Geometrie). Jede Karte trägt ihren Bereich als Chip, und »Offen in …« ist nach Bereichen gegliedert." },
      { label: "👁 Ansicht", text: "Klassen am ▾ neben »Klasse 5« zuklappen. Karten starten zugeklappt (nur Titel und Status); ▸ an der Karte klappt sie auf, »▾ alle auf« / »▸ alle zu« gelten für alle. »✓ Endfassung« blendet Durchgestrichenes, Markierungen und Hinweise aus — nur der neue Wortlaut bleibt, z. B. zum Vorstellen oder Drucken." },
      { label: "⚠ Konflikte", text: "Eine Einheit ist rot hinterlegt, wenn eine ihrer alten Karten entfällt oder ein Inhalt neu in eine andere Klasse gehört. »Nur Konflikte« blendet alles andere aus." },
      { label: "☰ Menü", text: "Oben links stehen nur Filter (Niveaus, Regelschule/Gymnasium, auf/zu, Endfassung, Bereiche, Konflikte, Suche). Alles andere liegt im ☰-Menü rechts: Plan umbenennen, kopieren, löschen; Einheiten aus Lehrplan, Vorschläge, KI-Zuordnung, Hochladen; »🗑 Alte Karten entfernen« nimmt die alten Lehrpläne samt Abgleich aus dem Plan (↶ macht es rückgängig, sicherer vorher eine Kopie); Material-Sammlung; Teilen und Export. ↶ Rückgängig bleibt daneben sichtbar." },
      { label: "📚 Einheiten", text: "»📚 Einheiten aus Lehrplan« legt je Lernbereich des neuen Lehrplans eine leere Unterrichtseinheit an; die Karten bleiben unter »Offen« und werden von Hand hineingezogen. Einheiten aus Doppeljahrgängen (5/6, 7/8) kommen in beide Klassen — nicht benötigte löschen; in 9/10 gilt die Klasse des Lehrplans. Erneut gedrückt legt der Knopf nur an, was noch fehlt. Ein neuer Plan aus Startvorlage oder Lehrplan-Datei bekommt die Einheiten gleich beim Anlegen." },
      { label: "↕ Zuordnen", text: "Karten aus dem Deck irgendwo in die Spalte einer Unterrichtseinheit ziehen — wo genau, ist egal: die Karte verteilt sich selbst auf G, R und H, und zwar nur so weit, wie ein Niveau etwas obendrauf legt (H ist die Basis; steht in R dasselbe wie in H, bleibt die Karte bei H). Fehlt einer Regelschul-Karte der H-Text, wird R nach H kopiert. Mehrere Karten: Strg-Klick wählt aus (»alle wählen« je Bereich), dann gemeinsam ziehen — oder Strg+C bzw. Strg+X (nimmt sie aus ihrer Einheit), Zelle der Ziel-Einheit anklicken, Strg+V. Strg+Z oder »↶ Rückgängig« macht die letzte eigene Änderung rückgängig, Esc hebt die Auswahl auf." },
      { label: "🔗 RS+GY zusammengeführt", text: "In Mathe und MBI sind die Karten von Regelschule und Gymnasium 2026 zu einer Karte je Kompetenz zusammengeführt (Kennzeichen H/R/G). H nennt die Grundkompetenz, R und G nur, was dazukommt (»+«); der Kartendialog zeigt den Originalwortlaut. Karten, zu denen es eine Simulation gibt, bringen sie schon als 📎 Material mit." },
      { label: "✎ Niveaus", text: "Lehrpläne nennen meist nur Gymnasial- und Realschulniveau. Karten und Einheiten lassen sich anklicken und um H, LB, GE ergänzen. Hauptschulniveau endet mit Klasse 9." },
      { label: "🤖 KI", text: "Auf der Startseite erstellt »Vorlage per KI erstellen« einen Prompt zum Erfassen der Lehrpläne (eine oder beide Schularten in einem JSON, mit oder ohne Vergleich zum alten Plan); die Antwort als .json speichern und bei »Neuer Plan → Aus Vorlage-Datei« hochladen. Im Plan ordnet »🤖 KI-Zuordnung« den Unterrichtseinheiten Karten zu; die Antwort über »⬆ Hochladen« einspielen — nur mitgeschickte Teile werden ersetzt." },
      { label: "📝 Tests & Klassenarbeiten", text: "Unter dem Kopf jeder Unterrichtseinheit: »+ Test / Klassenarbeit« legt einen Eintrag nur mit Namen an. Später verknüpft »🔗 verknüpfen« ihn mit einer Fragmente-Karte, einem Clipping oder einem Link; ▶ öffnet ihn. Klick auf den Namen benennt um." },
      { label: "📎 Material", text: "»+ Material« im Kopf einer Unterrichtseinheit, in der aufgeklappten Karte oder in ihrem Dialog, beliebig oft: eine Simulation, ein Werkzeug (TaskCrawler, Caputh, Bingo …), eine Fragmente-Pinnwand oder darin eine einzelne Karte bzw. ein Clipping, oder ein Link. Die Links stehen im Kopf der Einheit bzw. in der aufgeklappten Karte (zugeklappt: 📎 und Anzahl); ▶ öffnet sie in einem neuen Tab. Spiele mit Klassenbindung fragen vorher nach der Klasse. Im ☰-Menü unter »Material« legt die Auswahl eine Fragmente-Sammlung für den Plan fest — dann bietet die Auswahl nur deren Karten und Clippings an; die Wahl gilt für alle, die den Plan öffnen. »🗂️ Sammlung anlegen« legt eine Materialsammlung für alle Lehrkräfte an (Tabs Unterrichtsmaterial und Leistungskontrollen, Klassen und Unterrichtseinheiten als Kategorien, nur ein Admin löscht sie); später zieht »↻ Kategorien abgleichen« neue Einheiten nach, 🗂️ ↗ öffnet sie." },
      { label: "⬇ Export", text: "Word (.docx) und PDF für alle Klassen oder eine, SVG je Klasse: Endfassung wie eure Curricula — Unterrichtseinheiten mit Wochen als Zeilen, G | R | H | LB | GE als Spalten, euer Inhalt plus der Wortlaut der zugeordneten neuen Karten. Dazu die JSON-Vorlage zum Wiederhochladen." },
      { label: "👥 Teilen", text: "Alle Lehrkräfte sehen und bearbeiten jeden Plan; Änderungen anderer erscheinen nach wenigen Sekunden. Kolleg·innen ohne Konto kommen per QR als Gast (nur lesen oder mitbearbeiten). »⧉ Kopie« spielt eine Umstellung erst durch." },
    ],
  },
  stundenplaner: {
    title: "Stundenplaner",
    intro: "Verlaufsplanungen erstellen, Phasen strukturieren und mit Kolleg·innen teilen.",
    sections: [
      { label: "▶️ Starten", text: "»+ Neue Planung« (Titel, Fach, Klasse) öffnet den Editor zum Strukturieren der Phasen." },
      { label: "⬆️ Importieren", text: "»↑ Importieren« akzeptiert eingefügtes JSON oder eine .json-Datei." },
      { label: "🔗 Teilen", text: "Planungen mit Kolleg·innen teilen; geteilte Planungen erscheinen unter »Geteilt mit mir«." },
      { label: "📚 Methoden", text: "»+ Methode aus Kompendium« verknüpft bis zu 5 Methoden mit einer Phase; ein Klick auf die Methode öffnet sie im Kompendium." },
      { label: "📄 Export", text: "»📄 Export« erzeugt ein Dokument als PDF, Word oder LaTeX: Inhaltsverzeichnis, Verlaufstabelle, Phasen mit Methoden, Quellen. Verknüpfte Caputh-, TaskCrawler- und Challenge-Inhalte kommen mit Aufgaben, Lösungen und Differenzierung dazu. Vorher speichern." },
    ],
  },
  wettkampf: {
    title: "Wettkämpfe",
    intro: "Turniere erstellen, Spielpläne verwalten und Ergebnisse eintragen.",
    sections: [
      { label: "▶️ Starten", text: "»+ Neuer Wettkampf«: Typ wählen (K.O. / Jeder gegen Jeden / Paarungsturnier), Wertung, Punkte & Rangfolge — dann die Matches verwalten." },
      { label: "👤 Teilnehmer", text: "Aus Klassen/Schülern, mit manuellen Namen oder als Lehrerteam hinzufügen. Darunter Gruppen zuweisen (von Hand oder nach Klassenstufe)." },
      { label: "🏅 Wertungen", text: "Mehrere Wertungen gleichzeitig wählen (Gesamt, Gruppe, Klassenstufe, je auch ♂/♀). Jede hat ihre eigene Punktestaffel je Platz plus Restpunkte; die Punkte werden addiert." },
    ],
  },
  sportfest: {
    title: "Sportfest",
    intro: "Sportfest-Disziplinen, Ergebnisse und Punktevergabe.",
    sections: [
      { label: "🎯 Nutzung", text: "Hub mit Gesamt- und Disziplinranking. Unter »Ergebnisse erfassen« trägst du pro Klasse manuell ein; im Admin-Setup werden Disziplinen aktiviert." },
      { label: "🏅 Wertung", text: "Nach DLV-Wertungstabellen. Disziplinen: Sprint, Ausdauer, Weitsprung, Ballwurf." },
    ],
  },
  snap: {
    title: "Snap!",
    intro: "Der Blockeditor Snap! (Berkeley) läuft vollständig lokal — ohne Internet, ohne Konto bei snap.berkeley.edu.",
    sections: [
      { label: "▶️ Starten", text: "»Snap!« öffnen — der Editor erscheint direkt in der Seite. Kostüme, Klänge und Bibliotheken liegen mit auf dem Server." },
      { label: "💾 Speichern", text: "»Speichern« legt das Programm in TT ab, nicht als Datei im Download-Ordner. »Kopie…« speichert unter neuem Namen." },
      { label: "📂 Öffnen", text: "»Öffnen« listet die eigenen Programme; Schüler sehen zusätzlich die Vorlagen ihrer Klasse." },
      { label: "🧩 Vorlagen", text: "Ein Lehrer-Programm mit Klasse wird zur Vorlage: die Klasse öffnet es, speichert aber immer als eigene Kopie — das Original bleibt unberührt." },
      { label: "🔧 Einrichtung", text: "Snap! selbst wird einmalig mit »npm run fetch:snap« nach frontend/public/snap geholt (~90 MB, nicht im Repo)." },
    ],
  },
};
