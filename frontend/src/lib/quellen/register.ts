/**
 * Quellen und Lizenzen je Werkzeug — für die Admin-Seite /admin/quellen.
 *
 * Hier steht, was nicht schon maschinenlesbar anderswo liegt. Automatisch
 * dazu kommen: Kartenebenen (Katalog der Karten-API), Bildnachweise von
 * Sonnensystem und Küste (bilder.json), der Tux (tux.lizenz.json), die Studien
 * des Leviathan (quellen.ts) und die npm-Pakete (pakete.json).
 *
 * `pruefen: true` = Lizenz/Nutzungsrecht nicht geklärt — die Seite hebt das hervor.
 */
export type QuellenEintrag = {
  quelle: string;
  urheber?: string;
  lizenz: string;
  url?: string;
  verwendung: string;
  pruefen?: boolean;
};

export type WerkzeugQuellen = { slug: string; name: string; eintraege: QuellenEintrag[]; literatur?: string[] };

export const REGISTER: WerkzeugQuellen[] = [
  {
    slug: "karten", name: "🗺️ Karten",
    eintraege: [
      { quelle: "Noto Sans (Regular, Bold, Italic) als MapLibre-Glyphen", urheber: "Google / Noto-Projekt; Glyphen über demotiles.maplibre.org",
        lizenz: "SIL Open Font License 1.1", url: "https://openfontlicense.org", verwendung: "Beschriftungen der Karte (public/karten/schriften)" },
      { quelle: "MapLibre GL JS (Worker-Kopie)", urheber: "MapLibre-Beiträger", lizenz: "BSD-3-Clause",
        url: "https://github.com/maplibre/maplibre-gl-js", verwendung: "public/karten/maplibre — Lizenzkopf in der Datei" },
      { quelle: "PROJ (über pyproj)", urheber: "Gerald I. Evenden (frühe Arbeiten), Frank Warmerdam, Even Rouault und PROJ-Beiträger",
        lizenz: "MIT-artige Lizenz (PROJ), MIT (pyproj)", url: "https://github.com/OSGeo/PROJ",
        verwendung: "Kartennetze Robinson und Winkel-Tripel auf dem Server (api/karten_projektion.py)" },
      { quelle: "Openclipart (Tier- und Pflanzenbilder)", urheber: "Openclipart-Künstler·innen, je Bild in public/karten/kinderatlas/lizenzen.json",
        lizenz: "CC0 1.0 (gemeinfrei)", url: "https://openclipart.org",
        verwendung: "Kinderatlas »Robinson Crusoe«, Bildstil »Illustriert« (scripts/fetch-kinderatlas.mjs)" },
      { quelle: "EGDI 1:1 Million pan-european Surface Geology (über Macrostrat-Vektorkacheln)", urheber: "EuroGeoSurveys; deutscher Teil BGR; Aufbereitung Macrostrat (UW–Madison)",
        lizenz: "CC BY 4.0", url: "https://macrostrat.org/",
        verwendung: "Geologische Karten Deutschland: Erdzeitalter, Gesteinsarten, Störungen (scripts/karten-daten/geologie.mjs)" },
      { quelle: "Solar System Scope: Earth Daymap und Nightmap", urheber: "Solar System Scope", lizenz: "CC BY 4.0",
        url: "https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_earth_daymap.jpg",
        verwendung: "Erdbild und Nachtlichter im Reiter »Gradnetz«, verkleinert (public/sonnensystem/texturen)" },
      { quelle: "Köppen-Geiger 1991–2020", urheber: "Beck et al. (2023)", lizenz: "CC BY 4.0", url: "https://doi.org/10.6084/m9.figshare.21789074",
        verwendung: "Klimazonen auf dem Globus im Reiter »Gradnetz«, umgerechnet (public/karten/welt-klima-globus.png, scripts/gradnetz-klima.mjs)" },
      { quelle: "proj4js", urheber: "proj4js-Beiträger (Portierung von PROJ)", lizenz: "MIT", url: "https://github.com/proj4js/proj4js",
        verwendung: "Robinson im Browser und in den Rasterkacheln (src/lib/karten/projektion.ts)" },
      { quelle: "Equal Earth", urheber: "Bojan Šavrič, Tom Patterson, Bernhard Jenny (2018)", lizenz: "Formel frei verwendbar",
        url: "https://doi.org/10.1080/13658816.2018.1504949", verwendung: "Standard-Kartennetz (Formel nachgerechnet)" },
      { quelle: "Atkinson Hyperlegible (Regular, Bold, Italic, Bold Italic)", urheber: "Braille Institute of America",
        lizenz: "SIL Open Font License 1.1", url: "https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegible",
        verwendung: "Schrift der PDF-Arbeitsblätter (api/fonts, im API-Image installiert; OFL.txt liegt dabei)" },
    ],
  },
  {
    slug: "verkehr", name: "🚦 GTA – Verkehr",
    eintraege: [
      { quelle: "OpenStreetMap", urheber: "© OpenStreetMap-Mitwirkende", lizenz: "ODbL 1.0", url: "https://www.openstreetmap.org/copyright",
        verwendung: "Straßen, Wege, Gebäude, Haltestellen, Linienwege (src/lib/verkehr/karte.json)" },
      { quelle: "EVAG-Haltestellenfahrplan Linie 9 (ab 17.08.2026)", urheber: "Erfurter Verkehrsbetriebe AG", lizenz: "Open Data (Fahrplandaten)",
        url: "https://www.evag-erfurt.de", verwendung: "Abfahrtszeiten (src/lib/verkehr/linie9.json) und Takte" },
      { quelle: "Luftbild zur Kontrolle der Schulumgebung (Esri)", lizenz: "nur angesehen, nicht übernommen", verwendung: "Abgleich beim Erstellen der Karte" },
    ],
  },
  {
    slug: "pse", name: "🧪 Periodensystem",
    eintraege: [
      { quelle: "Periodic Table of Elements (PubChem)", urheber: "National Center for Biotechnology Information (NCBI), NLM",
        lizenz: "gemeinfrei (Werk der US-Regierung)", url: "https://pubchem.ncbi.nlm.nih.gov/periodic-table/",
        verwendung: "Kenndaten aller 118 Elemente (src/lib/pse/daten.json, geholt mit scripts/fetch-pse.mjs)" },
    ],
  },
  {
    slug: "atommodelle", name: "⚛️ Atommodelle",
    eintraege: [
      { quelle: "Periodic Table of Elements (PubChem)", urheber: "National Center for Biotechnology Information (NCBI), NLM",
        lizenz: "gemeinfrei (Werk der US-Regierung)", url: "https://pubchem.ncbi.nlm.nih.gov/periodic-table/",
        verwendung: "Elektronenkonfiguration und Atommassen (src/lib/pse/daten.json) — daraus Schalen, Orbitale und Neutronenzahl" },
      { quelle: "Computational Chemistry Comparison and Benchmark Database (CCCBDB)", urheber: "NIST", lizenz: "Zahlenwerte", url: "https://cccbdb.nist.gov/",
        verwendung: "gemessene Bindungswinkel im Lewis-Labor und im Teilchenmodell (src/lib/pse/winkel.ts)" },
    ],
  },
  {
    slug: "klima", name: "🌍 Klima",
    eintraege: [
      { quelle: "Klimatabellen von 23 Orten (Wetterdienste, meist 1991–2020)", urheber: "Wikipedia, die Artikel der Orte", lizenz: "CC BY-SA 4.0", url: "https://en.wikipedia.org/wiki/Weather_box",
        verwendung: "Diagramme und Spiel »Wo bin ich?« (src/lib/klima/stationen.ts)" },
      { quelle: "Klimazonen nach Köppen-Geiger, 1991–2020", urheber: "Beck u. a. (2023)", lizenz: "CC BY 4.0", url: "https://doi.org/10.6084/m9.figshare.21789074",
        verwendung: "Eingrenzen auf dem Globus, umgerechnet (public/karten/welt-klima-globus.png)" },
      { quelle: "Erde und Wolken", urheber: "NASA, wie in der Simulation »Sonnensystem«", lizenz: "siehe dort", verwendung: "Globus (public/sonnensystem/texturen)" },
      { quelle: "Energiehaushalt der Erde", urheber: "IPCC, Sechster Sachstandsbericht, Arbeitsgruppe I, Kapitel 7", lizenz: "Zahlenwerte", url: "https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-7/", verwendung: "alle Pfeile im Blatt »Thermostat Erde«" },
      { quelle: "CO₂-Jahresmittel, Mauna Loa", urheber: "NOAA Global Monitoring Laboratory", lizenz: "gemeinfrei (US-Behörde)", url: "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_annmean_mlo.txt", verwendung: "Kurve im Blatt »Mensch und CO₂«" },
      { quelle: "CO₂-Ausstoß 2025", urheber: "Global Carbon Budget 2026", lizenz: "Zahlenwerte", url: "https://globalcarbonbudget.org/gcb-2026/", verwendung: "heutiger Ausstoß mit Abholzung" },
      { quelle: "Anteile am natürlichen Treibhauseffekt", urheber: "Schmidt u. a. (2010)", lizenz: "Zahlenwerte", url: "https://en.wikipedia.org/wiki/Greenhouse_gas", verwendung: "Aufteilung auf Wasserdampf, Wolken und CO₂" },
      { quelle: "Schwellen der Kippelemente", urheber: "Armstrong McKay u. a. (2022), Science 377, eabn7950", lizenz: "Zahlenwerte", url: "https://doi.org/10.1126/science.abn7950", verwendung: "Weltkarte im Blatt »Kippen«" },
      { quelle: "Modelle für CO₂ und Temperatur", urheber: "Joos u. a. (2013); Geoffroy u. a. (2013); Budyko, Sellers und North", lizenz: "Formeln, eigener Code", verwendung: "src/lib/klima/zukunft.ts und eisplanet.ts" },
    ],
  },
  {
    slug: "saeuren", name: "🍋 Säuren und Basen",
    eintraege: [
      { quelle: "Säurekonstanten (pKₛ bei 25 °C)", urheber: "LibreTexts, nach CRC Handbook", lizenz: "Zahlenwerte",
        url: "https://chem.libretexts.org/Bookshelves/Ancillary_Materials/Reference/Reference_Tables/Equilibrium_Constants/E1%3A_Acid_Dissociation_Constants_at_25C",
        verwendung: "Rechnung aller pH-Werte, Kurven und Teilchenbilder (src/lib/saeuren/loesung.ts)" },
      { quelle: "Umschlagbereiche der Indikatoren", urheber: "Universität Bremen, Didaktik der Chemie", lizenz: "Zahlenwerte", url: "https://chemiedidaktik.uni-bremen.de/material/Teilchen/SaeurenBasen/SaeurenBasen/sb1a6.htm",
        verwendung: "Farben von Methylorange, Lackmus, Bromthymolblau und Phenolphthalein" },
      { quelle: "Rotkohl als Indikator", urheber: "Universität Bremen; Universität Basel, SNI", lizenz: "Zahlenwerte", url: "https://projekte.chemiedidaktik.uni-bremen.de/salis_zusatz/salis_pdf/rotkohlindikator_79.pdf",
        verwendung: "Farbstufen von Rotkohlsaft" },
      { quelle: "pH-Werte im Alltag", urheber: "chemie.de, Lexikon", lizenz: "Zahlenwerte", url: "https://www.chemie.de/lexikon/PH-Wert.html", verwendung: "16 Flüssigkeiten im Regal, gerundet" },
      { quelle: "pH-Werte in Gewässern", urheber: "U.S. EPA, CADDIS", lizenz: "gemeinfrei (US-Behörde)", url: "https://www.epa.gov/caddis-vol2/pH", verwendung: "erlaubter Bereich im Spiel »Das blinde Becken« (pH 6,5 bis 9)" },
      { quelle: "Zeichnungen von Labor, Versuchen, Teilchen und Becken", lizenz: "eigene Zeichnung per Code", verwendung: "alle Bilder der Simulation; keine fremden Bilder" },
    ],
  },
  {
    slug: "sterne", name: "🌟 Sternenleben",
    eintraege: [
      { quelle: "38 Bilder von NASA, ESA/Webb, ESA/Hubble, ESO und Event Horizon Telescope", urheber: "je Bild in src/lib/sterne/bilder.json, steht unter jedem Foto", lizenz: "NASA gemeinfrei, ESA und ESO CC BY 4.0", url: "https://esawebb.org/copyright/", verwendung: "Galerie, Lebenswege ordnen, Satellitenblicke, »Neu erforscht« (public/sterne, geholt mit scripts/fetch-sterne.mjs, verkleinert)" },
      { quelle: "Leuchtkraft und Radius auf der Hauptreihe", urheber: "Tout, Pols, Eggleton & Han 1996", lizenz: "Formel", url: "https://doi.org/10.1093/mnras/281.1.257", verwendung: "src/lib/sterne/modell.ts" },
      { quelle: "Dauer der Hauptreihe", urheber: "Hurley, Pols & Tout 2000", lizenz: "Formel", url: "https://arxiv.org/abs/astro-ph/0001295", verwendung: "an 10,0 Milliarden Jahre für die Sonne angepasst" },
      { quelle: "Zukunft der Sonne", urheber: "Schröder & Smith 2008", lizenz: "Zahlenwerte", url: "https://arxiv.org/abs/0801.4031", verwendung: "Roter Riese, Heliumbrennen, Schicksal der Erde" },
      { quelle: "Dauer des Heliumbrennens, Endmassen", urheber: "Ekström u. a. 2012", lizenz: "Zahlenwerte", url: "https://arxiv.org/abs/1110.5049", verwendung: "Sterne ab 3 Sonnenmassen; Riesen dazwischen mit eigenen gerundeten Stützstellen" },
      { quelle: "Radien, Massen und Temperaturen einzelner Sterne", urheber: "Artikel der englischen Wikipedia zu den Sternen, dort mit Originalarbeiten", lizenz: "Zahlenwerte", url: "https://en.wikipedia.org/wiki/List_of_largest_stars", verwendung: "Größenvergleich (src/lib/sterne/koerper.ts), Stand 12/2026" },
      { quelle: "Farbe glühender Körper", urheber: "Wyman, Sloan & Shirley 2013 (Näherung der CIE-Kurven)", lizenz: "Formel", url: "https://jcgt.org/published/0002/02/01/", verwendung: "Sternfarben aus der Temperatur" },
    ],
  },
  {
    slug: "berg", name: "⛰️ Der Berg",
    eintraege: [
      { quelle: "Aktivierungsenergien beim Zerfall von Wasserstoffperoxid", urheber: "Fred Senese, General Chemistry Online, nach Moelwyn-Hughes, Physical Chemistry", lizenz: "Zahlenwerte",
        url: "https://antoine.frostburg.edu/chem/senese/101/kinetics/faq/Ea-catalyzed-h2o2-decomposition.shtml", verwendung: "Blatt »Echte Zahlen« (src/lib/berg/faelle.ts); die Reaktionsenergie −98 kJ/mol ist aus Standardbildungsenthalpien berechnet" },
      { quelle: "Gebirge, Kugeln und Diagramme", lizenz: "eigene Zeichnung per Code", verwendung: "alle Bilder der Simulation" },
    ],
  },
  {
    slug: "strukturformeln", name: "⬡ Strukturformeln",
    eintraege: [
      { quelle: "Strukturformelzeichner (strukturformelzeichner.de)", lizenz: "nur als Vorbild angesehen, kein Code übernommen",
        url: "https://www.strukturformelzeichner.de", verwendung: "Vorbild für Bedienung und Darstellung; Parser, Layout und Zeichnung sind eigener Code" },
    ],
  },
  {
    slug: "snap", name: "🧱 Snap!",
    eintraege: [
      { quelle: "Snap! Build Your Own Blocks", urheber: "Jens Mönig, Bernat Romagosa u. a. (UC Berkeley, SAP)", lizenz: "AGPL-3.0",
        url: "https://snap.berkeley.edu", verwendung: "Eingebettet aus public/snap (Kopie per npm run fetch:snap; LICENSE liegt bei)" },
    ],
  },
  {
    slug: "leben", name: "🎸 Rock your Life",
    eintraege: [
      { quelle: "Echtpreise (src/lib/leben/laden.ts, ECHTPREISE)", urheber: "eigene Erhebung (Kassenbons, Prospekte)", lizenz: "Fakten, eigene Daten",
        verwendung: "Preise im Supermarkt; die Quelle steht je Eintrag dabei" },
    ],
  },
  {
    slug: "erdaufbau", name: "🌍 Aufbau der Erde",
    eintraege: [],
    literatur: ["Dziewonski, A. M. & Anderson, D. L. (1981): Preliminary Reference Earth Model. Phys. Earth Planet. Inter. 25, 297–356 — Zahlenwerte (Fakten) für Dichte, Druck, Wellengeschwindigkeiten."],
  },
  {
    slug: "schichten", name: "📶 Schichtenmodell",
    eintraege: [
      { quelle: "Reel »Your photo takes one second to reach Tokyo«", urheber: "rick.theengineer", lizenz: "Idee/Anregung, nichts übernommen", url: "https://www.instagram.com/rick.theengineer/", verwendung: "Idee und Geschichte (Lenas Katzenfoto nach Tokio, sieben Schichten, Hop für Hop); Umsetzung, Texte und Grafik eigen" },
      { quelle: "Natural Earth ne_10m_land", lizenz: "Gemeinfrei (Public Domain)", url: "https://www.naturalearthdata.com/", verwendung: "Küstenlinien der Karte »Weg« (vereinfacht per scripts/schichten-land.mjs)" },
    ],
    literatur: [
      "ISO/IEC 7498-1:1994 — OSI-Referenzmodell.",
      "RFC 791 (IPv4), RFC 9293 (TCP), RFC 8446 (TLS 1.3), RFC 8439 (ChaCha20-Poly1305), RFC 1035 (DNS), RFC 1071 (Internet-Prüfsumme), RFC 5737 (Dokumentationsadressen); IEEE 802.3 (Ethernet).",
    ],
  },
  {
    slug: "stadt", name: "🏘️ Stadtentwicklung",
    eintraege: [
      { quelle: "MapGenerator", urheber: "Keir (ProbableTrain)", lizenz: "LGPL-3.0", url: "https://github.com/ProbableTrain/MapGenerator", verwendung: "Idee: Straßen als Feldlinien eines Tensorfelds (Raster + Radial gemischt), Häuser entlang der Straßen; neu in TypeScript geschrieben, kein Code übernommen" },
      { quelle: "VoxelSpace", urheber: "Sebastian Macke", lizenz: "MIT", url: "https://github.com/s-macke/VoxelSpace", verwendung: "Algorithmus für den 3D-Flug (Spalten von vorn nach hinten, Y-Puffer); neu geschrieben, die Comanche-Karten des Repos werden nicht benutzt" },
      { quelle: "terrain-erosion-3-ways", urheber: "Daniel Andrino", lizenz: "MIT", url: "https://github.com/dandrino/terrain-erosion-3-ways", verwendung: "Erosions-Simulation (Konstanten und Ablauf je Schritt) für den Knopf »Erosion«; neu geschrieben" },
    ],
    literatur: [
      "Chen, G., Esch, G., Wonka, P., Müller, P. & Zhang, E. (2008): Interactive Procedural Street Modeling. ACM Transactions on Graphics 27(3).",
      "Burgess, E. W. (1925): The Growth of the City. In: Park, R. E. & Burgess, E. W.: The City. University of Chicago Press.",
      "Heineberg, H. (2017): Stadtgeographie. 5. Aufl., Schöningh (UTB).",
    ],
  },
  {
    slug: "diagramme", name: "🔀 Diagramm-Werkstatt",
    eintraege: [
      { quelle: "D2 (d2lang)", urheber: "Terrastruct, Inc.", lizenz: "MPL-2.0", url: "https://github.com/d2lang/d2", verwendung: "Diagrammsprache, Layout und SVG-Ausgabe; unverändert als npm-Paket @d2lang/d2 (WASM) eingebunden" },
    ],
  },
  {
    slug: "erosion", name: "🌧️ Erosion",
    eintraege: [
      { quelle: "terrain-erosion-3-ways", urheber: "Daniel Andrino", lizenz: "MIT", url: "https://github.com/dandrino/terrain-erosion-3-ways", verwendung: "Vorbild der gitterbasierten Wassererosion mit Rutschungen (Ablauf und Konstanten); neu in TypeScript geschrieben" },
      { quelle: "VoxelSpace", urheber: "Sebastian Macke", lizenz: "MIT", url: "https://github.com/s-macke/VoxelSpace", verwendung: "Algorithmus für den 3D-Flug; neu geschrieben" },
    ],
  },
  {
    slug: "auslese", name: "🦋 Tarnung – ihr seid die Auslese",
    eintraege: [],
    literatur: [
      "Bond, A. B. & Kamil, A. C. (2002): Visual predators select for crypticity and polymorphism in virtual prey. Nature 415, 609–613 (Vorbild: Blauhäher jagen Falter am Bildschirm).",
    ],
  },
  {
    slug: "zellteilung", name: "🫧 Zellteilung von Hand",
    eintraege: [],
    literatur: [
      "van't Hof, A. E. et al. (2013): Linkage map of the peppered moth, Biston betularia. Heredity 110, doi 10.1038/hdy.2012.84 (31 Chromosomenpaare).",
      "van't Hof, A. E. et al. (2016): The industrial melanism mutation in British peppered moths is a transposable element. Nature 534, 102–105, doi 10.1038/nature17951 (dunkle Form, dominant).",
      "Chromosome Research (2011), doi 10.1007/s10577-011-9262-z, und BMC Biology (2023), doi 10.1186/s12915-023-01762-4 (Falter: Weibchen ZW und ohne Crossing-over, Chromosomen ohne festen Knoten).",
      "Lukhtanov, V. A. et al. (2018): Versatility of multivalent orientation, inverted meiosis, and rescued fitness in holocentric chromosomal hybrids. PNAS 115, E9610–E9619 (umgekehrte Reihenfolge der Reifeteilungen).",
      "OpenStax, Concepts of Biology, Kap. 7.3: Variations in Meiosis (Nicht-Trennung in der ersten und zweiten Reifeteilung), openstax.org.",
      "Trisomie 21, Herkunft des zusätzlichen Chromosoms: PubMed 1347192 und PubMed 10214502.",
      "Visscher, P. M. et al. (2006): Assumption-free estimation of heritability from genome-wide identity-by-descent sharing between full siblings. PLoS Genetics 2, e41, doi 10.1371/journal.pgen.0020041 (Geschwister teilen 37 bis 62 %).",
      "Nachzügler und Mikrokerne: PMC3207692. Falsche Chromosomenzahl in Krebszellen, Kontrolle vor dem Trennen: PubMed 16195750.",
    ],
  },
  {
    slug: "mikroskop", name: "🔬 Mikroskop",
    eintraege: [
      { quelle: "Aufnahmen von Wiese, Baum, Zweig, Blatt und Rasierklinge", urheber: "eigene Bilder, mit Blender berechnet", lizenz: "eigenes Werk, ohne fremde Modelle oder Texturen",
        verwendung: "public/mikroskop; Skripte in scripts/mikroskop. Die Pixelbilder ab der Schnittfläche zeichnet eigener Code (lib/mikroskop)" },
    ],
  },
  {
    slug: "baum", name: "🌳 Baumleben",
    eintraege: [
      { quelle: "Wikimedia Commons", urheber: "verschiedene (Nachweis an jedem Bild)", lizenz: "gemeinfrei, CC0, CC BY, CC BY-SA", url: "https://commons.wikimedia.org/", verwendung: "30 Baumfotos (Wikidata-Hauptbild je Art), verkleinert; Urheber und Lizenz in src/lib/baum/credits.ts und unter jedem Bild" },
      { quelle: "three.js", urheber: "three.js authors", lizenz: "MIT", url: "https://github.com/mrdoob/three.js", verwendung: "3D-Bühne des Lebenslaufs; AgX-Tonwertkurve nach der Fassung in three.js (Näherung von Benjamin Wrensch, Matrizen nach Filament). Alle Texturen und Geräusche werden im Browser gerechnet" },
    ],
    literatur: [
      "Runions, A., Lane, B. & Prusinkiewicz, P. (2007): Modeling trees with a space colonization algorithm. Eurographics Workshop on Natural Phenomena.",
      "Pałubicki, W. et al. (2009): Self-organizing tree models for image synthesis. ACM Transactions on Graphics 28(3).",
      "Weber, J. & Penn, J. (1995): Creation and rendering of realistic trees. SIGGRAPH 1995.",
      "Renton, M., Guédon, Y., Godin, C. & Costes, E. (2006): Similarities and gradients in growth unit branching patterns during ontogeny in Fuji apple trees: a stochastic approach. Journal of Experimental Botany 57.",
      "Shinozaki, K. et al. (1964): A quantitative analysis of plant form — the pipe model theory. Japanese Journal of Ecology 14.",
      "Strahler, A. N. (1957): Quantitative analysis of watershed geomorphology. Transactions of the American Geophysical Union 38 (Astordnungen der Fraktal-Ansicht).",
    ],
  },
  {
    slug: "vulkan", name: "🌋 Vulkane",
    eintraege: [
      { quelle: "three.js", urheber: "mrdoob und three.js-Autoren", lizenz: "MIT", url: "https://github.com/mrdoob/three.js", verwendung: "3D-Ansicht als Blockbild; AgX-Tonwertkurve nach der Fassung in three.js (Näherung von Benjamin Wrensch, Matrizen nach Filament). Stoffe, Himmel und Rauch sind eigene Shader, alle Texturen werden im Browser gerechnet" },
      { quelle: "VoxelSpace", urheber: "Sebastian Macke", lizenz: "MIT", url: "https://github.com/s-macke/VoxelSpace", verwendung: "Algorithmus für den 3D-Flug in der Schema-Ansicht; neu geschrieben (geteilt mit der Erosion)" },
      { quelle: "Sandspiel", urheber: "Max Bittker", lizenz: "MIT", url: "https://github.com/MaxBittker/sandspiel", verwendung: "Vorbild für die Ausbruchswolke als fallender Sand (Teilchenregeln, Farbstreuung je Teilchen); neu in TypeScript geschrieben, kein Code übernommen" },
      { quelle: "Wikimedia Commons", urheber: "verschiedene (Nachweis an jedem Bild)", lizenz: "gemeinfrei, CC BY, CC BY-SA", url: "https://commons.wikimedia.org/", verwendung: "57 Fotos der Galerie »Echte Vulkane« und des Wissens, verkleinert; Urheber und Lizenz in src/lib/vulkan/bilder.json und unter jedem Bild" },
    ],
    literatur: [
      "Miyamoto, H. & Sasaki, S. (1997): Simulating lava flows by an improved cellular automata method. Computers & Geosciences 23, 283–292.",
      "Del Negro, C. et al. (2008): Lava flow simulations using discharge rates from thermal infrared satellite imagery during the 2006 Etna eruption (MAGFLOW). Natural Hazards 49, 43–58.",
    ],
  },
  {
    slug: "musik", name: "🪕 Musik-Kompendium",
    eintraege: [
      { quelle: "Wikimedia Commons", urheber: "verschiedene (Nachweis an jedem Bild und jeder Aufnahme)", lizenz: "gemeinfrei, CC0, CC BY, CC BY-SA, EFF Open Audio License", url: "https://commons.wikimedia.org/", verwendung: "325 Bilder (verkleinert) und 127 Aufnahmen (gekürzt, Mono, in der Lautstärke angeglichen); Urheber, Lizenz und Fundstelle in data/musik_kompendium/medien.json und in jedem Eintrag" },
      { quelle: "UCSB Cylinder Audio Archive (University of California, Santa Barbara Library)", urheber: "verschiedene (Nachweis an jeder Aufnahme)", lizenz: "gemeinfrei (vor 1923 erschienen)", url: "https://cylinders.library.ucsb.edu/", verwendung: "6 Aufnahmen von Wachswalzen (gekürzt, in der Lautstärke angeglichen)" },
      { quelle: "Freesound", urheber: "Xavier Serra, gopalkoduri, brfindla", lizenz: "CC BY 4.0, CC0", url: "https://freesound.org/", verwendung: "6 Aufnahmen (gekürzt, Mono, in der Lautstärke angeglichen); Nachweis in jedem Eintrag" },
      { quelle: "Natural Earth, Landflächen", lizenz: "Gemeinfrei (Public Domain)", url: "https://www.naturalearthdata.com/", verwendung: "Umrisse der Weltkarte (vereinfacht)" },
    ],
    literatur: [
      "Hornbostel, E. M. von & Sachs, C. (1914): Systematik der Musikinstrumente. Zeitschrift für Ethnologie 46, 553–590.",
      "Plomp, R. & Levelt, W. J. M. (1965): Tonal consonance and critical bandwidth. Journal of the Acoustical Society of America 38, 548–560.",
      "Sethares, W. A. (1993): Local consonance and the relationship between timbre and scale. Journal of the Acoustical Society of America 94, 1218–1228.",
      "McDermott, J. H. et al. (2016): Indifference to dissonance in native Amazonians reveals cultural variation in music perception. Nature 535, 547–550.",
    ],
  },
  {
    slug: "medien", name: "📜 Geschichte der Medien",
    eintraege: [
      { quelle: "Wikimedia Commons", urheber: "verschiedene (Nachweis an jedem Bild)", lizenz: "gemeinfrei, CC0, CC BY, CC BY-SA", url: "https://commons.wikimedia.org/", verwendung: "113 Fotos der Galerie, verkleinert; Urheber und Lizenz in src/lib/medien/bilder.json und unter jedem Bild" },
      { quelle: "Egyptian Hieroglyphs (Unicode-Block U+13000)", lizenz: "Unicode-Zeichen, Darstellung über die Systemschrift (Segoe UI Historic bzw. Noto Sans Egyptian Hieroglyphs)", verwendung: "Namen in Hieroglyphen (Einkonsonantenzeichen nach Gardiner, vereinfacht)" },
      { quelle: "»Alle meine Entchen«", lizenz: "Volkslied, gemeinfrei", verwendung: "Melodie im Plattenspieler-Demo" },
      { quelle: "»News Breaks And Shortly After So Do I The Pop Song« (Wikimedia Commons)", urheber: "Steve Combs", lizenz: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Steve_Combs_-_02_-_News_Breaks_And_Shortly_After_So_Do_I_The_Pop_Song.ogg", verwendung: "Musik auf der Kassette (als MP3, Tempo schwankt absichtlich)" },
      { quelle: "»Marching Through Georgia« (1904, Wikimedia Commons)", urheber: "Byron G. Harlan und Frank C. Stanley", lizenz: "gemeinfrei", url: "https://commons.wikimedia.org/wiki/File:%22Marching_Through_Georgia%22_by_Henry_C._Work_%E2%80%93_sung_by_Harlan_%26_Stanley_(1904).ogg", verwendung: "Schellackplatte im Plattenspieler-Demo" },
      { quelle: "Arrival of a Train at La Ciotat (The Lumière Brothers, 1895) (Wikimedia Commons)", urheber: "Lumière brothers", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Arrival_of_a_Train_at_La_Ciotat_(The_Lumi%C3%A8re_Brothers,_1895).webm", verwendung: "Film/Radio-Demo: film" },
      { quelle: "Armstrong Small Step (Wikimedia Commons)", urheber: "Neil Armstrong/NASA", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Armstrong_Small_Step.ogg", verwendung: "Film/Radio-Demo: apollo" },
      { quelle: "Thomas Edison Mary had lamb (Wikimedia Commons)", urheber: "unbekannt", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Thomas_Edison_Mary_had_lamb.ogg", verwendung: "Film/Radio-Demo: edison" },
      { quelle: "Arthur Sullivan - wax cylinder recording (Wikimedia Commons)", urheber: "George Gouraud (Speech by Arthur Sullivan)", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Arthur_Sullivan_-_wax_cylinder_recording.ogg", verwendung: "Film/Radio-Demo: sullivan" },
      { quelle: "Tchaikowsky & Anton Rubinstein & friends(1890) (Wikimedia Commons)", urheber: "Julius Block (1858–1934)", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Tchaikowsky_%26_Anton_Rubinstein_%26_friends(1890).ogg", verwendung: "Film/Radio-Demo: tschai" },
      { quelle: "WWV time signal - 20090503 (Wikimedia Commons)", urheber: "National Institute of Standards and Technology; recorded by Streetbuilder at de.", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:WWV_time_signal_-_20090503.ogg", verwendung: "Film/Radio-Demo: zeit" },
      { quelle: "Lech de Crespëina Parc Naturel Puez.jpg (Wikimedia Commons)", urheber: "Wolfgang Moroder", lizenz: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Lech_de_Cresp%C3%ABina_Parc_Naturel_Puez.jpg", verwendung: "Demo: dia_dolomiten" },
      { quelle: "Sunset at Dorum with Obereversand lighthouse.jpg (Wikimedia Commons)", urheber: "Steffen Flor", lizenz: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Sunset_at_Dorum_with_Obereversand_lighthouse.jpg", verwendung: "Demo: dia_dorum" },
      { quelle: "Godrevy Lighthouse July 2026 02.jpg (Wikimedia Commons)", urheber: "ArildV", lizenz: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Godrevy_Lighthouse_July_2026_02.jpg", verwendung: "Demo: dia_godrevy" },
      { quelle: "Labrador Retriever portrait.jpg (Wikimedia Commons)", urheber: "Herwig Kavallar", lizenz: "Public domain", url: "https://commons.wikimedia.org/wiki/File:Labrador_Retriever_portrait.jpg", verwendung: "Demo: polaroid_hund" },
      { quelle: "Domestic shorthair cat portrait in grass.jpg (Wikimedia Commons)", urheber: "&lt;a href=\"https://pixnio.com/media/grey-domestic-cat-nose-mouth-whiskers\"&gt;P", lizenz: "CC0", url: "https://commons.wikimedia.org/wiki/File:Domestic_shorthair_cat_portrait_in_grass.jpg", verwendung: "Demo: polaroid_katze" },
      { quelle: "Cape May Lighthouse September 2020 002.jpg (Wikimedia Commons)", urheber: "King of Hearts", lizenz: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Cape_May_Lighthouse_September_2020_002.jpg", verwendung: "Demo: polaroid_leuchtturm" },
      { quelle: "Floppy drive sounds (Wikimedia Commons)", urheber: "AlepouTheFox", lizenz: "CC0", url: "https://commons.wikimedia.org/wiki/File:Floppy_drive_sounds.ogg", verwendung: "Demo: diskette_laufwerk" },
    ],
    literatur: [
      "Hörisch, J. (2004): Eine Geschichte der Medien. Von der Oblate zum Internet. Frankfurt a. M.: Suhrkamp.",
      "Standage, T. (1998): The Victorian Internet. New York: Walker.",
      "RFC 1149 (1990): A Standard for the Transmission of IP Datagrams on Avian Carriers.",
    ],
  },
  {
    slug: "kikompass", name: "🧭 KI-Kompass",
    eintraege: [
      { quelle: "KI-Kompetenzen für Lehrende und Lernende – eine adaptierbare Basis (DOI 10.5281/zenodo.15047793)", urheber: "Susanne Alles, Joscha Falck, Manuel Flick, Regina Schulz (VK:KIWA)", lizenz: "CC BY 4.0", url: "https://essen.taskcards.app/#/board/ba6226b4-e617-4134-8d6d-dc733dae8d9c/view?token=b490fc09-f845-4d6d-9ef7-9cc0ec548182", verwendung: "Kompetenzraster (4 Bereiche × Niveau I–III); verändert: »Ich kann …«-Sätze, Niveau I geteilt, Stufe 0 ergänzt" },
      { quelle: "Der Weg zur KI-Kompetenz in der Grundschule", urheber: "Kristin van der Meer, Jennifer Knellsen", lizenz: "CC BY 4.0", url: "https://vom-labor-ins-klassenzimmer.de/der-weg-zur-ki-kompetenz-in-der-grundschule/", verwendung: "Idee der Vorstufe unter Niveau I (Stufe 0 »Einstieg«)" },
      { quelle: "Das AKTIV-Framework", urheber: "Manuel Flick", lizenz: "alle Rechte vorbehalten (nur Gliederung übernommen, eigene Texte, verlinkt)", url: "https://www.manuelflick.de/blog/aktiv-framework", verwendung: "Gliederung des Lehrkräfte-Wegs A-K-T-I-V-E-R" },
      { quelle: "KI-Kompetenzen im Unterricht: Impulse für die Praxis (TaskCards)", urheber: "A. Fischer, U. Friese, K. Minner, S. Ricker, C. Zirwes; VK:KIWA Thinktank (Leitung Dr. M. Veggian)", lizenz: "keine Angabe (nur Themen als Anregung, eigene Aufgaben)", url: "https://www.taskcards.de/#/board/333906e3-30a1-4ebd-91a2-3e1847848f72/view?token=ae585604-8910-47f2-8f70-9d6b3adf5230", verwendung: "Themen der Führerschein-Stationen und Projekte" },
      { quelle: "CheckNews", urheber: "fög (Universität Zürich) und IQES online", lizenz: "alle Rechte vorbehalten (nur verlinkt)", url: "https://www.iqesonline.net/bildung-digital/checknews/", verwendung: "Link aus den Faktencheck-Stationen" },
    ],
    literatur: [
      "Falck, J. (2023): Lernen mit, über, durch, trotz und ohne KI (fünf Dimensionen). joschafalck.de.",
      "KMK (2024): Handlungsempfehlung für die Bildungsverwaltung zum Umgang mit Künstlicher Intelligenz in schulischen Bildungsprozessen.",
    ],
  },
  {
    slug: "stromkreis", name: "💡 Stromkreise",
    eintraege: [
      { quelle: "Circuit Simulator (circuitjs1)", urheber: "Paul Falstad, Iain Sharp", lizenz: "GPL-2.0", url: "https://github.com/pfalstad/circuitjs1", verwendung: "Vorbild für Bedienung und Darstellung (Strompunkte, Potenzialfarben); Löser, Zeichnung und Bedienung neu in TypeScript geschrieben, kein Code übernommen" },
    ],
    literatur: [
      "Ho, C.-W., Ruehli, A. & Brennan, P. (1975): The modified nodal approach to network analysis. IEEE Transactions on Circuits and Systems 22, 504–509.",
      "Nagel, L. W. (1975): SPICE2: A Computer Program to Simulate Semiconductor Circuits. UC Berkeley, ERL-M520 (Spannungsbegrenzung pnjlim).",
    ],
  },
  {
    slug: "bildformate", name: "🖼️ Digitale Bilder",
    eintraege: [
      { quelle: "Wikipe-tan Avatar", urheber: "SunRuikang; Figur von Kasuga", lizenz: "CC BY-SA 4.0",
        url: "https://commons.wikimedia.org/wiki/File:Wikipe-tan_Avatar.png",
        verwendung: "public/bilder/wikipe-tan-zeichnung.png — auf Weiß gesetzt, zugeschnitten, auf 512 × 512 verkleinert" },
      { quelle: "Wikipe-tan, reading and editing a page", urheber: "David Revoy; Figur von Kasuga", lizenz: "CC BY-SA 4.0",
        url: "https://commons.wikimedia.org/wiki/File:Wikipe-tan,_reading_and_editing_a_page.jpg",
        verwendung: "public/bilder/wikipe-tan-gemaelde.png — quadratisch zugeschnitten, auf 512 × 512 verkleinert" },
      { quelle: "IrfanView (Oberfläche nachgebaut, keine Programmteile)", urheber: "Irfan Skiljan", lizenz: "Nachbau zu Unterrichtszwecken; Menünamen nach der deutschen Sprachdatei",
        url: "https://www.irfanview.de", verwendung: "IrfanView-Trainer im Blatt »Bearbeiten«" },
      { quelle: "JPEG-Quantisierungstabellen", urheber: "ITU-T T.81 (Anhang K)", lizenz: "Norm, frei verwendbare Zahlenwerte",
        verwendung: "JPG-Nachbau in src/lib/bilder/raster.ts" },
    ],
  },
  {
    slug: "sonnensystem", name: "🪐 Sonnensystem",
    eintraege: [
      { quelle: "SpaceshipGenerator", urheber: "Michael Davies", lizenz: "MIT", url: "https://github.com/a1studmuffin/SpaceshipGenerator", verwendung: "Verfahren der Raumschiffe im Flug (Würfel, Rumpfabschnitte, Triebwerke, Gitter, Antennen, Geschütze); Blender-Skript nach TypeScript übertragen in components/sonnensystem/raumschiff.ts, Texturen selbst gezeichnet" },
    ],
    literatur: [
      "Jean Meeus: Astronomical Algorithms, 2. Aufl., Willmann-Bell 1998 (gekürzte Reihen für Sonne und Mond in lib/sonnensystem/himmel.ts, Finsternisse in finsternis.ts)",
      "NASA GSFC, Fred Espenak: Eclipse Web Site, eclipse.gsfc.nasa.gov (Vergleichswerte der Tests für 2026 bis 2029)",
      "S. Zhang, R. F. Wimmer-Schweingruber u. a.: First measurements of the radiation dose on the lunar surface, Science Advances 6 (39), 2020, eaaz1334; Vergleich mit der Erdoberfläche: DLR, 25.09.2020 (Mond oder Erde?: Strahlung)",
      "WMO: World Weather and Climate Extremes Archive (tiefste und höchste Temperatur der Erde)",
      "NASA, Lunar Reconnaissance Orbiter: Temperaturen der Mondoberfläche",
    ],
  },
  {
    slug: "hacking", name: "🕶️ Cyberspace – Hacking-Spiele",
    eintraege: [],
    literatur: ["Spielarten angelehnt an: Cyberpunk 2077 (Breach-Protokoll, CD Projekt RED), Fallout (Terminal-Hacken, Bethesda), Deus Ex (Netz-Hacken, Ion Storm), BioShock (Rohr-Hacken, Irrational Games), Shadowrun (Matrix), D1ALogue (Jungle Game Lab, Segment-Hack), Uplink (Introversion Software), BioShock 2 (Nadel-Hack), Mass Effect 1 und 2 (Datenstrom, Code-Abgleich), Watch Dogs (Schaltkreis), Cyberpunk 2077 (Quickhacks), Deus Ex: Breach (Server-Lauf), Hacknet (Konsolen-Hack), TIS-100 (Assembler), Cisco Binary Game (Bit-Schalter), nandgame und Turing Complete (Logikgatter), Papers, Please (Prüfen, Phishing-Check), CTF-Übungen (Login-Lücke), Hashcat (Passwort-Knacker), Starfield (Digipick, Bethesda), Mass Effect: Andromeda (Glyphen-Rätsel, BioWare), Batman: Arkham (Sequenzer, Rocksteady), Alien: Isolation (Strom umleiten, Creative Assembly), System Shock 2 (Knoten-Wette, Irrational Games/Looking Glass), Prey (Signal-Labyrinth, Arkane). Buchstabenhäufigkeiten des Deutschen gerundet nach gängigen Tabellen (Beutelspacher, Kryptologie). Alle Firmen, Schulen, Adressen und Konten in Phishing-Check, Login-Lücke und Passwort-Knacker sind erfunden. Es sind nur die Spielideen genannt; Regeln, Texte, Grafik und Code sind selbst geschrieben, nichts übernommen."],
  },
  {
    slug: "synthforge", name: "🎹 SynthForge",
    eintraege: [
      { quelle: "SynthForge (Klangrechnung: Oszillatoren, Wavetables, Filter, Karplus-Strong, Komponist)", urheber: "DonMischo", lizenz: "MIT",
        url: "https://github.com/DonMischo/synthforge", verwendung: "lib/synthforge/core, aus dem eigenen Repository übernommen; keine Samples, keine Aufnahmen" },
    ],
    literatur: ["Karplus, K. & Strong, A. (1983): Digital Synthesis of Plucked-String and Drum Timbres. Computer Music Journal 7 (2), 43–55."],
  },
  {
    slug: "tiefblau", name: "🌊 Tiefblau",
    eintraege: [
      { quelle: "Tiefblau (Rechnung, Texte, Oberfläche)", urheber: "DonMischo", lizenz: "Apache-2.0",
        verwendung: "lib/tiefblau und components/tiefblau, aus dem eigenen Repository übernommen" },
      { quelle: "Bilder von Räumen, Geräten und Crew: mit KI erzeugt (ComfyUI, Modell DynaVision XL 0.6.1.0 auf SDXL-Basis, eigene LoRA »DonM - UltraGear«)", urheber: "DonMischo", lizenz: "CC BY 4.0 (eigene Bilder, siehe NOTICE); DynaVision XL und die SDXL-Lizenz lassen die Nutzung erzeugter Bilder zu",
        url: "https://civitai.com/models/393574/donm-ultragear-sd15sdxlpony", verwendung: "public/tiefblau" },
    ],
    literatur: [
      "Atmung und Körperwärme: Anderson, Ewert & Keener (2018): Life Support Baseline Values and Assumptions Document, NASA/TP-2015-218570/REV1, Tabellen 3-22 und 3-33: je Person und Tag 0,82 kg O₂, 1,04 kg CO₂, 12 MJ Wärme. Das Spiel rechnet mit 1,0 kg CO₂, 0,84 kg O₂ (aus der Atmungsgleichung für die mittlere Nahrung CH₂O₀,₆₉) und 10,4 MJ (120 W).",
      "Kohlenstoffdioxid: dasselbe Dokument, Seite 65 (Flugregeln der ISS): ab 7,6 mmHg (etwa 1 %) muss gehandelt werden, ab 15 mmHg (etwa 2 %) gilt der Notfall. Die Stufen des Spiels (1 % müde, 3 % Schwindel, 4 % Rettungskapsel) sind daran angelehnt, 3 % und 4 % sind nicht einzeln belegt.",
      "Sauerstoff: DGUV Information 205-006, Arbeiten in sauerstoffreduzierter Atmosphäre (2019): Risikoklasse 1 unter 17 %, Klasse 2 unter 15 %, Klasse 3 unter 13 %. Das Spiel warnt unter 18 % und bricht bei 15 % ab.",
      "Annahmen des Spiels, nicht belegt: Wärmeleitwerte, Speicher von Wänden und Einrichtung, Wirkungsgrade von Kalkofen und Algenlampen, Arbeitszeiten, Leistung der Turbine.",
    ],
  },
  {
    slug: "runoff", name: "🖋️ Runoff",
    eintraege: [
      { quelle: "Runoff (Spiel, Texte)", urheber: "DonMischo", lizenz: "eigenes Werk",
        verwendung: "public/godot/runoff.pck, aus dem eigenen Repository gebaut (scripts/godot-spiel.mjs)" },
      { quelle: "Bilder: mit KI gemalt (ComfyUI, Stable Diffusion XL mit der eigenen LoRA »DonM - Nihilism«, breite Himmel mit FLUX ergänzt), von Hand ausgewählt und freigestellt", urheber: "DonMischo", lizenz: "eigenes Werk",
        url: "https://civitai.com/models/631118/donm-nihilism-sdsdxlpony", verwendung: "in public/godot/runoff.pck" },
      { quelle: "Musik und Klänge: mit SynthForge berechnet", urheber: "DonMischo", lizenz: "eigenes Werk", verwendung: "in public/godot/runoff.pck" },
      { quelle: "Schrift Caveat", urheber: "The Caveat Project Authors", lizenz: "SIL Open Font License 1.1", url: "https://github.com/googlefonts/caveat",
        verwendung: "Handschrift im Spiel, in public/godot/runoff.pck" },
      { quelle: "Godot Engine 4.8 (Web-Fassung)", urheber: "Godot Engine contributors, Juan Linietsky, Ariel Manzur", lizenz: "MIT", url: "https://godotengine.org/license",
        verwendung: "public/godot/godot.js und godot.wasm; Lizenzen in public/godot/LIZENZ.txt" },
    ],
  },
  {
    slug: "shroomworld", name: "🍄 ShroomWorld",
    eintraege: [
      { quelle: "ShroomWorld (Spiel, Texte, Grafik aus Code)", urheber: "DonMischo", lizenz: "eigenes Werk",
        verwendung: "public/godot/shroomworld.pck, aus dem eigenen Repository gebaut (scripts/godot-spiel.mjs)" },
      { quelle: "Godot Engine 4.8 (Web-Fassung)", urheber: "Godot Engine contributors, Juan Linietsky, Ariel Manzur", lizenz: "MIT", url: "https://godotengine.org/license",
        verwendung: "public/godot/godot.js und godot.wasm; Lizenzen der Engine, ihrer Bibliotheken und Schriften in public/godot/LIZENZ.txt" },
    ],
  },
  {
    slug: "wondervfx", name: "✨ WonderVFX",
    eintraege: [
      { quelle: "WonderVFX (Effekt-Kern, Formelsprache, Bühne)", urheber: "WonderVFX contributors", lizenz: "MIT",
        url: "https://github.com/DonMischo/wondervfx", verwendung: "lib/wondervfx, aus dem eigenen Repository übernommen" },
    ],
  },
  {
    slug: "dla", name: "🪸 Fraktales Wachstum",
    eintraege: [
      { quelle: "dlaf (Diffusion-limited aggregation)", urheber: "Michael Fogleman", lizenz: "MIT", url: "https://github.com/fogleman/dlaf", verwendung: "Vorbild für Parameter (Abstand, Anziehung, Mindestschritt, Haftung) und den Sprung im leeren Raum; neu in TypeScript geschrieben, kein Code übernommen" },
    ],
    literatur: ["Witten, T. A. & Sander, L. M. (1981): Diffusion-Limited Aggregation, a Kinetic Critical Phenomenon. Phys. Rev. Lett. 47, 1400–1403."],
  },
  {
    slug: "spielalgo", name: "🎲 Spielalgorithmen",
    eintraege: [],
    literatur: [
      "Dormans, J. (2010): Adventures in Level Design: Generating Missions and Spaces for Action Adventure Games. Workshop on Procedural Content Generation in Games.",
      "Dormans, J. (2017): Cyclic Dungeon Generation – die Ablauf-Schleifen hinter »Unexplored« (Ludomotion).",
      "Bridson, R. (2007): Fast Poisson Disk Sampling in Arbitrary Dimensions. SIGGRAPH Sketches.",
      "Perlin, K. (2002): Improving Noise. ACM Transactions on Graphics 21 (3), 681–682.",
      "Hart, P. E., Nilsson, N. J. & Raphael, B. (1968): A Formal Basis for the Heuristic Determination of Minimum Cost Paths. IEEE Transactions on Systems Science and Cybernetics 4 (2), 100–107.",
      "Wilson, D. B. (1996): Generating Random Spanning Trees More Quickly than the Cover Time. Proceedings of STOC 1996, 296–303.",
      "Pittman, K. (2016): Math for Game Programmers: Building a Better Jump. Game Developers Conference (GDC) 2016.",
      "Swink, S. (2008): Game Feel. A Game Designer's Guide to Virtual Sensation. Morgan Kaufmann.",
    ],
  },
  {
    slug: "wilson", name: "🌋 Wilson-Zyklus",
    eintraege: [
      { quelle: "three.js", urheber: "mrdoob und three.js-Autoren", lizenz: "MIT", url: "https://github.com/mrdoob/three.js", verwendung: "3D-Ansicht als Blockbild; AgX-Tonwertkurve nach der Fassung in three.js (Näherung von Benjamin Wrensch, Matrizen nach Filament). Stoffe, Himmel und Rauch sind eigene Shader, alle Texturen werden im Browser gerechnet" },
    ],
    literatur: [
      "Wilson, J. T. (1966): Did the Atlantic close and then re-open? Nature 211, 676–681.",
      "Vine, F. J. & Matthews, D. H. (1963): Magnetic anomalies over oceanic ridges. Nature 199, 947–949.",
      "Parsons, B. & Sclater, J. G. (1977): JGR 82, 803–827.",
      "Frisch, W., Meschede, M. & Blakey, R.: Plattentektonik (Primus, 2009).",
      "Nance, R. D. et al. (2014): Gondwana Research 25, 4–29.",
    ],
  },
  {
    slug: "challenge", name: "🐉 Bosskampf und TaskCrawler-Monster",
    eintraege: [
      { quelle: "Ultimate Monsters", urheber: "Quaternius", lizenz: "CC0 1.0", url: "https://quaternius.com/packs/ultimatemonsters.html",
        verwendung: "21 animierte Monster: Bosse der 3D-Arena, ein Gegner je Element, Verlies-Monster (public/modelle/monster)" },
      { quelle: "Universal Animation Library", urheber: "Quaternius", lizenz: "CC0 1.0", url: "https://quaternius.com/packs/universalanimationlibrary.html",
        verwendung: "Bewegungen der 14 Menschen-Avatare (Idle, Gehen, Joggen, Schwert, Zauber, Schlag, Treffer, Tanz, Tod), auf die Chibi-Skelette übertragen (scripts/avatare/retarget.py)" },
      { quelle: "Draco-Decoder (three.js)", urheber: "Google / three.js-Autoren", lizenz: "Apache-2.0", url: "https://github.com/google/draco",
        verwendung: "Entpacken der komprimierten Monster-Modelle (public/draco)" },
    ],
  },
  {
    slug: "bestiarium", name: "📖 Das zerstreute Bestiarium",
    eintraege: [
      { quelle: "Pixel FX Pack (OpenGameArt)", urheber: "CodeManu", lizenz: "CC0 1.0", url: "https://opengameart.org/content/pixel-fx-pack",
        verwendung: "Effekte Star Burst (gewonnene Karte) und Spark Hit (gewonnene Duellrunde), public/bestiarium/effekte" },
      { quelle: "Fire & Smoke Animations (OpenGameArt)", urheber: "Reactorcore", lizenz: "CC0 1.0", url: "https://opengameart.org/content/fire-smoke-animations",
        verwendung: "Effekt Smoke Poof (Wesen zieht sich zurück), public/bestiarium/effekte" },
    ],
  },
  {
    slug: "akte", name: "🕵️ Akte Schulfest",
    eintraege: [
      { quelle: "Gäste, Stände, Besuche, Umfrage und der ganze Fall", lizenz: "eigenes Werk, frei erfunden", verwendung: "alle Personen und Daten erzeugt der Rechner aus festen Startzahlen (src/lib/akte); keine echten Personen" },
      { quelle: "Figuren, Schulhof und Druckbild", lizenz: "eigene Zeichnung per Code", verwendung: "3D-Hof mit Riso-Raster (src/lib/akte/hof.ts, figur.ts, boden.ts); keine fremden Modelle oder Texturen" },
    ],
    literatur: ["Sweeney, L. (2002): k-Anonymity: A Model for Protecting Privacy. Int. J. Uncertainty, Fuzziness and Knowledge-Based Systems 10(5), 557–570, DOI 10.1142/S0218488502001648 — Idee der kleinsten Gruppe im Blatt »Anonym?«."],
  },
  {
    slug: "anatomie", name: "🦴 Anatomie",
    eintraege: [
      { quelle: "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International", urheber: "Database Center for Life Science (DBCLS), Japan", lizenz: "CC BY 4.0",
        url: "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html",
        verwendung: "3D-Modell der Knochen, Rippenknorpel und Bandscheiben (Archiv partof_BP3D_4.0), der Zähne, der Muskeln und einiger Organe (isa_BP3D_4.0), der Organe und Blutgefäße (beide Archive); bearbeitet: Kreuz- und Steißbein getrennt, Muskeln in Bauch und Sehne geteilt, Herzkammern und Dickdarm in Abschnitte geteilt, Fugen der Leber gefüllt, einige Halsgefäße ergänzt, gedreht und in Pixelbilder umgerechnet (scripts/anatomie, src/lib/anatomie/skelett/bilder, src/lib/anatomie/{muskeln,organe,adern}/bilder)" },
      { quelle: "28 Muskeln, die BodyParts3D nicht hat", lizenz: "eigene Modellierung per Code", verwendung: "vereinfacht nach Ursprung und Ansatz auf den Knochen von BodyParts3D gebaut (scripts/anatomie/nachbau.py); in der Sim gekennzeichnet" },
      { quelle: "Lunge, Schilddrüse, Ohrspeicheldrüse, Mandeln, Rückenmark, Lymphsystem, die meisten Nerven und einige Adern, die BodyParts3D nicht hat", lizenz: "eigene Modellierung per Code", verwendung: "vereinfacht aus den Nachbarteilen von BodyParts3D gebaut (scripts/anatomie/organe_nachbau.py, nerven_nachbau.py); in der Sim gekennzeichnet" },
      { quelle: "Bilder zu Herzschlag, Blutkreislauf, Atmen und Gasaustausch", lizenz: "eigene Zeichnung per Code", verwendung: "aufgeschnittenes Herz, Kreislaufkarte, Brustkorb, Modelle, Lungenbläschen (src/lib/anatomie/herz, src/lib/anatomie/lunge); Herztöne per Web Audio erzeugt" },
      { quelle: "Bilder des Auges", lizenz: "eigene Zeichnung per Code", verwendung: "Schnitt, Außenansicht, Blick von vorn und Strahlengang (src/lib/anatomie/auge); keine fremden Bilder" },
      { quelle: "Bilder von Ohr, Schnecke und Hörbahn", lizenz: "eigene Zeichnung per Code", verwendung: "Schnitt durchs Ohr, Mittelohr, Corti-Organ, abgerollte Schnecke, Gehirn von vorn (src/lib/anatomie/ohr); keine fremden Bilder" },
      { quelle: "Optische Bank, Kamera und Fotos im Bild", lizenz: "eigene Zeichnung per Code", verwendung: "Reiter »Linse und Bild« (src/lib/anatomie/linse)" },
      { quelle: "Töne und Beispielklänge", lizenz: "eigene Klangerzeugung per Code (Web Audio)", verwendung: "Weg des Schalls, Deine Stimme, Richtung (src/lib/anatomie/ohr/klang.ts); keine Aufnahmen" },
    ],
    literatur: [
      "Machado, G. M., Oliveira, M. M. & Fernandes, L. A. F. (2009): A Physiologically-based Model for Simulation of Color Vision Deficiency. IEEE Trans. Vis. Comput. Graph. 15(6), 1291–1298, DOI 10.1109/TVCG.2009.113 — Farbmatrizen für den Farbsinn-Filter.",
      "Moon, P. & Spencer, D. E. (1944): On the Stiles-Crawford effect. J. Opt. Soc. Am. 34, 319–329 — Formel für den Durchmesser der Pupille.",
      "Greenwood, D. D. (1990): A cochlear frequency-position function for several species — 29 years later. J. Acoust. Soc. Am. 87(6), 2592–2605, DOI 10.1121/1.399052 — an welchem Ort der Schnecke eine Tonhöhe ankommt.",
      "Woodworth, R. S. (1938): Experimental Psychology. New York: Holt — Formel für den Laufzeitunterschied zwischen beiden Ohren.",
      "NIOSH (1998): Criteria for a Recommended Standard: Occupational Noise Exposure. Publication No. 98-126 — Faustregel 85 dB(A) für acht Stunden, je 3 dB mehr nur halb so lang.",
      "Federative International Programme for Anatomical Terminology: Terminologia Anatomica — lateinische Namen.",
    ],
  },
];

/** Lizenzen, die eine Namensnennung verlangen — Hinweis auf der Seite. */
export const NENNUNG_PFLICHT = /CC BY|dl-de\/by|ODbL|ODC-BY|Attribution|Namensnennung/i;
