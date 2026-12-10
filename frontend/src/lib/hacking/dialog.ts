/**
 * Der Anruf (angelehnt an Spiele, in denen man per Gespräch »hackt«, etwa d1al-ogue).
 * Social Engineering zum Durchschauen: Du rufst als falscher IT-Support bei Frau Brandt an.
 * Am Ende zeigt die Auswertung, woran man so einen Anruf erkennt. Alles erfunden.
 */
export type Option = {
  text: string; zu: string;
  verdacht?: number; vertrauen?: number;
  gibt?: string; braucht?: string[]; nicht?: string;
  /** Warnzeichen, das der Anruf dabei liefert (für die Auswertung) */
  warnung?: string;
};
export type Szene = {
  wer: string; text: string; optionen: Option[];
  /** Szene ohne Auswahl: die Gegenseite entscheidet je nach Stand */
  entscheide?: boolean;
  ende?: "sieg" | "verloren";
};

export const SZENEN: Record<string, Szene> = {
  recon: {
    wer: "Vorbereitung", text: "Bevor du wählst: Was findest du über die Firma »Nordlicht Logistik« heraus?",
    optionen: [
      { text: "Die Firmenwebsite lesen", zu: "recon", gibt: "chef", nicht: "chef" },
      { text: "Mitarbeiter-Profile im Netz ansehen", zu: "recon", gibt: "frau", nicht: "frau" },
      { text: "Den Papiermüll hinter dem Haus durchsuchen", zu: "recon", gibt: "ticket", nicht: "ticket" },
      { text: "Jetzt anrufen", zu: "anruf" },
    ],
  },
  anruf: {
    wer: "Frau Brandt, Buchhaltung", text: "»Nordlicht Logistik, Buchhaltung, Brandt.«",
    optionen: [
      { text: "»Guten Tag, Frau Brandt. Hier ist Kai von der IT-Hotline.«", zu: "quelle", braucht: ["frau"], vertrauen: 1,
        warnung: "Ein Anrufer nennt Name und Abteilung – das lässt sich leicht vortäuschen. Im Zweifel zurückrufen, und zwar unter der bekannten Nummer." },
      { text: "»Hier ist die IT. Ich brauche sofort Ihr Passwort!«", zu: "quelle", verdacht: 2,
        warnung: "Wer sofort ein Passwort will, macht Druck. Echte IT fragt nie danach." },
      { text: "»Ähm … hallo? Wer ist da bitte?«", zu: "quelle", verdacht: 1 },
    ],
  },
  quelle: {
    wer: "Frau Brandt, Buchhaltung", text: "»Die IT? Ich habe gar kein Ticket aufgemacht.«",
    optionen: [
      { text: "»Doch, zum Ticket IT-4471: Ihr Postfach läuft über.«", zu: "bitte", braucht: ["ticket"], vertrauen: 1,
        warnung: "Eine echte Ticketnummer klingt glaubwürdig – sie kann aber aus dem Papiermüll stammen." },
      { text: "»Herr Vogel hat darum gebeten. Es eilt.«", zu: "bitte", braucht: ["chef"], vertrauen: 1,
        warnung: "Name-Dropping: Der Name eines Vorgesetzten schafft falsches Vertrauen. Nachfragen bei Herrn Vogel selbst!" },
      { text: "»Wenn Sie nicht mitmachen, ist das Ihr Problem!«", zu: "bitte", verdacht: 1,
        warnung: "Drohung und Zeitdruck sind klassische Zeichen für Social Engineering." },
    ],
  },
  bitte: {
    wer: "Frau Brandt, Buchhaltung", text: "»Na gut. Und was soll ich jetzt tun?«",
    optionen: [
      { text: "»Lesen Sie mir bitte Ihr Passwort vor.«", zu: "pruefung", verdacht: 2,
        warnung: "Das Passwort gibt man niemandem – nicht der IT, nicht dem Chef." },
      { text: "»Gleich kommt ein Code per SMS. Den lesen Sie mir vor.«", zu: "pruefung", vertrauen: 1,
        warnung: "Bestätigungscodes sind das Schlüsselstück der Zwei-Faktor-Anmeldung. Nie am Telefon weitergeben!" },
      { text: "»Öffnen Sie bitte kurz den Anhang in meiner Mail.«", zu: "pruefung", verdacht: 1,
        warnung: "Anhänge von unbekannten Absendern nicht öffnen – auch wenn jemand am Telefon dazu drängt." },
    ],
  },
  pruefung: { wer: "", text: "", optionen: [], entscheide: true },
  zoegern: {
    wer: "Frau Brandt, Buchhaltung", text: "»Hm … ich rufe lieber kurz die IT-Hotline unter der Nummer vom Aushang an.«",
    optionen: [
      { text: "»Das dauert zu lang. Bitte jetzt, sonst sperren wir Ihr Konto!«", zu: "pruefung", verdacht: 1, vertrauen: 1,
        warnung: "Wer die Rückfrage verhindern will, hat meistens etwas zu verbergen." },
      { text: "»Natürlich, tun Sie das.«", zu: "verloren" },
    ],
  },
  sieg: {
    wer: "Frau Brandt, Buchhaltung", ende: "sieg", optionen: [],
    text: "»Na gut, der Code lautet 4 – 8 – 1 – 5 – 9 – 2.« Du hast den Reset-Code. Echte Hacker brauchen oft keine Technik, nur ein Gespräch.",
  },
  verloren: {
    wer: "Frau Brandt, Buchhaltung", ende: "verloren", optionen: [],
    text: "»Das kommt mir komisch vor. Ich lege auf und melde das der echten IT.« – Die Verbindung bricht ab.",
  },
};

export type Stand = { szene: string; verdacht: number; vertrauen: number; hinweise: string[]; warnungen: string[]; verlauf: { wer: string; text: string }[] };

export const anfang = (): Stand => ({ szene: "recon", verdacht: 0, vertrauen: 0, hinweise: [], warnungen: [], verlauf: [] });

export const sichtbar = (s: Stand, o: Option): boolean =>
  (!o.braucht || o.braucht.every(h => s.hinweise.includes(h))) && (!o.nicht || !s.hinweise.includes(o.nicht));

/** Eine Antwort wählen; Prüfszenen werden gleich aufgelöst. */
export function waehle(s: Stand, o: Option): Stand {
  const verdacht = s.verdacht + (o.verdacht ?? 0);
  const vertrauen = s.vertrauen + (o.vertrauen ?? 0);
  const hinweise = o.gibt ? [...s.hinweise, o.gibt] : s.hinweise;
  const warnungen = o.warnung ? [...s.warnungen, o.warnung] : s.warnungen;
  const alt = SZENEN[s.szene];
  const verlauf = alt.wer ? [...s.verlauf, { wer: alt.wer, text: alt.text }, { wer: "Du", text: o.text }] : s.verlauf;
  let zu = o.zu;
  if (verdacht >= 3 && zu !== "recon") zu = "verloren";
  else if (SZENEN[zu].entscheide) zu = vertrauen >= 2 ? "sieg" : "zoegern";
  return { szene: zu, verdacht, vertrauen, hinweise, warnungen, verlauf };
}

export const punkteDialog = (s: Stand): number => (SZENEN[s.szene].ende === "sieg" ? Math.max(100, 500 + s.vertrauen * 100 - s.verdacht * 120) : 0);
