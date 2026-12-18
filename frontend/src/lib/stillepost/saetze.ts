/** Startsätze für »Stille Post 3000«: lustig, harmlos, konkret; nur erfundene Namen. */
export const SAETZE: string[] = [
  "Der dicke Igel backt heute drei Kuchen für seine Freunde im Wald.",
  "Mia füttert jeden Morgen zwei freche Enten am kleinen Teich.",
  "Ein roter Hund malt blaue Sterne an die grüne Tafel.",
  "Im Regen tanzt der Hausmeister mit einem gelben Regenschirm über den Hof.",
  "Die Katze von Herrn Brandt schläft seit Montag auf dem warmen Computer.",
  "Heute gibt es in der Mensa Nudeln mit Käse und einen kalten Pudding.",
  "Tarek hat sein Pausenbrot verloren und findet es im Rucksack seiner Schwester.",
  "Drei Wolken ziehen langsam über das Dach der alten Schule.",
  "Die Lehrerin bringt einen riesigen Kürbis mit und nennt ihn Konrad.",
  "Ein kleiner Frosch springt auf ein Seerosenblatt und quakt ein langes Lied.",
  "Lena fährt mit ihrem Fahrrad durch die Pfütze und wird ganz nass.",
  "Auf dem Schulhof steht seit gestern ein Schneemann mit einer Schiffsmütze.",
  "Der Bäcker backt ein Brot in der Form eines lachenden Krokodils.",
  "Zwei Mäuse teilen sich ein Stück Käse und streiten über die größere Hälfte.",
  "Die Klasse 6b pflanzt am Freitag einen Apfelbaum hinter der Turnhalle.",
  "Ole kann pfeifen wie ein Vogel, und alle Tauben sitzen plötzlich bei ihm.",
  "Ein müder Bär sucht im Herbst eine warme Höhle und findet ein Sofa.",
  "Am Dienstag fällt der Bus aus, und alle laufen singend zur Schule.",
  "Die Sonne scheint auf den Marktplatz, und der Eisverkäufer verkauft zwanzig Kugeln.",
  "Frau Kowalski gießt die Blumen im Klassenzimmer mit einer Gießkanne in Entenform.",
  "Ein kleiner Roboter namens Pico räumt leise die Stifte vom Boden auf.",
  "Der Wind pustet Karims Hut auf das Dach der Bücherei.",
  "Im Zoo nimmt der Pinguin ein langes Bad und spritzt die Besucher nass.",
  "Nora backt Pfannkuchen, und die erste Portion landet leider an der Decke.",
  "Drei Schnecken machen ein Wettrennen quer über den nassen Gartenweg.",
  "Unser Hamster Krümel dreht jede Nacht fünfzig Runden in seinem Laufrad.",
  "Auf dem Dachboden findet Jonas eine alte Kiste voller bunter Murmeln.",
  "Die Schulband übt zum ersten Mal ein Lied mit Trommel und Flöte.",
  "Ein Stern fällt vom Himmel und landet leise im Garten der Familie Weber.",
  "Der Zug nach Hasenburg hat Verspätung, weil ein Schaf auf den Gleisen steht.",
  "Mattis baut aus Kartons ein Raumschiff und fliegt damit bis ins Wohnzimmer.",
  "Es schneit im Dezember so dicht, dass der Bus im Schneehaufen stecken bleibt.",
  "Der Opa von Elif erzählt jeden Abend eine Geschichte von einem fliegenden Kamel.",
  "In der Pause tauschen die Kinder bunte Sammelkarten mit Drachen und Zwergen.",
  "Eine Biene landet auf dem Mathebuch und summt eine leise Melodie.",
  "Der Schulgarten hat dieses Jahr eine Tomate, die so groß ist wie ein Ball.",
  "Paula lernt schwimmen und springt zum ersten Mal vom Dreimeterbrett.",
  "Ein Gewitter grollt über dem See, und die Enten verstecken sich im Schilf.",
  "Die Eule im alten Turm schaut nachts durch das Fenster in die Küche.",
  "Der Eismann Herr Lindner hat heute Erdbeere, Schokolade und Salzgurke im Angebot.",
  "Finn verkleidet sich als Ritter und verteidigt sein Frühstücksbrot gegen die Katze.",
  "Auf dem Bauernhof lernt das kleine Lamm Mathe und zählt bis sieben.",
  "Ein langer Regenbogen steht über der Schule, und alle laufen zum Fenster.",
  "Die Kinder der Klasse 5a basteln aus Papier einen riesigen Drachen für den Herbstwind.",
  "Der Briefträger bringt ein Paket mit einem Loch, aus dem es leise miaut.",
  "Frau Demir kocht eine Suppe mit Karotten, Linsen und einem Löffel Zimt.",
  "Im Park spielt ein alter Mann auf der Trompete, und die Spatzen hören zu.",
];

/** `n` verschiedene Sätze in zufälliger Reihenfolge. */
export function zufallsSaetze(n: number, zufall: () => number = Math.random): string[] {
  const kopie = [...SAETZE];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie.slice(0, Math.min(n, kopie.length));
}
