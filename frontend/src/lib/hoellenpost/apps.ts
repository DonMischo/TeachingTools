/** Vier erfundene Chat-Apps für das Himmelstor. Anbieter, Namen und Altersangaben sind ausgedacht. */
import type { App, Fakt, FaktArt } from "./typen";

export const FRAGEN: Record<FaktArt, string> = {
  zahlt: "Wer bezahlt das?",
  daten: "Was will die App wissen?",
  alter: "Ab wie vielen Jahren?",
  festhalten: "Was hält dich fest?",
  mitlesen: "Wer kann mitlesen?",
  schutz: "Was schützt dich?",
};

const fakt = (app: string, art: FaktArt, text: string, nuetzt: Fakt["nuetzt"], warum: string): Fakt =>
  ({ id: `${app}-${art}`, art, frage: FRAGEN[art], text, nuetzt, warum });

export const JUGENDSCHUTZ_HINWEIS = "Jede App nennt in ihren Regeln ein Mindestalter. Schau nach und sprich mit deinen Eltern darüber.";

export const APPS: App[] = [
  {
    id: "plaudertasche", name: "Plaudertasche", icon: "👜", spruch: "Kostenlos quatschen, mit Werbung inklusive.",
    fakten: [
      fakt("plaudertasche", "zahlt", "Die Plaudertasche kostet kein Geld. Dafür zeigt sie dir Werbung. Das Werbenetz »AdKit« bezahlt die App dafür, dass es dir Anzeigen zeigen darf.", "beiden",
        "Du zahlst kein Geld, das nützt dir. Die Firma verdient an der Werbung, das nützt ihr."),
      fakt("plaudertasche", "daten", "Beim Start will die App deine Handynummer und dein ganzes Adressbuch haben. AdKit merkt sich, was du anklickst.", "firma",
        "Ein Chat braucht nicht dein ganzes Adressbuch. Die Daten helfen der Firma, dir passende Werbung zu zeigen."),
      fakt("plaudertasche", "alter", "Laut Anbieter ab 13 Jahren. Das soll dich vor fremden Leuten schützen, die dir schreiben, und vor Dingen, die für Kinder nicht passen.", "dir",
        "Das Mindestalter soll dich schützen: vor Fremden, vor unpassenden Inhalten und vor Druck. Es hilft aber nur, wenn man es ernst nimmt."),
      fakt("plaudertasche", "festhalten", "Gelesen-Haken zeigen, wann du etwas gelesen hast. Dazu piept die App oft: »Mia wartet auf deine Antwort!«", "firma",
        "Haken und Piepser setzen dich unter Druck, schnell zu antworten. So bleibst du länger in der App, und die Firma zeigt dir mehr Werbung."),
      fakt("plaudertasche", "mitlesen", "Deine Nachrichten liegen auf den Computern der Firma. Sie kann sie im Prinzip lesen. In Gruppen liest jede Person mit, die drin ist.", "firma",
        "Dass die Firma mitlesen kann, nützt nur ihr. Schreibe deshalb nichts, was niemand lesen soll."),
      fakt("plaudertasche", "schutz", "Du kannst Leute blockieren und Nachrichten melden.", "dir",
        "Blockieren und Melden nützen dir: Du entscheidest, wer dich anschreiben darf."),
    ],
  },
  {
    id: "blinkr", name: "Blinkr", icon: "📸", spruch: "Foto, Flamme, weg!",
    fakten: [
      fakt("blinkr", "zahlt", "Blinkr ist gratis. Die Firma verdient an Werbung und an kleinen Käufen in der App: Für Geld gibt es Spezial-Filter und Extra-Flammen.", "firma",
        "Gratis klingt gut. Verdient wird an Werbung und an Käufen. Das nützt vor allem der Firma."),
      fakt("blinkr", "daten", "Die Standort-Karte ist schon eingeschaltet. Deine Freunde sehen, wo du gerade bist. Blinkr merkt sich auch deine Fotos und Orte.", "firma",
        "Wo du bist, ist für die Firma wertvoll. Dir bringt die Karte meist wenig. Du kannst sie ausschalten."),
      fakt("blinkr", "alter", "Laut Anbieter ab 14 Jahren. Das soll dich vor fremden Leuten schützen, die deine Fotos sehen, und vor dem Druck, besser auszusehen als andere.", "dir",
        "Die Altersangabe soll dich vor Fremden, vor Vergleichen und vor Druck schützen."),
      fakt("blinkr", "festhalten", "Flammen: Schickst du jeden Tag ein Foto, wächst deine Serie. Vergisst du einen Tag, ist sie weg.", "firma",
        "Die Serie soll dich jeden Tag zurückholen. Das bringt der Firma mehr Nutzung und dir vor allem Stress."),
      fakt("blinkr", "mitlesen", "Fotos verschwinden nach dem Ansehen. Wer aber ein Bildschirmfoto macht, behält das Bild für immer.", "beiden",
        "Das Verschwinden fühlt sich sicher an, das nützt dir ein bisschen. Es lockt aber auch zu mehr Fotos, das nützt der Firma. Ein Bildschirmfoto behält alles."),
      fakt("blinkr", "schutz", "Du stellst ein, wer dich sehen darf, und kannst Leute blockieren.", "dir",
        "Diese Einstellungen nützen dir. Schau nach, ob sie wirklich so stehen, wie du es willst."),
    ],
  },
  {
    id: "schulwolke", name: "Schulwolke-Chat", icon: "☁️", spruch: "Der Chat nur für deine Klasse.",
    fakten: [
      fakt("schulwolke", "zahlt", "Die Schule bezahlt den Chat. Du zahlst nichts, und es gibt keine Werbung.", "dir",
        "Weil niemand mit Werbung Geld verdienen muss, nützt dir das. Die Schule hat dafür ihre Gründe."),
      fakt("schulwolke", "daten", "Die App braucht nur deinen Schul-Namen und dein Passwort. Kein Adressbuch, kein Standort.", "dir",
        "Es werden nur die nötigen Daten gesammelt. Das nützt dir."),
      fakt("schulwolke", "alter", "Laut Anbieter ab 10 Jahren, und nur für Klassen dieser Schule. Das schützt dich vor Fremden: Es kommt nur herein, wer zur Schule gehört.", "dir",
        "Weil nur die Schule hineinkommt, sind keine fremden Leute da. Das schützt dich."),
      fakt("schulwolke", "festhalten", "Ruhezeiten: Von 20 Uhr bis 7 Uhr sind Nachrichten stumm. Es gibt keine Serien und keine Haken.", "dir",
        "Nachts hast du Ruhe, und niemand drängt dich. Das nützt dir."),
      fakt("schulwolke", "mitlesen", "Lehrkräfte können Nachrichten ansehen, wenn jemand etwas meldet. Dafür gibt es klare Regeln.", "beiden",
        "Das schützt dich bei Streit und Mobbing, das nützt dir. Die Schule behält damit die Aufsicht, das nützt ihr. Ganz geheim ist nichts."),
      fakt("schulwolke", "schutz", "Du kannst Nachrichten melden. Beleidigungen werden gesperrt.", "dir",
        "Melden und Sperren nützen dir: Ärger bleibt nicht einfach stehen."),
    ],
  },
  {
    id: "nussknacker", name: "Nussknacker", icon: "🌰", spruch: "Spitzname genügt.",
    fakten: [
      fakt("nussknacker", "zahlt", "Nussknacker lebt von Spenden. Es gibt keine Werbung und kein Abo.", "beiden",
        "Du zahlst nichts und siehst keine Werbung, das nützt dir. Die Macher bekommen Spenden und können weitermachen, das nützt ihnen."),
      fakt("nussknacker", "daten", "Du brauchst nur einen Spitznamen. Keine Telefonnummer, keine echten Daten.", "dir",
        "Wenig Daten bedeuten weniger, was verloren gehen kann. Das nützt dir."),
      fakt("nussknacker", "alter", "Laut Anbieter ab 12 Jahren. Weil man ohne echte Daten chattet, sollen Jüngere vorsichtig sein: Du weißt nicht sicher, wer hinter einem Spitznamen steckt.", "dir",
        "Das Mindestalter erinnert dich an die Gefahr durch Fremde. Hinter einem Spitznamen kann jede Person stecken."),
      fakt("nussknacker", "festhalten", "Keine Haken, keine Serien. Es hält dich nichts fest. Dafür sind deutlich weniger deiner Freunde dort.", "dir",
        "Dich hält nichts fest, das nützt dir. Der Nachteil ist, dass du dort weniger Leute erreichst."),
      fakt("nussknacker", "mitlesen", "Nachrichten sind verschlüsselt. Nur du und dein Gegenüber können sie lesen, nicht einmal die Firma.", "dir",
        "Niemand sonst kann mitlesen. Das schützt dich."),
      fakt("nussknacker", "schutz", "Fremde können dich nur anschreiben, wenn du es erlaubst.", "dir",
        "Du bestimmst, wer dich anschreibt. Das nützt dir."),
    ],
  },
];

export const app = (id: string): App | undefined => APPS.find(a => a.id === id);
