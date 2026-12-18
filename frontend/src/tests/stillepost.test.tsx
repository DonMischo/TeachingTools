import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Stillepost from "@/components/stillepost/Stillepost";
import type { Zustand } from "@/lib/stillepost/live";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const mock = vi.hoisted(() => ({
  zugang: undefined as undefined | { code: string; token: string | null },
  senden: vi.fn(),
  onMessage: null as null | ((n: unknown) => void),
}));
vi.mock("@/hooks/useLiveZugang", () => ({ useLiveZugang: () => mock.zugang }));
vi.mock("@/hooks/useLiveSocket", () => ({
  useLiveSocket: (_pfad: string | null, onMessage: (n: unknown) => void) => {
    mock.onMessage = onMessage;
    return { send: mock.senden, connected: true };
  },
}));

const basis: Zustand = {
  typ: "zustand", du: "g1", rolle: "spieler", phase: "lobby", runde: 0, runden: 0, kanal: null, kanaele: [], anzahl: 3,
};
const speise = (z: Partial<Zustand>) => act(() => { mock.onMessage!({ ...basis, ...z }); });
const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));

beforeEach(() => {
  localStorage.clear();
  mock.zugang = undefined;
  mock.senden.mockClear();
  mock.onMessage = null;
});

describe("Stille Post 3000", () => {
  it("hat zwei Reiter, und ohne Sitzung erklärt das Spiel, wie man beitritt", () => {
    render(<Stillepost />);
    expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(["📡 Spiel", "🧪 Kanal-Labor"]);
    expect(screen.getByText(/Hier brauchst du eine Sitzung/)).toBeInTheDocument();
    expect(screen.getByText(/mit dem Code bei/)).toBeInTheDocument();
    expect(screen.getByText(/kanal-labor/i, { selector: "p" })).toBeInTheDocument();
  });

  it("Labor: zeigt Telegramm-Kürzung und Rauschen für den getippten Satz", () => {
    render(<Stillepost />);
    tab(/Kanal-Labor/);
    fireEvent.change(screen.getByLabelText("Satz zum Ausprobieren"), { target: { value: "Der dicke Igel backt heute Kuchen" } });
    expect(screen.getByTestId("labor-telegramm")).toHaveTextContent("Der dicke Igel backt");
    expect(screen.getByText(/Von 33 Zeichen kommen nur 20 an/)).toBeInTheDocument();
    const r = screen.getByTestId("labor-rauschen").textContent!;
    expect(r).toHaveLength(33);
    expect(r).toContain("▒");
    expect(screen.getByText(/Im Gespräch hättest du nachgefragt/)).toBeInTheDocument();
  });

  it("Schüler·in im Telegramm: Eingabe auf 20 Zeichen begrenzt, Abschicken sendet die Abgabe", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({
      phase: "runde", runde: 1, runden: 2, kanal: "telegramm", kanaele: ["telegramm", "blitz"],
      eintrag: { kanal: "start", art: "text", inhalt: "Ein roter Hund malt blaue Sterne", durchgereicht: false, entfernt: false, blitz: false },
      hatAbgegeben: false,
    });
    expect(screen.getByText("Ein roter Hund malt blaue Sterne")).toBeInTheDocument();
    const feld = screen.getByLabelText(/Deine Nachricht/) as HTMLTextAreaElement;
    fireEvent.change(feld, { target: { value: "x".repeat(25) } });
    expect(feld.value).toHaveLength(20);
    fireEvent.change(feld, { target: { value: "Hund malt Sterne" } });
    fireEvent.click(screen.getByRole("button", { name: "Abschicken" }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "abgabe", art: "text", inhalt: "Hund malt Sterne" });
  });

  it("nach dem Abschicken steht »Abgeschickt« da und man kann ändern", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({
      phase: "runde", runde: 1, runden: 2, kanal: "telegramm", kanaele: ["telegramm"],
      eintrag: { kanal: "start", art: "text", inhalt: "Satz", durchgereicht: false, entfernt: false, blitz: false },
      hatAbgegeben: true, meine: { art: "text", inhalt: "Hund" },
    });
    expect(screen.getByText(/Abgeschickt ✓, warte auf die anderen/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Änderung abschicken" })).toBeEnabled();
  });

  it("Zuschauer·in bekommt den Hinweis auf die nächste Runde", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({ rolle: "zuschauer", phase: "runde", runde: 1, runden: 2, kanal: "blitz", kanaele: ["blitz"] });
    expect(screen.getByText(/Du spielst in der nächsten Runde mit/)).toBeInTheDocument();
  });

  it("Lehrkraft in der Lobby: Start schickt Sätze und Kanäle", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({
      rolle: "lehrkraft", anzahl: 3,
      namen: [{ key: "g1", name: "Bo", abgegeben: false, da: true }, { key: "g2", name: "Ida", abgegeben: false, da: true }, { key: "g3", name: "Cleo", abgegeben: false, da: true }],
    });
    expect(screen.getByText("3 Personen sind da")).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.tagName === "P" && /gibt es 2 Runden/.test(el.textContent ?? ""))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Start/ }));
    const msg = mock.senden.mock.calls[0][0];
    expect(msg.typ).toBe("start");
    expect(msg.kanaele).toEqual(["blitz", "telegramm", "emoji", "bild", "rauschen"]);
    expect(msg.saetze.length).toBeGreaterThanOrEqual(3);
  });

  it("Lehrkraft kann Kanäle abwählen und verschieben", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({ rolle: "lehrkraft", anzahl: 5 });
    fireEvent.click(screen.getByRole("checkbox", { name: /Blitzblick benutzen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Rauschen nach oben/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start/ }));
    expect(mock.senden.mock.calls[0][0].kanaele).toEqual(["telegramm", "emoji", "rauschen", "bild"]);
  });

  const aufloesung: Partial<Zustand> = {
    phase: "aufloesung", runde: 2, runden: 2, kanaele: ["telegramm", "emoji"], kette: 0, schritt: 2, ketten: 3, laenge: 3,
  };
  const eintraege = (mitNamen: boolean) => [
    { kanal: "start", art: "text", inhalt: "Ein roter Hund malt blaue Sterne", durchgereicht: false, entfernt: false, blitz: false },
    { kanal: "telegramm", art: "text", inhalt: "Hund malt Sterne", durchgereicht: false, entfernt: false, blitz: false },
    { kanal: "emoji", art: "emoji", inhalt: "🐶🎨⭐", durchgereicht: false, entfernt: false, blitz: false },
  ].map((e, i) => (mitNamen ? { ...e, von: ["Bo", "Ida", "Cleo"][i] } : e)) as Zustand["eintraege"];

  it("Auflösung für Schüler·innen: Kette ohne Namen und ohne Entfernen-Knopf", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({ ...aufloesung, eintraege: eintraege(false) });
    expect(screen.getByText("Ein roter Hund malt blaue Sterne")).toBeInTheDocument();
    expect(screen.getByLabelText("Emojis", { selector: "p" })).toHaveTextContent("🐶🎨⭐");
    expect(screen.getByText("Was ging hier verloren?")).toBeInTheDocument();
    expect(screen.queryByText(/von Bo/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /entfernen/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Noch eine Runde/ })).not.toBeInTheDocument();
  });

  it("Auflösung für die Lehrkraft: Namen, Entfernen, Schritt und nächste Kette", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({ ...aufloesung, rolle: "lehrkraft", eintraege: eintraege(true) });
    expect(screen.getByText("von Ida")).toBeInTheDocument();
    const knoepfe = screen.getAllByRole("button", { name: /entfernen/ });
    expect(knoepfe).toHaveLength(3);
    fireEvent.click(knoepfe[1]);
    expect(mock.senden).toHaveBeenCalledWith({ typ: "entfernen", kette: 0, schritt: 1 });
    fireEvent.click(screen.getByRole("button", { name: /nächste Kette/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "zeige", kette: 1, schritt: 0 });
    fireEvent.click(screen.getByRole("button", { name: /◀ Schritt/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "zeige", kette: 0, schritt: 1 });
    fireEvent.click(screen.getByRole("button", { name: /Noch eine Runde/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "neu" });
  });

  it("ein entfernter Eintrag zeigt »entfernt« statt des Inhalts", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    const e = eintraege(false)!;
    e[1] = { ...e[1], entfernt: true, inhalt: null };
    speise({ ...aufloesung, eintraege: e });
    expect(screen.getByText("🧹 entfernt")).toBeInTheDocument();
  });

  it("Lehrkraft sieht in der Runde, wer fehlt, und kann weiter drücken", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({
      rolle: "lehrkraft", phase: "runde", runde: 1, runden: 2, kanal: "blitz", kanaele: ["blitz"], anzahl: 3, abgegeben: 1,
      namen: [{ key: "g1", name: "Bo", abgegeben: true, da: true }, { key: "g2", name: "Ida", abgegeben: false, da: true }, { key: "g3", name: "Cleo", abgegeben: false, da: true }],
    });
    expect(screen.getByText("1 von 3 haben abgeschickt")).toBeInTheDocument();
    expect(screen.getByText(/Ida, Cleo/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Weiter/ }));
    expect(mock.senden).toHaveBeenCalledWith({ typ: "weiter" });
  });

  it("bis der erste Zustand da ist, steht ein Warte-Hinweis da", () => {
    mock.zugang = { code: "ZZZZ", token: null };
    render(<Stillepost />);
    expect(screen.getByText(/der Raum wird geöffnet/)).toBeInTheDocument();
  });

  it("Lehrkraft sieht in der Runde den Umlauf mit Namen und kann entfernen; Kinder sehen ihn nicht", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    const lauf = {
      phase: "runde" as const, runde: 1, runden: 1, kanal: "rauschen" as const, kanaele: ["rauschen" as const], anzahl: 2, abgegeben: 0,
      namen: [{ key: "g1", name: "Bo", abgegeben: false, da: true }, { key: "g2", name: "Ida", abgegeben: false, da: true }],
    };
    speise({
      ...lauf, rolle: "lehrkraft",
      umlauf: [
        { kette: 0, schritt: 0, kanal: "start", art: "text", inhalt: "Ein roter Hund malt", durchgereicht: false, entfernt: false, blitz: false, von: "Bo", bei: "Ida" },
        { kette: 1, schritt: 0, kanal: "start", art: "text", inhalt: "Mia füttert Enten", durchgereicht: true, entfernt: false, blitz: false, von: "Ida", bei: "Bo" },
      ],
    });
    expect(screen.getByText("👀 Im Umlauf")).toBeInTheDocument();
    expect(screen.getByText("Ein roter Hund malt")).toBeInTheDocument();
    expect(screen.getByText("von Bo, jetzt bei Ida")).toBeInTheDocument();
    expect(screen.getByText(/durchgereicht/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /entfernen/ })[1]);
    expect(mock.senden).toHaveBeenCalledWith({ typ: "entfernen", kette: 1, schritt: 0 });
    speise({
      ...lauf, rolle: "spieler",
      eintrag: { kanal: "start", art: "text", inhalt: "Ein ▒oter ▒und", durchgereicht: false, entfernt: false, blitz: false },
    });
    expect(screen.queryByText("👀 Im Umlauf")).not.toBeInTheDocument();
    expect(screen.queryByText(/jetzt bei/)).not.toBeInTheDocument();
  });

  it("Auflösung: Lehrkraft sieht Kommendes gedimmt als »noch verdeckt«, Frage erst am Ende; Kinder nicht", () => {
    mock.zugang = { code: "ABCD", token: null };
    render(<Stillepost />);
    speise({ ...aufloesung, rolle: "lehrkraft", schritt: 0, eintraege: eintraege(true) });
    expect(screen.getAllByText("noch verdeckt")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /entfernen/ })).toHaveLength(3);
    expect(screen.queryByText("Was ging hier verloren?")).not.toBeInTheDocument();
    speise({ ...aufloesung, rolle: "spieler", schritt: 0, eintraege: eintraege(false)!.slice(0, 1) });
    expect(screen.queryByText("noch verdeckt")).not.toBeInTheDocument();
    expect(screen.queryByText("Was ging hier verloren?")).not.toBeInTheDocument();
    speise({ ...aufloesung, rolle: "lehrkraft", schritt: 2, eintraege: eintraege(true) });
    expect(screen.queryByText("noch verdeckt")).not.toBeInTheDocument();
    expect(screen.getByText("Was ging hier verloren?")).toBeInTheDocument();
  });
});
