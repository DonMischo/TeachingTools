/** Teile von Schnecke, Corti-Organ und Hörbahn. Geteilte Teile (Schnecke, Hörnerv, Fenster) stehen in teileOhr.ts. */
import type { Ebene, Klasse, Region, System, Teil } from "../typen";

const t = (region: Region, system: System, ebene: Ebene, anzahl: 1 | 2) =>
  (id: string, de: string, la: string, klasse: Klasse, text: string): Teil => ({ id, de, la, system, ebene, region, anzahl, klasse, text });

const ohr = t("ohr", "sinne", "organe", 2), gefaess = t("ohr", "sinne", "gefaesse", 2), ohrNerv = t("ohr", "nerven", "nerven", 2);
const paar = t("gehirn", "nerven", "organe", 2), eins = t("gehirn", "nerven", "organe", 1);

export const TEILE_INNEN: Teil[] = [
  ohr("scala-vestibuli", "Vorhoftreppe", "Scala vestibuli", 8, "Der obere Gang der Schnecke. Er beginnt am ovalen Fenster und ist mit Flüssigkeit gefüllt, die der Steigbügel in Bewegung setzt."),
  ohr("scala-tympani", "Paukentreppe", "Scala tympani", 8, "Der untere Gang der Schnecke. Er endet am runden Fenster, das nachgibt, wenn die Flüssigkeit angestoßen wird."),
  ohr("lamina-basilaris", "Basilarmembran", "Lamina basilaris", 8, "Am Eingang der Schnecke schmal und straff, an der Spitze breit und locker. Darum schwingt jede Tonhöhe an einer anderen Stelle am stärksten."),
  ohr("helicotrema", "Schneckenloch", "Helicotrema", 10, "Die Öffnung an der Spitze der Schnecke. Hier gehen Vorhoftreppe und Paukentreppe ineinander über."),
  ohr("membrana-vestibularis", "Vestibularmembran", "Membrana vestibularis", 10, "Eine hauchdünne Haut, die den Schneckengang von der Vorhoftreppe trennt. Man nennt sie auch Reissner-Membran."),
  ohr("ductus-cochlearis", "Schneckengang", "Ductus cochlearis", 8, "Der mittlere Gang der Schnecke zwischen den beiden Treppen. In ihm liegt das Corti-Organ in einer besonderen Flüssigkeit."),
  gefaess("stria-vascularis", "Gefäßstreifen", "Stria vascularis", 10, "Eine Schicht mit vielen feinen Blutgefäßen an der Außenwand. Sie bildet die Flüssigkeit im Schneckengang."),
  ohr("ligamentum-spirale", "Spiralband", "Ligamentum spirale cochleae", 10, "Festes Bindegewebe an der Außenwand der Schnecke. An ihm ist die Basilarmembran außen befestigt."),
  ohr("cellula-pilosa-interna", "Innere Haarzelle", "Cellula pilosa interna", 8, "Eine birnenförmige Sinneszelle. Die inneren Haarzellen geben den größten Teil der Höreindrücke an den Hörnerv weiter."),
  ohr("cellulae-pilosae-externae", "Äußere Haarzellen", "Cellulae pilosae externae", 8, "Sie ziehen sich im Takt des Tons zusammen und verstärken so die Schwingung. Dadurch hörst du auch leise Töne."),
  ohr("cellulae-sustentantes", "Stützzellen", "Epitheliocyti sustentantes", 10, "Sie tragen die Haarzellen und halten sie auf der Basilarmembran an ihrem Platz."),
  ohr("cuniculus-internus", "Corti-Tunnel", "Cuniculus internus", 10, "Ein dreieckiger Gang zwischen zwei Reihen steifer Stützzellen mitten im Corti-Organ. Er ist mit Flüssigkeit gefüllt."),
  ohr("stereocilia", "Sinneshärchen", "Stereocilia", 8, "Feine Härchen auf den Haarzellen. Werden sie gebogen, entsteht ein Signal. Abgeknickte Härchen wachsen beim Menschen nicht nach."),
  ohr("membrana-tectoria", "Deckmembran", "Membrana tectoria", 8, "Eine gallertige Platte über den Haarzellen. Schwingt die Basilarmembran, schert sie die Sinneshärchen hin und her."),
  ohrNerv("ganglion-spirale", "Spiralganglion", "Ganglion spirale cochleae", 10, "Hier liegen die Zellkörper der Nervenzellen, die die Signale der Haarzellen in den Hörnerv leiten."),

  paar("cortex-cerebri", "Großhirnrinde", "Cortex cerebri", 8, "Die gefaltete äußere Schicht des Großhirns mit den Nervenzellkörpern. Hier wird dir bewusst, was deine Sinne melden."),
  paar("substantia-alba", "Weiße Substanz", "Substantia alba", 10, "Sie besteht vor allem aus Nervenfasern, die die Gebiete des Gehirns miteinander verbinden. Ihre fettreiche Hülle macht sie hell."),
  paar("cortex-auditivus", "Hörrinde", "Cortex auditivus", 8, "Sie liegt auf der Oberseite des Schläfenlappens. Erst hier erkennst du Geräusche, Melodien und Sprache."),
  paar("ventriculi-cerebri", "Hirnkammern", "Ventriculi cerebri", 10, "Hohlräume im Gehirn, die mit Hirnwasser gefüllt sind. Das Hirnwasser polstert das Gehirn."),
  paar("thalamus", "Thalamus", "Thalamus", 10, "Eine Schaltstelle im Zwischenhirn. Fast alle Sinnesmeldungen laufen hier durch, bevor sie die Großhirnrinde erreichen."),
  paar("corpus-geniculatum-mediale", "Mittlerer Kniehöcker", "Corpus geniculatum mediale", 10, "Die Station der Hörbahn im Thalamus. Von hier ziehen die Fasern weiter zur Hörrinde."),
  eins("mesencephalon", "Mittelhirn", "Mesencephalon", 10, "Der oberste Teil des Hirnstamms. Er steuert unter anderem Augenbewegungen und leitet Hör- und Seh-Meldungen weiter."),
  paar("colliculus-inferior", "Unterer Hügel", "Colliculus inferior", 10, "Eine Station der Hörbahn im Mittelhirn. Sie hilft zu erkennen, woher ein Geräusch kommt."),
  eins("pons", "Brücke", "Pons", 10, "Ein dicker Teil des Hirnstamms. Sie verbindet vor allem das Großhirn mit dem Kleinhirn."),
  paar("nucleus-olivaris-superior", "Obere Olive", "Nucleus olivaris superior", 10, "Hier treffen erstmals die Signale beider Ohren zusammen. Kleinste Unterschiede verraten die Richtung eines Geräuschs."),
  eins("medulla-oblongata", "Verlängertes Mark", "Medulla oblongata", 10, "Der unterste Teil des Gehirns, der ins Rückenmark übergeht. Er regelt unter anderem Atmung und Herzschlag."),
  paar("nuclei-cochleares", "Hörnervenkerne", "Nuclei cochleares", 10, "Die erste Schaltstelle der Hörbahn im Hirnstamm. Hier enden die Fasern des Hörnervs."),
  eins("cerebellum", "Kleinhirn", "Cerebellum", 8, "Es liegt unten am Hinterkopf und stimmt Bewegungen und Gleichgewicht fein ab."),
];
