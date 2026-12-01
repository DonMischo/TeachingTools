/**
 * Eingebaute Play-Along-Stücke: eigene Arrangements oder gemeinfreie Melodien
 * (Bruder Jakob, Ode an die Freude, Pachelbel). Keine fremden Aufnahmen,
 * keine geschützten Songs — wer einen Popsong will, legt ihn als eigenes
 * Stück an und spielt die eigene Audiodatei dazu ab.
 *
 * Kurzschrift für die Muster: Leerzeichen trennen Schritte, `.` ist Pause,
 * `|` ist nur Lesehilfe (Taktstrich), `X:n` belegt n Schritte (lange Töne,
 * Akkorde) — die folgenden Schritte schreibt man dann nicht mehr hin.
 */
import type { Art, Note, Stimme, Stueck } from "./typen";

/** Kurzschrift → Einsätze, ab Schritt `ab`. */
export function muster(text: string, ab = 0): Note[] {
  const noten: Note[] = [];
  let s = ab;
  for (const tok of text.split(/\s+/).filter(t => t && t !== "|")) {
    const [z, n] = tok.split(":");
    const laenge = n ? Math.max(1, Number(n)) : 1;
    if (z !== "." && z !== "-") noten.push([s, z, laenge]);
    s += laenge;
  }
  return noten;
}

/** Ein Takt-Muster `mal`-mal ab Takt `takt` (Schritte je Takt `sjt`). */
function wdh(text: string, mal: number, takt: number, sjt: number): Note[] {
  const breite = muster(text).reduce((m, n) => Math.max(m, n[0] + n[2]), 0);
  const takteJe = Math.max(1, Math.ceil(breite / sjt));
  const aus: Note[] = [];
  for (let i = 0; i < mal; i++) aus.push(...muster(text, (takt + i * takteJe) * sjt));
  return aus;
}

const st = (id: string, name: string, art: Art, stufe: number, noten: Note[], farbe?: string): Stimme =>
  ({ id, name, art, stufe, noten, ...(farbe ? { farbe } : {}) });

/** Eine Melodie in Töne aufteilen: je Ton eine Stimme (ein Rohr pro Kind). */
function jeTon(melodie: Note[], namen: Record<string, string> = {}): Stimme[] {
  const toene = [...new Set(melodie.map(n => n[1]))];
  const midi = (t: string) => "CDEFGAH".indexOf(t[0]) + Number(t.slice(-1)) * 7 + (t.includes("#") ? 0.5 : 0);
  toene.sort((a, b) => midi(a) - midi(b));
  return toene.map(t => st(t.toLowerCase().replace("#", "is"), namen[t] ?? `Rohr ${t.replace("#", "is").replace(/\d/, "")}${/3$/.test(t) ? " (tief)" : ""}`,
    "boomwhacker", 1, melodie.filter(n => n[1] === t)));
}

// ── 1. Stomp & Clap ────────────────────────────────────────────────────────

const stompClap = (): Stueck => {
  const sjt = 8;
  return {
    titel: "Stomp & Clap",
    info: "Bodypercussion zum Einstieg: erst stampfen alle, dann kommen Klatschen, Patschen und Schnipsen dazu. Im Finale ruft die knifflige Gruppe »Hey!«.",
    tempo: 92, zaehler: 4, raster: 2, takte: 16, groove: "rock",
    teile: [{ name: "Intro", ab: 0 }, { name: "Teil A", ab: 4 }, { name: "Teil B", ab: 8 }, { name: "Finale", ab: 12 }],
    stimmen: [
      st("stampfen", "Stampfen", "koerper", 1, wdh("st . . . st . . .", 16, 0, sjt)),
      st("klatschen", "Klatschen", "koerper", 1, wdh(". . kl . . . kl .", 12, 4, sjt)),
      st("patschen", "Patschen", "koerper", 2, [
        ...wdh("pa pa . pa pa pa . pa", 4, 8, sjt),
        ...wdh("pa . pa pa . pa pa .", 4, 12, sjt),
      ]),
      st("schnipsen", "Schnipsen & Hey", "koerper", 3, [
        ...wdh(". sn . sn . sn . sn", 4, 8, sjt),
        ...wdh("sn . sn sn . sn . .", 3, 12, sjt),
        ...muster("sn . sn sn . . ru .", 15 * sjt),
      ]),
    ],
  };
};

// ── 2. Bruder Jakob ────────────────────────────────────────────────────────

const JAKOB = `C4:2 D4:2 E4:2 C4:2 | C4:2 D4:2 E4:2 C4:2 | E4:2 F4:2 G4:4 | E4:2 F4:2 G4:4 |
  G4 A4 G4 F4 E4:2 C4:2 | G4 A4 G4 F4 E4:2 C4:2 | C4:2 G3:2 C4:4 | C4:2 G3:2 C4:4`;

const bruderJakob = (): Stueck => {
  const sjt = 8;
  const melodie = [...muster(JAKOB), ...muster(JAKOB, 8 * sjt), ...muster(JAKOB, 10 * sjt)];
  return {
    titel: "Bruder Jakob (Boomwhacker)",
    info: "Jedes Kind hat ein Rohr und spielt nur seinen Ton. Ab Takt 9 als Kanon: die Melodie setzt zwei Takte später ein zweites Mal ein — die Rohre spielen dann für beide Stimmen.",
    tempo: 100, zaehler: 4, raster: 2, takte: 18, groove: "klick",
    teile: [{ name: "Melodie", ab: 0 }, { name: "Kanon", ab: 8 }],
    stimmen: [
      ...jeTon(melodie),
      st("ukulele", "Ukulele / Gitarre", "akkord", 2, wdh("C:8", 18, 0, sjt)),
    ],
  };
};

// ── 3. Ode an die Freude ───────────────────────────────────────────────────

const ODE = `E4:2 E4:2 F4:2 G4:2 | G4:2 F4:2 E4:2 D4:2 | C4:2 C4:2 D4:2 E4:2 | E4:3 D4 D4:4 |
  E4:2 E4:2 F4:2 G4:2 | G4:2 F4:2 E4:2 D4:2 | C4:2 C4:2 D4:2 E4:2 | D4:3 C4 C4:4`;

const odeAnDieFreude = (): Stueck => {
  const sjt = 8;
  const melodie = [...muster(ODE), ...muster(ODE, 8 * sjt)];
  const akkorde = "C:8 | G:8 | C:8 | G:8 | C:8 | G:8 | C:8 | G:4 C:4";
  return {
    titel: "Ode an die Freude",
    info: "Beethovens Melodie (9. Sinfonie, gemeinfrei) auf fünf Rohren. Die Akkorde begleiten von Anfang an, beim zweiten Durchgang kommt die Bodypercussion dazu.",
    tempo: 108, zaehler: 4, raster: 2, takte: 16, groove: "pop",
    teile: [{ name: "1. Durchgang", ab: 0 }, { name: "2. Durchgang", ab: 8 }],
    stimmen: [
      ...jeTon(melodie),
      st("akkorde", "Akkorde", "akkord", 2, [...muster(akkorde), ...muster(akkorde, 8 * sjt)]),
      st("koerper", "Stampfen & Klatschen", "koerper", 1, wdh("st . . . kl . . .", 8, 8, sjt)),
    ],
  };
};

// ── 4. Rhythmus-Rondo ──────────────────────────────────────────────────────

const rondo = (): Stueck => {
  const sjt = 8;
  const a = (t: number) => wdh("tr . . . tr . tr .", 4, t, sjt);
  return {
    titel: "Rhythmus-Rondo",
    info: "A – B – A – C – A: die Trommel kehrt immer wieder, dazwischen haben Shaker (B) und Klanghölzer mit Glocke (C) ihr Solo. Das Becken setzt die Schlusspunkte.",
    tempo: 100, zaehler: 4, raster: 2, takte: 20, groove: "aus",
    teile: [{ name: "A", ab: 0 }, { name: "B · Shaker", ab: 4 }, { name: "A", ab: 8 }, { name: "C · Hölzer & Glocke", ab: 12 }, { name: "A", ab: 16 }],
    stimmen: [
      st("trommel", "Trommel", "perkussion", 1, [...a(0), ...a(8), ...a(16)]),
      st("shaker", "Shaker", "perkussion", 1, [...wdh("sh sh sh sh sh sh sh sh", 3, 4, sjt), ...muster("sh sh sh sh sh . . .", 7 * sjt)]),
      st("hoelzer", "Klanghölzer", "perkussion", 2, [...wdh("cl . cl . cl cl cl .", 2, 12, sjt), ...wdh("cl . cl . cl cl cl .", 2, 14, sjt)]),
      st("glocke", "Glocke", "perkussion", 2, [...wdh(". . . . . . . . | gl . gl gl gl . . .", 2, 12, sjt)]),
      st("tamburin", "Tamburin", "perkussion", 3, [
        ...wdh("tb . . tb . . tb .", 4, 0, sjt), ...wdh("tb . . tb . . tb .", 4, 8, sjt), ...wdh("tb . . tb . . tb .", 4, 16, sjt),
      ]),
      st("becken", "Becken", "perkussion", 1, [...muster("be:8", 3 * sjt + 0), ...muster("be:8", 11 * sjt), ...muster("be:8", 19 * sjt)]),
    ],
  };
};

// ── 5. Becher-Beat ─────────────────────────────────────────────────────────

const becherBeat = (): Stueck => {
  const sjt = 8;
  return {
    titel: "Becher-Beat",
    info: "Ein eigenes Becherspiel für drei Gruppen: leicht klopft nur den Puls, mittel kommt mit Klatschen und Absetzen dazu, knifflig spielt das ganze Muster.",
    tempo: 84, zaehler: 4, raster: 2, takte: 8, groove: "hiphop",
    teile: [{ name: "Muster", ab: 0 }, { name: "Muster ×2", ab: 4 }],
    stimmen: [
      st("leicht", "Becher leicht", "becher", 1, wdh("ti . . . ab . . .", 8, 0, sjt)),
      st("mittel", "Becher mittel", "becher", 2, wdh("ti . ti . kl . ab .", 8, 0, sjt)),
      st("knifflig", "Becher knifflig", "becher", 3, wdh("ti ti . kl hb . ab . | kl . bo . ti . ab .", 4, 0, sjt)),
    ],
  };
};

// ── 6. Kanon in D (Pachelbel) ──────────────────────────────────────────────

const pachelbel = (): Stueck => {
  const sjt = 8;
  const bass = "D4:4 A3:4 | H3:4 F#4:4 | G3:4 D4:4 | G3:4 A3:4";
  const akk = "D:4 A:4 | Hm:4 F#m:4 | G:4 D:4 | G:4 A:4";
  const mel = "F#4:4 E4:4 | D4:4 C#4:4 | H3:4 A3:4 | H3:4 C#4:4";
  const vier = (m: string, ab: number, mal: number) => Array.from({ length: mal }, (_, i) => muster(m, (ab + i * 4) * sjt)).flat();
  return {
    titel: "Kanon in D (Pachelbel)",
    info: "Die berühmte Akkordfolge (gemeinfrei, transponiert für den Schul-Boomwhacker-Satz): erst nur Bass und Akkorde, dann die Oberstimme im Glockenspiel.",
    tempo: 72, zaehler: 4, raster: 2, takte: 16, groove: "klick",
    teile: [{ name: "Bass", ab: 0 }, { name: "+ Akkorde", ab: 4 }, { name: "+ Melodie", ab: 8 }],
    stimmen: [
      st("bass", "Bass (Boomwhacker)", "boomwhacker", 1, vier(bass, 0, 4)),
      st("akkorde", "Akkorde", "akkord", 2, vier(akk, 4, 3)),
      st("melodie", "Oberstimme (Glockenspiel)", "boomwhacker", 2, vier(mel, 8, 2)),
      st("klatschen", "Klatschen 2 + 4", "koerper", 1, wdh(". . kl . . . kl .", 8, 8, sjt)),
    ],
  };
};

// ── 7. Walzer-Kreis (3/4) ─────────────────────────────────────────────────

const walzer = (): Stueck => {
  const sjt = 6;
  return {
    titel: "Walzer-Kreis (3/4)",
    info: "Ein Takt hat hier nur drei Schläge: »Bumm – tschak – tschak«. Gut, um den Dreiertakt zu spüren — wer mag, schnipst die Achtel dazwischen.",
    tempo: 132, zaehler: 3, raster: 2, takte: 16, groove: "walzer",
    teile: [{ name: "Kreis", ab: 0 }, { name: "mit Schnipsen", ab: 8 }],
    stimmen: [
      st("stampfen", "Stampfen auf 1", "koerper", 1, wdh("st . . . . .", 16, 0, sjt)),
      st("klatschen", "Klatschen auf 2 und 3", "koerper", 1, wdh(". . kl . kl .", 16, 0, sjt)),
      st("schnipsen", "Schnipsen dazwischen", "koerper", 3, wdh(". sn . sn . sn", 8, 8, sjt)),
    ],
  };
};

export const EINGEBAUT: { id: string; stueck: Stueck }[] = [
  { id: "stomp-clap", stueck: stompClap() },
  { id: "bruder-jakob", stueck: bruderJakob() },
  { id: "ode", stueck: odeAnDieFreude() },
  { id: "rondo", stueck: rondo() },
  { id: "becher", stueck: becherBeat() },
  { id: "pachelbel", stueck: pachelbel() },
  { id: "walzer", stueck: walzer() },
];

/** Leeres Stück für den Editor. */
export function neuesStueck(): Stueck {
  return {
    titel: "Neues Stück", tempo: 96, zaehler: 4, raster: 2, takte: 8, groove: "rock",
    teile: [{ name: "Teil A", ab: 0 }],
    stimmen: [st("s1", "Klatschen", "koerper", 1, [])],
  };
}
