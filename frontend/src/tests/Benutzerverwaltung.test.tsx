/**
 * Benutzerverwaltung: Klasse mit anonymen Zugängen anlegen (Liste als CSV,
 * Kärtchen als Schülerkarten mit Feldwahl), alle Schülerdaten löschen (nur mit
 * »LÖSCHEN«), Tabelle filtern.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const toast = vi.fn();
vi.mock("@/contexts/ToastContext", () => ({ useToast: () => ({ toast }) }));

const createClassAccounts = vi.fn();
const deleteAll = vi.fn();
vi.mock("@/lib/api", () => ({
  api: {
    students: {
      createClassAccounts: (...a: unknown[]) => createClassAccounts(...a),
      deleteAll: (...a: unknown[]) => deleteAll(...a),
    },
  },
}));

const herunterladen = vi.fn();
vi.mock("@/lib/benutzer/zugaenge", async (orig) => ({
  ...(await orig<typeof import("@/lib/benutzer/zugaenge")>()),
  herunterladen: (...a: unknown[]) => herunterladen(...a),
}));

const kartenDrucken = vi.fn();
vi.mock("@/lib/benutzer/karten", async (orig) => ({
  ...(await orig<typeof import("@/lib/benutzer/karten")>()),
  kartenDrucken: (...a: unknown[]) => kartenDrucken(...a),
}));

import { zugangsCsv, dateiname } from "@/lib/benutzer/zugaenge";
import { ANLEITUNG, kartenHtml, neuesFeld, zugangsKarten } from "@/lib/benutzer/karten";
import { KlasseAnlegen } from "@/components/admin/benutzer/KlasseAnlegen";
import { AlleSchuelerLoeschen } from "@/components/admin/benutzer/AlleSchuelerLoeschen";
import { zeilenAus, filtere } from "@/components/admin/benutzer/BenutzerTabelle";
import type { ClassOut, StudentOut, TeacherOut } from "@/lib/api";
import { akCode } from "@/lib/schoolyear";

function mitQuery(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const klasse = (code: string, id = 1) => ({ id, code, display_name: `Klasse ${code}` }) as ClassOut;

function schueler(over: Partial<StudentOut>): StudentOut {
  return {
    id: 1, nummer: null, nachname: "Muster", vorname: "Anna", klasse: "5a", class_id: 1, jahrgang: 5,
    display_name: "Anna M.", geburtsdatum: null, username: "a.muster12", active: true,
    alias: null, nta: [], has_credentials: true, ...over,
  };
}

describe("Zugangslisten", () => {
  it("CSV mit Semikolon, ohne leere Spalten, Sonderzeichen in Anführungszeichen", () => {
    const csv = zugangsCsv([
      { klasse: "5b", username: "5bgt", password: "BlaueTiger042" },
      { klasse: "5b", username: "5bkm", password: 'Rote;"Eule"001' },
    ]);
    const zeilen = csv.trimEnd().split("\r\n");
    expect(zeilen[0]).toBe("Klasse;Benutzername;Passwort");
    expect(zeilen[1]).toBe("5b;5bgt;BlaueTiger042");
    expect(zeilen[2]).toBe('5b;5bkm;"Rote;""Eule""001"');
  });

  it("Zugänge als Karten: Namen geteilt, Klassenkonto mit Benutzernamen im Kopf", () => {
    const [konto, person] = zugangsKarten([
      { klasse: "5b", username: "5bgt", password: "KlugeOtter042" },
      { typ: "Lehrkraft", name: "Abel, Ali", username: "aabel", password: null },
    ]);
    expect(konto).toMatchObject({ nachname: "", vorname: "5bgt", klasse: "5b", fields: { username: "5bgt", password: "KlugeOtter042" } });
    expect(person).toMatchObject({ nachname: "Abel", vorname: "Ali", klasse: "", fields: { username: "aabel", typ: "Lehrkraft" } });
    expect(person.fields.password).toBeUndefined();
  });

  it("Druckseite maskiert HTML, nimmt nur gewählte Felder und die Anleitung", () => {
    const karten = zugangsKarten([{ klasse: "5b", username: "<b>x</b>", password: "a&b" }]);
    const html = kartenHtml(karten, [neuesFeld("password")], { titel: "Klasse 5b", akzent: "#e07820", akzentText: "#fff", fuss: ANLEITUNG });
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;"); // im Kopf
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("Passwort:</span><span class=\"value\">a&amp;b");
    expect(html).not.toContain("Benutzername:");
    expect(html).toContain("Mit Zugang anmelden");
    expect(html).toContain("background: #e07820");
    expect(html).toContain('class="name-last as-typed"'); // Benutzername nicht in Großbuchstaben
  });

  it("Dateiname ohne Umlaute und Sonderzeichen", () => {
    expect(dateiname("zugaenge_5b")).toBe("zugaenge_5b.csv");
    expect(dateiname("Zugänge Klasse 5b!")).toBe("zugaenge_klasse_5b.csv");
  });
});

describe("Tabelle", () => {
  const students = [
    schueler({ id: 1, nachname: "Zander", vorname: "Zoe", klasse: "6a" }),
    schueler({ id: 2, nachname: "", vorname: "5bgt", username: "5bgt", klasse: "5b", has_credentials: true }),
    schueler({ id: 3, nachname: "Abel", vorname: "Ali", klasse: "5b", username: null, has_credentials: false }),
  ];
  const teachers = [
    { id: 7, first_name: "Ada", last_name: "Admin", role: "admin", username: "a.admin", klasse: null },
    { id: 8, first_name: "Lea", last_name: "Lehrer", role: "teacher", username: null, klasse: "5b" },
  ] as TeacherOut[];

  it("sortiert nach Klasse, erkennt Klassenkonten und trennt Admins", () => {
    const z = zeilenAus(students, teachers);
    // Klassenkonten (ohne Nachnamen) stehen in ihrer Klasse vorn
    expect(z.student.map(r => r.name)).toEqual(["5bgt", "Ali Abel", "Zoe Zander"]);
    expect(z.student[0].anonym).toBe(true);
    expect(z.admin.map(r => r.name)).toEqual(["Admin, Ada"]);
    expect(z.teacher.map(r => [r.name, r.klasse, r.zugang])).toEqual([["Lehrer, Lea", "5b", false]]);
  });

  it("filtert nach Suche, Klasse und »ohne Zugang«", () => {
    const z = zeilenAus(students, teachers).student;
    expect(filtere(z, { suche: "5bg", klasse: "", ohneZugang: false }).map(r => r.id)).toEqual([2]);
    expect(filtere(z, { suche: "", klasse: "5b", ohneZugang: false }).map(r => r.id)).toEqual([2, 3]);
    expect(filtere(z, { suche: "", klasse: "", ohneZugang: true }).map(r => r.id)).toEqual([3]);
  });
});

describe("Klasse anlegen", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("legt Zugänge an und bietet die Liste zum Herunterladen an", async () => {
    createClassAccounts.mockResolvedValue({
      klasse: "5b", class_id: 3, class_created: true,
      rows: [{ id: 1, username: "5bgt", password: "BlaueTiger042" }, { id: 2, username: "5bkm", password: "RoteEule001" }],
    });
    const fertig = vi.fn();
    mitQuery(<KlasseAnlegen classes={[]} schuelerJeKlasse={{}} onFertig={fertig} />);
    const knopf = screen.getByRole("button", { name: /anlegen/ });
    expect(knopf).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Klassenkürzel"), "5b");
    const anzahl = screen.getByLabelText("Anzahl Schüler:innen");
    await userEvent.clear(anzahl);
    await userEvent.type(anzahl, "2");
    expect(screen.getByText(`${akCode("5b")}gt`)).toBeInTheDocument(); // Vorschau
    await userEvent.click(screen.getByRole("button", { name: "2 Zugänge für 5b anlegen" }));

    expect(createClassAccounts).toHaveBeenCalledWith("5b", 2);
    expect(await screen.findByText("Klasse 5b angelegt")).toBeInTheDocument();
    expect(screen.getByText("BlaueTiger042")).toBeInTheDocument();
    expect(fertig).toHaveBeenCalledWith([
      { klasse: "5b", username: "5bgt", password: "BlaueTiger042" },
      { klasse: "5b", username: "5bkm", password: "RoteEule001" },
    ], "5b");

    await userEvent.click(screen.getByRole("button", { name: /Liste herunterladen/ }));
    expect(herunterladen).toHaveBeenCalledTimes(1);
    const [datei, text] = herunterladen.mock.calls[0];
    expect(datei).toBe("zugaenge_5b.csv");
    expect(text).toContain("5b;5bkm;RoteEule001");

    // Kärtchen: Schülerkarten mit Feldwahl, Vorauswahl Benutzername + Passwort
    await userEvent.click(screen.getByRole("button", { name: /Kärtchen drucken/ }));
    const panel = screen.getByRole("region", { name: "Kärtchen drucken" });
    expect(panel).toHaveTextContent("Benutzername:");
    expect(panel).toHaveTextContent("Mit Zugang anmelden");
    await userEvent.click(screen.getByRole("button", { name: "username entfernen" }));
    expect(panel).not.toHaveTextContent("Benutzername:");
    await userEvent.click(screen.getByLabelText(/Anleitung zum Anmelden/));
    expect(panel).not.toHaveTextContent("Mit Zugang anmelden");
    await userEvent.click(screen.getByRole("button", { name: "🖨 2 Kärtchen drucken" }));
    expect(kartenDrucken).toHaveBeenCalledTimes(1);
    const [karten, felder, titel, fuss] = kartenDrucken.mock.calls[0];
    expect(karten.map((k: { vorname: string }) => k.vorname)).toEqual(["5bgt", "5bkm"]);
    expect(felder.map((f: { dbKey: string }) => f.dbKey)).toEqual(["password"]);
    expect(titel).toBe("Zugänge Klasse 5b");
    expect(fuss).toBeUndefined();
  });

  it("weist auf eine bestehende Klasse hin und prüft das Kürzel", async () => {
    mitQuery(<KlasseAnlegen classes={[klasse("5b")]} schuelerJeKlasse={{ "5b": 27 }} />);
    await userEvent.type(screen.getByLabelText("Klassenkürzel"), "5B");
    expect(screen.getByText(/gibt es schon \(27 Schüler:innen\)/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Klassenkürzel"), "-x");
    expect(screen.getByText(/Nur Buchstaben und Ziffern/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /anlegen/ })).toBeDisabled();
  });
});

describe("Alle Schülerdaten löschen", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("löscht erst nach »LÖSCHEN«", async () => {
    deleteAll.mockResolvedValue({ deleted: 12 });
    mitQuery(<AlleSchuelerLoeschen anzahl={12} />);
    await userEvent.click(screen.getByRole("button", { name: /Alle Schülerdaten löschen/ }));
    const endgueltig = screen.getByRole("button", { name: "12 Schülerkonten endgültig löschen" });
    expect(endgueltig).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Zur Bestätigung/), "löschen");
    expect(endgueltig).toBeDisabled();
    await userEvent.clear(screen.getByLabelText(/Zur Bestätigung/));
    await userEvent.type(screen.getByLabelText(/Zur Bestätigung/), "LÖSCHEN");
    await userEvent.click(endgueltig);
    expect(deleteAll).toHaveBeenCalledWith("LÖSCHEN");
    await waitFor(() => expect(toast).toHaveBeenCalledWith("12 Schülerkonten gelöscht", "success"));
  });

  it("ohne Schüler:innen nicht anklickbar", () => {
    mitQuery(<AlleSchuelerLoeschen anzahl={0} />);
    expect(screen.getByRole("button", { name: /Alle Schülerdaten löschen/ })).toBeDisabled();
  });
});
