/** Neue Teile im Blatt »Fortpflanzung«. */
import type { Klasse, Teil } from "../typen";

const t = (klasse: Klasse, id: string, de: string, la: string, text: string, anzahl: 1 | 2 = 1): Teil =>
  ({ id, de, la, system: "fortpflanzung", ebene: "organe", region: "rumpf", anzahl, klasse, text });

export const FORTPFLANZUNG_TEILE: Teil[] = [
  t(6, "uterus", "Gebärmutter", "Uterus", "Ein hohles Organ mit einer dicken Muskelwand, etwa so geformt wie eine umgedrehte Birne. In ihr kann ein Kind heranwachsen."),
  t(6, "endometrium", "Gebärmutterschleimhaut", "Endometrium", "Die innere Schicht der Gebärmutter. Sie wird in jedem Zyklus dicker. Ohne Befruchtung wird sie mit der Blutung abgestoßen."),
  t(8, "cervix-uteri", "Gebärmutterhals", "Cervix uteri", "Der untere, schmale Teil der Gebärmutter. Er führt in die Scheide."),
  t(8, "ostium-uteri", "Muttermund", "Ostium uteri", "Die Öffnung des Gebärmutterhalses zur Scheide. In der Schwangerschaft bleibt er verschlossen."),
  t(6, "vagina", "Scheide", "Vagina", "Ein dehnbarer Muskelschlauch von der Gebärmutter nach außen. Durch sie fließt die Blutung ab."),
  t(6, "tuba-uterina", "Eileiter", "Tuba uterina", "Er nimmt die Eizelle mit seinem gefransten Trichter auf und bringt sie zur Gebärmutter. Meist findet hier die Befruchtung statt.", 2),
  t(6, "ovarium", "Eierstock", "Ovarium", "Hier reifen die Eizellen. Er bildet die Hormone Östrogen und Progesteron.", 2),
  t(8, "folliculus-ovaricus", "Eibläschen", "Folliculus ovaricus", "Ein Bläschen im Eierstock, in dem eine Eizelle reift. Es wird auch Follikel genannt.", 2),
  t(8, "corpus-luteum", "Gelbkörper", "Corpus luteum", "Er entsteht nach dem Eisprung aus dem Rest des Eibläschens und bildet Progesteron.", 2),
  t(6, "ovocytus", "Eizelle", "Ovocytus", "Etwa 0,1 mm groß, gerade so mit bloßem Auge zu sehen. Nach dem Eisprung kann sie etwa 12 bis 24 Stunden befruchtet werden."),
  t(6, "ligamentum-genitale", "Halteband", "Ligamentum", "Bänder halten Gebärmutter und Eierstöcke an ihrem Platz.", 2),
  t(6, "testis", "Hoden", "Testis", "Hier entstehen die Spermien und das Hormon Testosteron. Viele Millionen Spermien werden jeden Tag gebildet.", 2),
  t(8, "epididymis", "Nebenhoden", "Epididymis", "Ein langer, stark gewundener Gang am Hoden. Hier reifen die Spermien und werden gespeichert.", 2),
  t(6, "scrotum", "Hodensack", "Scrotum", "In ihm liegen die Hoden außerhalb des Bauches. Dort sind sie etwa 2 bis 4 °C kühler."),
  t(6, "ductus-deferens", "Samenleiter", "Ductus deferens", "Er bringt die Spermien vom Nebenhoden hinter der Harnblase entlang zur Harnröhre.", 2),
  t(8, "glandula-vesiculosa", "Bläschendrüse", "Glandula vesiculosa", "Sie gibt Flüssigkeit zu den Spermien, die ihnen Energie liefert.", 2),
  t(8, "prostata", "Vorsteherdrüse", "Prostata", "Sie liegt unter der Harnblase um die Harnröhre und gibt Flüssigkeit zu den Spermien."),
  t(8, "corpus-cavernosum", "Schwellkörper", "Corpus cavernosum", "Schwammartiges Gewebe, das sich mit Blut füllen kann.", 2),
  t(6, "penis", "Penis", "Penis", "Durch ihn verläuft die Harnröhre. Er enthält die Schwellkörper."),
  t(6, "spermatozoon", "Spermium", "Spermatozoon", "Die Samenzelle, etwa 0,06 mm lang. Das meiste davon ist der Schwanz."),
  t(6, "embryo", "Keimling (Embryo)", "Embryo", "So heißt das Kind von der Befruchtung bis zum Ende der 8. Woche."),
  t(6, "fetus", "Fetus", "Fetus", "So heißt das Kind ab der 9. Woche nach der Befruchtung bis zur Geburt."),
  t(8, "amnion", "Fruchtblase", "Amnion", "Eine dünne, feste Hülle um das Kind. Sie ist mit Fruchtwasser gefüllt."),
  t(6, "liquor-amnioticus", "Fruchtwasser", "Liquor amnioticus", "Das Kind schwimmt darin. Es schützt vor Stößen und lässt Platz zum Bewegen."),
  t(6, "placenta", "Mutterkuchen", "Placenta", "Hier gehen Sauerstoff und Nährstoffe vom Blut der Mutter zum Kind und Abfallstoffe zurück."),
  t(6, "funiculus-umbilicalis", "Nabelschnur", "Funiculus umbilicalis", "Sie verbindet das Kind mit dem Mutterkuchen. Eine Vene und zwei Arterien verlaufen darin."),
  t(8, "villus-chorialis", "Zotte", "Villus chorialis", "Ein fingerförmiger Fortsatz im Mutterkuchen. In ihm fließt das Blut des Kindes, außen herum das Blut der Mutter."),
];
