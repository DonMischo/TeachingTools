/** Medienarten (ges-01): Angaben je Station, Profil und Duell, Spiel »Wer sendet, wer zahlt?«. */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/lib/krabbler", () => ({ krabbeln: vi.fn() }));
// stabiles Objekt: Ein neues je Render ließe Effekte neu laufen
const anmeldung = { auth: { user_type: "student", role: "student" }, ready: true };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => anmeldung }));

import { MEDIEN, medium } from "@/lib/medien/medien";
import { BETREIBER, GELD, MEDIENARTEN, NUTZUNG } from "@/lib/medien/medienarten";
import {
  KARTEN, PROFI_FEHLER, PUNKTE_MAX, RUNDEN, erklaerung, fehlerZahl, karte, lege, naechsteRunde, neuesSpiel, punkte,
  richtigesFach, rundeFertig, sofortRichtig, spielFertig, sterne, type Spiel,
} from "@/lib/medien/sender";
import { DEMO_AUFGABEN, ERPROBT, ErprobtKontext } from "@/lib/medien/erprobt";
import { ERFOLGE, erreichte } from "@/lib/medien/erfolge";
import { leer, mitErprobt, sauber } from "@/lib/medien/fortschritt";
import { leererMedienStand, medienAnsicht, medienTexte, mitFortschritt } from "@/lib/medien/sitzung";
import Medien from "@/components/medien/Medien";
import Station from "@/components/medien/Station";
import Vergleich from "@/components/medien/Vergleich";
import WerSendet from "@/components/medien/WerSendet";
import { krabbeln } from "@/lib/krabbler";

Element.prototype.scrollIntoView = vi.fn(); // jsdom kennt es nicht (Zeitstrahl)

/** fester »Zufall« für die Tests */
function zufallAus(start: number) {
  let s = start;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

describe("Medienarten je Station", () => {
  it("jede Station hat Nutzung, Betreiber und Geld; keine Angabe ohne Station", () => {
    expect(Object.keys(MEDIENARTEN).sort()).toEqual(MEDIEN.map(m => m.id).sort());
    for (const m of MEDIEN) {
      const a = m.medienart;
      expect(a, m.id).toBeDefined();
      expect(NUTZUNG[a.nutzung], m.id).toBeDefined();
      expect(a.wer.length, m.id).toBeGreaterThan(0);
      expect(a.zahlt.length, m.id).toBeGreaterThan(0);
      for (const w of a.wer) expect(BETREIBER[w], `${m.id}: ${w}`).toBeDefined();
      for (const z of a.zahlt) expect(GELD[z], `${m.id}: ${z}`).toBeDefined();
      expect(new Set(a.wer).size, m.id).toBe(a.wer.length);
      expect(new Set(a.zahlt).size, m.id).toBe(a.zahlt.length);
      for (const t of [a.warum, a.geld]) {
        expect(t.length, m.id).toBeGreaterThan(15);
        expect(t.endsWith("."), `${m.id}: ${t}`).toBe(true);
      }
    }
  });

  it("öffentlich-rechtlich heißt Rundfunkbeitrag, und Radio und Fernsehen kennen beide Seiten", () => {
    for (const m of MEDIEN) if (m.medienart.wer.includes("oeffentlich")) expect(m.medienart.zahlt, m.id).toContain("beitrag");
    for (const id of ["radio", "fernsehen"]) {
      const a = medium(id)!.medienart;
      expect(a.nutzung).toBe("rezeptiv");
      expect(a.wer).toEqual(expect.arrayContaining(["oeffentlich", "privat"]));
      expect(a.zahlt).toEqual(expect.arrayContaining(["beitrag", "werbung"]));
    }
    expect(medium("socialmedia")!.medienart.zahlt).toContain("daten");
    expect(medium("telefon")!.medienart.nutzung).toBe("interaktiv");
  });
});

describe("Spiel »Wer sendet, wer zahlt?« (Regeln)", () => {
  it("zwölf Karten: eindeutige Ids, je Runde ein Fach, das es gibt, und eine Erklärung für jedes falsche Fach", () => {
    expect(KARTEN).toHaveLength(12);
    expect(new Set(KARTEN.map(k => k.id)).size).toBe(KARTEN.length);
    expect(new Set(KARTEN.map(k => k.name)).size).toBe(KARTEN.length);
    for (const r of RUNDEN) {
      for (const f of r.faecher) expect(KARTEN.some(k => richtigesFach(k, r.id) === f.id), `Fach ${f.id} bleibt leer`).toBe(true);
      for (const k of KARTEN) {
        expect(r.faecher.some(f => f.id === richtigesFach(k, r.id)), `${k.id}/${r.id}`).toBe(true);
        for (const f of r.faecher) expect(erklaerung(k, r.id, f.id).length, `${k.id}/${f.id}`).toBeGreaterThan(20);
      }
    }
    // Werbung und Daten liegen nah beieinander: Daten-Karten erklären den Unterschied eigens
    expect(erklaerung(karte("kurzvideo")!, "geld", "werbung")).toMatch(/Daten/);
    expect(erklaerung(karte("kurzvideo")!, "geld", "werbung")).not.toBe(erklaerung(karte("kurzvideo")!, "geld", "abo"));
  });

  it("Karten widersprechen ihrer Station nicht", () => {
    for (const k of KARTEN) {
      const a = medium(k.medium)?.medienart;
      expect(a, k.id).toBeDefined();
      expect(["beides", k.nutzung], k.id).toContain(a!.nutzung);
      const passend = k.geld === "abo" ? a!.zahlt.includes("abo") || a!.zahlt.includes("kauf") : a!.zahlt.includes(k.geld);
      expect(passend, `${k.id}: ${k.geld} steht nicht bei ${k.medium}`).toBe(true);
    }
  });

  it("richtig bleibt liegen, falsch kommt unter den Stapel und zählt als Fehler", () => {
    const s0 = neuesSpiel(zufallAus(7));
    expect([...s0.stapel].sort()).toEqual(KARTEN.map(k => k.id).sort());
    expect(neuesSpiel(zufallAus(7)).stapel).toEqual(s0.stapel);
    expect(neuesSpiel(zufallAus(8)).stapel).not.toEqual(s0.stapel);

    const oben = karte(s0.stapel[0])!;
    const falsch = oben.nutzung === "rezeptiv" ? "interaktiv" : "rezeptiv";
    const s1 = lege(s0, falsch);
    expect(s1.stapel).toHaveLength(12);
    expect(s1.stapel[11]).toBe(oben.id);
    expect(s1.stapel[0]).toBe(s0.stapel[1]);
    expect(s1.fehler.nutzung).toEqual([oben.id]);
    expect(s1.zuletzt).toMatchObject({ karte: oben.id, fach: falsch, richtig: false });
    expect(s1.zuletzt!.text.length).toBeGreaterThan(20);

    const zweite = karte(s1.stapel[0])!;
    const s2 = lege(s1, zweite.nutzung);
    expect(s2.stapel).toHaveLength(11);
    expect(s2.gelegt.nutzung[zweite.id]).toBe(zweite.nutzung);
    expect(s2.zuletzt).toMatchObject({ richtig: true, text: zweite.warumNutzung });

    expect(lege(s2, "beitrag")).toBe(s2); // Fach der anderen Runde
    expect(lege(s2, "gibtsnicht")).toBe(s2);
    expect(naechsteRunde(s2)).toBe(s2); // Runde 1 ist noch nicht fertig
  });

  it("ein ganzes Spiel: zwei Runden, Punkte nur für den ersten Versuch", () => {
    const allesRichtig = (s: Spiel) => { while (!rundeFertig(s)) s = lege(s, richtigesFach(karte(s.stapel[0])!, s.runde)); return s; };
    let s = neuesSpiel(zufallAus(3));
    const erste = s.stapel[0];
    s = lege(s, karte(erste)!.nutzung === "rezeptiv" ? "interaktiv" : "rezeptiv");
    s = lege(s, "gibtsnicht");
    s = allesRichtig(s);
    expect(rundeFertig(s)).toBe(true);
    expect(spielFertig(s)).toBe(false);
    expect(sofortRichtig(s, "nutzung")).toBe(11);
    expect(lege(s, "rezeptiv")).toBe(s); // leerer Stapel

    s = naechsteRunde(s, zufallAus(4));
    expect(s.runde).toBe("geld");
    expect(s.stapel).toHaveLength(12);
    expect(s.zuletzt).toBeNull();
    s = allesRichtig(s);
    expect(spielFertig(s)).toBe(true);
    expect(fehlerZahl(s)).toBe(1);
    expect(punkte(s)).toBe(PUNKTE_MAX - 1);
    expect(PUNKTE_MAX).toBe(24);
    expect([sterne(0), sterne(PROFI_FEHLER), sterne(PROFI_FEHLER + 1), sterne(7), sterne(13)]).toEqual([3, 3, 2, 1, 0]);
  });
});

describe("Erfolge und Sitzung", () => {
  it("zwei Marken werden Erfolge der Gruppe Spiele und zählen nicht als Demo", () => {
    expect(sauber({ erprobt: ["sender", "sender-profi", "quatsch"] }).erprobt).toEqual(["sender", "sender-profi"]);
    expect(DEMO_AUFGABEN).toHaveLength(ERPROBT.length - 2);
    const f = mitErprobt("sender-profi")(mitErprobt("sender")(leer()));
    expect([...erreichte(f)].sort()).toEqual(["demo-sender", "demo-sender-profi"]);
    for (const id of ["demo-sender", "demo-sender-profi"]) expect(ERFOLGE.find(e => e.id === id)!.gruppe).toBe("Spiele");
    expect(ERFOLGE.find(e => e.id === "alles-ausprobiert")!.ziel).toBe(DEMO_AUFGABEN.length);
    expect(medienTexte(leer(), f)).toEqual(expect.arrayContaining(["Spiel geschafft: 📡 Durchblick", "Erfolg: 📡 Durchblick"]));
    const stand = mitFortschritt(leererMedienStand(), mitErprobt("morse")(f));
    expect(stand.demos).toEqual(["morse"]);
    expect(stand.erfolge).toBe(3);
    // Dashboard-Spalte: nicht gespielt, durchgespielt, mit höchstens zwei Fehlern
    const spalte = medienAnsicht().spalten.find(x => x.id === "sender")!;
    expect(spalte.wert(leererMedienStand())).toBeNull();
    expect(spalte.wert(mitFortschritt(leererMedienStand(), mitErprobt("sender")(leer())))).toBe("geschafft");
    expect(spalte.wert(stand)).toBe("höchstens 2 Fehler");
  });
});

describe("Profil und Duell zeigen die Medienart", () => {
  it("Station Fernsehen: rezeptiv, öffentlich-rechtlich und privat, Rundfunkbeitrag und Werbung", () => {
    const m = medium("fernsehen")!;
    render(<Station m={m} geschafft={false} aendere={() => {}} />);
    const block = within(screen.getByTestId("medienart"));
    expect(block.getByText("rezeptiv")).toBeInTheDocument();
    expect(block.getByText("öffentlich-rechtlich")).toBeInTheDocument();
    expect(block.getByText("privat")).toBeInTheDocument();
    expect(block.getByText("Rundfunkbeitrag")).toBeInTheDocument();
    expect(block.getByText("Werbung")).toBeInTheDocument();
    expect(block.getByText(m.medienart.warum)).toBeInTheDocument();
    expect(block.getByText(m.medienart.geld)).toBeInTheDocument();
  });

  it("Duell Buchdruck gegen Smartphone: beide Seiten mit Nutzung, Betreiber und Geld", () => {
    render(<Vergleich />);
    expect(screen.getByText("rezeptiv")).toBeInTheDocument();
    expect(screen.getByText("rezeptiv und interaktiv")).toBeInTheDocument();
    expect(screen.getAllByText("privat")).toHaveLength(2);
    expect(screen.getByText("deine Daten")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Zweites Medium"), { target: { value: "wikipedia" } });
    expect(screen.getByText("Spenden")).toBeInTheDocument();
    expect(screen.getByText("alle gemeinsam")).toBeInTheDocument();
  });
});

describe("Spiel »Wer sendet, wer zahlt?« (Oberfläche)", () => {
  const oben = () => karte(screen.getByTestId("karte").getAttribute("data-karte")!)!;
  const fach = (id: string) => document.querySelector(`[data-fach="${id}"]`) as HTMLButtonElement;

  it("lässt sich durchspielen: falsche Karte kommt mit Erklärung zurück, am Ende zwei Marken", () => {
    const marken: string[] = [];
    render(<ErprobtKontext.Provider value={id => marken.push(id)}><WerSendet /></ErprobtKontext.Provider>);
    expect(screen.getByText(/So geht's/)).toBeInTheDocument();
    expect(screen.getByText(/noch 12/)).toBeInTheDocument();

    // ein Fehler in Runde 1
    const erste = oben();
    fireEvent.click(fach(erste.nutzung === "rezeptiv" ? "interaktiv" : "rezeptiv"));
    expect(krabbeln).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Die Karte kommt zurück/)).toBeInTheDocument();
    expect(screen.getByText(/noch 12/)).toBeInTheDocument();
    expect(oben().id).not.toBe(erste.id);

    for (let i = 0; i < 12; i++) fireEvent.click(fach(oben().nutzung));
    expect(screen.getByText(/Runde 1 geschafft: 11 von 12/)).toBeInTheDocument();
    expect(marken).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: /Runde 2: Wer zahlt/ }));
    expect(fach("rezeptiv")).toBeNull();
    for (let i = 0; i < 12; i++) {
      fireEvent.click(fach(oben().geld));
      if (i < 11) expect(screen.getByText(/Richtig!/)).toBeInTheDocument();
    }
    expect(screen.getByText("23 von 24 beim ersten Versuch richtig")).toBeInTheDocument();
    expect(screen.getByText(/Alle Karten auf einen Blick/)).toBeInTheDocument();
    expect(marken).toEqual(["sender", "sender-profi"]);

    fireEvent.click(screen.getByRole("button", { name: "Noch einmal" }));
    expect(screen.getByText(/noch 12/)).toBeInTheDocument();
  });

  it("in der Sim: Reiter öffnen, durchspielen, beide Erfolge stehen im Fortschritt", () => {
    localStorage.clear();
    render(<Medien />);
    expect(screen.getByRole("button", { name: /🏆 0 \// })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Wer sendet, wer zahlt\?/ }));
    for (let i = 0; i < 12; i++) fireEvent.click(fach(oben().nutzung));
    fireEvent.click(screen.getByRole("button", { name: /Runde 2: Wer zahlt/ }));
    for (let i = 0; i < 12; i++) fireEvent.click(fach(oben().geld));
    expect(screen.getByText("24 von 24 beim ersten Versuch richtig")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("hp_medien_fortschritt")!).erprobt).toEqual(["sender", "sender-profi"]);
    expect(screen.getByRole("button", { name: /🏆 2 \// })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /🏆 2 \// }));
    expect(screen.getByText("✅ Durchblick")).toBeInTheDocument();
    expect(screen.getByText("✅ Folge dem Geld")).toBeInTheDocument();
  });

  it("mit vielen Fehlern gibt es nur die Marke fürs Durchspielen", () => {
    const marken: string[] = [];
    render(<ErprobtKontext.Provider value={id => marken.push(id)}><WerSendet /></ErprobtKontext.Provider>);
    for (let i = 0; i < 3; i++) fireEvent.click(fach(oben().nutzung === "rezeptiv" ? "interaktiv" : "rezeptiv"));
    for (let i = 0; i < 12; i++) fireEvent.click(fach(oben().nutzung));
    fireEvent.click(screen.getByRole("button", { name: /Runde 2: Wer zahlt/ }));
    for (let i = 0; i < 12; i++) fireEvent.click(fach(oben().geld));
    expect(marken).toEqual(["sender"]);
  });
});
