/** Die acht Fälle der Abteilung für Missverständnisse. Alle Namen und Apps sind erfunden. */
import type { Fall } from "./typen";

export const FAELLE: Fall[] = [
  {
    id: "kommst-du",
    titel: "Kommst du?",
    ort: "Privater Chat",
    von: "Paul",
    an: "Lena",
    lage: "Paul freut sich riesig auf Lenas Geburtstag und will auf jeden Fall kommen. Er macht nur einen Witz und zwinkert dabei.",
    chat: [
      { von: "Lena", text: "Hey Paul! Ich werde am Samstag 12 🎉" },
      { von: "Lena", text: "Feier ab 15 Uhr bei mir. Es gibt Pizza!" },
    ],
    nachricht: "Hmm, mal sehen, ob ich Zeit habe 😜",
    direkt: "Paul grinst und zwinkert. Lena lacht sofort und sagt: »Klar kommst du!« Zwei Sekunden, kein Problem.",
    tricks: {
      gesicht: {
        ankunft: "Hmm, mal sehen, ob ich Zeit habe",
        deutung: "Lena liest den Satz ohne Zwinkern. Sie denkt: »Paul hat keine Lust auf meine Feier.«",
        drama: 3,
      },
      kuerzen: {
        ankunft: "Hmm, mal sehen, ob ich",
        deutung: "Lena wundert sich über den halben Satz, schreibt aber nur: »Hä?«",
        drama: 1,
      },
      zeit: {
        ankunft: "Hmm, mal sehen, ob ich Zeit habe 😜 (angekommen um 23:48 Uhr)",
        deutung: "Lena hat den ganzen Abend auf eine Antwort gewartet. Sie denkt: »Paul hat mich vergessen.«",
        drama: 2,
      },
    },
    rettungen: {
      nachfragen: {
        wirkung: "Lena fragt: »Wie meinst du das? Kommst du nun?« Paul antwortet sofort: »Natürlich! Das war nur ein Spaß.«",
        heilt: ["gesicht", "kuerzen"], halb: ["zeit"],
      },
      tonzeigen: {
        wirkung: "Paul schreibt dazu: »Ich komme sowieso, ich mach nur Spaß!« Jetzt weiß Lena Bescheid.",
        heilt: ["gesicht"],
      },
      warten: {
        wirkung: "Beide legen das Handy weg und antworten am nächsten Morgen in Ruhe. Die späte Nachricht stört dann niemanden.",
        heilt: ["zeit"],
      },
      privat: {
        wirkung: "Die Nachricht ist schon privat. Daran lag es nicht, das Problem bleibt.",
        heilt: [],
      },
    },
  },
  {
    id: "referat",
    titel: "Das Referat",
    ort: "Privater Chat",
    von: "Aylin",
    an: "Noah",
    lage: "Noah kommt mit dem Folienprogramm nicht zurecht. Aylin will ihm leise helfen, ohne dass es alle mitbekommen.",
    chat: [
      { von: "Noah", text: "Ich hab die Folien noch nicht fertig..." },
      { von: "Aylin", text: "Wir haben ja noch bis Donnerstag." },
    ],
    nachricht: "Du, bei den Folien zeige ich dir gern, wie das geht. Sag einfach Bescheid.",
    direkt: "Aylin geht in der Pause zu Noah und sagt leise: »Soll ich dir das zeigen?« Niemand sonst hört es.",
    tricks: {
      gruppe: {
        ankunft: "In »Gruppe Referat 6b«, für alle sichtbar: »Du, bei den Folien zeige ich dir gern, wie das geht.«",
        deutung: "Die ganze Gruppe liest mit. Noah schämt sich: »Jetzt wissen alle, dass ich es nicht kann.«",
        drama: 3,
      },
      kuerzen: {
        ankunft: "Du, bei den Folien zeige ich dir gern, wie das ge",
        deutung: "Noah versteht nur die Hälfte und ist verwirrt: »Wie das ge...? Gehört? Gemacht?«",
        drama: 2,
      },
      gross: {
        ankunft: "DU, BEI DEN FOLIEN ZEIGE ICH DIR GERN, WIE DAS GEHT!!!",
        deutung: "Noah fühlt sich angeschrien. Er denkt: »Aylin hält mich für zu dumm.«",
        drama: 2,
      },
    },
    rettungen: {
      privat: {
        wirkung: "Aylin schreibt nur noch Noah. Die Gruppe sieht nichts davon, und Noah muss sich nicht schämen.",
        heilt: ["gruppe"],
      },
      anrufen: {
        wirkung: "Aylin ruft Noah an. Er hört ihre freundliche Stimme und kann sofort nachfragen. Nur für die Gruppe ist es zu spät.",
        heilt: ["kuerzen", "gross"], halb: ["gruppe"],
      },
      nachfragen: {
        wirkung: "Noah fragt: »Wie meinst du das?« Aylin erklärt in Ruhe, was sie meint.",
        heilt: ["kuerzen"],
      },
      entschuldigen: {
        wirkung: "Aylin schreibt in die Gruppe: »Sorry, das war nicht für alle!« Das macht es etwas besser, ganz weg ist es nicht.",
        heilt: [], halb: ["gruppe", "gross"],
      },
    },
  },
  {
    id: "gute-nacht",
    titel: "Gute Nacht",
    ort: "Privater Chat",
    von: "Zoe",
    an: "Elias",
    lage: "Zoe will Elias vor dem Schlafen zum Lachen bringen. Sie erwartet keine Antwort, es ist ja Abend.",
    chat: [
      { von: "Elias", text: "Boah, die Mathe-Hausaufgabe war lang." },
      { von: "Zoe", text: "Ja, aber geschafft! Bis morgen." },
    ],
    nachricht: "🖼️ Ein Faultier im Schlafanzug. Gute Nacht, Elias! 😴😂",
    direkt: "Zoe zeigt Elias morgens am Fahrradständer das Bild auf dem Handy. Beide lachen, und eine Antwort braucht es nicht.",
    tricks: {
      haken: {
        ankunft: "✔✔ gelesen, aber keine Antwort",
        deutung: "Zoe sieht die blauen Haken und wartet. Sie denkt: »Elias findet das Bild doof und ignoriert mich.«",
        drama: 3,
      },
      zeit: {
        ankunft: "🖼️ Ein Faultier im Schlafanzug. Gute Nacht, Elias! (angekommen um 2:13 Uhr)",
        deutung: "Der Piepton weckt Elias mitten in der Nacht. Er ist müde und genervt.",
        drama: 2,
      },
      gesicht: {
        ankunft: "Ein Faultier im Schlafanzug. Gute Nacht, Elias!",
        deutung: "Ohne Emojis liest Elias kurz und überlegt, ob das Faultier ein Seitenhieb sein soll.",
        drama: 1,
      },
    },
    rettungen: {
      warten: {
        wirkung: "Zoe weiß: Wer abends nicht antwortet, schläft vielleicht schon. Elias antwortet morgens: »Haha, das bin ich!«",
        heilt: ["haken", "zeit"],
      },
      nachfragen: {
        wirkung: "Zoe fragt am nächsten Tag ganz locker: »Hat dir das Faultier gefallen?« Elias lacht und alles ist klar.",
        heilt: ["gesicht"], halb: ["haken"],
      },
      tonzeigen: {
        wirkung: "Zoe schreibt dazu: »Das ist lieb gemeint!« Mit den Emojis ist der Ton klar.",
        heilt: ["gesicht"],
      },
      fragenvorweiter: {
        wirkung: "Das Bild ist nur für Elias. Mit Weiterleiten hat das Problem nichts zu tun.",
        heilt: [],
      },
    },
  },
  {
    id: "schief",
    titel: "Schief, aber mutig",
    ort: "Privater Chat",
    von: "Ben",
    an: "Mika",
    lage: "Ben meint es ehrlich und freundlich: Er bewundert Jule, weil sie sich getraut hat, vor der Klasse zu singen.",
    chat: [
      { von: "Mika", text: "Und, wie war der Musikunterricht?" },
      { von: "Ben", text: "Jule hat vorgesungen. Alle haben geklatscht." },
    ],
    nachricht: "Jules Lied war ziemlich schief, aber ich fand es mutig, dass sie sich getraut hat. Das hätte ich nie gemacht!",
    direkt: "Ben erzählt es Mika leise auf dem Heimweg und lächelt dabei. Mika versteht gleich, dass es anerkennend gemeint ist.",
    tricks: {
      weiterleiten: {
        ankunft: "📸 Ein Bildschirmfoto geht an die halbe Klasse. Oben und unten abgeschnitten, sichtbar bleibt nur: »Jules Lied war ziemlich schief«.",
        deutung: "Jule sieht das Foto und liest nur den Anfang. Sie ist tief gekränkt und will nie wieder singen.",
        drama: 3,
      },
      gruppe: {
        ankunft: "In »Klasse 6b – Alle«, für alle sichtbar: »Jules Lied war ziemlich schief, aber ich fand es mutig...«",
        deutung: "Jule liest in der Klassengruppe mit. Sie fühlt sich vor allen bloßgestellt.",
        drama: 2,
      },
      kuerzen: {
        ankunft: "Jules Lied war ziemlich schief",
        deutung: "Mika schreibt entsetzt: »Warum bist du so fies?« Der Rest ist verloren gegangen.",
        drama: 1,
      },
    },
    rettungen: {
      fragenvorweiter: {
        wirkung: "Mika macht kein Foto und leitet nichts weiter. Die Nachricht bleibt, wo sie hingehört.",
        heilt: ["weiterleiten"],
      },
      privat: {
        wirkung: "Ben schreibt nur Mika. Die Gruppe liest nichts. Das Foto ist aber schon unterwegs.",
        heilt: ["gruppe"], halb: [],
      },
      nachfragen: {
        wirkung: "Mika fragt erst: »Wie meinst du das?« Ben erklärt alles. Aber beim Foto hilft das nur ein bisschen.",
        heilt: ["kuerzen"], halb: ["weiterleiten"],
      },
      entschuldigen: {
        wirkung: "Ben sagt zu Jule: »Tut mir leid, das war nicht für dich gedacht, ich finde dich mutig.« Das tröstet etwas, ist aber nicht ganz heil.",
        heilt: [], halb: ["weiterleiten", "gruppe"],
      },
    },
  },
  {
    id: "eigentor",
    titel: "Super gemacht!",
    ort: "Privater Chat",
    von: "Leo",
    an: "Finn",
    lage: "Finn hat im Spiel ein Eigentor geschossen. Leo will ihn trösten und hat dabei gelacht: mit Finn, nicht über ihn.",
    chat: [
      { von: "Finn", text: "Mein Eigentor... ich wollte im Boden versinken." },
      { von: "Leo", text: "Kein Stress. Bis morgen beim Training?" },
    ],
    nachricht: "Super gemacht! Das war das schönste Eigentor des Jahres!",
    direkt: "Leo sagt es lachend und legt Finn den Arm um die Schulter. Finn muss mitlachen und fühlt sich besser.",
    tricks: {
      ton: {
        ankunft: "Super gemacht! Das war das schönste Eigentor des Jahres!",
        deutung: "Finn liest den Satz ohne Lachen und denkt: »Leo macht sich über mich lustig.«",
        drama: 3,
      },
      gross: {
        ankunft: "SUPER GEMACHT!!! DAS WAR DAS SCHÖNSTE EIGENTOR DES JAHRES!!!",
        deutung: "Finn denkt: »Leo schreit mich an. Er ist sauer auf mich.«",
        drama: 2,
      },
      zeit: {
        ankunft: "Super gemacht! Das war das schönste Eigentor des Jahres! (angekommen am nächsten Morgen)",
        deutung: "Finn hat die ganze Nacht über das Eigentor gegrübelt. Der Trost kommt viel zu spät.",
        drama: 2,
      },
    },
    rettungen: {
      anrufen: {
        wirkung: "Leo ruft an. Finn hört das Lachen in seiner Stimme und muss selbst grinsen.",
        heilt: ["ton", "gross", "zeit"],
      },
      tonzeigen: {
        wirkung: "Leo schreibt dazu: »Ich lache mit dir, nicht über dich! 😄« Jetzt klingt es freundlich.",
        heilt: ["ton", "gross"],
      },
      nachfragen: {
        wirkung: "Finn fragt: »Wie meinst du das?« Leo erklärt es. Ein bisschen Unbehagen bleibt aber.",
        heilt: ["gross"], halb: ["ton"],
      },
      warten: {
        wirkung: "Beide schlafen eine Nacht drüber. Finn grübelt weiter, das macht es nicht besser.",
        heilt: [],
      },
    },
  },
  {
    id: "kino",
    titel: "Kino am Samstag",
    ort: "Chat mit Mara, Jan und Ida",
    von: "Nele",
    an: "Mara, Jan und Ida",
    lage: "Nele möchte ihre drei besten Freunde ins Kino einladen. Mehr Karten kann sie sich nicht leisten, und sie will niemanden kränken.",
    chat: [
      { von: "Jan", text: "Was machen wir am Wochenende?" },
      { von: "Ida", text: "Keine Ahnung, mir ist langweilig." },
    ],
    nachricht: "Kino am Samstag, 15 Uhr? Ich lade euch drei ein, Popcorn geht auf mich 🍿",
    direkt: "Nele fragt in der Pause die drei: »Hat jemand Lust auf Kino?« Alle freuen sich, und die anderen merken nichts.",
    tricks: {
      gruppe: {
        ankunft: "In »Klasse 6b – Alle«, für alle sichtbar: »Kino am Samstag, 15 Uhr? Ich lade euch drei ein...«",
        deutung: "Elias aus der Klasse liest mit und fragt sich traurig: »Warum bin ich nicht eingeladen?«",
        drama: 3,
      },
      zeit: {
        ankunft: "Kino am Samstag, 15 Uhr? (angekommen am Samstag um 14:55 Uhr)",
        deutung: "Mara, Jan und Ida haben schon etwas anderes vor und schaffen es nicht mehr.",
        drama: 2,
      },
      kuerzen: {
        ankunft: "Kino am Samstag, 15 Uhr? Ich lade euch",
        deutung: "Wen? Wohin? Die drei sind unsicher und fragen nach.",
        drama: 1,
      },
    },
    rettungen: {
      privat: {
        wirkung: "Nele schreibt nur diese drei an. Die anderen aus der Klasse sehen nichts davon.",
        heilt: ["gruppe"],
      },
      anrufen: {
        wirkung: "Nele ruft die drei an. Sie reden, planen und ändern die Uhrzeit. Nur in der Gruppe bleibt der Schaden.",
        heilt: ["zeit", "kuerzen"], halb: ["gruppe"],
      },
      entschuldigen: {
        wirkung: "Nele schreibt Elias: »Sorry, das war nicht für alle bestimmt. Ich konnte nur drei einladen.« Das hilft ein Stück.",
        heilt: [], halb: ["gruppe", "zeit"],
      },
      nachfragen: {
        wirkung: "Die drei fragen: »Wen lädst du ein, und wohin?« Das klärt die abgeschnittene Nachricht. Mehr nicht.",
        heilt: ["kuerzen"],
      },
    },
  },
  {
    id: "heft",
    titel: "Mein Heft",
    ort: "Privater Chat",
    von: "Tim",
    an: "Lara",
    lage: "Tim ist nicht sauer. Er hat Lara sein Mathe-Heft geliehen und braucht es zum Lernen, weil die Arbeit bald ist.",
    chat: [
      { von: "Tim", text: "Übermorgen schreiben wir die Mathearbeit." },
      { von: "Lara", text: "Stimmt, ich habe so Angst davor!" },
    ],
    nachricht: "Du, ich brauche mein Mathe-Heft zurück, ich will damit noch lernen. Bringst du es morgen mit?",
    direkt: "Tim sagt es in der Pause locker: »Ich brauche mein Heft zum Lernen.« Lara holt es gleich aus der Tasche.",
    tricks: {
      gross: {
        ankunft: "DU, ICH BRAUCHE MEIN MATHE-HEFT ZURÜCK!!! BRINGST DU ES MORGEN MIT???",
        deutung: "Lara bekommt einen Schreck: »Tim ist wütend auf mich! Habe ich etwas kaputt gemacht?«",
        drama: 3,
      },
      ton: {
        ankunft: "Du, ich brauche mein Mathe-Heft zurück, ich will damit noch lernen. Bringst du es morgen mit?",
        deutung: "Lara liest es ohne Stimme und hört einen strengen Befehl. Sie ist verunsichert.",
        drama: 2,
      },
      haken: {
        ankunft: "✔✔ gelesen, aber keine Antwort",
        deutung: "Tim sieht, dass Lara gelesen hat, aber nichts schreibt. Er fragt sich: »Hat sie das Heft verloren?«",
        drama: 2,
      },
    },
    rettungen: {
      tonzeigen: {
        wirkung: "Tim schreibt dazu: »Ganz entspannt, ich lerne nur damit! 🙂« Jetzt weiß Lara, wie es gemeint ist.",
        heilt: ["gross", "ton"],
      },
      nachfragen: {
        wirkung: "Lara fragt: »Bist du sauer?« Tim antwortet: »Nein, ich brauche es nur zum Lernen.« Bei der leisen Stimme im Kopf bleibt etwas hängen.",
        heilt: ["gross"], halb: ["ton"],
      },
      warten: {
        wirkung: "Tim wartet bis zum Abend. Lara hat nur Hausaufgaben gemacht und antwortet dann.",
        heilt: ["haken"],
      },
      entschuldigen: {
        wirkung: "Tim schreibt: »Sorry, das kam strenger an, als ich wollte.« Das hilft etwas, löscht den Schreck aber nicht ganz.",
        heilt: [], halb: ["gross", "ton"],
      },
    },
  },
  {
    id: "ueberraschung",
    titel: "Die Überraschung",
    ort: "Chat mit Emma und Tom",
    von: "Ida",
    an: "Emma und Tom",
    lage: "Anton zieht bald weg. Ida, Emma und Tom bereiten heimlich ein Abschiedsplakat für ihn vor.",
    chat: [
      { von: "Emma", text: "Anton zieht am Samstag weg, oder?" },
      { von: "Tom", text: "Ja, schade. Wir müssen uns was überlegen." },
    ],
    nachricht: "Pssst! Für Antons Abschied malen wir am Freitag ein großes Plakat. Anton darf es nicht erfahren! Wir treffen uns um 7:30 Uhr am Fahrradständer.",
    direkt: "Ida flüstert es Emma und Tom auf dem Schulhof zu, wenn Anton nicht in der Nähe ist. Die Überraschung bleibt ein Geheimnis.",
    tricks: {
      gruppe: {
        ankunft: "In »Klasse 6b – Alle«, für alle sichtbar, auch für Anton: »Für Antons Abschied malen wir ein Plakat. Anton darf es nicht erfahren!«",
        deutung: "Anton liest es selbst. Die Überraschung ist dahin, und er tut nur noch so, als wüsste er nichts.",
        drama: 3,
      },
      weiterleiten: {
        ankunft: "📸 Ein Bildschirmfoto landet bei Anton. Sichtbar ist nur: »Anton darf es nicht erfahren!«",
        deutung: "Anton liest nur diesen Satz und denkt: »Hinter meinem Rücken wird getuschelt.« Er ist traurig.",
        drama: 2,
      },
      zeit: {
        ankunft: "Pssst! Für Antons Abschied malen wir am Freitag ein Plakat... (angekommen am Freitag um 7:45 Uhr)",
        deutung: "Emma und Tom lesen es zu spät. Das Plakat ist nicht fertig, als Anton kommt.",
        drama: 1,
      },
    },
    rettungen: {
      privat: {
        wirkung: "Ida schreibt nur an Emma und Tom. Anton und die Klasse lesen nichts davon.",
        heilt: ["gruppe"],
      },
      fragenvorweiter: {
        wirkung: "Niemand macht ein Foto oder leitet etwas weiter. Anton bekommt keine halbe Nachricht.",
        heilt: ["weiterleiten"],
      },
      anrufen: {
        wirkung: "Ida ruft Emma und Tom am Abend vorher an. Alle wissen Bescheid, und das Plakat wird rechtzeitig fertig.",
        heilt: ["zeit"],
      },
      entschuldigen: {
        wirkung: "Ida sagt zu Anton: »Sorry, ich wollte dich überraschen.« Das tut ihm gut, aber die Überraschung bleibt verdorben.",
        heilt: [], halb: ["gruppe", "weiterleiten"],
      },
    },
  },
];
