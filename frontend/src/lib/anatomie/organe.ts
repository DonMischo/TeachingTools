/**
 * Die Organe der Sim »Anatomie«: Atmung, Verdauung, Herz, Harnwege, Hormondrüsen, Lymphsystem und Gehirn.
 * Einige Teile stehen schon anderswo und werden mitbenutzt: Luftröhre und Kehlkopfknorpel (muskeln.ts),
 * Zwerchfell (muskeln.ts), Ohrspeicheldrüse und Hirnstamm (ohr), Stirnlappen und Sehnerv (auge).
 */
import type { Klasse, Region, System, Teil } from "./typen";

const o = (region: Region, system: System) =>
  (klasse: Klasse, id: string, de: string, la: string, text: string, mehr: Partial<Teil> = {}): Teil =>
    ({ id, de, la, system, ebene: "organe", region, anzahl: 1, klasse, text, ...mehr });
const PAAR = { anzahl: 2 } as const, ADER = { ebene: "gefaesse" } as const;

const luft = o("rumpf", "atmung"), kehle = o("hals", "atmung"), mund = o("gesicht", "verdauung"), bauch = o("rumpf", "verdauung");
const herz = o("rumpf", "gefaesse"), harn = o("rumpf", "harnwege"), hormon = o("rumpf", "hormone"), lymphe = o("rumpf", "lymphe"), hirn = o("gehirn", "nerven");

export const ORGANE: Teil[] = [
  // Atmung
  luft(6, "pulmo", "Lungenflügel", "Pulmo", "Der rechte Lungenflügel hat drei Lappen, der linke nur zwei, weil dort das Herz Platz braucht. In winzigen Lungenbläschen gelangt Sauerstoff ins Blut und Kohlenstoffdioxid hinaus.", PAAR),
  luft(8, "lobus-superior-pulmonis", "Oberlappen der Lunge", "Lobus superior pulmonis", "Der obere Teil des Lungenflügels. Seine Spitze reicht bis über das Schlüsselbein.", PAAR),
  luft(8, "lobus-medius-pulmonis", "Mittellappen der Lunge", "Lobus medius pulmonis", "Ihn gibt es nur rechts. Er liegt vorn zwischen Oberlappen und Unterlappen."),
  luft(8, "lobus-inferior-pulmonis", "Unterlappen der Lunge", "Lobus inferior pulmonis", "Er liegt vor allem hinten und unten auf dem Zwerchfell. Beim tiefen Einatmen dehnt er sich besonders stark.", PAAR),
  luft(8, "bronchus-principalis", "Hauptbronchus", "Bronchus principalis", "Hier teilt sich die Luftröhre, in jeden Lungenflügel führt ein Hauptbronchus. Der rechte ist kürzer und steiler, darum landen verschluckte Krümel meist dort.", PAAR),
  luft(6, "arbor-bronchialis", "Bronchien", "Arbor bronchialis", "Sie verzweigen sich in der Lunge wie ein Baum, mehr als 20-mal. An den feinsten Enden sitzen die Lungenbläschen.", PAAR),
  kehle(8, "epiglottis", "Kehldeckel", "Epiglottis", "Ein biegsamer Knorpeldeckel hinter der Zunge. Beim Schlucken legt er sich über den Kehlkopf, damit nichts in die Luftröhre gerät."),
  kehle(8, "plica-vocalis", "Stimmlippe", "Plica vocalis", "Beim Sprechen strömt Luft zwischen den beiden Stimmlippen hindurch und lässt sie schwingen. Je straffer sie gespannt sind, desto höher wird der Ton.", { ...PAAR, alltag: "Stimmband" }),
  kehle(10, "cartilago-arytenoidea", "Stellknorpel", "Cartilago arytenoidea", "Ein kleiner Knorpel, an dem die Stimmlippe hinten befestigt ist. Er dreht sich und öffnet oder schließt so die Stimmritze.", PAAR),
  kehle(10, "membrana-thyrohyoidea", "Haut zwischen Zungenbein und Schildknorpel", "Membrana thyrohyoidea", "An ihr hängt der Kehlkopf am Zungenbein. Darum hebt er sich, wenn du schluckst."),
  kehle(10, "conus-elasticus", "Elastischer Kegel", "Conus elasticus", "Eine elastische Haut zwischen Ringknorpel und Stimmlippen. Sie leitet die Atemluft von unten auf die Stimmritze."),
  kehle(10, "musculi-laryngis", "Kehlkopfmuskeln", "Musculi laryngis", "Kleine Muskeln, die die Stimmlippen spannen, öffnen und schließen. So änderst du beim Singen die Tonhöhe.", PAAR),

  // Verdauung
  mund(6, "lingua", "Zunge", "Lingua", "Ein sehr beweglicher Muskelkörper. Sie schiebt das Essen beim Kauen umher, formt beim Sprechen die Laute und trägt die meisten Geschmacksknospen."),
  mund(10, "musculi-linguae", "Zungenmuskeln", "Musculi linguae", "Sie ziehen vom Unterkiefer und vom Zungenbein in die Zunge. Mit ihnen streckst du die Zunge heraus oder ziehst sie zurück.", PAAR),
  mund(6, "gingiva", "Zahnfleisch", "Gingiva", "Es umschließt die Zahnhälse und schützt die Zahnwurzeln vor Bakterien."),
  mund(8, "palatum-molle", "Gaumensegel", "Palatum molle", "Der weiche hintere Teil des Gaumens mit dem Zäpfchen. Beim Schlucken hebt es sich und verschließt den Weg zur Nase. Zu sehen sind seine Muskeln.", { alltag: "Weicher Gaumen" }),
  mund(6, "pharynx", "Rachen", "Pharynx", "Hier kreuzen sich der Weg der Luft und der Weg des Essens. Beim Schlucken schnüren sich seine Muskeln von oben nach unten zusammen."),
  mund(10, "glandula-submandibularis", "Unterkieferspeicheldrüse", "Glandula submandibularis", "Sie liegt innen am Unterkiefer. Solange du nichts isst, kommt der meiste Speichel von ihr.", PAAR),
  mund(10, "glandula-sublingualis", "Unterzungenspeicheldrüse", "Glandula sublingualis", "Die kleinste der drei großen Speicheldrüsen. Sie liegt unter der Zunge und bildet zähen Speichel.", PAAR),
  bauch(6, "oesophagus", "Speiseröhre", "Oesophagus", "Ein etwa 25 cm langer Muskelschlauch hinter der Luftröhre. Er schiebt das Essen in Wellen zum Magen, das klappt sogar im Handstand."),
  bauch(6, "gaster", "Magen", "Gaster", "Er sammelt das Essen, knetet es durch und mischt es mit saurem Magensaft. Die Säure tötet viele Keime, und die Verdauung der Eiweiße beginnt."),
  bauch(6, "intestinum-tenue", "Dünndarm", "Intestinum tenue", "Das längste Stück des Darms, drei bis fünf Meter lang. Durch seine Wand gelangen die Nährstoffe ins Blut."),
  bauch(8, "duodenum", "Zwölffingerdarm", "Duodenum", "Der erste Teil des Dünndarms legt sich wie ein C um die Bauchspeicheldrüse. Hier kommen Galle und Bauchspeichel zum Speisebrei."),
  bauch(10, "jejunum", "Leerdarm", "Jejunum", "Der mittlere Teil des Dünndarms. Seine Innenwand ist stark gefaltet, so gelangen besonders viele Nährstoffe ins Blut."),
  bauch(10, "ileum", "Krummdarm", "Ileum", "Der letzte Teil des Dünndarms mündet rechts unten in den Dickdarm. Er nimmt unter anderem Vitamin B12 auf."),
  bauch(6, "intestinum-crassum", "Dickdarm", "Intestinum crassum", "Er liegt wie ein Rahmen um den Dünndarm und entzieht den Resten Wasser. In ihm leben Billionen nützlicher Bakterien."),
  bauch(8, "caecum", "Blinddarm", "Caecum", "Der sackförmige Anfang des Dickdarms, rechts unten im Bauch. Bei einer »Blinddarmentzündung« ist meist nicht er entzündet, sondern der Wurmfortsatz."),
  bauch(6, "appendix-vermiformis", "Wurmfortsatz", "Appendix vermiformis", "Ein dünner Anhang am Blinddarm, etwa so lang wie ein Finger. Er enthält viel Abwehrgewebe und kann sich entzünden."),
  bauch(8, "colon-ascendens", "Aufsteigender Dickdarm", "Colon ascendens", "Er steigt an der rechten Seite des Bauches auf bis unter die Leber."),
  bauch(8, "colon-transversum", "Querliegender Dickdarm", "Colon transversum", "Er zieht unter Leber und Magen quer durch den Bauch von rechts nach links."),
  bauch(8, "colon-descendens", "Absteigender Dickdarm", "Colon descendens", "Er führt an der linken Seite des Bauches nach unten. Der Inhalt ist hier schon recht fest."),
  bauch(10, "colon-sigmoideum", "S-förmiger Dickdarm", "Colon sigmoideum", "Das letzte, gebogene Stück vor dem Mastdarm."),
  bauch(10, "taeniae-coli", "Dickdarmbänder", "Taeniae coli", "Drei Längsstreifen aus Muskeln auf dem Dickdarm. Sie raffen ihn zusammen, dadurch entstehen seine Ausbuchtungen."),
  bauch(8, "rectum", "Mastdarm", "Rectum", "Das letzte Stück des Darms vor dem After. Hier sammelt sich der Stuhl, bis du zur Toilette gehst.", { alltag: "Enddarm" }),
  bauch(10, "musculus-sphincter-ani-externus", "Äußerer Schließmuskel", "Musculus sphincter ani externus", "Ein ringförmiger Muskel am Ende des Darms. Du kannst ihn willentlich anspannen."),
  bauch(10, "mesenterium", "Gekröse", "Mesenterium", "Eine Falte des Bauchfells, an der der Darm aufgehängt ist. Durch sie laufen seine Adern und Nerven."),
  bauch(6, "hepar", "Leber", "Hepar", "Die größte Drüse des Körpers, etwa 1,5 kg schwer. Sie speichert Zucker, baut Giftstoffe ab und bildet die Galle."),
  bauch(10, "lobus-hepatis-dexter", "Rechter Leberlappen", "Lobus hepatis dexter", "Der größte Teil der Leber. Er liegt rechts unter der Zwerchfellkuppel, geschützt von den Rippen."),
  bauch(10, "lobus-hepatis-sinister", "Linker Leberlappen", "Lobus hepatis sinister", "Der kleinere Teil der Leber. Er reicht über die Körpermitte und liegt vor dem Magen."),
  bauch(10, "lobus-quadratus", "Quadratischer Leberlappen", "Lobus quadratus", "Ein kleiner Lappen an der Unterseite der Leber, neben der Gallenblase."),
  bauch(10, "lobus-caudatus", "Geschwänzter Leberlappen", "Lobus caudatus", "Ein kleiner Lappen an der Rückseite der Leber, neben der unteren Hohlvene."),
  bauch(6, "vesica-biliaris", "Gallenblase", "Vesica biliaris", "Sie sammelt die Galle aus der Leber und dickt sie ein. Nach fettem Essen gibt sie die Galle in den Darm ab."),
  bauch(8, "ductus-choledochus", "Gallengang", "Ductus choledochus", "Er bringt die Galle aus Leber und Gallenblase in den Zwölffingerdarm. Galle zerteilt Fett in winzige Tröpfchen."),
  bauch(6, "pancreas", "Bauchspeicheldrüse", "Pancreas", "Sie liegt quer hinter dem Magen. Ihr Saft verdaut Fett, Eiweiß und Stärke, ihre Hormone Insulin und Glukagon regeln den Blutzucker."),
  bauch(10, "ductus-pancreaticus", "Gang der Bauchspeicheldrüse", "Ductus pancreaticus", "Er sammelt den Bauchspeichel und mündet zusammen mit dem Gallengang in den Zwölffingerdarm."),

  // Herz und große Gefäße
  herz(6, "cor", "Herz", "Cor", "Ein Hohlmuskel, etwa so groß wie deine Faust. Er schlägt rund 100 000-mal am Tag und pumpt das Blut durch Lunge und Körper."),
  herz(8, "atrium-dextrum", "Rechter Vorhof", "Atrium dextrum", "Hier kommt das sauerstoffarme Blut aus dem Körper an. Der Vorhof drückt es in die rechte Herzkammer."),
  herz(8, "ventriculus-dexter", "Rechte Herzkammer", "Ventriculus dexter", "Sie pumpt das sauerstoffarme Blut in die Lunge. Ihre Wand ist dünn, denn der Weg ist kurz."),
  herz(8, "atrium-sinistrum", "Linker Vorhof", "Atrium sinistrum", "Hier kommt das sauerstoffreiche Blut aus der Lunge an. Der Vorhof drückt es in die linke Herzkammer."),
  herz(8, "ventriculus-sinister", "Linke Herzkammer", "Ventriculus sinister", "Sie pumpt das sauerstoffreiche Blut in den ganzen Körper. Dafür ist ihre Wand zwei- bis dreimal so dick wie rechts."),
  herz(8, "valva-tricuspidalis", "Trikuspidalklappe", "Valva tricuspidalis", "Die Segelklappe zwischen rechtem Vorhof und rechter Kammer. Sie verhindert, dass Blut zurückfließt."),
  herz(8, "valva-mitralis", "Mitralklappe", "Valva mitralis", "Die Segelklappe zwischen linkem Vorhof und linker Kammer. Ihre zwei Segel hängen an Sehnenfäden wie Fallschirme."),
  herz(8, "valva-trunci-pulmonalis", "Pulmonalklappe", "Valva trunci pulmonalis", "Die Taschenklappe am Ausgang der rechten Kammer zur Lungenarterie. Sie schließt sich, sobald die Kammer erschlafft."),
  herz(8, "valva-aortae", "Aortenklappe", "Valva aortae", "Die Taschenklappe am Ausgang der linken Kammer. Fließt Blut zurück, füllt es ihre drei Taschen und drückt sie zu."),
  herz(10, "musculi-papillares", "Papillarmuskeln", "Musculi papillares", "Sie halten über Sehnenfäden die Segelklappen fest, damit diese beim Herzschlag nicht in den Vorhof umschlagen."),
  herz(8, "arteria-coronaria-dextra", "Rechte Herzkranzarterie", "Arteria coronaria dextra", "Sie entspringt gleich hinter der Aortenklappe und versorgt vor allem die rechte Seite des Herzmuskels mit Sauerstoff.", ADER),
  herz(8, "arteria-coronaria-sinistra", "Linke Herzkranzarterie", "Arteria coronaria sinistra", "Sie versorgt vor allem die linke Herzkammer. Verstopft ein Ast, stirbt Herzmuskel ab: Das ist ein Herzinfarkt.", ADER),
  herz(10, "venae-cordis", "Herzvenen", "Venae cordis", "Sie sammeln das verbrauchte Blut des Herzmuskels. Die meisten münden an der Rückseite in den rechten Vorhof.", ADER),
  herz(8, "aorta-ascendens", "Aufsteigende Aorta", "Aorta ascendens", "Der Anfang der größten Schlagader. Sie kommt aus der linken Herzkammer und ist etwa 3 cm dick.", ADER),
  herz(6, "arcus-aortae", "Aortenbogen", "Arcus aortae", "Hier biegt die Aorta nach hinten und unten um. Oben entspringen die Schlagadern für Kopf und Arme.", ADER),
  herz(8, "aorta-thoracica", "Brustaorta", "Aorta thoracica", "Die Aorta läuft hinter dem Herzen links neben der Wirbelsäule nach unten und versorgt dabei die Zwischenrippenräume.", ADER),
  herz(6, "aorta-abdominalis", "Bauchaorta", "Aorta abdominalis", "Unterhalb des Zwerchfells versorgt die Aorta Magen, Darm, Leber und Nieren. In Höhe des Bauchnabels teilt sie sich für die Beine.", ADER),
  herz(10, "truncus-pulmonalis", "Stamm der Lungenarterien", "Truncus pulmonalis", "Er führt das Blut aus der rechten Herzkammer und teilt sich in die beiden Lungenarterien.", ADER),
  herz(8, "arteria-pulmonalis", "Lungenarterie", "Arteria pulmonalis", "Sie führt sauerstoffarmes Blut vom Herzen zur Lunge. Darum ist sie hier blau, obwohl sie eine Arterie ist.", { ...ADER, ...PAAR }),
  herz(10, "rami-arteriae-pulmonalis", "Äste der Lungenarterie", "Rami arteriae pulmonalis", "Sie begleiten die Bronchien bis zu den Lungenbläschen. Dort nimmt das Blut Sauerstoff auf.", { ...ADER, ...PAAR }),
  herz(8, "venae-pulmonales", "Lungenvene", "Vena pulmonalis", "Sie bringt sauerstoffreiches Blut von der Lunge zum Herzen. Darum ist sie hier rot, obwohl sie eine Vene ist.", { ...ADER, ...PAAR }),
  herz(10, "rami-venarum-pulmonalium", "Äste der Lungenvenen", "Rami venarum pulmonalium", "Sie sammeln das frisch mit Sauerstoff beladene Blut aus den Lungenlappen.", { ...ADER, ...PAAR }),
  herz(6, "vena-cava-superior", "Obere Hohlvene", "Vena cava superior", "Sie sammelt das sauerstoffarme Blut aus Kopf und Armen und mündet in den rechten Vorhof.", ADER),
  herz(6, "vena-cava-inferior", "Untere Hohlvene", "Vena cava inferior", "Die dickste Vene des Körpers. Sie bringt das Blut aus Beinen und Bauch zum rechten Vorhof.", ADER),

  // Harnwege
  harn(6, "ren", "Niere", "Ren", "Beide Nieren zusammen filtern jeden Tag etwa 180 Liter Flüssigkeit aus dem Blut. Fast alles holen sie zurück, nur rund 1,5 Liter werden Urin.", PAAR),
  harn(8, "ureter", "Harnleiter", "Ureter", "Ein dünner, etwa 25 cm langer Muskelschlauch. Er schiebt den Urin in kleinen Wellen von der Niere zur Blase.", PAAR),
  harn(6, "vesica-urinaria", "Harnblase", "Vesica urinaria", "Sie sammelt den Urin und dehnt sich dabei aus. Schon bei etwa 200 bis 300 ml meldet sie sich, voll ist sie mit rund einem halben Liter."),
  harn(10, "urethra", "Harnröhre", "Urethra", "Durch sie verlässt der Urin den Körper. In den Bildern der Harnwege ist nur ihr Anfang zu sehen."),

  // Hormondrüsen
  hormon(8, "glandula-thyroidea", "Schilddrüse", "Glandula thyroidea", "Sie liegt wie ein Schmetterling vor der Luftröhre. Ihre Hormone bestimmen, wie schnell dein Stoffwechsel läuft. Dafür braucht sie Jod.", { region: "hals" }),
  hormon(10, "glandula-parathyroidea", "Nebenschilddrüsen", "Glandulae parathyroideae", "Meist vier Drüsen, so groß wie Reiskörner, hinten an der Schilddrüse. Ihr Hormon regelt, wie viel Kalzium im Blut ist.", { region: "hals", ...PAAR }),
  hormon(8, "glandula-suprarenalis", "Nebenniere", "Glandula suprarenalis", "Sie sitzt wie eine Kappe auf der Niere. Bei einem Schreck gibt sie Adrenalin ins Blut ab, dann schlägt dein Herz schneller.", PAAR),
  hormon(8, "hypophysis", "Hirnanhangdrüse", "Hypophysis", "Nur so groß wie eine Erbse, aber sie steuert viele andere Hormondrüsen. Auch das Wachstumshormon kommt von hier.", { region: "gehirn" }),
  hormon(10, "corpus-pineale", "Zirbeldrüse", "Corpus pineale", "Eine winzige Drüse tief im Gehirn. Im Dunkeln bildet sie Melatonin, das deinen Schlafrhythmus mitsteuert.", { region: "gehirn" }),

  // Lymphsystem
  lymphe(10, "thymus", "Thymus", "Thymus", "Hier reifen Abwehrzellen heran, die T-Zellen. Bei Kindern ist er groß, nach der Pubertät wird er langsam zu Fettgewebe."),
  lymphe(8, "splen", "Milz", "Splen", "Sie liegt links hinter dem Magen. Sie baut alte rote Blutkörperchen ab und hilft bei der Abwehr von Krankheitserregern."),
  lymphe(6, "tonsilla-palatina", "Gaumenmandel", "Tonsilla palatina", "Sie liegt seitlich am Eingang zum Rachen und fängt Krankheitserreger ab. Bei einer Mandelentzündung schwillt sie an.", { ...PAAR, region: "gesicht", alltag: "Mandel" }),
  lymphe(8, "nodi-lymphoidei-cervicales", "Halslymphknoten", "Nodi lymphoidei cervicales", "Sie filtern die Lymphe aus Kopf und Hals. Bei einer Erkältung schwellen sie oft an, dann kannst du sie tasten.", { ...PAAR, region: "hals" }),
  lymphe(10, "nodi-lymphoidei-axillares", "Achsellymphknoten", "Nodi lymphoidei axillares", "Sie filtern die Lymphe aus Arm und Brustwand.", { ...PAAR, region: "schulter-arm" }),
  lymphe(10, "nodi-lymphoidei-mediastinales", "Lymphknoten im Brustraum", "Nodi lymphoidei mediastinales", "Sie liegen an Luftröhre und Hauptbronchien und filtern die Lymphe aus der Lunge."),
  lymphe(10, "nodi-lymphoidei-abdominales", "Lymphknoten im Bauchraum", "Nodi lymphoidei abdominis", "Sie liegen entlang der Bauchaorta und filtern die Lymphe aus Bauch und Beinen."),
  lymphe(10, "nodi-lymphoidei-inguinales", "Leistenlymphknoten", "Nodi lymphoidei inguinales", "Sie liegen in der Leiste und filtern die Lymphe aus dem Bein.", { ...PAAR, region: "becken-bein" }),
  lymphe(8, "vasa-lymphatica", "Lymphgefäße", "Vasa lymphatica", "Sie sammeln Flüssigkeit aus dem Gewebe und führen sie durch die Lymphknoten zurück zum Blut. Gezeigt sind nur wenige von sehr vielen.", PAAR),
  lymphe(10, "ductus-thoracicus", "Milchbrustgang", "Ductus thoracicus", "Die größte Lymphbahn. Sie bringt die Lymphe aus Beinen, Bauch und linker Körperhälfte in eine Vene dicht am Herzen."),

  // Gehirn und Rückenmark
  hirn(8, "gyrus-praecentralis", "Vordere Zentralwindung", "Gyrus praecentralis", "Von hier gehen die Befehle für willkürliche Bewegungen aus. Die linke Seite steuert die rechte Körperhälfte und umgekehrt.", { ...PAAR, alltag: "Bewegungsrinde" }),
  hirn(8, "gyrus-postcentralis", "Hintere Zentralwindung", "Gyrus postcentralis", "Hier kommen Berührung, Wärme und Schmerz aus dem Körper an. Hände und Lippen haben besonders viel Platz.", { ...PAAR, alltag: "Fühlrinde" }),
  hirn(8, "lobus-parietalis", "Scheitellappen", "Lobus parietalis", "Er verbindet Fühlen, Sehen und Hören. Mit ihm findest du dich im Raum zurecht und greifst zielsicher.", PAAR),
  hirn(8, "lobus-occipitalis", "Hinterhauptlappen", "Lobus occipitalis", "Hier liegt die Sehrinde: Aus den Signalen der Augen entstehen hier Bilder.", PAAR),
  hirn(10, "insula", "Insel", "Insula", "Ein versteckter Teil der Großhirnrinde unter Stirn- und Schläfenlappen. Sie verarbeitet Geschmack und Empfindungen aus dem Körperinneren.", PAAR),
  hirn(10, "gyrus-cinguli", "Gürtelwindung", "Gyrus cinguli", "Sie legt sich innen wie ein Gürtel um den Balken und spielt bei Gefühlen und Aufmerksamkeit mit.", PAAR),
  hirn(8, "corpus-callosum", "Balken", "Corpus callosum", "Er verbindet die beiden Hälften des Großhirns mit rund 200 Millionen Nervenfasern."),
  hirn(10, "fornix", "Hirngewölbe", "Fornix", "Ein bogenförmiges Bündel aus Nervenfasern. Es verbindet den Hippocampus mit dem Hypothalamus."),
  hirn(8, "hypothalamus", "Hypothalamus", "Hypothalamus", "Er hält den Körper im Gleichgewicht: Temperatur, Hunger, Durst und Schlaf. Außerdem steuert er die Hirnanhangdrüse."),
  hirn(10, "nucleus-caudatus", "Schweifkern", "Nucleus caudatus", "Ein gebogener Kern aus Nervenzellen. Er hilft mit, Bewegungen auszuwählen und zu lernen.", PAAR),
  hirn(10, "putamen", "Schalenkern", "Putamen", "Er arbeitet mit dem Schweifkern zusammen und macht geübte Bewegungen flüssig, zum Beispiel beim Radfahren.", PAAR),
  hirn(10, "globus-pallidus", "Blasser Kern", "Globus pallidus", "Er liegt innen neben dem Schalenkern und bremst ungewollte Bewegungen.", PAAR),
  hirn(8, "hippocampus", "Hippocampus", "Hippocampus", "Er macht aus Erlebnissen Erinnerungen. Sein Name bedeutet Seepferdchen, so sieht er im Querschnitt aus.", PAAR),
  hirn(10, "corpus-amygdaloideum", "Mandelkern", "Corpus amygdaloideum", "Er bewertet, ob etwas gefährlich ist, und löst Angst aus, bevor du darüber nachdenkst.", PAAR),
  hirn(10, "ventriculus-lateralis", "Seitliche Hirnkammer", "Ventriculus lateralis", "Der größte Hohlraum im Gehirn. In ihm entsteht viel vom Hirnwasser.", PAAR),
  hirn(10, "ventriculus-tertius", "Dritte Hirnkammer", "Ventriculus tertius", "Ein schmaler Spalt mit Hirnwasser zwischen den beiden Thalamus-Hälften."),
  hirn(10, "ventriculus-quartus", "Vierte Hirnkammer", "Ventriculus quartus", "Sie liegt zwischen Hirnstamm und Kleinhirn. Von hier fließt das Hirnwasser nach außen um Gehirn und Rückenmark."),
  hirn(10, "colliculus-superior", "Oberer Hügel", "Colliculus superior", "Er lenkt die Augen blitzschnell dorthin, wo sich etwas bewegt.", PAAR),
  hirn(8, "chiasma-opticum", "Sehnervenkreuzung", "Chiasma opticum", "Hier kreuzt die Hälfte der Sehnervenfasern auf die andere Seite. So landet alles, was du links siehst, in der rechten Hirnhälfte."),
  hirn(10, "tractus-opticus", "Sehstrang", "Tractus opticus", "Er führt die Sehsignale von der Kreuzung zum Thalamus.", PAAR),
  hirn(6, "medulla-spinalis", "Rückenmark", "Medulla spinalis", "Es liegt geschützt im Wirbelkanal und leitet Signale zwischen Gehirn und Körper. Reflexe schaltet es selbst, ohne das Gehirn zu fragen.", { region: "ruecken" }),
  hirn(10, "cauda-equina", "Pferdeschweif", "Cauda equina", "Das Rückenmark endet schon in Höhe der oberen Lendenwirbel. Darunter ziehen nur noch Nervenwurzeln weiter, die wie ein Pferdeschweif aussehen.", { region: "ruecken" }),
];

/** Fehlt im 3D-Modell und ist für die Organbilder vereinfacht nachgebaut (scripts/anatomie/organe_nachbau.py). */
export const NACHGEBAUT_ORGANE = [
  "pulmo", "lobus-superior-pulmonis", "lobus-medius-pulmonis", "lobus-inferior-pulmonis", "glandula-thyroidea", "glandula-parathyroidea",
  "glandula-parotidea", "tonsilla-palatina", "medulla-spinalis", "cauda-equina", "urethra", "ductus-thoracicus", "vasa-lymphatica",
  "nodi-lymphoidei-cervicales", "nodi-lymphoidei-axillares", "nodi-lymphoidei-mediastinales", "nodi-lymphoidei-abdominales", "nodi-lymphoidei-inguinales",
];
