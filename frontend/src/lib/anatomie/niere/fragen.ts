/** Vier Fragen zur Niere; die falschen Antworten schicken zurück zum Bild oder zum Regler. */
import type { Frage } from "../typen";

export const FRAGEN: Frage[] = [
  {
    frage: "Warum sind im Urin normalerweise keine Blutkörperchen?",
    antworten: ["Sie sind zu groß für den Filter.", "Das Kanälchen holt sie alle zurück.", "Sie lösen sich in der Niere auf."],
    richtig: 0,
    falsch: ["", "Sieh dir im dritten Bild an, wo die roten Scheiben bleiben. Kommen sie überhaupt ins Kanälchen?", "In der Niere löst sich nichts davon auf. Verfolge die roten Scheiben im dritten Bild."],
    grund: "Das Gefäßknäuel wirkt wie ein feines Sieb. Blutkörperchen und große Eiweiße bleiben im Blut.",
  },
  {
    frage: "Was passiert mit der Glukose (Traubenzucker) im Filtrat?",
    antworten: ["Sie fließt mit dem Urin ab.", "Sie bleibt schon im Gefäßknäuel hängen.", "Sie geht gleich im ersten Abschnitt zurück ins Blut."],
    richtig: 2,
    falsch: ["Verfolge die goldenen Sechsecke. Kommt eines bis ins Sammelrohr?", "Glukose ist klein und geht durch den Filter. Sieh dir die goldenen Sechsecke hinter der Kapsel an.", ""],
    grund: "Die Glukose wird gefiltert und dann vollständig zurückgeholt. So geht dem Körper keine Energie verloren.",
  },
  {
    frage: "Du hast viel getrunken. Wie sieht der Urin dann meist aus?",
    antworten: ["wenig und dunkel", "viel und hell", "so wie immer"],
    richtig: 1,
    falsch: ["Stelle den Regler »Wie viel hast du getrunken?« auf viel und sieh dir das Glas an.", "", "Probiere im dritten Bild beide Enden des Reglers aus."],
    grund: "Das Sammelrohr holt dann weniger Wasser zurück. Der Urin wird mehr und dünner, darum heller.",
  },
  {
    frage: "Die Nieren filtern rund 180 Liter am Tag und holen 99 % zurück. Wozu erst so viel?",
    antworten: ["Damit das Blut dabei abkühlt.", "So wird das Blut oft durchgesiebt, und nur Nötiges geht zurück.", "Damit die Blase immer voll ist."],
    richtig: 1,
    falsch: ["Zum Kühlen ist die Niere nicht da. Sieh dir an, welche Teilchen zurückgehen und welche nicht.", "", "Die Blase füllt sich nur mit dem kleinen Rest. Sieh dir den Balken 180 zu 1,5 an."],
    grund: "Alles Kleine wird erst einmal herausgefiltert. Was der Körper braucht, holt er gezielt zurück. Der Rest, auch Abfall wie Harnstoff, geht mit dem Urin.",
  },
];
