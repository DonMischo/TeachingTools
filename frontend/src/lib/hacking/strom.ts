/**
 * Strom umleiten (Vorbild: Umverdrahten in Alien: Isolation): knappe Energie auf Systeme verteilen.
 * Jede Station ist ein kleines Logikrätsel aus Bedingungen (muss an, muss aus, braucht, nicht beide).
 */
export type Sys = { id: string; name: string; icon: string; kosten: number };
export type Regel =
  | { art: "an"; sys: string; text: string }
  | { art: "aus"; sys: string; text: string }
  | { art: "braucht"; sys: string; von: string[]; text: string }   // sys an ⇒ mindestens eines aus `von` an
  | { art: "nichtBeide"; a: string; b: string; text: string };
export type Station = { titel: string; ziel: string; budget: number; systeme: Sys[]; regeln: Regel[] };

const s = (id: string, name: string, icon: string, kosten: number): Sys => ({ id, name, icon, kosten });

export const STATIONEN: Station[] = [
  { titel: "Laborflur", ziel: "Öffne das Labor und lies das Terminal aus.", budget: 3,
    systeme: [s("tuer", "Tür Labor", "🚪", 1), s("licht", "Licht Flur", "💡", 1), s("kamera", "Kamera Flur", "📷", 1), s("lueftung", "Lüftung", "🌀", 1), s("terminal", "Terminal", "🖥️", 1)],
    regeln: [
      { art: "an", sys: "tuer", text: "Die Labortür muss offen (an) sein." },
      { art: "an", sys: "terminal", text: "Das Terminal muss laufen." },
      { art: "aus", sys: "kamera", text: "Die Kamera im Flur muss aus sein – sie sieht dich sonst." },
      { art: "braucht", sys: "terminal", von: ["licht"], text: "Das Terminal hängt am Lichtstromkreis: ohne Licht kein Terminal." },
    ] },
  { titel: "Lastenaufzug", ziel: "Hol den Aufzug in den Keller.", budget: 4,
    systeme: [s("tuer", "Tür Lager", "🚪", 2), s("aufzug", "Aufzug", "🛗", 2), s("kamera", "Kamera Halle", "📷", 1), s("licht", "Licht Halle", "💡", 1), s("lueftung", "Lüftung", "🌀", 1), s("alarm", "Alarm-Sensor", "🚨", 1)],
    regeln: [
      { art: "an", sys: "aufzug", text: "Der Aufzug muss Strom haben." },
      { art: "aus", sys: "kamera", text: "Die Kamera in der Halle muss aus sein." },
      { art: "braucht", sys: "aufzug", von: ["lueftung"], text: "Ohne Lüftung überhitzt der Aufzugmotor." },
      { art: "an", sys: "alarm", text: "Der Alarm-Sensor muss an bleiben – fällt er aus, schaut die Wache nach." },
    ] },
  { titel: "Hof und Lager", ziel: "Komm durch Tür B in den Aufzug.", budget: 5,
    systeme: [s("tuerA", "Tür A", "🚪", 1), s("tuerB", "Tür B", "🚪", 1), s("aufzug", "Aufzug", "🛗", 2), s("kam1", "Kamera Hof", "📷", 1), s("kam2", "Kamera Lager", "📷", 1), s("licht", "Licht Schacht", "💡", 1), s("lueftung", "Lüftung", "🌀", 1)],
    regeln: [
      { art: "an", sys: "tuerB", text: "Tür B muss offen sein." },
      { art: "an", sys: "aufzug", text: "Der Aufzug muss fahren." },
      { art: "aus", sys: "kam2", text: "Die Kamera im Lager zeigt auf deinen Weg – aus damit." },
      { art: "an", sys: "kam1", text: "Die Kamera im Hof muss laufen, sonst schickt die Zentrale jemanden (sie zeigt nicht auf deinen Weg)." },
      { art: "braucht", sys: "aufzug", von: ["licht"], text: "Der Aufzug fährt nur mit Licht im Schacht." },
    ] },
  { titel: "Serverraum", ziel: "Öffne die Tür zum Serverraum.", budget: 5,
    systeme: [s("tuer", "Tür Server", "🚪", 2), s("licht", "Licht Server", "💡", 1), s("kuehlung", "Kühlung", "❄️", 2), s("kamera", "Kamera Server", "📷", 1), s("lueftung", "Lüftung", "🌀", 1), s("notlicht", "Notlicht", "🔦", 1)],
    regeln: [
      { art: "an", sys: "tuer", text: "Die Servertür muss offen sein." },
      { art: "aus", sys: "kamera", text: "Die Kamera im Serverraum muss aus sein." },
      { art: "braucht", sys: "tuer", von: ["licht", "notlicht"], text: "Das Türschloss braucht Licht oder Notlicht (es prüft deinen Ausweis per Kamera-Bild)." },
      { art: "an", sys: "kuehlung", text: "Die Kühlung muss laufen, sonst schlagen die Server Alarm." },
      { art: "nichtBeide", a: "licht", b: "kuehlung", text: "Licht Server und Kühlung hängen an derselben Sicherung – nie beide an." },
    ] },
  { titel: "Funkmast auf dem Dach", ziel: "Schalte den Funkmast ein und komm aufs Dach.", budget: 6,
    systeme: [s("aufzug", "Aufzug", "🛗", 2), s("tuer", "Tür Dach", "🚪", 1), s("licht", "Licht Treppe", "💡", 1), s("kamT", "Kamera Treppe", "📷", 1), s("kamD", "Kamera Dach", "📷", 1), s("lueftung", "Lüftung", "🌀", 1), s("funk", "Funkmast", "📡", 2), s("alarm", "Alarm-Sensor", "🚨", 1)],
    regeln: [
      { art: "an", sys: "funk", text: "Der Funkmast muss senden." },
      { art: "an", sys: "tuer", text: "Die Dachtür muss offen sein." },
      { art: "aus", sys: "kamT", text: "Kamera Treppe aus." },
      { art: "aus", sys: "kamD", text: "Kamera Dach aus." },
      { art: "braucht", sys: "funk", von: ["lueftung"], text: "Der Funkmast braucht die Lüftung." },
      { art: "braucht", sys: "tuer", von: ["aufzug", "licht"], text: "Zur Dachtür kommst du mit dem Aufzug oder über die beleuchtete Treppe." },
      { art: "an", sys: "alarm", text: "Der Alarm-Sensor muss an bleiben." },
      { art: "nichtBeide", a: "aufzug", b: "funk", text: "Aufzug und Funkmast teilen sich eine Sicherung – nie beide." },
    ] },
];

export const verbrauch = (st: Station, an: Set<string>) => st.systeme.filter(x => an.has(x.id)).reduce((n, x) => n + x.kosten, 0);

export function erfuellt(r: Regel, an: Set<string>): boolean {
  switch (r.art) {
    case "an": return an.has(r.sys);
    case "aus": return !an.has(r.sys);
    case "braucht": return !an.has(r.sys) || r.von.some(v => an.has(v));
    case "nichtBeide": return !(an.has(r.a) && an.has(r.b));
  }
}

/** Gebrochene Regeln (Index); Index −1 steht für »Budget überschritten«. */
export function pruefe(st: Station, an: Set<string>): number[] {
  const aus = st.regeln.map((r, i) => (erfuellt(r, an) ? -2 : i)).filter(i => i >= 0);
  if (verbrauch(st, an) > st.budget) aus.unshift(-1);
  return aus;
}

/** Alle Lösungen (für Tests): jede Teilmenge der Systeme durchprobieren. */
export function loesungen(st: Station): string[][] {
  const ids = st.systeme.map(x => x.id), aus: string[][] = [];
  for (let m = 0; m < 2 ** ids.length; m++) {
    const an = new Set(ids.filter((_, i) => (m >> i) & 1));
    if (!pruefe(st, an).length) aus.push([...an]);
  }
  return aus;
}

export const punkteStation = (fehl: number) => Math.max(30, 100 - fehl * 20);
