import type { Frage } from "./auftraege";

export interface Versuch { id: string; titel: string; aufbau: string; vorher: Frage; ergebnis: string; warum: Frage; schaltetFrei: string }

export const VERSUCHE: Record<string, Versuch> = {
  kalkwasser: {
    id: "kalkwasser",
    titel: "Atemluft trifft Kalkwasser",
    aufbau: "Im Labor steht ein Glas mit klarem Kalkwasser, das ist Löschkalk in Wasser gelöst. Eine Pumpe leitet Luft aus dem Schlafraum hindurch.",
    vorher: {
      frage: "Was wird mit dem klaren Kalkwasser geschehen?",
      richtig: "trueb",
      wahl: [
        { id: "klar", text: "Es bleibt klar", antwort: "Du hast vermutet, dass es klar bleibt." },
        { id: "trueb", text: "Es wird trüb", antwort: "Du hast vermutet, dass es trüb wird." },
        { id: "blau", text: "Es wird blau", antwort: "Du hast vermutet, dass es blau wird." },
      ],
    },
    ergebnis: "Das Wasser wird milchig trüb. Nach einer Weile sinkt ein weißes Pulver auf den Boden.",
    warum: {
      frage: "Woher kommt das weiße Pulver?",
      richtig: "kalkstein",
      wahl: [
        { id: "staub", text: "Die Pumpe hat Staub aus dem Schlafraum ins Glas geblasen.", antwort: "Zur Probe wurde Luft ohne Kohlenstoffdioxid durchgeleitet: Das Wasser blieb klar. Staub ist es also nicht." },
        { id: "sauerstoff", text: "Der Sauerstoff in der Luft ist fest geworden.", antwort: "Mit reinem Sauerstoff bleibt Kalkwasser klar. Es muss ein anderer Teil der Luft sein." },
        { id: "kalkstein", text: "Kohlenstoffdioxid und gelöster Kalk wurden zu festem Kalkstein.", antwort: "Genau. Das Kohlenstoffdioxid ist nicht verschwunden, es steckt jetzt im Kalkstein: Ca(OH)₂ + CO₂ → CaCO₃ + H₂O." },
      ],
    },
    schaltetFrei: "Der Kalkwäscher ist jetzt baubar.",
  },
  hofmann: {
    id: "hofmann",
    titel: "Strom trifft Wasser",
    aufbau: "Zwei Glasröhren sind mit Wasser gefüllt, darin ist etwas Salz gelöst, damit es den Strom leitet. In jeder Röhre steckt ein Pol einer Stromquelle. Was oben als Gas ankommt, sammelt sich.",
    vorher: {
      frage: "Der Strom wird eingeschaltet. An welchem Pol sammelt sich mehr Gas?",
      richtig: "minus",
      wahl: [
        { id: "gleich", text: "An beiden gleich viel", antwort: "Du hast vermutet, dass es gleich viel ist." },
        { id: "minus", text: "Am Minuspol doppelt so viel", antwort: "Du hast auf den Minuspol getippt." },
        { id: "plus", text: "Am Pluspol doppelt so viel", antwort: "Du hast auf den Pluspol getippt." },
      ],
    },
    ergebnis: "Am Minuspol sind es 10 mL Gas, am Pluspol nur 5 mL. Ein glimmender Holzspan flammt im Gas vom Pluspol hell auf: Das ist Sauerstoff. Das andere Gas ist Wasserstoff.",
    warum: {
      frage: "Warum entsteht doppelt so viel Wasserstoff wie Sauerstoff?",
      richtig: "formel",
      wahl: [
        { id: "leicht", text: "Wasserstoff ist leichter und dehnt sich deshalb weiter aus.", antwort: "Gleich viele Gasteilchen brauchen bei gleicher Temperatur und gleichem Druck gleich viel Platz, egal wie schwer sie sind. Es müssen also wirklich doppelt so viele Teilchen sein." },
        { id: "formel", text: "In jedem Wasserteilchen stecken zwei Wasserstoffatome, aber nur ein Sauerstoffatom.", antwort: "Genau, das verrät schon die Formel H₂O. Der Strom zerlegt das Wasser: 2 H₂O → 2 H₂ + O₂." },
        { id: "strom", text: "Durch den Minuspol fließt mehr Strom.", antwort: "Der Stromkreis hat keine Abzweigung, durch beide Pole fließt gleich viel. Schau dir die Formel von Wasser an." },
      ],
    },
    schaltetFrei: "Der Elektrolyseur ist jetzt baubar.",
  },
  brennen: {
    id: "brennen",
    titel: "Kalkstein glühen",
    aufbau: "Auf einer feuerfesten Waage liegen 100 g trockener Kalkstein. Ein Ofen erhitzt ihn auf 900 °C, danach kühlt er wieder ab.",
    vorher: {
      frage: "Was zeigt die Waage nach dem Abkühlen?",
      richtig: "weniger",
      wahl: [
        { id: "gleich", text: "Immer noch 100 g", antwort: "Du hast vermutet, dass es 100 g bleiben." },
        { id: "weniger", text: "Deutlich weniger als 100 g", antwort: "Du hast vermutet, dass es weniger wird." },
        { id: "mehr", text: "Mehr als 100 g", antwort: "Du hast vermutet, dass es mehr wird." },
      ],
    },
    ergebnis: "Es sind nur noch 56 g. Das Gas, das beim Glühen entwich, wurde durch Kalkwasser geleitet: Es wurde trüb.",
    warum: {
      frage: "Wo sind die fehlenden 44 g?",
      richtig: "gas",
      wahl: [
        { id: "hitze", text: "Heiße Dinge sind leichter.", antwort: "Gewogen wurde nach dem Abkühlen, und es blieben 56 g. Etwas muss den Stein verlassen haben." },
        { id: "wasser", text: "Es war Wasser im Stein, das verdampft ist.", antwort: "Der Stein war trocken. Und denk an den ersten Versuch: Welches Gas macht Kalkwasser trüb?" },
        { id: "gas", text: "Sie sind als Kohlenstoffdioxid entwichen.", antwort: "Genau: CaCO₃ → CaO + CO₂. Gibt man Wasser zum gebrannten Kalk, entsteht wieder Löschkalk, und der Wäscher kann von vorn anfangen." },
      ],
    },
    schaltetFrei: "Der Kalkofen ist jetzt baubar.",
  },
  flaeche: {
    id: "flaeche",
    titel: "Warmes Wasser im kalten Meer",
    aufbau: "Zweimal ein Liter Wasser mit 60 °C wird für fünf Minuten ins 4 °C kalte Meer gehängt: einmal in einer Kupferkugel, einmal in einem langen, dünnen Kupferrohr.",
    vorher: {
      frage: "Welches Wasser ist danach kälter?",
      richtig: "rohr",
      wahl: [
        { id: "kugel", text: "Das in der Kugel", antwort: "Du hast auf die Kugel getippt." },
        { id: "rohr", text: "Das im Rohr", antwort: "Du hast auf das Rohr getippt." },
        { id: "gleich", text: "Beide sind gleich kalt", antwort: "Du hast vermutet, dass beide gleich kalt sind." },
      ],
    },
    ergebnis: "In der Kugel sind es noch 35 °C, im Rohr nur noch 5 °C.",
    warum: {
      frage: "Warum kühlt das Wasser im Rohr schneller ab?",
      richtig: "flaeche",
      wahl: [
        { id: "kaelte", text: "Durch das Rohr kommt mehr Kälte herein.", antwort: "Kälte ist kein Stoff. Es wandert immer Wärme vom Warmen zum Kalten, hier also hinaus ins Meer. Was macht ihr den Weg im Rohr leichter?" },
        { id: "material", text: "Das Rohr ist aus besserem Material.", antwort: "Beide sind aus Kupfer. Vergleiche, wie viel Wand das Meer berührt." },
        { id: "flaeche", text: "Es berührt über eine viel größere Fläche das kalte Meer.", antwort: "Genau. Große Fläche und großer Temperaturunterschied: So fließt viel Wärme. Je kälter das Wasser wird, desto langsamer geht es." },
      ],
    },
    schaltetFrei: "Der Wärmetauscher ist jetzt baubar.",
  },
  schwelle: {
    id: "schwelle",
    titel: "Zwei Regeln für eine Heizung",
    aufbau: "Zwei gleiche Wassertanks werden geheizt. Regel A: WENN unter 20 °C DANN an, WENN über 20 °C DANN aus. Regel B: WENN unter 19 °C DANN an, WENN über 21 °C DANN aus.",
    vorher: {
      frage: "Welche Heizung schaltet in einer Stunde öfter?",
      richtig: "a",
      wahl: [
        { id: "a", text: "Die mit Regel A", antwort: "Du hast auf Regel A getippt." },
        { id: "b", text: "Die mit Regel B", antwort: "Du hast auf Regel B getippt." },
        { id: "gleich", text: "Beide gleich oft", antwort: "Du hast vermutet, dass beide gleich oft schalten." },
      ],
    },
    ergebnis: "Regel A schaltet 74-mal in der Stunde, Regel B nur 4-mal.",
    warum: {
      frage: "Regel B schont den Schalter. Was ist der Preis dafür?",
      richtig: "schwankt",
      wahl: [
        { id: "strom", text: "Die Heizung braucht viel mehr Strom.", antwort: "Beide Tanks sind im Mittel 20 °C warm und verlieren gleich viel Wärme. Also muss auch gleich viel nachgeheizt werden." },
        { id: "schwankt", text: "Die Temperatur schwankt stärker.", antwort: "Genau, zwischen 19 und 21 °C statt eng um 20 °C. Wie weit die Schwellen auseinanderliegen dürfen, hängt davon ab, wie viel Schwankung erträglich ist." },
        { id: "nichts", text: "Es gibt keinen, Regel B ist immer besser.", antwort: "Schau auf die Kurven: Wie weit entfernt sich die Temperatur von 20 °C?" },
      ],
    },
    schaltetFrei: "Du kannst die Schwellen der Regler jetzt selbst einstellen.",
  },
  licht: {
    id: "licht",
    titel: "Bläschen zählen bei der Wasserpest",
    aufbau: "Eine Wasserpest steht im Wasser und gibt unter der Lampe Sauerstoffbläschen ab. Mit einer Lampe sind es 10 in der Minute, mit zwei Lampen 20. Jetzt werden es vier Lampen.",
    vorher: {
      frage: "Wie viele Bläschen sind es mit vier Lampen?",
      richtig: "kaum",
      wahl: [
        { id: "doppelt", text: "Etwa 40", antwort: "Du hast auf 40 getippt." },
        { id: "kaum", text: "Kaum mehr als 20", antwort: "Du hast vermutet, dass es kaum mehr werden." },
        { id: "null", text: "Gar keine mehr", antwort: "Du hast vermutet, dass sie aufhört." },
      ],
    },
    ergebnis: "Mit vier Lampen sind es nur 22. Dann wird etwas Mineralwasser mit Kohlensäure dazugegeben: Jetzt sind es 38.",
    warum: {
      frage: "Warum halfen mehr Lampen erst nach dem Mineralwasser?",
      richtig: "co2",
      wahl: [
        { id: "co2", text: "Vorher fehlte der Pflanze Kohlenstoffdioxid.", antwort: "Genau. Licht allein reicht nicht: Aus Kohlenstoffdioxid und Wasser baut die Pflanze ihre Nahrung. Was am knappsten ist, bestimmt das Tempo." },
        { id: "blasen", text: "Die neuen Bläschen sind nur die Kohlensäure.", antwort: "Zur Probe wurde das Gas gesammelt: Ein glimmender Span flammt darin auf. Es ist also wirklich mehr Sauerstoff." },
        { id: "warm", text: "Die Lampen mussten sich erst warm brennen.", antwort: "Auch nach einer Stunde blieb es bei 22. Was kam mit dem Mineralwasser dazu?" },
      ],
    },
    schaltetFrei: "Das Algenbecken ist jetzt baubar.",
  },
};
