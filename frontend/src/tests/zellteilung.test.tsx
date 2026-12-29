// Die Blätter ohne 3D (jsdom hat kein WebGL): alles über die Knöpfe, wie mit Tastatur oder Vorlesehilfe.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import Zellteilung, { BLAETTER } from "@/components/zellteilung/Zellteilung";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => { localStorage.clear(); vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); });

const knopf = (name: string | RegExp) => screen.getByRole("button", { name, hidden: true });
const klick = (name: string | RegExp) => fireEvent.click(knopf(name));
/** Jeden Knopf dieses Namens einmal drücken; die Liste ändert sich dabei */
const jeden = (name: RegExp) => { const n = screen.getAllByRole("button", { name, hidden: true }).length; for (let i = 0; i < n; i++) { const l = screen.getAllByRole("button", { name, hidden: true }); fireEvent.click(l.length === n ? l[i] : l[0]); } };
const zeige = async (reiter: string, erst: string | RegExp) => { render(<Zellteilung vorgabe={{ reiter }} />); await screen.findByRole("button", { name: erst }, { timeout: 20000 }); };
const geloest = (): string[] => JSON.parse(localStorage.getItem("hp_modul_zellteilung") ?? '{"geloest":[]}').geloest;
const aufreihen = () => { klick("DNA verdoppeln"); jeden(/in die Mitte$/); klick("Weiter"); };
const ergebnis = () => within(screen.getByRole("region", { name: "Ergebnis" }));

describe("zellteilung", () => {
  it("fünf Reiter; eine Vorgabe legt das Blatt fest", async () => {
    const { unmount } = render(<Zellteilung />);
    for (const b of BLAETTER) expect(screen.getByRole("button", { name: b.name })).toBeInTheDocument();
    unmount();
    await zeige("spuren", "Spuren suchen");
    expect(screen.queryByRole("button", { name: "🫧 Mitose" })).not.toBeInTheDocument();
  });

  it("Mitose ohne Fehler: zweimal sechs Chromosomen", async () => {
    await zeige("mitose", "DNA verdoppeln");
    aufreihen(); jeden(/^trennen, eins nach links/); klick("Zelle abschnüren");
    expect(ergebnis().getByText("Zwei gleiche Zellen")).toBeInTheDocument();
    expect(ergebnis().getAllByText(/: 6 Chromosomen\./)).toHaveLength(2);
    expect(geloest()).toEqual(["mitose:fehlerfrei"]);
  });

  it("ein Fehler steckt in den Tochterzellen und bleibt beim Weiterteilen", async () => {
    await zeige("mitose", "DNA verdoppeln");
    aufreihen(); jeden(/^trennen, eins nach links/);
    fireEvent.click(screen.getAllByRole("button", { name: "beide nach links", hidden: true })[0]); klick("Zelle abschnüren");
    expect(ergebnis().getByText(/links: 7 Chromosomen/)).toBeInTheDocument(); expect(ergebnis().getByText(/rechts: 5 Chromosomen/)).toBeInTheDocument();
    klick("Zelle links weiterteilen"); aufreihen(); jeden(/^trennen, eins nach links/); klick("Zelle abschnüren");
    expect(ergebnis().getByText(/alte Fehler ist noch da/)).toBeInTheDocument();
    expect(ergebnis().getAllByText(/: 7 Chromosomen\./)).toHaveLength(2);
    expect(geloest()).toEqual(["mitose:fehler", "mitose:weiter"]);
  });

  it("zu früh abgeschnürt: Was in der Mitte liegt, fehlt", async () => {
    await zeige("mitose", "DNA verdoppeln");
    aufreihen(); klick(/^Trotzdem abschnüren \(6 liegen/);
    expect(ergebnis().getByText(/12 Chromosomen lagen/)).toBeInTheDocument();
    expect(ergebnis().getAllByText(/: 0 Chromosomen\./)).toHaveLength(2);
  });

  it("Meiose mit Tausch: vier Zellen mit drei Chromosomen, nach der Befruchtung sechs", async () => {
    await zeige("meiose", "DNA verdoppeln");
    aufreihen(); fireEvent.change(screen.getAllByRole("slider", { hidden: true })[0], { target: { value: "5" } }); klick("Weiter");
    jeden(/^trennen, dieses nach links/); klick("Zelle abschnüren"); jeden(/^trennen, eins nach unten/); klick("Zelle abschnüren");
    expect(ergebnis().getByText("Vier Keimzellen mit halbem Satz")).toBeInTheDocument();
    expect(geloest().sort()).toEqual(["meiose:fehlerfrei", "meiose:tausch"]);
    fireEvent.click(ergebnis().getByRole("button", { name: /links oben/ }));
    expect(ergebnis().getByText(/Wieder 6 Chromosomen/)).toBeInTheDocument();
  });

  it("Paar in der ersten Teilung zusammen: alle vier Zellen betroffen, das Ei bleibt zu", async () => {
    await zeige("meiose", "DNA verdoppeln");
    aufreihen(); klick(/^Weiter ohne Tausch/); jeden(/^trennen, dieses nach links/);
    fireEvent.click(screen.getAllByRole("button", { name: "beide nach links", hidden: true })[1]); klick("Zelle abschnüren"); jeden(/^trennen, eins nach unten/); klick("Zelle abschnüren");
    expect(ergebnis().getByText(/alle vier Zellen betroffen/)).toBeInTheDocument(); expect(geloest()).toEqual(["meiose:erste"]);
    fireEvent.click(ergebnis().getByRole("button", { name: /links oben/ }));
    expect(ergebnis().getByText(/Das Ei geht nicht auf/)).toBeInTheDocument();
  });

  it("beim Falterweibchen fehlt der Schritt »Tauschen«", async () => {
    await zeige("meiose", "DNA verdoppeln"); klick("♀ Weibchen");
    expect(screen.queryByText("Crossing-over", { exact: false, selector: "li *" })).not.toBeInTheDocument();
    aufreihen(); expect(knopf(/^Trotzdem abschnüren/)).toBeInTheDocument();
  });

  it("Geschwister: acht Keimzellen füllen das Album", async () => {
    await zeige("geschwister", "Ins Album");
    for (const p of [1, 2, 1, 3]) { klick("Ins Album"); klick(`⇄ Paar ${p} umdrehen`); }
    expect(screen.getByText(/Album: 8 von 8/)).toBeInTheDocument(); expect(geloest()).toEqual(["acht"]);
    klick("Mensch: 23"); expect(screen.getByText("8.388.608 verschiedene Keimzellen")).toBeInTheDocument();
  });

  it("Zucht: aus zwei dunklen Eltern schlüpft irgendwann ein heller Falter", async () => {
    await zeige("zucht", /12 Eier/);
    for (let i = 0; i < 20 && !geloest().includes("zucht:hell"); i++) klick(/12 Eier/);
    expect(screen.getByText(/Geschafft, in 1 Generation\./)).toBeInTheDocument();
    expect(screen.getByText(/^Strichliste für dieses Paar/)).toBeInTheDocument();
  });

  it("Zucht: ein Ei von Hand, beide Keimzellen gewählt", async () => {
    await zeige("zucht", /12 Eier/); klick("✋ Ein Ei von Hand");
    aufreihen(); klick(/^Weiter ohne Tausch/); jeden(/^trennen, dieses nach links/); klick("Zelle abschnüren"); jeden(/^trennen, eins nach unten/); klick("Zelle abschnüren");
    klick(/^Zelle 1 mit 3/); klick("Dieses Spermium nehmen");
    expect(screen.getByText("2. Eizelle der Mutter")).toBeInTheDocument(); klick("🎲 Zufall");
    expect(screen.getByText(/^Dein Ei ist geschlüpft/)).toBeInTheDocument();
  });

  it("Spuren: sechs Fälle bis zum Schluss, der Bestwert bleibt", async () => {
    await zeige("spuren", "Spuren suchen"); klick("Spuren suchen");
    for (let n = 1; n <= 6; n++) {
      expect(screen.getByText(new RegExp(`^Fall ${n} von 6`))).toBeInTheDocument();
      const wahl = within(screen.getByRole("group", { name: "Was ist passiert?" }));
      for (let i = 0; i < 6 && !screen.queryByRole("button", { name: /^(Nächster Fall|Neue Fälle)$/ }); i++) fireEvent.click(wahl.getAllByRole("button")[i]);
      if (n < 6) klick("Nächster Fall");
    }
    const punkte = JSON.parse(localStorage.getItem("hp_modul_zellteilung")!).spuren;
    expect(punkte).toBeGreaterThan(0); expect(screen.getByText(`Geschafft: ${punkte} von 60 Punkten.`)).toBeInTheDocument();
  });
});
