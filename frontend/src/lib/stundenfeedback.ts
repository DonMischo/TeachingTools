// Stundenfeedback: Katalog zum »Bogen zur Unterrichtsbeobachtung«.
//
// Aufbau nach der Handreichung »Kriteriengeleitete Unterrichtsbeobachtung« der
// Erfurt School of Education (Universität Erfurt) und der Staatlichen
// Studienseminare in Thüringen (Arbeitsstand Mai 2017), gegliedert nach den
// KMK-Kompetenzbereichen. Titel und Beobachtungsschwerpunkte sind in eigenen
// Worten gefasst. Die Kurztitel müssen zu KOMPETENZEN in
// api/stundenfeedback_export.py passen.

export type Bereich = "unterrichten" | "erziehen" | "beurteilen" | "innovieren";

export const BEREICHE: [Bereich, string][] = [
  ["unterrichten", "Unterrichten"],
  ["erziehen", "Erziehen"],
  ["beurteilen", "Beurteilen"],
  ["innovieren", "Innovieren"],
];

export type Kompetenz = { nr: number; bereich: Bereich; titel: string; schwerpunkte: string[] };

export const KOMPETENZEN: Kompetenz[] = [
  { nr: 1, bereich: "unterrichten", titel: "Unterricht fach- und sachgerecht planen und fachlich korrekt durchführen", schwerpunkte: [
    "bezieht sich auf den Lehrplan und dessen Kompetenzbereiche",
    "knüpft an die Lernvoraussetzungen an und differenziert das Lernangebot",
    "gliedert den Lernprozess in erkennbare Phasen (aufnehmen, verarbeiten, wiedergeben, kontrollieren)",
    "wählt Lehrformen und Methoden passend zu Ziel und Inhalt",
    "formuliert Arbeitsaufträge, Erklärungen und Impulse klar und eindeutig",
    "greift das Vorwissen der SuS auf",
    "hat Material und Tafelbild vorbereitet",
    "sichert viel echte Lernzeit für das Erreichen der Ziele",
  ] },
  { nr: 2, bereich: "unterrichten", titel: "Lernsituationen gestalten, motivieren, Zusammenhänge herstellen und Gelerntes nutzen lassen", schwerpunkte: [
    "regt die SuS zu eigenem Tun an",
    "überträgt den SuS Verantwortung für ihr Lernen",
    "lässt SuS eigene Ziele setzen und bestärkt sie mit positiver Rückmeldung",
    "greift Ideen der SuS auf und führt sie weiter",
    "lässt unterschiedliche Arbeitstempi zu",
    "gibt Zeit zum Ausprobieren und Entdecken",
    "sichert die Ergebnisse",
    "lässt Lösungen vorstellen und bespricht sie mit der Klasse",
    "lässt verschiedene Lernwege zu",
    "ermöglicht allen SuS, sich nach ihren Möglichkeiten einzubringen",
    "hilft gezielt und verständlich",
    "schafft ein vertrauensvolles Lern- und Arbeitsklima",
    "prüft und würdigt Ergebnisse, Hausaufgaben und angemessenes Verhalten",
  ] },
  { nr: 3, bereich: "unterrichten", titel: "Selbstbestimmtes Lernen und Arbeiten fördern", schwerpunkte: [
    "nutzt offene und kooperative Lernformen",
    "stellt passendes Material und differenzierte Aufgaben bereit",
    "achtet darauf, dass alle bei der Sache sind und die Aufgaben verstehen",
    "stellt Aufgaben, die Selbstorganisation verlangen",
    "richtet Helfersysteme und Selbstkontrolle ein",
    "fördert Starke und Schwächere nach ihren Fähigkeiten",
    "pflegt einen fehlerfreundlichen Umgang",
    "nutzt Reflexionsmethoden, um die Feedbackkultur zu entwickeln",
  ] },
  { nr: 4, bereich: "erziehen", titel: "Soziale und kulturelle Lebensbedingungen kennen und die individuelle Entwicklung begleiten", schwerpunkte: [
    "kennt die soziale und kulturelle Vielfalt der Lerngruppe und berücksichtigt sie",
    "greift Lebenswelten der SuS auf, um Verständnis füreinander zu fördern",
    "beobachtet und dokumentiert die Entwicklung einzelner SuS",
    "arbeitet mit pädagogischen und sonderpädagogischen Förderplänen",
  ] },
  { nr: 5, bereich: "erziehen", titel: "Werte und Normen vermitteln, selbstbestimmtes Urteilen und Handeln unterstützen", schwerpunkte: [
    "ermöglicht demokratische Mitbestimmung",
    "beteiligt SuS an Planung und Umsetzung des Unterrichts",
    "wählt Sozial- und Lernformen, in denen SuS ihre Kompetenzen entwickeln",
    "pflegt verbindliche Rituale und Regeln, die das Lernen stützen",
    "fördert wertschätzendes Feedback",
    "sorgt für gegenseitigen Respekt",
    "unterstützt eine lernförderliche Fehler- und Hilfekultur",
  ] },
  { nr: 6, bereich: "erziehen", titel: "Lösungen für Schwierigkeiten und Konflikte in Schule und Unterricht finden", schwerpunkte: [
    "erkennt Störungen und Konflikte früh",
    "reagiert angemessen und wirksam auf Störungen",
    "greift Konflikte auf und bespricht sie mit den SuS",
    "zeigt Wege zur Konfliktlösung",
    "ermutigt SuS, eine eigene Meinung zu bilden und zu äußern",
    "fördert Einfühlungsvermögen",
    "sorgt für eine angenehme Arbeitsatmosphäre",
    "kommuniziert situationsangemessen",
  ] },
  { nr: 7, bereich: "beurteilen", titel: "Lernvoraussetzungen und Lernprozesse diagnostizieren, gezielt fördern und beraten", schwerpunkte: [
    "ermittelt Lernstände mit verschiedenen Diagnoseverfahren",
    "vereinbart daraus mit SuS und Eltern Förderziele und Maßnahmen",
    "fördert gezielt und hilft beim Aufbau von Lernstrategien",
    "beobachtet, berät und dokumentiert Lernfortschritte",
    "leitet zur Reflexion von Lernwegen und Ergebnissen an",
    "erkennt Begabungen und fördert sie",
  ] },
  { nr: 8, bereich: "beurteilen", titel: "Leistungen nach transparenten Maßstäben erfassen", schwerpunkte: [
    "trennt Lern- und Leistungssituationen",
    "nutzt verschiedene kompetenzorientierte Formen der Leistungsfeststellung",
    "macht Bewertungskriterien transparent",
    "bespricht die Leistungserwartungen mit den SuS",
    "gibt motivierende Rückmeldung",
    "setzt Selbst- und Fremdeinschätzung ein",
    "misst Rückmeldungen am individuellen Fortschritt und gibt konkrete nächste Schritte",
    "zieht aus Lernkontrollen Folgerungen für den weiteren Unterricht",
  ] },
  { nr: 9, bereich: "innovieren", titel: "Den besonderen Anforderungen des Berufs als öffentliches Amt gerecht werden", schwerpunkte: [
    "geht mit Belastungen um",
    "setzt Zeit und Arbeitsmittel überlegt ein",
    "nutzt kollegiale Beratung",
    "gestaltet Klassen- und Schulleben mit SuS und Eltern",
    "arbeitet verlässlich mit dem Kollegium zusammen",
  ] },
  { nr: 10, bereich: "innovieren", titel: "Den Beruf als ständige Lernaufgabe verstehen", schwerpunkte: [
    "kennt Verfahren der Evaluation und des Feedbacks",
    "arbeitet gezielt an der Qualität des eigenen Unterrichts",
    "reflektiert Unterricht und Lehrerrolle",
    "bespricht Erfahrungen und Probleme im Kollegium",
    "bildet sich fort",
    "ist offen für gegenseitige Hospitationen",
    "kennt Fachliteratur, Bildungsforschung und bildungspolitische Entwicklungen",
    "zieht aus der Reflexion der eigenen Entwicklung Konsequenzen",
  ] },
  { nr: 11, bereich: "innovieren", titel: "Schulische Projekte und Vorhaben mitplanen und umsetzen", schwerpunkte: [
    "wirkt in schulischen Gremien mit",
    "arbeitet mit außerschulischen Partnern zusammen",
    "unterstützt schulische Vorhaben und Projekte",
  ] },
];

// Gesprächsanfänge für das Auswertungsgespräch
export const IMPULSFRAGEN = [
  "Woran war zu erkennen, dass …?",
  "Woran lässt sich Erfolg oder Misserfolg festmachen?",
  "Woran haben die SuS gemerkt, dass …?",
  "Was hat den SuS geholfen, …?",
  "Wodurch haben Sie erreicht, dass …?",
  "Wie haben die SuS … erlebt?",
  "Welche Äußerungen der SuS zeigten, dass …?",
  "Wozu diente …?",
  "Was wäre passiert, wenn …?",
];

export const QUELLE = "Grundlage: »Kriteriengeleitete Unterrichtsbeobachtung«, gemeinsame Handreichung der Erfurt School of Education (Universität Erfurt) und der Staatlichen Studienseminare in Thüringen, Arbeitsstand Mai 2017. Schwerpunkte in eigenen Worten.";

export const MAX_SCHWERPUNKTE = 8;
