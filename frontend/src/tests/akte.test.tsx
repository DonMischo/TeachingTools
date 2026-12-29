import { beforeEach, describe, expect, it, vi } from "vitest";
import { configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Akte from "@/components/akte/Akte";
import { FEST, HINWEISE, taeter, verdaechtige } from "@/lib/akte/fall";
import { AUFGABEN } from "@/lib/akte/aufgaben";

configure({ asyncUtilTimeout: 10_000 });
const gemeldet: unknown[] = [];
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (_: unknown, daten: unknown) => { gemeldet.push(daten); } }));
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); gemeldet.length = 0; });
const klick = (n: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: n })), waehle = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } }), stand = () => JSON.parse(localStorage.getItem("hp_modul_akte") ?? "{}");

describe("Der Fall", () => {
  it("löst den ersten Hinweis mit Blöcken; eine falsche Antwort bekommt einen Satz", async () => {
    render(<Akte vorgabe={{ reiter: "fall" }} />); await screen.findByText(/hinter der Hecke/); expect(screen.queryByRole("button", { name: /Drei Kästen/ })).toBeNull();
    klick("Das ist meine Antwort"); expect(screen.getByText(/✋/)).toHaveTextContent(/zu viel/); klick(/＋ Bedingung/); waehle("Spalte 1", "gaeste.kopf"); waehle("Wert 1", "Kappe"); expect(screen.getByLabelText("Deine Abfrage als SQL")).toHaveTextContent("WHERE kopf = 'Kappe'"); expect(screen.getByText(/23 von 60/)).toBeInTheDocument();
    klick("Das ist meine Antwort"); expect(await screen.findByText(/Nächster Hinweis/)).toBeInTheDocument(); expect(stand().fall).toEqual(["kappe"]);
  });
  it("lässt sich getippt bis zur Anklage durchspielen", async () => {
    render(<Akte />);
    for (const h of HINWEISE) { await screen.findByText(`»${h.aussage}«`); klick("⌨️ Tippen"); fireEvent.change(screen.getByLabelText("SQL schreiben"), { target: { value: h.ziel.muster } }); klick("Das ist meine Antwort"); klick(/Nächster Hinweis|Zur Anklage/); }
    const nenne = (id: number) => { const t = screen.getByRole("region", { name: "Zeilen" }), z = within(t).getAllByRole("row").find(r => within(r).queryAllByRole("cell")[0]?.textContent === String(id))!; fireEvent.click(within(z).getByRole("button")); klick(/war es$/); }, wer = taeter(FEST)[0];
    nenne(verdaechtige(FEST).find(i => i !== wer)!); expect(screen.getByRole("alert")).toHaveTextContent(/fünf Teller/); nenne(wer); expect(await screen.findByText(/Der Absatz war lose/)).toBeInTheDocument(); expect(stand().fall).toContain("anklage");
    klick(/Ausprobieren/); expect(await screen.findByText(/Sechs harmlose Fragen/)).toBeInTheDocument();
  });
});

describe("Drei Kästen", () => {
  it("Riesenliste, Schlüssel, Modell und Kartei", async () => {
    render(<Akte vorgabe={{ reiter: "kaesten" }} />); const zeile = await screen.findByRole("button", { name: "Zeile 1: Klasse 6" }); fireEvent.click(zeile); klick("Alle gefunden"); expect(screen.getByRole("alert")).toHaveTextContent(/widerspricht/);
    for (const i of [4, 9, 12]) klick(`Zeile ${i}: Klasse 6`); klick("Alle gefunden"); klick(/Klasse von Juna/); klick(/Weiter: Schlüssel/);
    klick("gaeste.gast_id"); klick("staende.stand_id"); expect(screen.getByText(/zufällig gleich/)).toBeInTheDocument(); for (const s of ["gaeste.gast_id", "besuche.gast_id", "staende.stand_id", "besuche.stand_id"]) klick(s); waehle("Ein Gast kann … Besuche haben", "viele"); waehle("Ein Besuch gehört zu … Gast", "einem"); klick("Verstanden"); klick(/Weiter: Dein Modell/);
    for (const [n, k] of [["🔗 leser_id", "ausleihen"], ["titel", "buecher"], ["klasse", "leser"], ["zurueck_am", "ausleihen"], ["autor", "buecher"], ["🔗 buch_id", "ausleihen"], ["name", "leser"], ["ausgeliehen_am", "ausleihen"], ["seiten", "buecher"]]) { klick(n); klick(`In den Kasten ${k} legen`); } klick("Prüfen"); klick(/Weiter: Einfügen/);
    waehle("Name", "Wanda Birke"); waehle("Klasse", "8"); waehle("Größe in cm", "164"); waehle("T-Shirt", "gelb"); waehle("Kopf", "Krone"); klick(/Ausführen/); expect(screen.getByText(/von 61/)).toBeInTheDocument();
    waehle("Nur bei gast_id", "17"); waehle("Neuer Wert", "blau"); klick(/Ausführen/); waehle("gast_id", "61"); klick(/Ausführen/); expect(screen.getByText(/von 60/)).toBeInTheDocument(); expect(stand().kaesten).toEqual(["liste", "schluessel", "modell", "pflege"]);
  });
  it("Nr. 17 trägt am Anfang kein blaues T-Shirt", () => expect(FEST.tabellen[0].zeilen[16].shirt).not.toBe("blau"));
});

describe("SQL", () => {
  it("zeigt Fehler, löst eine Aufgabe und erlaubt Änderungen nur auf der Kopie", async () => {
    render(<Akte vorgabe={{ reiter: "sql" }} />); const f = () => screen.getByLabelText("SQL schreiben"); await screen.findByText(AUFGABEN[0].text); fireEvent.change(f(), { target: { value: "SELECT * FROM stende" } }); klick(/Ausführen/); expect(screen.getByText(/gibt es nicht/)).toBeInTheDocument();
    fireEvent.change(f(), { target: { value: "SELECT * FROM staende" } }); fireEvent.keyDown(f(), { key: "Enter", ctrlKey: true }); expect(screen.getByText(/Stimmt/)).toBeInTheDocument(); expect(stand().sql).toEqual(["alles"]);
    klick("🧪 Frei"); fireEvent.change(f(), { target: { value: "UPDATE gaeste SET shirt = 'blau'" } }); klick(/Ausführen/); expect(screen.getByText(/60 Datensätze geändert/)).toBeInTheDocument(); klick(/wie am Anfang/); expect(new Set(FEST.tabellen[0].zeilen.map(z => z.shirt)).size).toBe(5);
  });
});

describe("Anonym?", () => {
  it("findet die eigene Zeile, schützt die Liste und gibt keine Angabe weiter", async () => {
    const netz = vi.spyOn(globalThis, "fetch").mockImplementation(() => { throw new Error("kein Netz"); }), schreibt = vi.spyOn(Storage.prototype, "setItem");
    render(<Akte vorgabe={{ reiter: "anonym" }} />); fireEvent.change(await screen.findByLabelText(/Welches Eis/), { target: { value: "Pistazie" } }); fireEvent.change(screen.getByLabelText(/Welches Haustier/), { target: { value: "Kaninchen" } }); fireEvent.change(screen.getByLabelText(/Wie viele Minuten/), { target: { value: "57" } }); klick(/In die Menge/);
    for (const s of screen.getAllByRole("switch")) fireEvent.click(s); await waitFor(() => expect(stand().anonym).toEqual(["gefunden"])); expect(screen.getByText(/Person bleibt übrig/)).toBeInTheDocument();
    klick(/2 · Die Liste schützen/); for (const [m, w] of [["Minuten", "gröber"], ["Geburtsmonat", "weglassen"], ["Lieblingseis", "weglassen"], ["Haustier", "weglassen"], ["Schreibhand", "weglassen"]]) fireEvent.click(within(screen.getByRole("group", { name: m })).getByRole("button", { name: w }));
    expect(await screen.findByText(/Geschafft/)).toBeInTheDocument(); expect(stand().anonym).toEqual(["gefunden", "geschuetzt"]);
    const spur = JSON.stringify([gemeldet, schreibt.mock.calls]).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "Uhrzeit"); for (const x of ["Pistazie", "Kaninchen", "57"]) expect(spur, x).not.toContain(x); expect(netz).not.toHaveBeenCalled(); netz.mockRestore(); schreibt.mockRestore();
  });
});
