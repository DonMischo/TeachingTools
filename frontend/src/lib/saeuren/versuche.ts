/**
 * Die sieben Versuche des Blatts »Versuche« als Daten: Fragen, Antworten, Erklärungen und Gleichungen.
 * Jeder Versuch hat eine oder mehrere Varianten (z. B. das Metall), jede mit eigener Vorhersage und Beobachtung.
 */
export type VersuchId = "metall" | "kalk" | "schwefel" | "lauge" | "verduennen" | "rauch" | "ammonium";

export type Frage = { text: string; optionen: [string, string, string]; richtig: number };
export type Gleichung = { wort: string; formel: string };
export type Variante = {
  id: string; name: string;
  vorhersage: Frage; beobachtung: Frage;
  erklaerung: string; gleichungen: Gleichung[];
  /** Hinweis nach einer falschen Antwort */
  tipp: string;
};
export type Versuch = {
  id: VersuchId; klasse: 8 | 10; titel: string; frage: string; varianten: Variante[];
  /** zweite Wahl, die nur das Bild ändert */
  auswahl?: { titel: string; optionen: { id: string; name: string }[] };
  varianteTitel?: string;
};

const metallVorhersage = (name: string, richtig: number): Frage => ({
  text: `Du gibst ${name} in verdünnte Salzsäure. Was erwartest du?`,
  optionen: ["Es sprudelt heftig, das Metall ist bald weg", "Es bilden sich ruhig bis langsam Blasen", "Nichts passiert"],
  richtig,
});
const gasFrage: Frage = {
  text: "Welches Gas sammelt sich im umgedrehten Reagenzglas?",
  optionen: ["Sauerstoff", "Wasserstoff", "Kohlenstoffdioxid"],
  richtig: 1,
};
const metall = (id: string, name: string, formel: string, chlorid: string, richtig: number, wie: string): Variante => ({
  id, name,
  vorhersage: metallVorhersage(name, richtig),
  beobachtung: gasFrage,
  erklaerung: `${wie} Das Metall gibt Elektronen an die Wasserstoff-Ionen der Säure ab. Es entsteht Wasserstoff, der bei der Knallgasprobe mit »Plopp« verbrennt. In der Lösung bleibt ein Salz.`,
  gleichungen: [{ wort: `${name} + Salzsäure → ${name}chlorid + Wasserstoff`, formel: `${formel} + 2 HCl → ${chlorid} + H₂` }],
  tipp: "Denk an die Knallgasprobe: Welches Gas brennt mit einem »Plopp«?",
});

const kalk = (id: string, name: string, saeure: string, formel: string, salz: string): Variante => ({
  id, name,
  vorhersage: {
    text: `Kalk kommt in ${saeure}, das Gas wird in Kalkwasser geleitet. Was erwartest du?`,
    optionen: ["Das Kalkwasser bleibt klar", "Das Kalkwasser wird trüb wie Milch", "Das Kalkwasser wird rot"],
    richtig: 1,
  },
  beobachtung: {
    text: "Welches Gas hat das Kalkwasser getrübt?",
    optionen: ["Kohlenstoffdioxid", "Wasserstoff", "Chlor"],
    richtig: 0,
  },
  erklaerung: "Kalk ist Calciumcarbonat. Säuren setzen daraus Kohlenstoffdioxid frei. Im Kalkwasser bildet sich wieder Kalk, der als feiner weißer Niederschlag die Trübung macht. Genauso entkalkt man einen Wasserkocher: Die Säure löst den Kalk auf.",
  gleichungen: [
    { wort: `Calciumcarbonat + ${saeure} → ${salz} + Wasser + Kohlenstoffdioxid`, formel },
    { wort: "Kohlenstoffdioxid + Kalkwasser → Calciumcarbonat + Wasser", formel: "CO₂ + Ca(OH)₂ → CaCO₃ + H₂O" },
  ],
  tipp: "Kalkwasser ist der Nachweis für ein ganz bestimmtes Gas.",
});

export const VERSUCHE: Versuch[] = [
  {
    id: "metall", klasse: 8, titel: "Metall trifft Säure", frage: "Was macht Salzsäure mit Metallen?",
    varianteTitel: "Metall",
    varianten: [
      metall("mg", "Magnesium", "Mg", "MgCl₂", 0, "Magnesium ist sehr unedel und reagiert sehr schnell."),
      metall("zn", "Zink", "Zn", "ZnCl₂", 1, "Zink reagiert gleichmäßig."),
      metall("fe", "Eisen", "Fe", "FeCl₂", 1, "Eisen reagiert nur langsam."),
      {
        id: "cu", name: "Kupfer",
        vorhersage: metallVorhersage("Kupfer", 2),
        beobachtung: {
          text: "Was hast du im umgedrehten Reagenzglas gesammelt?",
          optionen: ["Wasserstoff", "Kein Gas: Kupfer reagiert nicht", "Chlor"],
          richtig: 1,
        },
        erklaerung: "Kupfer ist ein edles Metall. Es gibt seine Elektronen nicht an die Wasserstoff-Ionen ab, deshalb entsteht kein Wasserstoff.",
        gleichungen: [],
        tipp: "Hast du Blasen gesehen? Und hat es bei der Probe geploppt?",
      },
    ],
  },
  {
    id: "kalk", klasse: 8, titel: "Säure trifft Kalk", frage: "Was passiert, wenn Säure auf Kalk kommt?",
    varianteTitel: "Säure",
    auswahl: { titel: "Kalkstoff", optionen: [{ id: "marmor", name: "Marmor" }, { id: "ei", name: "Eierschale" }, { id: "kreide", name: "Kalkkreide" }] },
    varianten: [
      kalk("salz", "Salzsäure", "Salzsäure", "CaCO₃ + 2 HCl → CaCl₂ + H₂O + CO₂", "Calciumchlorid"),
      kalk("essig", "Essigsäure", "Ethansäure", "CaCO₃ + 2 CH₃COOH → Ca(CH₃COO)₂ + H₂O + CO₂", "Calciumacetat"),
    ],
  },
  {
    id: "schwefel", klasse: 8, titel: "Schwefel verbrennen", frage: "Was macht das Gas aus brennendem Schwefel mit Wasser?",
    varianten: [{
      id: "s", name: "Schwefel",
      vorhersage: {
        text: "Das Verbrennungsgas wird mit Wasser und Universalindikator geschüttelt. Welche Farbe erwartest du?",
        optionen: ["Blau, die Lösung wird basisch", "Grün, die Lösung bleibt neutral", "Rot, die Lösung wird sauer"],
        richtig: 2,
      },
      beobachtung: {
        text: "Welcher Stoff ist im Wasser entstanden?",
        optionen: ["Schweflige Säure", "Natronlauge", "Salzsäure"],
        richtig: 0,
      },
      erklaerung: "Nichtmetalloxide bilden mit Wasser Säuren. So entstand früher saurer Regen aus Kohlekraftwerken; seit die Rauchgase gereinigt werden, viel weniger.",
      gleichungen: [
        { wort: "Schwefel + Sauerstoff → Schwefeldioxid", formel: "S + O₂ → SO₂" },
        { wort: "Schwefeldioxid + Wasser → Schweflige Säure", formel: "SO₂ + H₂O → H₂SO₃" },
      ],
      tipp: "Im Wasser löst sich Schwefeldioxid. Welche Säure passt zum Schwefel?",
    }],
  },
  {
    id: "lauge", klasse: 8, titel: "Calcium in Wasser", frage: "Was wird aus Wasser, wenn ein sehr unedles Metall hineinfällt?",
    varianteTitel: "Weg",
    auswahl: { titel: "Indikator", optionen: [{ id: "phenol", name: "Phenolphthalein" }, { id: "universal", name: "Universalindikator" }] },
    varianten: [
      {
        id: "ca", name: "Calcium",
        vorhersage: {
          text: "Ein Stück Calcium fällt in Wasser mit Indikator. Was erwartest du?",
          optionen: ["Es löst sich nicht und bleibt liegen", "Es sprudelt, und die Lösung wird basisch", "Es sprudelt, und die Lösung wird sauer"],
          richtig: 1,
        },
        beobachtung: {
          text: "Was ist in der Lösung entstanden?",
          optionen: ["Calciumhydroxid", "Calciumchlorid", "Calciumcarbonat"],
          richtig: 0,
        },
        erklaerung: "Calcium reagiert mit Wasser. Die Blasen sind Wasserstoff. Es entsteht Calciumhydroxid. Es löst sich nur wenig, deshalb ist das Wasser trüb. Die Hydroxid-Ionen machen die Lösung basisch.",
        gleichungen: [{ wort: "Calcium + Wasser → Calciumhydroxid + Wasserstoff", formel: "Ca + 2 H₂O → Ca(OH)₂ + H₂" }],
        tipp: "Der Indikator zeigt »basisch«. Welches Ion macht Lösungen basisch?",
      },
      {
        id: "cao", name: "Branntkalk",
        vorhersage: {
          text: "Branntkalk (Calciumoxid) kommt in Wasser mit Indikator. Was erwartest du?",
          optionen: ["Es wird heiß, und die Lösung wird basisch", "Es wird eiskalt", "Die Lösung wird sauer"],
          richtig: 0,
        },
        beobachtung: {
          text: "Was ist entstanden?",
          optionen: ["Wasserstoff und Calcium", "Calciumhydroxid", "Kohlenstoffdioxid"],
          richtig: 1,
        },
        erklaerung: "Metalloxide bilden mit Wasser Laugen. Beim Löschen von Branntkalk wird viel Wärme frei. Es entsteht Calciumhydroxid, auch Löschkalk genannt. Gas bildet sich hier nicht.",
        gleichungen: [{ wort: "Calciumoxid + Wasser → Calciumhydroxid", formel: "CaO + H₂O → Ca(OH)₂" }],
        tipp: "Aus zwei Stoffen wird hier nur einer. Ein Gas entsteht nicht.",
      },
    ],
  },
  {
    id: "verduennen", klasse: 8, titel: "Säure verdünnen", frage: "Konzentrierte Schwefelsäure soll verdünnt werden. Kommt es auf die Reihenfolge an?",
    varianteTitel: "Reihenfolge",
    varianten: [
      {
        id: "saeure", name: "Säure ins Wasser",
        vorhersage: {
          text: "Die Säure fließt langsam und unter Rühren ins Wasser. Was erwartest du?",
          optionen: ["Es wird kälter", "Es wird mäßig warm", "Es spritzt sofort"],
          richtig: 1,
        },
        beobachtung: {
          text: "Warum ist diese Reihenfolge sicher?",
          optionen: ["Dabei entsteht gar keine Wärme", "Das viele Wasser nimmt die Wärme auf", "Die Säure wird vorher zu Wasser"],
          richtig: 1,
        },
        erklaerung: "Beim Verdünnen wird viel Wärme frei. Ist zuerst viel Wasser da, verteilt sich die Wärme darin, und nichts siedet.",
        gleichungen: [{ wort: "Schwefelsäure → Wasserstoff-Ionen + Sulfat-Ionen", formel: "H₂SO₄ → 2 H⁺ + SO₄²⁻" }],
        tipp: "Schau auf das Thermometer: Es steigt, aber nur bis wohin verteilt sich die Wärme?",
      },
      {
        id: "wasser", name: "Wasser auf Säure",
        vorhersage: {
          text: "Ein Schuss Wasser trifft auf konzentrierte Säure. Was erwartest du?",
          optionen: ["Nichts, die Reihenfolge ist egal", "Es wird nur etwas warm", "Es siedet schlagartig und spritzt"],
          richtig: 2,
        },
        beobachtung: {
          text: "Warum spritzt es?",
          optionen: ["Das wenige Wasser siedet sofort und reißt heiße Säure mit", "Das Wasser verbrennt", "Die Säure wird zu einem Gas"],
          richtig: 0,
        },
        erklaerung: "Die Wärme entsteht dort, wo wenig Wasser auf viel Säure trifft. Das Wasser siedet sofort und schleudert heiße Säure heraus. Die Schutzscheibe fängt die Spritzer ab.",
        gleichungen: [{ wort: "Schwefelsäure → Wasserstoff-Ionen + Sulfat-Ionen", formel: "H₂SO₄ → 2 H⁺ + SO₄²⁻" }],
        tipp: "Wie viel Wasser ist am Anfang da, und wie viel Wärme entsteht?",
      },
    ],
  },
  {
    id: "rauch", klasse: 10, titel: "Weißer Rauch", frage: "Zwei offene Flaschen: Was entsteht dazwischen?",
    varianten: [{
      id: "r", name: "Ammoniak und Salzsäure",
      vorhersage: {
        text: "Du näherst die Flaschen an. Wo entsteht der weiße Rauch?",
        optionen: ["Näher an der Salzsäure-Flasche", "Genau in der Mitte", "Näher an der Ammoniak-Flasche"],
        richtig: 0,
      },
      beobachtung: {
        text: "Was ist der weiße Rauch?",
        optionen: ["Wasserdampf", "Feine Kristalle aus Ammoniumchlorid", "Chlorgas"],
        richtig: 1,
      },
      erklaerung: "Aus beiden Flaschen entweichen Gase. Ammoniak-Moleküle sind leichter und deshalb schneller, sie kommen weiter. Treffen sie auf Chlorwasserstoff, geht ein Proton von HCl auf NH₃ über.",
      gleichungen: [{ wort: "Ammoniak + Chlorwasserstoff → Ammoniumchlorid", formel: "NH₃ + HCl → NH₄Cl" }],
      tipp: "Zwei Gase werden zu einem festen Salz. Welches passt zu beiden Flaschen?",
    }],
  },
  {
    id: "ammonium", klasse: 10, titel: "Wo steckt Ammonium?", frage: "Drei weiße Salze. Welches enthält Ammonium-Ionen?",
    varianten: [{
      id: "n", name: "Ammonium-Nachweis",
      vorhersage: {
        text: "Natronlauge dazu, sanft erwärmen, feuchtes Universalpapier über die Öffnung. Was passiert beim Ammoniumsalz?",
        optionen: ["Das Papier wird rot", "Das Papier wird blau", "Das Papier bleibt unverändert"],
        richtig: 1,
      },
      beobachtung: {
        text: "In welchem Glas steckt das Ammoniumsalz?",
        optionen: ["Glas A", "Glas B", "Glas C"],
        richtig: 0,
      },
      erklaerung: "Die Hydroxid-Ionen nehmen dem Ammonium-Ion ein Proton weg. Es entsteht Ammoniak. Das Gas steigt auf und färbt das feuchte Papier blau, weil Ammoniak in Wasser basisch reagiert.",
      gleichungen: [{ wort: "Ammonium-Ion + Hydroxid-Ion → Ammoniak + Wasser", formel: "NH₄⁺ + OH⁻ → NH₃ + H₂O" }],
      tipp: "Nur bei einem Glas hat sich das Papier verfärbt.",
    }],
  },
];

export const SALZE = [
  { id: "nh4cl", name: "Ammoniumchlorid", formel: "NH₄Cl", ammonium: true },
  { id: "nacl", name: "Natriumchlorid", formel: "NaCl", ammonium: false },
  { id: "kno3", name: "Kaliumnitrat", formel: "KNO₃", ammonium: false },
];

export const HINWEIS = "Diese Versuche macht deine Lehrkraft, oder ihr macht sie zusammen im Unterricht. Nicht zu Hause.";
export const MERKSATZ = "Erst das Wasser, dann die Säure, sonst geschieht das Ungeheure.";

export const REGELN = [
  { id: "brille", text: "Schutzbrille tragen", gehoert: true, warum: "Spritzer treffen zuerst die Augen." },
  { id: "probieren", text: "Kurz kosten, ob es wirklich sauer ist", gehoert: false, warum: "Im Labor wird nie etwas probiert." },
  { id: "kleidung", text: "Handschuhe und Kittel anziehen", gehoert: true, warum: "Sie schützen Haut und Kleidung." },
  { id: "mengen", text: "Nur kleine Mengen verwenden", gehoert: true, warum: "Geht etwas schief, bleibt der Schaden klein." },
  { id: "abwischen", text: "Spritzer auf der Haut nur trocken abwischen", gehoert: false, warum: "Spüle mit viel Wasser und sag der Lehrkraft Bescheid." },
  { id: "spuelen", text: "Nach Kontakt mit viel Wasser spülen und der Lehrkraft Bescheid sagen", gehoert: true, warum: "Wasser verdünnt und schwemmt die Säure weg." },
  { id: "giessen", text: "Wasser in konzentrierte Säure gießen", gehoert: false, warum: "Das spritzt. Die Säure kommt ins Wasser." },
  { id: "mischen", text: "Reinigungsmittel nie miteinander mischen", gehoert: true, warum: "Dabei können giftige Gase entstehen." },
];
