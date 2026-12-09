/**
 * Stadtmodelle Berlin, Paris, New York: Zonen kuratiert aus den amtlichen Bezirken
 * (Zentrum/City, Innenstadt, Stadtrand/Vororte). Wird von fetch-karten.mjs
 * (Schritt »stadtmodelle«) auf die Bezirksflächen gelegt.
 */

export const ZONEN_LEGENDE = [
  { wert: "zentrum", text: "Zentrum / City (Geschäfte, Büros, Regierung)", farbe: "#b2182b" },
  { wert: "innenstadt", text: "Innenstadt (dicht bebaut, Altbau, gemischt)", farbe: "#f4a582" },
  { wert: "buerostadt", text: "Bürostadt am Rand (La Défense)", farbe: "#762a83" },
  { wert: "rand", text: "Stadtrand / Vororte (lockerer, mehr Wohnen)", farbe: "#d1e5f0" },
  { wert: "gruen", text: "Parks, Friedhöfe, Flughäfen", farbe: "#a6dba0" },
];

/** Berlin: City Ost (Mitte) und West (Tiergarten); Innenstadt ≈ innerhalb des S-Bahn-Rings. */
export const BERLIN = {
  zentrum: ["Mitte", "Tiergarten"],
  innenstadt: ["Moabit", "Hansaviertel", "Wedding", "Gesundbrunnen", "Prenzlauer Berg", "Friedrichshain", "Kreuzberg",
    "Schöneberg", "Neukölln", "Charlottenburg", "Wilmersdorf"],
};

/** Paris: Zentrum = 1.–4. (Paris Centre) und 8./9. Arrondissement (Geschäftsviertel); Rest der Stadt = Innenstadt. */
export const PARIS = {
  zentrum: ["1", "2", "3", "4", "8", "9"],
  buerostadt: ["Puteaux", "Courbevoie"],
};

/** New York: Zentrum = Manhattan südlich der 59. Straße (Midtown, Downtown); Innenstadt = übriges Manhattan
 *  und die angrenzenden Viertel in Brooklyn und Queens (bis ~6 km von Midtown). */
export const NEW_YORK = { mitte: [-73.985, 40.755], cbdNordgrenze: 40.768, innenstadtKm: 6 };

// ── Stadtpläne: Straßen, Flüsse, Sehenswürdigkeiten ─────────────────────

/** Ausschnitt je Stadt [West, Süd, Ost, Nord], wie REGIONEN in src/lib/karten/stil.ts */
export const STADT_BOX = {
  berlin: [13.08, 52.33, 13.77, 52.68],
  paris: [2.12, 48.71, 2.62, 49.02],
  newyork: [-74.26, 40.49, -73.69, 40.92],
};

/** OSM-Straßenklassen → Kategorie (Strichstärke relativ) */
export const STRASSEN_LEGENDE = [
  { wert: "autobahn", text: "Autobahn, Schnellstraße", farbe: "#e6550d", breite: 1.6 },
  { wert: "hauptstrasse", text: "Hauptstraße", farbe: "#f0a020", breite: 1.15 },
  { wert: "strasse", text: "Wichtige Straße", farbe: "#f3d27a", breite: 0.75 },
];
export const STRASSEN_ART = { motorway: "autobahn", trunk: "autobahn", primary: "hauptstrasse", secondary: "strasse" };

export const GEWAESSER_LEGENDE = [
  { wert: "fluss", text: "Fluss", farbe: "#4a90c8" },
  { wert: "kanal", text: "Kanal", farbe: "#7fb3d9" },
];

export const SEHENSWUERDIGKEITEN_LEGENDE = [
  { wert: "wahrzeichen", text: "Bauwerk, Wahrzeichen", farbe: "#b2182b" },
  { wert: "politik", text: "Regierung, Parlament, Rathaus", farbe: "#2166ac" },
  { wert: "kirche", text: "Kirche, Kathedrale", farbe: "#8c510a" },
  { wert: "museum", text: "Museum", farbe: "#762a83" },
  { wert: "gedenken", text: "Gedenkort, Geschichte", farbe: "#404040" },
  { wert: "platz", text: "Platz, Brücke", farbe: "#e08214" },
  { wert: "park", text: "Park, Zoo, Stadion", farbe: "#1b7837" },
  { wert: "verkehr", text: "Bahnhof, Flughafen", farbe: "#35978f" },
];

/** [Name, Originalname oder "", Kategorie, Länge, Breite] — Lage aus OpenStreetMap (ODbL), Stand 12/2026 */
export const SEHENSWUERDIGKEITEN = {
  berlin: [
    ["Brandenburger Tor", "", "wahrzeichen", 13.3777, 52.51627],
    ["Reichstagsgebäude (Bundestag)", "", "politik", 13.3761, 52.5186],
    ["Bundeskanzleramt", "", "politik", 13.36816, 52.52016],
    ["Schloss Bellevue", "", "politik", 13.35315, 52.51725],
    ["Rotes Rathaus", "", "politik", 13.40856, 52.51827],
    ["Fernsehturm", "", "wahrzeichen", 13.40942, 52.52082],
    ["Berliner Dom", "", "kirche", 13.40103, 52.51909],
    ["Pergamonmuseum (Museumsinsel)", "", "museum", 13.39647, 52.52091],
    ["Humboldt Forum", "", "museum", 13.40123, 52.51703],
    ["Alexanderplatz", "", "platz", 13.41319, 52.52198],
    ["Potsdamer Platz", "", "platz", 13.37599, 52.5092],
    ["Gendarmenmarkt", "", "platz", 13.39229, 52.51361],
    ["Checkpoint Charlie", "", "gedenken", 13.39038, 52.50743],
    ["Holocaust-Mahnmal", "Denkmal für die ermordeten Juden Europas", "gedenken", 13.37871, 52.5139],
    ["Topographie des Terrors", "", "gedenken", 13.38434, 52.50619],
    ["Gedenkstätte Berliner Mauer", "", "gedenken", 13.39618, 52.53663],
    ["East Side Gallery", "", "gedenken", 13.44033, 52.50552],
    ["Sowjetisches Ehrenmal Treptow", "", "gedenken", 13.46912, 52.48774],
    ["Siegessäule", "", "wahrzeichen", 13.35011, 52.51451],
    ["Kaiser-Wilhelm-Gedächtniskirche", "", "kirche", 13.33497, 52.50484],
    ["Schloss Charlottenburg", "", "wahrzeichen", 13.29534, 52.52065],
    ["Funkturm", "", "wahrzeichen", 13.27814, 52.50502],
    ["Jüdisches Museum", "", "museum", 13.39542, 52.50228],
    ["Oberbaumbrücke", "", "platz", 13.44566, 52.50173],
    ["Großer Tiergarten", "", "park", 13.362, 52.513],
    ["Zoologischer Garten", "", "park", 13.3376, 52.5083],
    ["Tierpark Berlin", "", "park", 13.52955, 52.50239],
    ["Tempelhofer Feld", "", "park", 13.40329, 52.47445],
    ["Olympiastadion", "", "park", 13.23991, 52.51457],
    ["Hauptbahnhof", "", "verkehr", 13.36895, 52.52501],
    ["Flughafen BER", "Flughafen Berlin Brandenburg", "verkehr", 13.49691, 52.36577],
  ],
  paris: [
    ["Eiffelturm", "Tour Eiffel", "wahrzeichen", 2.2945, 48.85826],
    ["Triumphbogen", "Arc de Triomphe", "wahrzeichen", 2.29504, 48.87378],
    ["Louvre", "Musée du Louvre", "museum", 2.33586, 48.86115],
    ["Notre-Dame", "Cathédrale Notre-Dame de Paris", "kirche", 2.34987, 48.85294],
    ["Sacré-Cœur", "Basilique du Sacré-Cœur", "kirche", 2.34303, 48.8868],
    ["Sainte-Chapelle", "", "kirche", 2.34501, 48.8554],
    ["Centre Pompidou", "", "museum", 2.35244, 48.86052],
    ["Musée d'Orsay", "", "museum", 2.32653, 48.85992],
    ["Panthéon", "", "wahrzeichen", 2.34607, 48.84619],
    ["Invalidendom", "Hôtel des Invalides", "wahrzeichen", 2.31255, 48.85595],
    ["Opéra Garnier", "", "wahrzeichen", 2.33173, 48.87203],
    ["Moulin Rouge", "", "wahrzeichen", 2.33236, 48.88411],
    ["Tour Montparnasse", "", "wahrzeichen", 2.32198, 48.84211],
    ["La Défense (Grande Arche)", "", "wahrzeichen", 2.23589, 48.89256],
    ["Château de Vincennes", "", "wahrzeichen", 2.43589, 48.84276],
    ["Élysée-Palast", "Palais de l'Élysée", "politik", 2.31661, 48.87038],
    ["Nationalversammlung", "Palais Bourbon", "politik", 2.31825, 48.86161],
    ["Senat", "Palais du Luxembourg", "politik", 2.33714, 48.84855],
    ["Rathaus", "Hôtel de Ville", "politik", 2.35222, 48.85634],
    ["Place de la Concorde", "", "platz", 2.32119, 48.86549],
    ["Place de la Bastille", "", "platz", 2.36914, 48.85317],
    ["Père-Lachaise", "Cimetière du Père-Lachaise", "gedenken", 2.39418, 48.86114],
    ["Jardin du Luxembourg", "", "park", 2.33636, 48.84671],
    ["Jardin des Tuileries", "", "park", 2.32669, 48.86367],
    ["Bois de Boulogne", "", "park", 2.25219, 48.86418],
    ["Bois de Vincennes", "", "park", 2.43472, 48.8315],
    ["Parc de la Villette", "", "park", 2.38933, 48.89348],
    ["Stade de France", "", "park", 2.36013, 48.92447],
    ["Gare du Nord", "", "verkehr", 2.35536, 48.88093],
    ["Gare de Lyon", "", "verkehr", 2.37479, 48.84438],
    ["Flughafen Orly", "Aéroport de Paris-Orly", "verkehr", 2.3588, 48.73006],
    ["Flughafen Charles de Gaulle", "Aéroport de Paris-Charles-de-Gaulle", "verkehr", 2.56256, 49.0069],
  ],
  newyork: [
    ["Freiheitsstatue", "Statue of Liberty", "wahrzeichen", -74.04454, 40.68924],
    ["Ellis Island", "", "gedenken", -74.0407, 40.69868],
    ["One World Trade Center", "", "wahrzeichen", -74.01319, 40.713],
    ["9/11 Memorial", "National September 11 Memorial & Museum", "gedenken", -74.01317, 40.71155],
    ["Börse (Wall Street)", "New York Stock Exchange", "wahrzeichen", -74.01121, 40.70702],
    ["Brooklyn Bridge", "", "platz", -73.99636, 40.70569],
    ["City Hall", "New York City Hall", "politik", -74.00601, 40.71274],
    ["Empire State Building", "", "wahrzeichen", -73.98566, 40.74844],
    ["Chrysler Building", "", "wahrzeichen", -73.97534, 40.75162],
    ["Flatiron Building", "", "wahrzeichen", -73.98969, 40.74103],
    ["Rockefeller Center", "", "wahrzeichen", -73.98009, 40.75924],
    ["Times Square", "", "platz", -73.98601, 40.75726],
    ["UNO-Hauptquartier", "United Nations Headquarters", "politik", -73.96755, 40.7496],
    ["St. Patrick's Cathedral", "", "kirche", -73.97618, 40.75854],
    ["Metropolitan Museum of Art", "", "museum", -73.96342, 40.7794],
    ["Museum of Modern Art (MoMA)", "", "museum", -73.97762, 40.76143],
    ["American Museum of Natural History", "", "museum", -73.97421, 40.7811],
    ["Guggenheim Museum", "Solomon R. Guggenheim Museum", "museum", -73.95888, 40.78299],
    ["Apollo Theater (Harlem)", "", "wahrzeichen", -73.94986, 40.81013],
    ["Unisphere (Flushing Meadows)", "", "wahrzeichen", -73.84507, 40.7464],
    ["Central Park", "", "park", -73.96551, 40.78252],
    ["High Line", "", "park", -74.00476, 40.74797],
    ["Prospect Park", "", "park", -73.97079, 40.66186],
    ["Coney Island", "", "park", -73.99373, 40.57722],
    ["Bronx Zoo", "", "park", -73.87717, 40.84916],
    ["Yankee Stadium", "", "park", -73.9265, 40.82962],
    ["Grand Central Terminal", "", "verkehr", -73.97727, 40.75265],
    ["Penn Station", "Pennsylvania Station", "verkehr", -73.99288, 40.7502],
    ["Flughafen JFK", "John F. Kennedy International Airport", "verkehr", -73.78581, 40.64291],
    ["Flughafen LaGuardia", "LaGuardia Airport", "verkehr", -73.87024, 40.7757],
  ],
};
