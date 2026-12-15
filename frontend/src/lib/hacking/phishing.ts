/**
 * Phishing-Check (Vorbild: das Prüfen von Papieren in »Papers, Please«): Mails ansehen, Warnzeichen anklicken,
 * dann entscheiden: echt oder Phishing. Alle Firmen, Schulen und Adressen sind erfunden.
 */
import { mische, type Zufall } from "./zufall";

export type Teil = { id: string; text: string; warn?: string };
export type Mail = {
  id: string; echt: boolean;
  absender: Teil; betreff: Teil; anrede: Teil; saetze: Teil[];
  link?: Teil & { ziel: string }; anhang?: Teil;
  /** Was diese Mail lehrt (nach der Entscheidung gezeigt). */
  fazit: string;
};

export const ICH = { name: "Mia Schneider", adresse: "mia.schneider@gymnasium-talberg.de" };

const t = (id: string, text: string, warn?: string): Teil => ({ id, text, ...(warn ? { warn } : {}) });

export const MAILS: Mail[] = [
  // ---------- Phishing
  { id: "paket-zoll", echt: false,
    absender: t("absender", "Pakethase Zustellung <service@pakethase-zustellung.info>", "Die Adresse ist nicht pakethase.de, sondern eine fremde Domain mit ähnlichem Namen."),
    betreff: t("betreff", "Ihr Paket konnte nicht zugestellt werden"),
    anrede: t("anrede", "Sehr geehrter Kunde,", "Keine persönliche Anrede: Der Absender kennt deinen Namen nicht."),
    saetze: [t("s1", "Ihr Paket liegt in unserem Lager."), t("s2", "Zahlen Sie 1,99 € Zollgebühr innerhalb von 24 Stunden, sonst geht das Paket zurück.", "Zeitdruck und eine kleine Zahlung – so sollst du schnell und ohne Nachdenken klicken.")],
    link: { ...t("link", "Sendung verfolgen", "Der Link führt auf eine fremde Seite (.ru), nur der Anfang sieht aus wie pakethase.de."), ziel: "http://pakethase.de.sendung-pruefen.ru/login" },
    fazit: "Entscheidend ist der Teil direkt vor der ersten einzelnen »/«: Dort steht sendung-pruefen.ru, nicht pakethase.de." },
  { id: "bank-pin", echt: false,
    absender: t("absender", "Nordstern Bank <sicherheit@nordstern-bank-online.com>", "Die echte Bank schreibt von nordstern-bank.de, nicht von einer .com-Adresse mit Zusatz."),
    betreff: t("betreff", "Dringend: Ihr Konto wurde gesperrt", "Ein Schreck im Betreff soll dich unter Druck setzen."),
    anrede: t("anrede", "Lieber Kunde,", "Allgemeine Anrede statt deines Namens."),
    saetze: [t("s1", "Wegen verdächtiger Aktivitäten haben wir Ihr Konto vorsorglich gesperrt."), t("s2", "Bitte bestätigen Sie Ihre PIN und eine TAN, um es zu entsperren.", "Keine Bank fragt jemals per Mail nach PIN oder TAN.")],
    link: { ...t("link", "Konto entsperren", "Das Linkziel ist nicht die Seite der Bank."), ziel: "https://nordstern-bank-online.com/entsperren" },
    fazit: "PIN und TAN gibst du nur in der App oder auf der Seite ein, die du selbst geöffnet hast – nie über einen Link aus einer Mail." },
  { id: "postfach-voll", echt: false,
    absender: t("absender", "IT-Support <admin@schulwolke-talberg.de.mail-update.net>", "Die Adresse endet auf mail-update.net – schulwolke-talberg.de steht nur vorne als Tarnung."),
    betreff: t("betreff", "Ihr Postfach ist zu 99 % voll"),
    anrede: t("anrede", "Hallo Benutzer,", "Der echte Support kennt deinen Namen."),
    saetze: [t("s1", "Melden Sie sich mit Ihrem Passwort an, sonst werden heute Nacht alle Mails gelöscht.", "Drohung mit Datenverlust und knapper Frist."), t("s2", "Vielen Dank für Ihr Verständnis.")],
    link: { ...t("link", "Speicher jetzt erweitern", "Der Link führt zu mail-update.net, nicht zur Schulwolke."), ziel: "http://mail-update.net/schulwolke/login.php" },
    fazit: "Bei Adressen zählt das Ende: alles vor dem letzten Punkt-Paar kann sich jeder ausdenken." },
  { id: "gewinn", echt: false,
    absender: t("absender", "Gewinn-Team <gewinner@top-preise24.biz>", "Unbekannter Absender mit Werbe-Domain."),
    betreff: t("betreff", "🎉 Glückwunsch! Du hast ein Smartphone gewonnen!", "Ein Gewinn bei einem Spiel, bei dem du nie mitgemacht hast."),
    anrede: t("anrede", "Hallo Gewinner,", "Keine persönliche Anrede."),
    saetze: [t("s1", "Du wurdest unter allen Teilnehmern ausgelost."), t("s2", "Du musst nur 4,95 € Versand zahlen und deine Adresse und Kontodaten angeben.", "Echte Gewinne kosten nichts – und brauchen keine Kontodaten.")],
    link: { ...t("link", "Gewinn abholen", "Das Ziel ist eine unbekannte Seite."), ziel: "http://top-preise24.biz/gewinn?id=88123" },
    fazit: "Wer nicht mitgespielt hat, kann nicht gewinnen. Solche Mails sammeln Adressen und Geld." },
  { id: "streaming-karte", echt: false,
    absender: t("absender", "Klickflix <billing@klickflix-konto.co>", "Klickflix schreibt von klickflix.de – das hier ist eine andere Domain (.co)."),
    betreff: t("betreff", "Zahlung fehlgeschlagen – Konto wird pausiert"),
    anrede: t("anrede", "Lieber Nutzer,", "Allgemeine Anrede."),
    saetze: [t("s1", "Ihre letzte Zahlung konnte nicht abgebucht werden."), t("s2", "Aktualisieren Sie Ihre Kreditkartendaten innerhalb von 48 Stunden.", "Frist und Kartendaten – ein klassischer Köder.")],
    link: { ...t("link", "Jetzt aktualisieren", "Der Link führt auf klickflix-konto.co."), ziel: "http://klickflix-konto.co/verify" },
    fazit: "Wenn du unsicher bist: Öffne die App oder tippe die bekannte Adresse selbst ein, statt auf den Link zu klicken." },
  { id: "noten-exe", echt: false,
    absender: t("absender", "Herr Becker <becker.lehrer2024@gmail-mail.com>", "Lehrkräfte schreiben von der Schuladresse, nicht von einer privaten Adresse mit seltsamer Domain."),
    betreff: t("betreff", "Noten der Klassenarbeit"),
    anrede: t("anrede", "Hallo,"),
    saetze: [t("s1", "anbei die Noten. Bitte schnell öffnen, bevor ich sie wieder lösche.", "Eile ohne Grund.")],
    anhang: t("anhang", "📎 Noten_Klasse8.pdf.exe", "Doppelte Endung: .exe ist ein Programm, kein PDF. Öffnen würde es starten."),
    fazit: "Anhänge mit .exe, .scr, .js oder doppelter Endung nie öffnen – auch wenn der Name harmlos klingt." },
  { id: "chef-gutschein", echt: false,
    absender: t("absender", "Schulleitung Dr. Wagner <wagner.schulleitung@outlook-mail.net>", "Die Schulleitung schreibt von gymnasium-talberg.de."),
    betreff: t("betreff", "Vertraulich – kurze Bitte"),
    anrede: t("anrede", "Hallo Mia,"),
    saetze: [t("s1", "Kauf bitte sofort fünf Gutscheinkarten zu je 50 € und schick mir die Codes.", "Gutscheincodes sind wie Bargeld – Betrüger lieben sie."), t("s2", "Ich bin in einer Besprechung und kann nicht telefonieren. Sag niemandem etwas.", "Geheimhaltung und »nicht erreichbar« sollen verhindern, dass du nachfragst.")],
    fazit: "Auch wenn dein Name dasteht: Ungewöhnliche Bitten immer auf einem anderen Weg prüfen – anrufen oder persönlich fragen." },
  { id: "game-skins", echt: false,
    absender: t("absender", "GameZone Support <support@gamezone-hilfe.xyz>", "GameZone schreibt von gamezone.de, nicht von gamezone-hilfe.xyz."),
    betreff: t("betreff", "Dein Account wird in 12 Stunden gelöscht!", "Drohung mit Frist."),
    anrede: t("anrede", "Hey Spieler,", "Keine persönliche Anrede."),
    saetze: [t("s1", "Wir haben ungewöhnliche Anmeldungen bemerkt."), t("s2", "Logge dich jetzt ein, sonst verlierst du alle Skins und Münzen.", "Angst um gesammelte Sachen soll dich zum Klicken bringen.")],
    link: { ...t("link", "Account retten", "Fremde Login-Seite."), ziel: "http://gamezone-login.xyz/rette" },
    fazit: "Gestohlene Spiele-Accounts werden verkauft. Melde dich nur über die App oder die Seite an, die du selbst aufrufst." },
  // ---------- echt
  { id: "hausaufgabe", echt: true,
    absender: t("absender", "Schulwolke Talberg <keine-antwort@schulwolke-talberg.de>"),
    betreff: t("betreff", "Neue Aufgabe in Mathematik"), anrede: t("anrede", "Hallo Mia,"),
    saetze: [t("s1", "Frau Krüger hat eine neue Aufgabe eingestellt."), t("s2", "Abgabe: Freitag, 18 Uhr.")],
    link: { ...t("link", "Zur Aufgabe"), ziel: "https://schulwolke-talberg.de/aufgaben/4711" },
    fazit: "Absender und Linkziel gehören zur selben, bekannten Domain; nichts Dringendes, keine Daten verlangt." },
  { id: "paket-echt", echt: true,
    absender: t("absender", "Pakethase <info@pakethase.de>"),
    betreff: t("betreff", "Dein Paket kommt morgen"), anrede: t("anrede", "Hallo Mia Schneider,"),
    saetze: [t("s1", "deine Sendung 3478 1120 9934 wird morgen zwischen 10 und 14 Uhr zugestellt."), t("s2", "Du musst nichts weiter tun.")],
    link: { ...t("link", "Sendung verfolgen"), ziel: "https://pakethase.de/sendung/347811209934" },
    fazit: "Echte Versandmails nennen die Sendungsnummer und verlangen kein Geld." },
  { id: "bibliothek", echt: true,
    absender: t("absender", "Stadtbibliothek Talberg <ausleihe@bibliothek-talberg.de>"),
    betreff: t("betreff", "Erinnerung: Leihfrist endet bald"), anrede: t("anrede", "Liebe Mia Schneider,"),
    saetze: [t("s1", "die Leihfrist für »Die Welle« endet am 18.12."), t("s2", "Du kannst das Buch in deinem Konto einmal verlängern.")],
    link: { ...t("link", "Zu meinem Konto"), ziel: "https://bibliothek-talberg.de/konto" },
    fazit: "Eine Erinnerung mit echtem Bezug (du hast das Buch ausgeliehen) und passender Domain." },
  { id: "training", echt: true,
    absender: t("absender", "Jonas Weber (Trainer) <j.weber@tsv-talberg.de>"),
    betreff: t("betreff", "Mittwoch kein Training"), anrede: t("anrede", "Hallo zusammen,"),
    saetze: [t("s1", "am Mittwoch fällt das Training wegen der Hallensanierung aus."), t("s2", "Wir sehen uns am Freitag wie immer.")],
    fazit: "Kein Link, kein Anhang, keine Bitte um Daten – eine allgemeine Anrede allein macht noch kein Phishing." },
  { id: "elternbrief", echt: true,
    absender: t("absender", "Frau Krüger <krueger@gymnasium-talberg.de>"),
    betreff: t("betreff", "Elternbrief Klassenfahrt"), anrede: t("anrede", "Liebe Klasse 8b,"),
    saetze: [t("s1", "im Anhang findet ihr den Elternbrief zur Klassenfahrt."), t("s2", "Bitte bis zum 20.12. unterschrieben mitbringen.")],
    anhang: t("anhang", "📎 Elternbrief_Klassenfahrt.pdf"),
    fazit: "Schuladresse, erwarteter Inhalt, ein normales PDF." },
  { id: "bank-echt", echt: true,
    absender: t("absender", "Nordstern Bank <service@nordstern-bank.de>"),
    betreff: t("betreff", "Ihr Kontoauszug ist verfügbar"), anrede: t("anrede", "Guten Tag Frau Schneider,"),
    saetze: [t("s1", "Ihr neuer Kontoauszug liegt im Postfach Ihres Online-Bankings."), t("s2", "Melden Sie sich wie gewohnt in der App an. Wir fragen nie per E-Mail nach PIN oder TAN.")],
    fazit: "Kein Link, keine Daten verlangt – die Bank schickt dich in die App, die du selbst öffnest." },
  { id: "serie", echt: true,
    absender: t("absender", "Klickflix <info@klickflix.de>"),
    betreff: t("betreff", "Neue Folgen von »Drachenschule«"), anrede: t("anrede", "Hallo Mia,"),
    saetze: [t("s1", "die dritte Staffel ist ab heute verfügbar.")],
    link: { ...t("link", "Jetzt ansehen"), ziel: "https://klickflix.de/serie/drachenschule" },
    fazit: "Werbung ja, Phishing nein: richtige Domain, keine Drohung, keine Daten." },
  { id: "reset-code", echt: true,
    absender: t("absender", "GameZone <noreply@gamezone.de>"),
    betreff: t("betreff", "Dein Code zum Zurücksetzen"), anrede: t("anrede", "Hallo MiaPlayz,"),
    saetze: [t("s1", "du hast gerade ein neues Passwort angefordert. Dein Code: 482913."), t("s2", "Warst du das nicht? Dann ignoriere diese Mail einfach.")],
    fazit: "Echt, wenn du den Code gerade selbst angefordert hast. Den Code gibst du nur selbst ein – nie an jemanden weiter." },
];

export const ANZAHL = 8;

/** Acht Mails: vier Fallen, vier echte, gemischt. */
export function postfach(r: Zufall): Mail[] {
  const falle = mische(r, MAILS.filter(m => !m.echt)).slice(0, ANZAHL / 2);
  const echt = mische(r, MAILS.filter(m => m.echt)).slice(0, ANZAHL / 2);
  return mische(r, [...falle, ...echt]);
}

export const teile = (m: Mail): Teil[] => [m.absender, m.betreff, m.anrede, ...m.saetze, ...(m.link ? [m.link] : []), ...(m.anhang ? [m.anhang] : [])];

export type Urteil = { richtig: boolean; gefunden: number; warnungen: number; fehlalarm: number; punkte: number };

export function bewerte(m: Mail, phishing: boolean, markiert: string[]): Urteil {
  const alle = teile(m);
  const warn = alle.filter(x => x.warn).map(x => x.id);
  const gefunden = markiert.filter(id => warn.includes(id)).length;
  const fehlalarm = markiert.filter(id => !warn.includes(id)).length;
  const richtig = phishing === !m.echt;
  const punkte = Math.max(0, (richtig ? 30 : 0) + gefunden * 10 - fehlalarm * 5);
  return { richtig, gefunden, warnungen: warn.length, fehlalarm, punkte };
}

/** Bestanden mit mindestens sechs richtigen Entscheidungen. */
export const BESTANDEN = 6;
