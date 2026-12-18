/** Kanäle, Tricks des Teufels, Rettungen des Engels und ihre Sprüche. */
import type { Kanal, KanalId, Rettung, RettungId, Trick, TrickId } from "./typen";

export const KANAELE: Kanal[] = [
  { id: "stimme", name: "Tonfall", icon: "🔊",
    imGespraech: "Du hörst an der Stimme, ob jemand scherzt, tröstet oder sauer ist.",
    imChat: "Im Chat gibt es keine Stimme. Derselbe Satz kann freundlich oder fies klingen." },
  { id: "gesicht", name: "Mimik", icon: "🙂",
    imGespraech: "Du siehst am Gesicht, ob jemand grinst oder es ernst meint.",
    imChat: "Im Chat sieht dich niemand. Ein Emoji ist nur ein kleiner Ersatz und kann verloren gehen." },
  { id: "rueckfrage", name: "Nachfragen", icon: "❓",
    imGespraech: "Du kannst sofort fragen: »Wie meinst du das?«",
    imChat: "Im Chat ist die andere Person oft gerade nicht da. Die Antwort kommt später oder gar nicht." },
  { id: "zeit", name: "Der richtige Moment", icon: "⏰",
    imGespraech: "Ihr seid gleichzeitig da. Du merkst, ob der Moment passt, und die Antwort kommt gleich.",
    imChat: "Eine Nachricht kann zu jeder Zeit ankommen, auch nachts. Bleibt eine Antwort aus, weißt du nicht, warum." },
  { id: "kreis", name: "Wer dabei ist", icon: "👥",
    imGespraech: "Nur wer dabei ist, hört es. Du siehst, wer zuhört.",
    imChat: "Eine Nachricht lässt sich kopieren und weiterschicken. Du weißt nie ganz sicher, wer sie liest." },
];

export const kanal = (id: KanalId): Kanal => KANAELE.find(k => k.id === id)!;

export const TRICKS: Trick[] = [
  { id: "ton", name: "Ton abdrehen", icon: "🔇", kurz: "Aus Gesagtem wird Getipptes. Die Stimme fehlt.", fehlt: "stimme" },
  { id: "gesicht", name: "Gesicht löschen", icon: "🫥", kurz: "Emojis und Smileys verschwinden.", fehlt: "gesicht" },
  { id: "kuerzen", name: "Abschneiden", icon: "✂️", kurz: "Nur der Anfang kommt an.", fehlt: "rueckfrage" },
  { id: "zeit", name: "Uhr verstellen", icon: "⏰", kurz: "Die Nachricht kommt Stunden zu spät oder mitten in der Nacht.", fehlt: "zeit" },
  { id: "gruppe", name: "Falsche Tür", icon: "🚪", kurz: "Sie landet in der Klassengruppe statt bei einer Person.", fehlt: "kreis" },
  { id: "weiterleiten", name: "Kopierkobold", icon: "📸", kurz: "Ein Bildschirmfoto wandert ohne Zusammenhang weiter.", fehlt: "kreis" },
  { id: "gross", name: "Lautsprecher", icon: "📢", kurz: "ALLES GROSS und drei Ausrufezeichen!!!", fehlt: "stimme" },
  { id: "haken", name: "Blaue Haken", icon: "✔️", kurz: "Gelesen, aber keine Antwort.", fehlt: "zeit" },
];

export const trick = (id: TrickId): Trick => TRICKS.find(t => t.id === id)!;

export const RETTUNGEN: Rettung[] = [
  { id: "nachfragen", name: "Nachfragen", icon: "❓", kurz: "Erst fragen, wie es gemeint war.",
    regel: "Wenn mich eine Nachricht ärgert, frage ich erst nach, wie sie gemeint war." },
  { id: "tonzeigen", name: "Ton dazuschreiben", icon: "😊", kurz: "So schreiben, dass man den Ton merkt.",
    regel: "Ich schreibe so, dass man merkt, wie ich es meine." },
  { id: "anrufen", name: "Hingehen oder anrufen", icon: "📞", kurz: "Das Wichtige im Gespräch klären.",
    regel: "Streit und Wichtiges klären wir im Gespräch, nicht im Chat." },
  { id: "warten", name: "Erst mal abwarten", icon: "🌙", kurz: "Niemand muss sofort antworten.",
    regel: "Niemand muss sofort antworten. Abends ist Ruhe im Chat." },
  { id: "privat", name: "Unter vier Augen", icon: "🤫", kurz: "Persönliches nicht in die Gruppe.",
    regel: "Was nur eine Person angeht, gehört nicht in die Gruppe." },
  { id: "entschuldigen", name: "Entschuldigen", icon: "🙏", kurz: "Entschuldigung sagen und erklären.",
    regel: "Kommt etwas falsch an, sage ich Entschuldigung und erkläre es." },
  { id: "fragenvorweiter", name: "Erst fragen, dann zeigen", icon: "🛑", kurz: "Nichts ohne Erlaubnis weitergeben.",
    regel: "Ich leite nichts weiter und mache keine Bildschirmfotos, ohne zu fragen." },
];

export const rettung = (id: RettungId): Rettung => RETTUNGEN.find(r => r.id === id)!;

export const OBERTEUFEL = "Oberteufel Schwefelbert";
export const ENGEL = "Engel Lichtblick";

/** Schwefelberts Sprüche nach Drama-Stufe des gewählten Tricks (0 bis 3). */
export const SCHWEFELBERT: Record<0 | 1 | 2 | 3, string[]> = {
  0: ["Das war ein Hauch von nichts. Dafür bekommst du nicht mal einen Kohlenklumpen."],
  1: ["Ein Fünkchen Ärger. Mein Großvater hätte darüber gegähnt. Mach das besser.",
      "Das kitzelt nur. Ich will, dass es qualmt!"],
  2: ["Na, immerhin knistert es. Aber das große Feuer ist das noch nicht.",
      "Gar nicht schlecht, Lehrling. Aber ich sehe noch Luft nach oben, und die ist heiß."],
  3: ["Meisterlich! Der Qualm reicht bis zur Schulmensa. Du darfst die Kohlen tragen."],
};

/** Engel Lichtblicks Sprüche beim Retten. */
export const LICHTBLICK = {
  ruhe: "Mit einem Wort kann man viel retten. Welche Rettung passt zu dem, was schiefging?",
  geschafft: "Genau so! Sorgen werden leise, wenn man sie anspricht.",
  halb: "Das hilft ein bisschen. Aber der Kummer ist noch nicht ganz weg.",
  nein: "Das war nett gemeint, aber es passt nicht zu diesem Fehler.",
};
