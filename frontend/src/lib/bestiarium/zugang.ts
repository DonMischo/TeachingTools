/**
 * Zugang zu den höheren Gebieten (Stufe 3 und mehr, auch die Kulturdörfer): Hinein kommt man erst, wenn der Weg offen ist
 * (Hüter besiegt, welt.ts wegOffen) und man das Passende dabeihat. Ausrüstung (Moorschuhe, Fackel, Bergausrüstung, Sonnenhut,
 * Wasserschlauch, Ölpapierschirm) macht der Fallensteller in der Hauptstadt (gegenstaende.ts, KOEDER_REZEPTE), jedes Stück mit einem
 * besonderen Stoff aus einem leichteren Gebiet (REISE_STOFFE unten). Wissen (Skizzen,
 * Zeichen, ein Brief) gibt jemand aus einem Nachbargebiet weiter (KUNDE). Alles davon gibt es nur einmal, es bleibt für immer
 * und ist nicht verkäuflich.
 *
 * Geprüft wird nur an den Wegen am Kartenrand. Teleportsteine bringen einen ohne Prüfung hin: Wer einen Stein berührt hat,
 * war schon dort.
 */
import { REGIONEN, t, type Sprache, type Text } from "./daten";
import { DINGE } from "./gegenstaende";
import type { Stand } from "./stand";
import { DORFLEUTE, wegOffen } from "./welt";

export interface Zugang {
  region: string;
  /** Gegenstand, den man dabeihaben (oder schon einmal gefertigt haben) muss */
  ding: string;
  /** Warum man ohne ihn nicht hineinkommt */
  grund: Text;
  /** Wo man ihn bekommt */
  tipp: Text;
}

const T = (de: string, en: string): Text => ({ de, en });

export const ZUGAENGE: Zugang[] = [
  { region: "moor", ding: "moorschuhe",
    grund: T("Der Boden schwankt und schmatzt. Wer mit gewöhnlichen Schuhen ins Moor geht, sinkt bis zu den Knien ein.", "The ground sways and squelches. Whoever walks into the moor in ordinary shoes sinks in up to the knees."),
    tipp: T("Fallensteller Rufus in der Hauptstadt macht Moorschuhe mit breiten Sohlen aus Erlenholz. Das Holz hat Müller Bendix an den Flüssen und Seen.", "Rufus the trapper in the capital makes bog shoes with wide alder soles. Bendix the miller by the rivers and lakes has the wood.") },
  { region: "caves", ding: "fackel",
    grund: T("In den Höhlen ist es stockdunkel. Ohne Licht kommst du keinen Schritt weit.", "It is pitch-dark in the caves. Without a light you will not get a single step further."),
    tipp: T("Fallensteller Rufus in der Hauptstadt baut dir eine Fackel. Dafür braucht er Kiefernharz aus den Verliesen im Finsterwald.", "Rufus the trapper in the capital builds you a torch. He needs pine resin from the dungeons of the dark forest for it.") },
  { region: "mountains", ding: "bergausruestung",
    grund: T("Der Pfad ins Gebirge wird steil und vereist. Ohne Seil und Steigeisen kommst du nicht hinauf.", "The path into the mountains turns steep and icy. Without rope and crampons you cannot climb up."),
    tipp: T("Fallensteller Rufus in der Hauptstadt stellt dir eine Bergausrüstung zusammen. Das Hanfseil dafür hat Kastellan Gerold auf der Burg.", "Rufus the trapper in the capital puts together climbing gear for you. Gerold the castellan at the castle has the hemp rope for it.") },
  { region: "mythic_forest", ding: "hainskizze",
    grund: T("Hinter dem Pass liegt dichter Nebel. Wer den alten Hainweg nicht kennt, läuft im Kreis und steht bald wieder hier.", "Thick mist lies beyond the pass. Whoever does not know the old grove path walks in circles and soon ends up back here."),
    tipp: T("Einsiedler Anselm im Gebirge kennt den Weg. Frag ihn danach.", "Anselm the hermit in the mountains knows the way. Ask him about it.") },
  // Kulturdörfer ab Stufe 3
  { region: "village_africa", ding: "sonnenhut",
    grund: T("Jenseits des Wassers beginnt die Savanne. Die Mittagssonne brennt dort so heiß, dass niemand ohne Schutz für den Kopf losgeht.", "Beyond the water the savanna begins. The midday sun burns so hot there that nobody sets out without something to shade their head."),
    tipp: T("Fallensteller Rufus in der Hauptstadt flicht dir einen Sonnenhut. Die Binsen dafür findest du in den Verliesen an den Flüssen und Seen.", "Rufus the trapper in the capital weaves you a sun hat. You find the rushes for it in the dungeons by the rivers and lakes.") },
  { region: "village_middle_east", ding: "wasserschlauch",
    grund: T("Zwischen der Burg und der Oase liegt die Wüste. Ohne Wasser für unterwegs kommst du dort nicht an.", "The desert lies between the castle and the oasis. Without water for the journey you will not get there."),
    tipp: T("Fallensteller Rufus in der Hauptstadt näht dir einen Wasserschlauch. Das Birkenpech dafür kocht Kräuterweib Agnes im Finsterwald.", "Rufus the trapper in the capital sews you a water skin. Agnes the wise woman in the dark forest boils the birch tar for it.") },
  { region: "village_southeast_asia", ding: "oelpapierschirm",
    grund: T("Hinter dem Moor beginnt der Monsun. Der Regen fällt so dicht, dass du ohne Schirm nach drei Schritten durchnässt umkehrst.", "Beyond the moor the monsoon begins. The rain falls so thickly that without an umbrella you turn back soaked after three steps."),
    tipp: T("Fallensteller Rufus in der Hauptstadt baut dir einen Ölpapierschirm. Den Maulbeerbast dafür schält Holzfäller Tarō im Bergdorf in Japan.", "Rufus the trapper in the capital builds you an oil-paper umbrella. Tarō the woodcutter in the Japanese mountain village peels the mulberry bark for it.") },
  { region: "village_americas", ding: "faehrtenzeichen",
    grund: T("Die Weiten Länder haben keine Wege, nur Gras bis zum Horizont. Ohne die Zeichen der Fährtenleser findest du das Dorf nicht.", "The Wide Lands have no roads, only grass to the horizon. Without the trackers' signs you will not find the village."),
    tipp: T("Jäger Konrad im Wald kennt die Zeichen. Frag ihn danach.", "Konrad the hunter in the forest knows the signs. Ask him about them.") },
  { region: "village_china", ding: "empfehlungsschreiben",
    grund: T("Am Gelben Fluss setzt der Fährmann nur über, wer ein Schreiben vom Schrein vorzeigt.", "On the Yellow River the ferryman only takes across those who show a letter from the shrine."),
    tipp: T("Schreinwächter Daichi im Bergdorf in Japan schreibt dir eines. Frag ihn danach.", "Daichi the shrine guardian in the Japanese mountain village will write you one. Ask him about it.") },
  { region: "village_india", ding: "pilgerkarte",
    grund: T("Hinter den Höhlen verzweigen sich die Gänge zu einem Labyrinth. Nur wer den alten Pilgerweg kennt, kommt hinauf zum Tempel.", "Beyond the caves the tunnels branch into a maze. Only those who know the old pilgrim path reach the temple above."),
    tipp: T("Höhlenforscherin Runa in den Höhlen hat ihn aufgezeichnet. Frag sie danach.", "Runa the cave explorer in the caves has drawn it. Ask her about it.") },
  // Wüste (Stufe 4): von der Oase und vom Dorf in Afrika aus
  { region: "desert", ding: "wuestenschleier",
    grund: T("Hinter dem letzten Dorf beginnt der Sand. Der Wind trägt ihn dir in Augen und Mund, und die Sonne brennt auf jedes Stück nackte Haut.", "Beyond the last village the sand begins. The wind blows it into your eyes and mouth, and the sun burns every bare patch of skin."),
    tipp: T("Fallensteller Rufus in der Hauptstadt wickelt dir einen Wüstenschleier. Das Kamelhaar dafür hat Pferdehirte Temur im Jurtenlager der Steppe.", "Rufus the trapper in the capital winds you a desert veil. Temur the horse herder in the yurt camp of the steppe has the camel hair for it.") },
  // Regenwald und Meer (Stufe 4)
  { region: "rainforest", ding: "machete",
    grund: T("Der Dschungel wächst so dicht, dass kein Pfad bleibt. Ranken, Dornen und Wurzeln versperren jeden Schritt, wenn du nichts hast, womit du sie kappst.", "The jungle grows so thick that no path is left. Vines, thorns and roots block every step if you have nothing to cut them with."),
    tipp: T("Fallensteller Rufus in der Hauptstadt macht dir eine Machete. Den Klingenstahl dafür gibt dir Ritterin Adelheid auf der Burg, wenn du sie im Duell schlägst.", "Rufus the trapper in the capital makes you a machete. Adelheid the knight at the castle gives you the blade steel for it if you beat her in a duel.") },
  { region: "sea", ding: "boot",
    grund: T("Zwischen dem Ufer und den Inseln liegt offenes Wasser. Ohne Boot kommst du keinen Steinwurf weit.", "Between the shore and the islands lies open water. Without a boat you will not get a stone's throw."),
    tipp: T("Fallensteller Rufus in der Hauptstadt zimmert dir ein Boot. Das Teer zum Abdichten hat Moorhexe Gesche im Moor.", "Rufus the trapper in the capital builds you a boat. Gesche of the marsh has the tar to seal it.") },
  // Eis und Himmel (Stufe 5)
  { region: "ice", ding: "pelzmantel",
    grund: T("Im Eis gefriert jeder Atemzug am Kragen. Ohne dicken Pelz erstarrst du, bevor du den ersten Gletscher siehst.", "In the ice every breath freezes on your collar. Without a thick fur you stiffen before you see the first glacier."),
    tipp: T("Fallensteller Rufus in der Hauptstadt näht dir einen Pelzmantel. Den Wolfspelz dafür hat Bergführer Kaspar im Gebirge.", "Rufus the trapper in the capital sews you a fur coat. Kaspar the mountain guide in the mountains has the wolf pelt for it.") },
  { region: "sky", ding: "federschwingen",
    grund: T("Der Weg hinauf führt über Wolken, die nur tragen, was federleicht ist. Wer ohne Schwingen hinaufsteigt, fällt hindurch.", "The way up leads over clouds that only carry what is light as a feather. Whoever climbs up without wings falls through."),
    tipp: T("Fallensteller Rufus in der Hauptstadt bindet dir Federschwingen. Die Greifenfeder dafür hat Sternenseher Liran im Mythischen Wald.", "Rufus the trapper in the capital binds you feathered wings. Liran the stargazer in the mythic forest has the griffin feather for it.") },
  // Unterwelt (Stufe 5): kein Weg am Kartenrand, nur der Ritualkreis auf dem Friedhof (unterwelt.ts)
  { region: "underworld", ding: "totenkerzen",
    grund: T("Der Ritualkreis bleibt kalt. Nur Totenkerzen öffnen den Weg in die Unterwelt, und nur für jemanden, der stark genug ist (Stufe 5).", "The ritual circle stays cold. Only candles of the dead open the way into the underworld, and only for someone strong enough (level 5)."),
    tipp: T("Fallensteller Rufus in der Hauptstadt zieht dir Totenkerzen. Das Grabwachs dafür liegt im Innersten der Verliese im Gebirge.", "Rufus the trapper in the capital draws candles of the dead for you. The grave wax for them lies at the heart of the dungeons in the mountains.") },
];

export const zugangFuer = (region: string): Zugang | undefined => ZUGAENGE.find(z => z.region === region);

/** Hat man das Ding dabei oder schon einmal gefertigt (einmalige Dinge bleiben)? */
export const hatDing = (s: Stand, id: string): boolean => s.tasche.includes(id) || !!s.gefertigt?.includes(id);

/** Was fehlt, um in dieses Gebiet zu gehen? Nichts (null), wenn es keine Bedingung hat oder man sie erfüllt. */
export function zugangFehlt(s: Stand, ziel: string): Zugang | null {
  const z = zugangFuer(ziel);
  return z && !hatDing(s, z.ding) ? z : null;
}

/** Himmelstor (himmel.ts): dieselben Bedingungen wie ein Weg am Kartenrand. »zu«: der Hüter ist noch nicht besiegt. */
export function torZustand(s: Stand, tor: { ort: string; ziel: string }): "offen" | "zu" | Zugang {
  if (!wegOffen(s, tor.ort, tor.ziel)) return "zu";
  return zugangFehlt(s, tor.ziel) ?? "offen";
}

/** »👢 Moorschuhe« */
export const dingName = (id: string, sprache: Sprache): string => {
  const d = DINGE[id];
  return d ? `${d.icon} ${d.name[sprache] ?? d.name.en}` : id;
};

/**
 * Wissen, das jemand weitergibt: Spricht man die Person an und hat das Ding noch nicht, bekommt man es mit diesen Worten.
 * Danach redet die Person wie alle anderen (Gerüchte und Hinweise).
 */
export interface Kunde { ort: string; person: string; ding: string; zeilen: Text[] }
export const KUNDE: Kunde[] = [
  { ort: "mountains", person: "einsiedler", ding: "hainskizze", zeilen: [
    T("Du willst über den Pass in den alten Hain? Dann hör gut zu, denn der Nebel dort führt jeden in die Irre.", "You want to cross the pass into the old grove? Then listen well, for the mist there leads everyone astray."),
    T("Folge dem Wasser, nicht dem Licht. Wo drei Steine im Kreis stehen, halte dich links. Ich zeichne es dir auf.", "Follow the water, not the light. Where three stones stand in a circle, keep to the left. I will draw it for you."),
  ] },
  { ort: "forest", person: "jaeger", ding: "faehrtenzeichen", zeilen: [
    T("Du willst in die Weiten Länder? Da draußen gibt es keine Wege, nur Gras, so weit du schauen kannst.", "You want to go to the Wide Lands? Out there are no roads, only grass as far as you can see."),
    T("Die Fährtenleser dort ritzen Zeichen in Steine und knicken Halme in eine Richtung. Komm, ich zeige dir, wie man sie liest.", "The trackers there scratch signs into stones and bend grass in one direction. Come, I will show you how to read them."),
  ] },
  { ort: "village_japan", person: "priester", ding: "empfehlungsschreiben", zeilen: [
    T("Zum Gelben Fluss? Der Fährmann dort ist vorsichtig und nimmt nicht jeden mit.", "To the Yellow River? The ferryman there is careful and does not take just anyone."),
    T("Ich schreibe dir ein paar Zeilen und drücke das Siegel des Schreins darauf. Zeig sie ihm, dann setzt er dich über.", "I will write you a few lines and press the shrine's seal on them. Show them to him and he will take you across."),
  ] },
  { ort: "caves", person: "hoehlenforscherin", ding: "pilgerkarte", zeilen: [
    T("Der Weg zum Tempel? Den bin ich einmal gegangen, mit einem Knäuel Faden in der Hand.", "The way to the temple? I walked it once, with a ball of thread in my hand."),
    T("Hinter der großen Halle nimm immer den Gang, aus dem es nach Räucherwerk duftet. Hier, ich habe dir die Abzweigungen aufgezeichnet.", "Beyond the great hall always take the tunnel that smells of incense. Here, I have drawn the turnings for you."),
  ] },
];
export const kundeVon = (ort: string, person: string): Kunde | undefined => KUNDE.find(k => k.ort === ort && k.person === person);

/** Gibt das Ding der Kunde in die Tasche (einmal) */
export const kundeErhalten = (s: Stand, k: Kunde): Stand => (hatDing(s, k.ding) ? s : { ...s, tasche: [...s.tasche, k.ding] });

// ── Besondere Stoffe für den Reisebedarf ──────────────────────────────────────────────────────────────────────────────────────────

/**
 * Jedes Stück Reisebedarf beim Fallensteller braucht einen besonderen Stoff (gegenstaende.ts, REISE_STOFFE_DINGE). Den gibt es nur an
 * einer Stelle in einem leichteren Gebiet: als Lohn eines bestimmten Trainers (bei jedem Sieg, solange man ihn braucht) oder im
 * Innersten der Verliese einer Region. So muss man vorher etwas schaffen, statt nur Gewöhnliches zu kaufen. Rufus verrät, wo.
 */
export interface Reisestoff {
  stoff: string;
  /** das Stück Reisebedarf, in das er gehört */
  fuer: string;
  quelle: { trainer: string } | { verlies: string };
  /** Was Rufus über den Stoff sagt (warum er ihn braucht) */
  warum: Text;
}
export const REISE_STOFFE: Reisestoff[] = [
  { stoff: "kiefernharz", fuer: "fackel", quelle: { verlies: "dark_forest" },
    warum: T("Eine Fackel brennt nur mit Kiefernharz lange genug, sonst bist du in den Höhlen nach ein paar Schritten im Dunkeln.", "A torch only burns long enough with pine resin; otherwise you are in the dark after a few steps in the caves.") },
  { stoff: "erlenholz", fuer: "moorschuhe", quelle: { trainer: "waters:mueller" },
    warum: T("Für Moorschuhe brauche ich Erlenholz: Es fault im nassen Boden nicht. Der Müller nimmt es für sein Mühlrad.", "For bog shoes I need alder wood: it does not rot in wet ground. The miller uses it for his mill wheel.") },
  { stoff: "hanfseil", fuer: "bergausruestung", quelle: { trainer: "castle:kastellan" },
    warum: T("Ohne ein festes Hanfseil schickt dich niemand ins Gebirge. Auf der Burg hängen die Seile der Zugbrücke.", "Without a strong hemp rope nobody sends you into the mountains. The castle keeps the ropes of its drawbridge.") },
  { stoff: "binsen", fuer: "sonnenhut", quelle: { verlies: "waters" },
    warum: T("Einen Sonnenhut flechte ich aus Binsen. Die wachsen nur, wo es immer feucht ist.", "I weave a sun hat from rushes. They only grow where it is always damp.") },
  { stoff: "birkenpech", fuer: "wasserschlauch", quelle: { trainer: "dark_forest:kraeuterweib" },
    warum: T("Ein Wasserschlauch hält nur dicht, wenn die Nähte mit Birkenpech verschlossen sind. Das kocht man aus Birkenrinde.", "A water skin only stays tight if the seams are sealed with birch tar. It is boiled from birch bark.") },
  { stoff: "maulbeerbast", fuer: "oelpapierschirm", quelle: { trainer: "village_japan:holzfaeller" },
    warum: T("Für einen Ölpapierschirm brauche ich zähes Papier aus Maulbeerbast. Das wächst nicht bei uns.", "For an oil-paper umbrella I need tough paper from mulberry bark. That does not grow here.") },
  { stoff: "kamelhaar", fuer: "wuestenschleier", quelle: { trainer: "village_steppe:bauer" },
    warum: T("Ein Wüstenschleier muss leicht und fest zugleich sein, und das schafft nur Kamelhaar. Die Hirten der Steppe halten Trampeltiere und spinnen es.", "A desert veil must be light and strong at once, and only camel hair manages that. The herders of the steppe keep Bactrian camels and spin it.") },
  { stoff: "klingenstahl", fuer: "machete", quelle: { trainer: "castle:ritterin" },
    warum: T("Für eine Machete brauche ich Klingenstahl. Gewöhnliches Eisen rostet im Dschungel in wenigen Wochen. Die Ritterin auf der Burg trägt den besten Stahl.", "For a machete I need blade steel. Ordinary iron rusts in the jungle within weeks. The knight at the castle carries the best steel.") },
  { stoff: "teer", fuer: "boot", quelle: { trainer: "moor:kraeuterfrau" },
    warum: T("Ein Boot ohne Teer säuft ab. Im Moor wird er aus Torf und Kiefern gebrannt, und die Moorhexe weiß, wie.", "A boat without tar sinks. In the marsh it is burnt from peat and pine, and the marsh witch knows how.") },
  { stoff: "wolfspelz", fuer: "pelzmantel", quelle: { trainer: "mountains:bergfuehrer" },
    warum: T("Schaf und Ziege reichen im Eis nicht. Du brauchst Wolfspelz, und der Bergführer hat im Gebirge schon manchen Wolf erlegt.", "Sheep and goat are not enough in the ice. You need wolf pelt, and the mountain guide has taken many a wolf in the mountains.") },
  { stoff: "greifenfeder", fuer: "federschwingen", quelle: { trainer: "mythic_forest:sternenseher" },
    warum: T("Federschwingen tragen nur mit Greifenfedern. Wer die Sterne liest, weiß, wo ein Greif seine Bahn zieht.", "Feathered wings only carry with griffin feathers. Whoever reads the stars knows where a griffin flies its course.") },
  { stoff: "grabwachs", fuer: "totenkerzen", quelle: { verlies: "mountains" },
    warum: T("Totenkerzen ziehe ich nur aus Grabwachs. Gewöhnliches Wachs sieht da unten niemand.", "I only draw candles of the dead from grave wax. Down there nobody can see ordinary wax.") },
];
export const reisestoffFuer = (ding: string): Reisestoff | undefined => REISE_STOFFE.find(r => r.fuer === ding);
export const reisestoffVon = (stoff: string): Reisestoff | undefined => REISE_STOFFE.find(r => r.stoff === stoff);

/** Braucht man den Stoff noch? Ja, solange er nicht in der Tasche liegt und das Stück noch nicht gefertigt ist. */
export const brauchtStoff = (s: Stand, r: Reisestoff): boolean => !s.tasche.includes(r.stoff) && !hatDing(s, r.fuer);

/** Der Stoff, den diese Quelle jetzt hergibt (null: keiner oder man braucht ihn nicht mehr) */
export function stoffAusQuelle(s: Stand, quelle: { trainer: string } | { verlies: string }): string | null {
  const r = REISE_STOFFE.find(x => ("trainer" in x.quelle && "trainer" in quelle && x.quelle.trainer === quelle.trainer)
    || ("verlies" in x.quelle && "verlies" in quelle && x.quelle.verlies === quelle.verlies));
  return r && brauchtStoff(s, r) ? r.stoff : null;
}
/** Legt den Stoff der Quelle in die Tasche, falls man ihn braucht */
export function stoffErhalten(s: Stand, quelle: { trainer: string } | { verlies: string }): { stand: Stand; stoff: string | null } {
  const stoff = stoffAusQuelle(s, quelle);
  return stoff ? { stand: { ...s, tasche: [...s.tasche, stoff] }, stoff } : { stand: s, stoff: null };
}

/** Wo es den Stoff gibt, als kurzer Satz (für Rufus und die Werkbank) */
export function stoffQuelleText(r: Reisestoff, sprache: Sprache): string {
  const de = sprache === "de";
  if ("verlies" in r.quelle) {
    const wo = t(REGIONEN[r.quelle.verlies]?.name, sprache);
    return de ? `Zu finden im Innersten der Verliese in »${wo}«: Schaff eines bis zum Ende.` : `You find it at the heart of the dungeons in “${wo}”: clear one to the end.`;
  }
  const [region, id] = r.quelle.trainer.split(":");
  const n = DORFLEUTE[region]?.find(x => x.id === id);
  const wer = n ? n.name[sprache] : id, wo = t(REGIONEN[region]?.name, sprache), sie = !!n?.look?.endsWith("_w");
  return de ? `Das bekommst du von ${wer} in »${wo}«, wenn du ${sie ? "sie" : "ihn"} im Duell besiegst.` : `${wer} in “${wo}” gives it to you if you beat ${sie ? "her" : "him"} in a duel.`;
}

/**
 * Was Rufus erzählt, bevor er handelt: für jedes Stück Reisebedarf, das man noch nicht hat, ob der besondere Stoff schon da ist
 * oder wo man ihn findet. Die leichteren Gebiete zuerst, höchstens `max` Hinweise.
 */
export function rufusHinweise(s: Stand, sprache: Sprache, max = 3): string[] {
  const de = sprache === "de";
  return REISE_STOFFE.filter(r => !hatDing(s, r.fuer)).slice(0, max).map(r => s.tasche.includes(r.stoff)
    ? (de ? `✅ Du hast ${dingName(r.stoff, sprache)} dabei: Damit mache ich dir ${dingName(r.fuer, sprache)}.` : `✅ You have ${dingName(r.stoff, sprache)} with you: with it I can make you ${dingName(r.fuer, sprache)}.`)
    : `📍 ${t(r.warum, sprache)} ${stoffQuelleText(r, sprache)}`);
}
