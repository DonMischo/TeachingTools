/**
 * Medienarten (MBI 5/6, ges-01): zu jeder Station der Zeitreise zwei Angaben.
 *
 * 1. Nutzung. Die Regel, nach der alle Stationen eingeordnet sind:
 *    - rezeptiv:   Man nimmt nur auf (lesen, hören, zuschauen). Zurück geht nichts.
 *    - interaktiv: Es gibt einen Rückweg. Ein Mensch antwortet auf demselben Weg,
 *                  oder das Gerät reagiert auf die Eingabe.
 *    - beides:     hängt von der Verwendung ab (lesen oder selbst veröffentlichen).
 *    - baustein:   kein eigenes Medium, sondern Zeichen, Werkstoff, Format oder
 *                  Leitung, die in anderen Medien stecken.
 *    Selbst aufnehmen (Tonband, Kassette, Foto) macht ein Medium noch nicht
 *    interaktiv: Es antwortet niemand.
 *
 * 2. Wer steckt dahinter, und wer zahlt? Beides sind Listen, weil sich das oft
 *    geändert hat (Post, Telefon) oder nebeneinander besteht (Rundfunk:
 *    öffentlich-rechtlich und privat). Der Satz `geld` erklärt es.
 *
 * Firmennamen stehen hier nur, wo die Station sie schon nennt.
 */

export type Nutzung = "rezeptiv" | "interaktiv" | "beides" | "baustein";
export type Betreiber = "alle" | "staat" | "kirche" | "oeffentlich" | "privat";
export type Geld = "nichts" | "steuern" | "spenden" | "beitrag" | "werbung" | "kauf" | "abo" | "daten";

export interface Marke { icon: string; name: string; text: string }

export const NUTZUNG: Record<Nutzung, Marke> = {
  rezeptiv: { icon: "👀", name: "rezeptiv", text: "Du nimmst nur auf: lesen, hören, zuschauen. Zurück geht nichts." },
  interaktiv: { icon: "🙋", name: "interaktiv", text: "Du machst selbst mit, und es kommt etwas zurück: von einem Menschen oder vom Gerät." },
  beides: { icon: "🔀", name: "rezeptiv und interaktiv", text: "Kommt darauf an, wie du es benutzt." },
  baustein: { icon: "🧱", name: "Baustein", text: "Kein eigenes Medium. Es steckt in anderen Medien." },
};

export const BETREIBER: Record<Betreiber, Marke> = {
  alle: { icon: "👥", name: "alle gemeinsam", text: "Es gehört niemandem allein. Jede und jeder kann mitmachen." },
  staat: { icon: "👑", name: "Staat oder Herrscher", text: "Ein König, eine Regierung oder eine staatliche Behörde betreibt es." },
  kirche: { icon: "⛪", name: "Kirche oder Kloster", text: "Eine Kirche oder ein Kloster betreibt es." },
  oeffentlich: { icon: "🏛️", name: "öffentlich-rechtlich", text: "Sender, die allen gehören: nicht dem Staat und keiner Firma. Sie sollen unabhängig berichten." },
  privat: { icon: "🏢", name: "privat", text: "Eine Firma betreibt es und will damit Geld verdienen." },
};

export const GELD: Record<Geld, Marke> = {
  nichts: { icon: "🤲", name: "kostet kein Geld", text: "Niemand zahlt Geld dafür. Es kostet höchstens Zeit und Mühe." },
  steuern: { icon: "🪙", name: "Steuern und Abgaben", text: "Der Staat oder der Herrscher zahlt, mit dem Geld der Bevölkerung." },
  spenden: { icon: "🎁", name: "Spenden", text: "Menschen oder Firmen geben freiwillig Geld, als Spende, Stiftung oder Mitglied." },
  beitrag: { icon: "📺", name: "Rundfunkbeitrag", text: "Jeder Haushalt in Deutschland zahlt jeden Monat denselben Betrag." },
  werbung: { icon: "📣", name: "Werbung", text: "Firmen zahlen dafür, dass ihre Werbung gezeigt wird." },
  kauf: { icon: "💶", name: "Kauf oder Gebühr", text: "Du zahlst für das Gerät, das Stück oder jede Nutzung." },
  abo: { icon: "🔁", name: "Abo", text: "Du zahlst regelmäßig, zum Beispiel jeden Monat." },
  daten: { icon: "🕵️", name: "deine Daten", text: "Es kostet kein Geld. Dafür wird gesammelt, was du tust, und damit Geld verdient." },
};

export interface Medienart {
  nutzung: Nutzung;
  /** ein kurzer Satz: warum diese Einordnung */
  warum: string;
  wer: Betreiber[];
  zahlt: Geld[];
  /** wer es betreibt und woher das Geld kommt */
  geld: string;
}

const a = (nutzung: Nutzung, warum: string, wer: Betreiber[], zahlt: Geld[], geld: string): Medienart => ({ nutzung, warum, wer, zahlt, geld });

/** Schlüssel = Id der Station in medien.ts. Ein Test prüft, dass keine fehlt. */
export const MEDIENARTEN: Record<string, Medienart> = {
  // ───────────── Urzeit ─────────────
  erzaehlen: a("beides", "Du hörst zu, darfst aber nachfragen und selbst weitererzählen.", ["alle"], ["nichts"], "Geschichten gehören allen. Erzählen kostet nur Zeit."),
  hoehle: a("rezeptiv", "Du schaust das Bild an. Die Wand antwortet nicht.", ["alle"], ["nichts"], "Die Gruppe malte für sich selbst. Die Farben lieferte die Natur."),
  signale: a("beides", "Meist hörst oder schaust du nur hin. Das Nachbardorf kann aber zurücktrommeln.", ["alle"], ["nichts"], "Trommel und Feuer gehörten dem Dorf. Es kostete nur Holz und Mühe."),
  // ───────────── Antike ─────────────
  keilschrift: a("rezeptiv", "Die Tafel wird geschrieben und später gelesen. Wer antworten will, braucht eine neue Tafel.", ["staat"], ["steuern"], "Tempel und Paläste bezahlten die Schreiber aus den Abgaben der Bauern."),
  hieroglyphen: a("rezeptiv", "Inschriften und Rollen liest man nur. Schreiben konnten ganz wenige.", ["staat"], ["steuern"], "Pharao und Tempel bezahlten Schreiber und Steinmetze aus den Abgaben des Landes."),
  orakelknochen: a("rezeptiv", "Die Wahrsager ritzten Frage und Antwort ein. Alle anderen konnten es höchstens ansehen.", ["staat"], ["steuern"], "Der Königshof der Shang versorgte die Wahrsager. Sie arbeiteten nur für den König."),
  leuchtfeuer: a("rezeptiv", "Das Feuer meldet in eine Richtung. Zurückfragen geht nicht.", ["staat"], ["steuern"], "Herrscher ließen die Türme bauen und bezahlten die Wächter aus Abgaben."),
  alphabet: a("baustein", "Buchstaben sind ein Werkzeug. Sie stecken in Büchern genauso wie im Chat.", ["alle"], ["nichts"], "Das Alphabet gehört niemandem. Jede und jeder darf es benutzen, ohne zu zahlen."),
  wachstafel: a("beides", "Du liest darauf und schreibst selbst. Als Brief kam die Tafel oft mit der Antwort im Wachs zurück.", ["alle"], ["kauf"], "Die Tafel gehörte dir selbst. Du kauftest sie beim Handwerker."),
  bote: a("interaktiv", "Der Bote bringt die Nachricht und nimmt die Antwort gleich wieder mit.", ["staat"], ["steuern"], "Könige und Kaiser unterhielten die Stationen aus Abgaben. Nutzen durfte sie fast nur der Staat."),
  brieftaube: a("rezeptiv", "Die Taube fliegt nur heim. Auf demselben Weg kann niemand antworten.", ["privat", "staat"], ["kauf", "steuern"], "Tauben gehörten Züchtern, Kaufleuten und Armeen. Wer sie nutzte, bezahlte Futter, Pflege und Transport."),
  bibliothek: a("rezeptiv", "Du liest, was andere geschrieben haben.", ["staat"], ["steuern"], "Die Könige Ägyptens bezahlten Rollen, Räume und Gelehrte aus der Staatskasse."),
  // ───────────── Mittelalter ─────────────
  papier: a("baustein", "Papier trägt nur, was jemand daraufschreibt: ein Buch genauso wie einen Brief.", ["staat", "privat"], ["kauf"], "In China stellten es zuerst Werkstätten des Kaisers her, später überall private Papiermühlen. Wer Papier brauchte, kaufte es."),
  handschrift: a("rezeptiv", "Die Bücher wurden gelesen und vorgelesen. Mitreden konnte dabei niemand.", ["kirche"], ["spenden", "kauf"], "Klöster lebten von ihrem Land und von Stiftungen. Reiche Auftraggeber bezahlten besonders prächtige Bücher."),
  holzdruck: a("rezeptiv", "Ein gedrucktes Blatt liest du nur.", ["kirche", "staat"], ["spenden", "steuern"], "Buddhistische Klöster und der Kaiserhof ließen drucken. Bezahlt wurde mit Spenden von Gläubigen und aus der Staatskasse."),
  maya: a("rezeptiv", "Die Bücher lasen nur Priester und Schreiber. Alle anderen hörten zu.", ["staat"], ["steuern"], "Die Schreiber arbeiteten für Könige und Priester. Die Abgaben der Bevölkerung versorgten sie."),
  quipu: a("rezeptiv", "Ein Quipu wird geknüpft und später abgelesen. Es meldet in eine Richtung.", ["staat"], ["steuern"], "Der Inka-Staat bildete die Knotenleser aus und versorgte sie. Mit den Quipus zählte er auch die Abgaben."),
  buchdruck: a("rezeptiv", "Ein Buch liest du. Der Drucker erfährt nicht, was du dazu denkst.", ["privat"], ["kauf"], "Druckereien waren private Werkstätten. Gutenberg lieh sich dafür Geld, verdient wurde am Verkauf."),
  // ───────────── Frühe Neuzeit ─────────────
  post: a("interaktiv", "Du schreibst, und nach Tagen kommt eine Antwort zurück: ein sehr langsames Gespräch.", ["privat", "staat"], ["kauf"], "Die Familie Taxis betrieb die Post im Auftrag des Kaisers, später übernahmen die Staaten. Bezahlt wird mit dem Porto."),
  zeitung: a("rezeptiv", "Du liest, was die Redaktion ausgewählt hat. Antworten geht höchstens mit einem Leserbrief.", ["privat"], ["kauf", "abo", "werbung"], "Zeitungen gehören fast immer privaten Verlagen. Sie verdienen am Verkauf, an Abos und an Anzeigen."),
  laterna: a("rezeptiv", "Das Publikum sitzt im Dunkeln und staunt.", ["privat"], ["kauf"], "Schausteller zogen mit der Laterne über Jahrmärkte. Wer zuschauen wollte, zahlte Eintritt."),
  chappe: a("interaktiv", "Die Linie arbeitet in beide Richtungen: Paris fragt, Lille antwortet.", ["staat"], ["steuern"], "Der französische Staat baute die Türme und bezahlte die Wärter. Privatleute durften nicht mitsenden."),
  // ───────────── Industriezeit ─────────────
  fotografie: a("rezeptiv", "Ein Foto schaust du an. Es zeigt einen Moment und antwortet nicht.", ["privat"], ["kauf"], "Frankreich kaufte Daguerre das Verfahren ab und gab es 1839 für alle frei. Fotostudios waren private Geschäfte, bezahlt wurde pro Bild."),
  fax: a("interaktiv", "Du schickst ein Blatt, und die andere Seite kann eins zurückfaxen.", ["staat", "privat"], ["kauf"], "Das Gerät kaufte jede Firma selbst. Jede Seite kostete Telefongebühr, in Deutschland lange an die staatliche Post."),
  telegraf: a("interaktiv", "Am anderen Ende sitzt ein Mensch und kann sofort zurücktasten.", ["staat", "privat"], ["kauf"], "In Europa gehörten die Leitungen meist dem Staat, in den USA privaten Firmen. Bezahlt wurde für jedes einzelne Wort."),
  rohrpost: a("interaktiv", "Wie bei der Post: Brief hin, Antwort zurück, nur viel schneller.", ["staat"], ["kauf"], "Die Röhren gehörten der Post, in Berlin also dem Staat. Ein Rohrpostbrief kostete mehr Porto als ein normaler Brief."),
  litfass: a("rezeptiv", "Ein Plakat liest du im Vorbeigehen. Antworten kannst du ihm nicht.", ["privat"], ["werbung"], "Der Drucker Ernst Litfaß bekam 1854 in Berlin das alleinige Recht auf die Säulen. Wer ein Plakat kleben ließ, zahlte ihm Geld. Anschauen war gratis."),
  phonautograph: a("rezeptiv", "Der Apparat schreibt nur mit. Anhören konnte man die Linien damals nicht einmal.", ["privat"], ["kauf"], "Der Erfinder bezahlte alles selbst. Ein paar Geräte verkaufte er an Forschungslabore."),
  telefon: a("interaktiv", "Du sprichst und bekommst sofort eine Antwort.", ["staat", "privat"], ["abo", "kauf"], "In Deutschland gehörte das Netz über 100 Jahre der staatlichen Post, in den USA einer privaten Firma. Bezahlt wird mit Grundgebühr und pro Gespräch."),
  schallplatte: a("rezeptiv", "Du hörst zu. Die Platte spielt immer dasselbe.", ["privat"], ["kauf"], "Plattenfirmen sind private Unternehmen. Sie verdienen an jeder verkauften Platte."),
  hirmondo: a("rezeptiv", "Du hörst zu wie beim Radio. Die Abonnenten hatten nur Hörer, kein Mikrofon.", ["privat"], ["abo"], "Eine private Firma in Budapest. Wer zuhören wollte, zahlte ein Abo."),
  film: a("rezeptiv", "Im Kino schaust du zu. Der Film läuft für alle gleich.", ["privat"], ["kauf"], "Filmfirmen und Kinos sind fast immer privat. Bezahlt wird mit der Eintrittskarte."),
  // ───────────── 20. Jahrhundert ─────────────
  telharmonium: a("rezeptiv", "Die Kunden hörten nur zu. Gespielt wurde in der Zentrale.", ["privat"], ["abo"], "Eine private Firma in New York. Hotels und Restaurants zahlten ein Abo für die Musik aus der Leitung."),
  radio: a("rezeptiv", "Ein Sender spricht, alle hören zu. Nur wenige kommen per Anruf selbst zu Wort.", ["staat", "oeffentlich", "privat"], ["beitrag", "werbung"], "In der NS-Zeit und in der DDR lenkte der Staat den Rundfunk. Darum gehören die öffentlich-rechtlichen Sender heute nicht dem Staat: Sie bezahlt der Rundfunkbeitrag, den alle Haushalte zahlen. Private Sender gibt es seit den 1980er-Jahren, sie leben von Werbung."),
  fernschreiber: a("interaktiv", "Beide Seiten können tippen: ein Gespräch auf Papier.", ["staat"], ["abo", "kauf"], "Das Telex-Netz gehörte der staatlichen Post. Firmen mieteten einen Anschluss und zahlten für jede Minute."),
  fernsehen: a("rezeptiv", "Du schaust zu. Das Programm macht der Sender, nicht du.", ["staat", "oeffentlich", "privat"], ["beitrag", "werbung", "abo"], "Das erste Programm von 1935 und das Fernsehen der DDR lenkte der Staat. Öffentlich-rechtliche Sender gehören ihm nicht: Sie bezahlt der Rundfunkbeitrag, den alle Haushalte zahlen. Private Sender gibt es in Deutschland seit 1984. Sie verdienen mit Werbung, manche mit einem Abo."),
  tonband: a("rezeptiv", "Du kannst selbst aufnehmen, aber das Band antwortet nicht. Wer es abspielt, hört nur zu.", ["privat"], ["kauf"], "Private Firmen bauten Geräte und Bänder. Gekauft haben sie zuerst Rundfunksender und Tonstudios."),
  bildtelefon: a("interaktiv", "Ihr seht und hört euch gleichzeitig und könnt sofort antworten.", ["staat", "privat"], ["kauf"], "1936 betrieb es die staatliche Post, 1970 in den USA eine private Telefonfirma. Bezahlt wurde pro Gespräch, und das war sehr teuer."),
  dia: a("rezeptiv", "Alle schauen auf die Wand. Einer erzählt dazu.", ["privat"], ["kauf"], "Kameras, Filme und Projektoren kamen von privaten Firmen. Jede Familie bezahlte ihre Dias selbst."),
  computer: a("interaktiv", "Du gibst etwas ein, und der Computer reagiert darauf.", ["staat", "privat"], ["steuern", "kauf"], "Die ersten Computer bezahlten Staaten für Armee und Forschung. Später bauten private Firmen sie zum Verkauf."),
  polaroid: a("rezeptiv", "Du machst das Bild selbst. Danach schaut man es nur an.", ["privat"], ["kauf"], "Eine private Firma. Sie verdiente an der Kamera und an jedem einzelnen Film."),
  overhead: a("rezeptiv", "Die Klasse schaut zu. Schreiben darf, wer am Projektor steht.", ["privat"], ["kauf", "steuern"], "Private Firmen bauten die Geräte. Gekauft haben sie vor allem Schulen, also bezahlte am Ende der Staat."),
  satellit: a("baustein", "Der Satellit reicht nur weiter: Fernsehen genauso wie Telefongespräche.", ["privat", "staat"], ["kauf", "steuern"], "Telstar gehörte einer privaten Telefonfirma, gestartet hat ihn die staatliche NASA. Heute mieten Sender und Internetfirmen die Kanäle."),
  kassette: a("rezeptiv", "Du kannst selbst aufnehmen, aber die Kassette antwortet nicht. Wer sie einlegt, hört zu.", ["privat"], ["kauf"], "Private Firmen stellten Kassetten und Geräte her. Leere Kassetten waren billig, darum konnte jeder mitmachen."),
  // ───────────── Digital ─────────────
  internet: a("interaktiv", "Jeder Rechner im Netz kann senden und empfangen.", ["staat", "privat"], ["steuern", "abo"], "Das ARPANET bezahlte das Verteidigungsministerium der USA. Heute gehört das Internet niemandem allein: Viele Firmen betreiben Teilnetze, und du zahlst deinen Anbieter."),
  diskette: a("baustein", "Die Diskette speichert nur. Ob daraus ein Spiel oder ein Text wird, entscheidet das Programm.", ["privat"], ["kauf"], "Private Firmen stellten Disketten her. Du kauftest sie im Zehnerpack."),
  email: a("interaktiv", "Du schreibst, die andere Person antwortet. Nur nicht unbedingt sofort.", ["privat"], ["abo", "werbung", "daten"], "Die meisten Postfächer bieten private Firmen an. Manche kosten ein Abo. Die Gratis-Postfächer zeigen Werbung und nutzen deine Daten."),
  videokassette: a("rezeptiv", "Du schaust zu und kannst aufnehmen. Der Film reagiert nicht auf dich.", ["privat"], ["kauf"], "Private Firmen stritten um das Format. Du kauftest die Kassette oder zahltest Leihgebühr in der Videothek."),
  digitalkamera: a("rezeptiv", "Du machst das Bild selbst. Danach schaut man es nur an.", ["privat"], ["kauf"], "Erfunden bei einer privaten Fotofirma. Verdient wird am Verkauf der Kameras."),
  laserdisc: a("rezeptiv", "Du schaust den Film an. Aufnehmen ging nicht.", ["privat"], ["kauf"], "Private Elektronikfirmen. Player und Scheiben waren teuer."),
  videotext: a("rezeptiv", "Du tippst Seitennummern, aber zurückschicken kannst du nichts.", ["oeffentlich", "privat"], ["beitrag", "werbung"], "Der Videotext kommt vom Fernsehsender mit. Bei öffentlich-rechtlichen Sendern bezahlt ihn der Rundfunkbeitrag, bei privaten die Werbung."),
  cd: a("beides", "Eine Musik-CD hörst du nur an. Auf einer CD-ROM kann auch ein Spiel sein, das auf dich reagiert.", ["privat"], ["kauf"], "Private Elektronik- und Plattenfirmen. Verdient wird an jeder verkauften Scheibe."),
  btx: a("interaktiv", "Du rufst Seiten ab, bestellst und überweist. Die Seite reagiert auf dich.", ["staat"], ["abo", "kauf"], "Die staatliche Bundespost betrieb BTX. Du zahltest eine Grundgebühr und oft noch für jede einzelne Seite."),
  handy: a("interaktiv", "Du sprichst und bekommst sofort eine Antwort, egal wo du bist.", ["privat"], ["abo", "kauf"], "Die Netze gehören Mobilfunkfirmen. Du zahlst das Gerät und einen Vertrag oder eine Guthabenkarte."),
  glasfaser: a("baustein", "Die Faser leitet nur Licht weiter. Was darin steckt, ist ihr egal.", ["privat"], ["abo"], "Seekabel gehören meist Gruppen von Telefon- und Internetfirmen. Bezahlt werden sie über die Internetverträge aller Nutzer."),
  bildbearbeitung: a("interaktiv", "Du veränderst das Bild, und das Programm zeigt sofort das Ergebnis.", ["privat", "alle"], ["kauf", "abo"], "Früher kaufte man das Programm einmal, heute kostet es meist ein Abo. Es gibt auch freie Programme, die Freiwillige schreiben."),
  pager: a("rezeptiv", "Der Pager empfängt nur. Antworten musst du am Telefon.", ["privat"], ["kauf"], "Telefonfirmen boten die Pager an. Das Gerät kauftest du. Bei manchen Diensten zahlte, wer dich anpiepte."),
  www: a("beides", "Du liest Seiten und kannst selbst welche veröffentlichen.", ["alle", "privat", "staat", "oeffentlich"], ["werbung", "abo", "daten", "beitrag"], "Erfunden am Forschungszentrum CERN, das viele Staaten bezahlen, und 1993 verschenkt. Seiten machen heute Firmen, Vereine, Behörden, Sender und Privatleute. Bezahlt wird je nach Seite anders: mit Werbung, einem Abo, deinen Daten oder, bei öffentlich-rechtlichen Seiten, dem Rundfunkbeitrag."),
  sms: a("interaktiv", "Du schreibst, die andere Person schreibt zurück.", ["privat"], ["kauf", "abo"], "Die Mobilfunkfirmen verdienten an jeder einzelnen SMS. Später steckten die SMS im Vertrag."),
  minidisc: a("rezeptiv", "Du nimmst auf und hörst ab. Die Scheibe antwortet nicht.", ["privat"], ["kauf"], "Eine private Elektronikfirma. Player und Scheiben musstest du kaufen."),
  zip: a("baustein", "Die Zip-Diskette speichert nur. Was darauf liegt, entscheidest du.", ["privat"], ["kauf"], "Eine private Firma. Sie verdiente am Laufwerk und an jeder Diskette."),
  qrcode: a("baustein", "Der Code ist nur eine Verpackung für einen Link oder einen Text.", ["privat", "alle"], ["nichts"], "Eine japanische Firma hat den Code erfunden und verlangt kein Geld dafür. Jede und jeder darf Codes machen und lesen."),
  mp3: a("baustein", "MP3 ist ein Dateiformat. Es steckt in Playern, Podcasts und Streaming.", ["staat", "privat"], ["steuern", "kauf"], "Entwickelt am Fraunhofer-Institut, das der Staat mitbezahlt. Gerätehersteller zahlten Lizenzgebühren, bis die Patente 2017 ausliefen."),
  emoji: a("baustein", "Emojis sind Schriftzeichen. Sie stecken in jeder Nachricht, die du tippst.", ["privat", "alle"], ["spenden"], "Erfunden bei einer japanischen Handyfirma. Heute legt ein gemeinnütziger Verein fest, welche Emojis es gibt. Technikfirmen bezahlen ihn als Mitglieder."),
  // ───────────── Heute ─────────────
  wikipedia: a("beides", "Du liest Artikel und darfst selbst mitschreiben.", ["alle"], ["spenden"], "Eine gemeinnützige Stiftung betreibt die Technik, Freiwillige schreiben die Artikel. Bezahlt wird mit Spenden. Werbung gibt es keine."),
  podcast: a("rezeptiv", "Du hörst zu, wann du willst. Mitreden kannst du nicht.", ["alle", "privat", "oeffentlich"], ["werbung", "beitrag", "spenden"], "Podcasts machen Privatleute, Firmen und Rundfunksender. Viele leben von Werbung, öffentlich-rechtliche vom Rundfunkbeitrag, manche von Spenden."),
  socialmedia: a("interaktiv", "Du postest, likst und kommentierst, und andere antworten dir.", ["privat"], ["daten", "werbung"], "Die Plattformen gehören privaten Firmen. Du zahlst kein Geld, sondern mit deinen Daten: Die Firma verkauft Werbeplätze, die genau zu dir passen."),
  hddvd: a("rezeptiv", "Du schaust den Film an.", ["privat"], ["kauf"], "Private Elektronikfirmen und Filmstudios. Du kauftest Player und Scheiben."),
  smartphone: a("beides", "Du schaust Videos an oder chattest, spielst und filmst selbst.", ["privat"], ["kauf", "abo", "daten"], "Gerät und Netz kommen von privaten Firmen. Du zahlst Kaufpreis und Vertrag, in vielen Gratis-Apps außerdem mit deinen Daten."),
  mpesa: a("interaktiv", "Du schickst Geld, und beide bekommen sofort eine Bestätigung.", ["privat"], ["kauf"], "Eine Mobilfunkfirma in Kenia betreibt den Dienst. Sie verdient an einer kleinen Gebühr für jede Überweisung."),
  streaming: a("rezeptiv", "Du suchst aus, was läuft. Danach schaust oder hörst du nur zu: Du stellst selbst nichts ein, und niemand antwortet dir.", ["privat", "oeffentlich"], ["abo", "werbung", "beitrag"], "Die großen Dienste sind privat und kosten ein Abo oder zeigen Werbung. Die Mediatheken der öffentlich-rechtlichen Sender bezahlt der Rundfunkbeitrag."),
  messenger: a("interaktiv", "Du schreibst, und die anderen antworten, oft in Sekunden.", ["privat", "alle"], ["daten", "kauf", "spenden"], "Fast alle Messenger gehören privaten Firmen. Viele sind gratis und nutzen dafür deine Daten. Manche kosten einmal Geld, ein paar leben von Spenden."),
  tablet: a("beides", "Du liest und schaust darauf oder schreibst, zeichnest und spielst selbst.", ["privat"], ["kauf", "steuern"], "Private Firmen bauen und verkaufen die Geräte. In Schulen bezahlt sie oft der Staat."),
  dreidtv: a("rezeptiv", "Du schaust zu, nur eben mit Brille.", ["privat"], ["kauf"], "Private Fernsehhersteller. Gerät und Brillen kosteten viel Geld."),
  sprachassistent: a("interaktiv", "Du fragst, und der Assistent antwortet.", ["privat"], ["kauf", "daten"], "Die Assistenten gehören großen Technikfirmen. Du kaufst den Lautsprecher oder das Handy. Was du sagst, wird an die Firma geschickt und ausgewertet."),
  googleglass: a("interaktiv", "Du sprichst mit der Brille, und sie blendet dir Antworten ein.", ["privat"], ["kauf"], "Eine private Technikfirma verkaufte die Brille für 1500 Dollar."),
  kurzvideo: a("interaktiv", "Du likst, kommentierst und kannst selbst Videos hochladen, und andere antworten dir.", ["privat"], ["daten", "werbung"], "Die Apps gehören privaten Firmen und kosten nichts. Verdient wird mit Werbung, die dank deiner Daten genau zu dir passt."),
  deepfake: a("baustein", "Ein Deepfake ist eine Fälschungstechnik. Sie steckt in Videos, die du nur anschaust.", ["alle"], ["nichts", "abo"], "Deepfakes haben keinen Betreiber. Die Programme dafür sind oft gratis oder kosten ein kleines Abo."),
  videokonferenz: a("interaktiv", "Alle sehen und hören sich und können sofort antworten.", ["privat"], ["abo"], "Die meisten Dienste gehören privaten Firmen. Schulen und Betriebe zahlen ein Abo, kurze Treffen sind oft gratis."),
  ki: a("interaktiv", "Du fragst, und der Chatbot antwortet auf genau deine Frage.", ["privat"], ["abo", "daten"], "Die Chatbots gehören privaten Firmen. Die einfache Fassung ist oft gratis, die bessere kostet ein Abo. Was du eintippst, kann zum Training genutzt werden."),
  bildgenerator: a("interaktiv", "Du beschreibst ein Bild, bekommst eins und verbesserst deinen Text.", ["privat"], ["abo"], "Private Firmen. Ein paar Bilder sind oft gratis, danach kostet es ein Abo oder Guthaben."),
};
