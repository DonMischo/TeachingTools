/** Farben nur als Tokens (docs/styleguide.md, Abschnitt 1).
 *
 *  Feste Tailwind-Farben wie `text-red-400` passen zu genau einem Theme und sind in den
 *  anderen schlecht lesbar. Für Bedeutungen gibt es Tokens: bad, ok, warn, info, accent,
 *  muted. Dieser Test hält den Stand fest: Außerhalb der Ausnahmen kommt keine feste
 *  Farbe dazu. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

/** Sims mit eigener Bühne oder eigener Farbsprache: Sie setzen ihren Hintergrund selbst
 *  und sind in sich stimmig, deshalb dürfen sie feste Farben frei verwenden. */
const EIGENE_FARBEN = [
  "components/sonnensystem/", // Weltraum, immer dunkel
  "components/leben/", // Handy-Oberfläche der Lebenssim
  "components/verkehr/", // Stadt bei Tag und Nacht
  "components/gebaeude/", // gemalte 3D-Welt
  "components/klikk/", // nachgebaute Social-Media-App
  "components/playalong/", // Bühne mit Lichtern
  "components/elemon/", // Sammelspiel mit eigenem Look
  "components/medien/", // gezeichnete Geräte (Diskette, Dia …)
  "components/schichten/", // Bytes und Bits farblich codiert, Terminal-Blöcke
  "components/pixel/", // Zeichenprogramm
];

/** Einzelne Dateien mit Farben, die etwas anderes bedeuten als Status: Kategorien,
 *  gezeichnete Dinge, Schrift auf festem Weiß, Status-Pillen (Styleguide, Abschnitt 4).
 *  Die Zahl ist die Obergrenze. Wer hier etwas ändert, senkt sie mit; wer sie erhöhen
 *  will, prüft zuerst, ob ein Token passt. */
const AUSNAHMEN: Record<string, number> = {
  // Kategorien: Sitzungsarten, Kurse I–III, Geschlecht, Änderungsarten, Ticket-Stufen
  "app/aktivitaeten/caputh/gruppenauswertung/page.tsx": 10,
  "app/aktivitaeten/caputh/page.tsx": 15,
  "app/haeuser/page.tsx": 18,
  "app/tools/wettkampf/[id]/page.tsx": 6,
  "components/curriculum/KarteBox.tsx": 21,
  "components/tickets/ticketArten.tsx": 10,
  "components/erde/SchichtInfo.tsx": 3,
  "components/kueste/Gezeiten.tsx": 6,
  // Status-Pillen
  "app/tools/wettkampf/status.tsx": 4,
  "components/sitzung/SitzungListe.tsx": 5,
  // Druckbogen auf weißem Papier
  "app/tools/wettkampf/[id]/AuswertungView.tsx": 77,
  // Vollflächen: weiße Schrift auf festem Rot/Grün (auf den Theme-Farben wäre sie in
  // Cyberpunk unlesbar) und Balken ohne Schrift
  "contexts/ToastContext.tsx": 2,
  "components/wilson/WilsonZyklus.tsx": 2,
  "app/fragmente/[id]/page.tsx": 1,
  "app/fragmente/page.tsx": 1,
  "components/maus/windows/FensterSymbol.tsx": 1,
  "components/vokabeln/Klasse.tsx": 2,
  "components/vokabeln/MeinStand.tsx": 1,
  "components/vokabeln/Woerterbuch.tsx": 1,
  "app/aktivitaeten/caputh/host/[code]/page.tsx": 2,
  "components/algo/AutomatEinstieg.tsx": 1,
  "components/algo/CodeAbenteuer.tsx": 1,
  "components/ki/Raten.tsx": 2,
  "components/leviathan/Spiel.tsx": 1,
  "components/schriftlich/Rechenblatt.tsx": 1,
  "components/stochastik/Spiele.tsx": 1,
  // Eigener dunkler Hintergrund (Beitrittsseite, Lichtkasten)
  "components/KontoAnmelden.tsx": 3,
  "components/PlayerIdentityForm.tsx": 10,
  "components/galerie/FotoGalerie.tsx": 1,
  // Schrift auf festem Weiß über Karten, Zeichnungen und 3D-Ansichten
  "components/algo/Bausteine.tsx": 1,
  "components/algo/FlussEditor.tsx": 1,
  "components/karteikarten/Karteikarten.tsx": 2,
  "components/karten/KartenAnsicht.tsx": 4,
  "components/karten/KartenMenue.tsx": 7,
  "components/kueste/KliffAnsicht.tsx": 5,
  "components/kueste/ProfilAnsicht.tsx": 4,
  "components/kueste/zoom.ts": 1,
  "components/maus/Demo.tsx": 1,
  "components/spielalgo/ScratchSkript.tsx": 3,
  "components/stadt/Karte.tsx": 2,
  "components/vierecke/Gehege3D.tsx": 1,
  // Gezeichnete Dinge und Farben, die zur Zeichnung daneben gehören
  "components/bestiarium/KopfLeiste.tsx": 3,
  "components/tiefblau/Buehne.tsx": 3, // Baustelle, Arbeitsbalken und »klappert« auf gemalten Räumen
  "components/bestiarium/Sammelbuch.tsx": 1,
  "components/bestiarium/WeltKarte.tsx": 1,
  "components/challenge/modi/Turm.tsx": 2,
  "components/erde/ErdAufbau.tsx": 4,
  "components/erde/Keil3D.tsx": 1,
  "components/erosion/VerwitterungModus.tsx": 2,
  "components/exitgame/GebaeudeSpiel.tsx": 1,
  "components/gelaende/Formschilder.tsx": 4,
  "components/pcbau/EvasSzene.tsx": 1,
  "components/regeln/GebaeudeDemo.tsx": 1,
  "components/regeln/Labyrinthe.tsx": 2,
  "components/regeln/Werkbank.tsx": 2,
  "components/simulationen/Rechenregeln.tsx": 7, // Korb, Stück und Kiste
  "components/spielalgo/Verteilen.tsx": 1,
  "components/stellenwert/DrehZaehlwerk.tsx": 1,
  "components/stellenwert/teile.tsx": 1,
};

const PALETTE = "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
const FEST = new RegExp(`(?<![\\w-])(?:text|bg|border|ring|from|to|via|fill|stroke|outline|decoration|divide|accent|shadow|placeholder|caret)-(?:${PALETTE})-\\d{2,3}(?:/\\d+)?(?![\\w-])`, "g");
/** Klassen, die wie Tokens aussehen, aber nicht definiert sind: Sie färben nichts. */
const UNBEKANNT = /(?<![\w-])(?:text|bg|border)-(?:good|success|danger|error|warning)(?![\w-])/g;

function quelltexte(): { rel: string; text: string }[] {
  const out: { rel: string; text: string }[] = [];
  (function lauf(ordner: string) {
    for (const name of readdirSync(ordner)) {
      const pfad = join(ordner, name);
      if (statSync(pfad).isDirectory()) {
        if (name !== "tests") lauf(pfad);
      } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
        out.push({ rel: relative(SRC, pfad).split(sep).join("/"), text: readFileSync(pfad, "utf8") });
      }
    }
  })(SRC);
  return out;
}

const DATEIEN = quelltexte();

describe("Farben nur als Tokens", () => {
  it("keine neuen festen Farben außerhalb der Ausnahmen", () => {
    const zuViel: string[] = [];
    for (const { rel, text } of DATEIEN) {
      if (EIGENE_FARBEN.some(o => rel.startsWith(o))) continue;
      const n = text.match(FEST)?.length ?? 0;
      const erlaubt = AUSNAHMEN[rel] ?? 0;
      if (n > erlaubt) zuViel.push(`${rel}: ${n} feste Farben, erlaubt ${erlaubt} (z. B. ${text.match(FEST)!.slice(0, 3).join(", ")})`);
    }
    expect(zuViel, "Nimm Tokens (text-bad, text-ok, text-warn, text-info, text-accent, text-muted). Siehe docs/styleguide.md, Abschnitt 1.").toEqual([]);
  });

  it("jede Ausnahme gibt es noch", () => {
    const namen = new Set(DATEIEN.map(d => d.rel));
    expect(Object.keys(AUSNAHMEN).filter(a => !namen.has(a))).toEqual([]);
  });

  it("keine Klassen, die wie Tokens aussehen, aber nicht definiert sind", () => {
    const funde = DATEIEN.flatMap(({ rel, text }) => (text.match(UNBEKANNT) ?? []).map(k => `${rel}: ${k}`));
    expect(funde).toEqual([]);
  });

  it("keine weiße Schrift auf bg-ok, bg-bad, bg-warn, bg-info: die Fläche wechselt mit dem Theme", () => {
    const re = /(?<![\w:-])bg-(?:ok|bad|warn|info)(?![\w/-])[^"'`\n]*?(?<![\w:-])text-white(?![\w/-])|(?<![\w:-])text-white(?![\w/-])[^"'`\n]*?(?<![\w:-])bg-(?:ok|bad|warn|info)(?![\w/-])/g;
    const funde = DATEIEN.flatMap(({ rel, text }) => (text.match(re) ?? []).map(k => `${rel}: ${k}`));
    expect(funde, "Nimm eine feste Füllfarbe: bg-red-600 text-white oder bg-green-700 text-white.").toEqual([]);
  });

  it("kein dark:-Präfix für Farben: es folgt dem Betriebssystem, nicht dem TT-Theme", () => {
    const funde = DATEIEN.flatMap(({ rel, text }) => (text.match(/(?<![\w-])dark:(?:text|bg|border)-[a-z]+-\d{2,3}/g) ?? []).map(k => `${rel}: ${k}`));
    expect(funde).toEqual([]);
  });
});

describe("Themes", () => {
  const css = readFileSync(join(SRC, "styles/theme.css"), "utf8");
  const bloecke = [...css.matchAll(/\[data-theme="([a-z]+)"\]\s*\{([^}]*)\}/g)].filter(m => /--bg\s*:/.test(m[2]));

  it("text-ok und text-bad nehmen den Schriftwert, Flächen den Flächenwert", () => {
    expect(css).toMatch(/--color-ok:\s*var\(--green\)/);
    expect(css).toMatch(/--color-bad:\s*var\(--red\)/);
    expect(css).toMatch(/--text-color-ok:\s*var\(--green-text\)/);
    expect(css).toMatch(/--text-color-bad:\s*var\(--red-text\)/);
  });

  it("jedes Theme setzt alle Farben, auch warn und info", () => {
    expect(bloecke.map(b => b[1])).toEqual(["default", "cyberpunk", "fantasy", "ege"]);
    const noetig = ["bg", "surface", "surface-hover", "border", "border-selected", "text", "text-muted", "accent", "accent-text", "green", "green-text", "red", "red-text", "warn", "info"];
    for (const [, name, inhalt] of bloecke) {
      const fehlt = noetig.filter(v => !new RegExp(`--${v}\\s*:`).test(inhalt));
      expect(fehlt, `Theme ${name}`).toEqual([]);
    }
  });
});
