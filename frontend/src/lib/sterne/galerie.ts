/** Galerie »Echte Bilder«: Texte. Dateien, Urheber und Lizenzen holt scripts/fetch-sterne.mjs (public/sterne/, bilder.json). */
import nachweise from "./bilder.json";
import type { FotoBereich, FotoBild, Nachweis } from "@/components/galerie/FotoGalerie";

export const BEREICHE: FotoBereich[] = [
  { id: "geburt", name: "Geburt", icon: "🌫️" }, { id: "sonne", name: "Unsere Sonne", icon: "☀️" }, { id: "riesen", name: "Riesen und Überriesen", icon: "🔴" },
  { id: "leise", name: "Leises Ende", icon: "💫" }, { id: "laut", name: "Lautes Ende", icon: "💥" }, { id: "reste", name: "Was übrig bleibt", icon: "⚫" },
];
const B = (id: string, bereich: string, titel: string, text: string): FotoBild => ({ id, bereich, titel, text });
export const GALERIE: FotoBild[] = [
  B("saeulen", "geburt", "Säulen der Schöpfung (Webb)", "Dichte Säulen aus Gas und Staub im Adlernebel, etwa 6500 Lichtjahre entfernt. In den Spitzen entstehen Sterne. Infrarotbild, die Farben wurden nachträglich zugeordnet."),
  B("klippen", "geburt", "Kosmische Klippen (Webb)", "Rand einer riesigen Höhle im Carinanebel. Junge heiße Sterne oberhalb des Bildes blasen das Gas weg. Infrarotbild mit zugeordneten Farben."),
  B("orion", "geburt", "Orionnebel (Hubble)", "Die nächste große Sternfabrik, etwa 1300 Lichtjahre entfernt. Unter dunklem Himmel siehst du sie mit bloßem Auge als Fleck unter den Gürtelsternen des Orion."),
  B("l1527", "geburt", "Protostern L1527 (Webb)", "Eine kosmische Sanduhr: In der Mitte wächst ein Stern, der noch nicht gezündet hat. Der dunkle Strich im Hals der Sanduhr ist der Schatten seiner Staubscheibe."),
  B("hh211", "geburt", "Strahlen eines Sternbabys (Webb)", "HH 211: Der junge Stern schleudert nach zwei Seiten Gas ins All. Er selbst ist hinter Staub verborgen. Er hat erst einen kleinen Teil der Sonnenmasse."),
  B("westerlund", "geburt", "Sternhaufen Westerlund 1 (Webb)", "Viele Sterne, zur selben Zeit entstanden, etwa 12 000 Lichtjahre entfernt. Darunter sind einige der größten bekannten. Die Zacken entstehen im Teleskop."),
  B("omega", "geburt", "Kugelsternhaufen Omega Centauri (Hubble)", "Sehr alte Sterne: Die schweren blauen sind längst verschwunden. Rote Punkte sind Riesen am Ende ihres Lebens."),
  B("sonne-sichtbar", "sonne", "Sonne mit Fleckengruppe (SDO)", "10. Mai 2024 im sichtbaren Licht. Die Fleckengruppe rechts unten ist über zehnmal so breit wie die Erde. Am selben Abend gab es Polarlicht über Deutschland."),
  B("sonne-magnet", "sonne", "Magnetkarte (SDO)", "Weiß und Schwarz zeigen die beiden Richtungen des Magnetfelds. Wo sie dicht nebeneinander liegen, sind die Flecken."),
  B("sonne-304", "sonne", "Bei etwa 50 000 °C (SDO)", "Extremes Ultraviolett, 30,4 Nanometer. Die Farbe Rot ist nur zugeordnet, unser Auge sieht dieses Licht nicht."),
  B("sonne-171", "sonne", "Bei etwa 600 000 °C (SDO)", "17,1 Nanometer. Gas folgt den Bögen des Magnetfelds."),
  B("sonne-193", "sonne", "Bei etwa 1,2 Millionen °C (SDO)", "19,3 Nanometer. Dunkle Stellen sind Löcher in der Korona, aus denen der Sonnenwind strömt."),
  B("sonne-131", "sonne", "Bei etwa 10 Millionen °C (SDO)", "13,1 Nanometer. Hier fallen Sonneneruptionen sofort auf."),
  B("auswurf", "sonne", "Ausbruch mit Erde zum Vergleich (SDO)", "31. August 2012: Gas schießt von der Sonne weg. Die Erde ist zum Größenvergleich hineinmontiert, so nah ist sie natürlich nicht."),
  B("beteigeuze-dunkel", "riesen", "Beteigeuze wird dunkel (ESO)", "Von Januar 2019 bis März 2020: Der rote Überriese im Orion verlor sichtbar an Helligkeit. Kein Computerbild, sondern die Oberfläche eines fremden Sterns."),
  B("beteigeuze-wolke", "riesen", "Staubwolke vor Beteigeuze (Zeichnung)", "So könnte es ausgesehen haben: Der Stern stößt heißes Gas aus, es kühlt ab und wird zu Staub, der das Licht verdeckt."),
  B("beteigeuze-begleiter", "riesen", "Begleiter von Beteigeuze (Zeichnung)", "Ein kleiner Stern pflügt durch die Hülle des Überriesen und zieht eine Spur aus dichterem Gas hinter sich her. Die Spur wurde mit Hubble gemessen, das Bild ist gezeichnet."),
  B("antares", "riesen", "Antares (ESO)", "Herz des Skorpions, rund 680-mal so breit wie die Sonne. Aufgenommen mit mehreren zusammengeschalteten Teleskopen in Chile."),
  B("rdoradus", "riesen", "Blasen auf R Doradus (ALMA)", "Riesige heiße Gasblasen steigen auf und sinken wieder ab. Eine einzige ist etwa 75-mal so breit wie die Sonne. Drei Bilder im Abstand von wenigen Wochen."),
  B("wohg64", "riesen", "WOH G64 (ESO)", "Einer der größten bekannten Sterne, in einer Nachbargalaxie 160 000 Lichtjahre entfernt. Um ihn liegt ein eiförmiger Kokon aus Staub."),
  B("wohg64-bild", "riesen", "WOH G64: Messung und Zeichnung", "Links die Messung, rechts eine Zeichnung davon. So siehst du, was man weiß und was dazugedacht ist."),
  B("etacarinae", "riesen", "Eta Carinae (Hubble)", "Ein Doppelstern mit zusammen über 100 Sonnenmassen. Beim Ausbruch um 1840 war er zeitweise einer der hellsten Sterne am Himmel."),
  B("wr124", "riesen", "Wolf-Rayet-Stern WR 124 (Webb)", "Ein sehr schwerer Stern bläst seine Hülle ab, schon etwa zehn Sonnenmassen. Danach ist sein heißes Inneres frei."),
  B("ringnebel", "leise", "Ringnebel (Webb)", "Hülle eines sonnenähnlichen Sterns, zwei Aufnahmen nebeneinander. Mit Planeten hat ein »planetarischer Nebel« nichts zu tun, der Name ist ein alter Irrtum."),
  B("suedring", "leise", "Südlicher Ringnebel (Webb)", "In der Mitte stehen zwei Sterne. Der schwächere hat die Hülle abgestoßen."),
  B("helix", "leise", "Helixnebel (Hubble)", "Einer der nächsten planetarischen Nebel, etwa 650 Lichtjahre entfernt. Du schaust fast genau von oben in eine Röhre aus Gas."),
  B("schmetterling", "leise", "Herz des Schmetterlingsnebels (Webb und ALMA)", "Ein dicker Staubring verdeckt den Reststern in der Mitte. Er gehört zu den heißesten, die man kennt."),
  B("casa", "laut", "Cassiopeia A (Webb)", "Rest eines Sterns, dessen Explosion man vor rund 350 Jahren hätte sehen können. Die Trümmer fliegen immer noch auseinander."),
  B("krebs-hubble", "laut", "Krebsnebel (Hubble)", "Im Jahr 1054 notierten chinesische Astronomen einen neuen Stern, sogar am Tag zu sehen. Das hier ist davon übrig."),
  B("krebs-webb", "laut", "Krebsnebel (Webb)", "Derselbe Nebel im Infraroten. Vergleiche ihn mit dem Hubble-Bild: Jedes Teleskop zeigt etwas anderes."),
  B("sn1987a", "laut", "Supernova 1987A (Webb)", "1987 explodierte ein Stern in einer Nachbargalaxie. Der Ring aus Perlen ist älteres Gas, das von der Druckwelle getroffen wird."),
  B("ngc1637", "laut", "Vorher und nachher: SN 2025pht (Hubble und Webb)", "In dieser Galaxie explodierte 2025 ein Stern. Auf älteren Webb-Bildern ist er noch zu finden, stark von Staub verhüllt."),
  B("sirius", "reste", "Sirius und sein Weißer Zwerg (Hubble)", "Der kleine Punkt links unten ist Sirius B: so groß wie die Erde, so schwer wie die Sonne. Für das Foto wurde Sirius A stark überbelichtet."),
  B("neutronensterne", "reste", "Arten von Neutronensternen (Schaubild)", "Magnetar, Pulsar und eine Mischung aus beiden. Ein Pulsar blinkt für uns, weil sein Strahl uns bei jeder Drehung streift, wie bei einem Leuchtturm."),
  B("magnetar", "reste", "Magnetar (Zeichnung)", "Neutronenstern mit extrem starkem Magnetfeld, das ihn auseinanderreißen und Material wegschleudern kann."),
  B("scheibe", "reste", "Schwarzes Loch, gerechnet (NASA)", "Eine Rechnung, kein Foto: Die Schwerkraft verbiegt das Licht so stark, dass du die Rückseite der Scheibe über dem Loch siehst."),
  B("m87", "reste", "Erstes Bild eines Schwarzen Lochs", "2019 veröffentlicht: Das Loch in der Galaxie M87 hat 6,5 Milliarden Sonnenmassen. Es ist also nicht aus einem einzelnen Stern entstanden."),
  B("sgra", "reste", "Schwarzes Loch in unserer Milchstraße", "Sagittarius A*, etwa 4 Millionen Sonnenmassen. Die Linien zeigen, wie das Licht schwingt, und verraten das Magnetfeld."),
];
const N = nachweise as Record<string, Omit<Nachweis, "quelle">>;
export const nachweisFuer = (id: string): Nachweis | undefined => N[id] && { ...N[id], quelle: "Originalseite" };

/** Zwei Lebenswege zum Ordnen, jede Stufe mit mehreren passenden Bildern */
export const WEGE = [
  { id: "leicht", name: "Ein Stern wie die Sonne", stufen: [["Gaswolke", ["klippen", "orion"]], ["Protostern", ["l1527", "hh211"]], ["Hauptreihe", ["sonne-sichtbar", "sonne-171"]], ["Roter Riese", ["rdoradus"]], ["Planetarischer Nebel", ["ringnebel", "helix", "suedring"]], ["Weißer Zwerg", ["sirius"]]] },
  { id: "schwer", name: "Ein Stern mit 15 Sonnenmassen", stufen: [["Gaswolke", ["saeulen", "klippen"]], ["Protostern", ["hh211", "l1527"]], ["Junger Haufen mit hellen Sternen", ["westerlund"]], ["Roter Überriese", ["antares", "beteigeuze-dunkel"]], ["Reste der Supernova", ["casa", "krebs-hubble", "sn1987a"]], ["Neutronenstern", ["neutronensterne", "magnetar"]]] },
] as const;
