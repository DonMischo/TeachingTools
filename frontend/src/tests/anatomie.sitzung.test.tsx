/** Sim »Anatomie« in einer Sitzung: Vorgaben lesen, Blätter einschränken, Einstellungen der Lehrkraft. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import Anatomie, { BLAETTER_IDS, REITER } from "@/components/anatomie/Anatomie";
import AnatomieSitzungOptionen from "@/components/anatomie/SitzungOptionen";
import { anatomieAnsicht } from "@/lib/anatomie/sitzung";
import { AUFTRAG_MAX, liesVorgabe } from "@/lib/anatomie/vorgabe";
import type { ToolSessionOut } from "@/lib/api";

const mock = vi.hoisted(() => ({
  zugang: undefined as { code: string; token: string | null } | undefined,
  rolle: undefined as string | undefined,
  get: vi.fn(),
  einstellungen: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: mock.rolle ? { role: mock.rolle } : null, ready: true }) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => mock.zugang }));
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: () => {} }));
vi.mock("@/lib/api", () => ({ api: { toolSessions: { get: mock.get, einstellungen: mock.einstellungen } } }));

const titel = (id: string) => {
  const [r, b] = id.split("/");
  return REITER.find(x => x.id === r)!.blaetter.find(x => x.id === b)!.titel;
};
const reiterName = (id: string) => REITER.find(r => r.id === id)!.name;
const knopf = (name: string) => screen.queryByRole("button", { name });

async function oeffne(settings: Record<string, unknown>) {
  mock.zugang = { code: "TEST01", token: null };
  mock.get.mockResolvedValue({ code: "TEST01", settings });
  render(<Anatomie />);
  await act(async () => {});
}

beforeEach(() => {
  localStorage.clear();
  mock.zugang = undefined;
  mock.rolle = undefined;
  mock.get.mockReset();
  mock.einstellungen.mockReset();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("liesVorgabe", () => {
  it("verwirft Unsinn", () => {
    for (const x of [null, undefined, 7, "a", [], { blaetter: "knochen/aufbau", klasse: 7, namen: "latein", auftrag: 5 }, { klasse: true, auftrag: "  " }])
      expect(liesVorgabe(x, BLAETTER_IDS)).toEqual({});
  });

  it("lässt unbekannte Blätter fallen", () => {
    expect(liesVorgabe({ blaetter: ["knochen/aufbau", "knochen/gibtsnicht", 3] }, BLAETTER_IDS)).toEqual({ blaetter: ["knochen/aufbau"] });
    expect(liesVorgabe({ blaetter: ["knochen/gibtsnicht"] }, BLAETTER_IDS)).toEqual({});
  });

  it("nimmt Klasse auch als Text und kürzt den Auftrag", () => {
    const v = liesVorgabe({ klasse: "8", namen: "fach", auftrag: "x".repeat(AUFTRAG_MAX + 50) }, BLAETTER_IDS);
    expect(v).toMatchObject({ klasse: 8, namen: "fach" });
    expect(v.auftrag).toHaveLength(AUFTRAG_MAX);
  });
});

describe("Lernende in einer Sitzung", () => {
  it("sehen nur die gewählten Reiter und Blätter, mit fester Klasse und Auftrag", async () => {
    localStorage.setItem("hp_modul_anatomie", JSON.stringify({ namen: "fach", klasse: 6 }));
    await oeffne({ blaetter: ["knochen/aufbau", "knochen/finden", "auge/aufbau"], klasse: 8, auftrag: "Suche drei Knochen." });
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(knopf(reiterName("auge"))).toBeInTheDocument();
    expect(knopf(reiterName("ohr"))).not.toBeInTheDocument();
    // Vom Auge ist nur ein Blatt offen: keine Blatt-Chips.
    expect(knopf(titel("auge/aufbau"))).not.toBeInTheDocument();
    fireEvent.click(knopf(reiterName("knochen"))!);
    expect(knopf(titel("knochen/finden"))).toBeInTheDocument();
    expect(knopf(titel("knochen/gelenk"))).not.toBeInTheDocument();
    expect(screen.getByText(/Klasse 8,/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Beschriftung für Klasse" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Auftrag" })).toHaveTextContent("Suche drei Knochen.");
    // Die freie Wahl der Namen bleibt und speichert nicht die vorgegebene Klasse mit.
    fireEvent.click(knopf("Alltag")!);
    expect(JSON.parse(localStorage.getItem("hp_modul_anatomie")!)).toEqual({ namen: "alltag", klasse: 6 });
  });

  it("sehen beim Laden noch keine Reiter", () => {
    mock.zugang = { code: "TEST01", token: null };
    mock.get.mockReturnValue(new Promise(() => {}));
    render(<Anatomie />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("haben alles offen, wenn das Laden scheitert", async () => {
    mock.zugang = { code: "TEST01", token: null };
    mock.get.mockRejectedValue(new Error("weg"));
    render(<Anatomie />);
    await act(async () => {});
    for (const r of REITER) expect(knopf(r.name)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Namen" })).toBeInTheDocument();
  });
});

describe("ohne Sitzung oder an der Station", () => {
  it("Lehrkräfte und freies Üben sehen alles, ohne etwas zu holen", () => {
    render(<Anatomie />);
    for (const r of REITER) expect(knopf(r.name)).toBeInTheDocument();
    expect(mock.get).not.toHaveBeenCalled();
  });

  it("an der Station zählen die Einstellungen der Sitzung nicht", () => {
    mock.zugang = { code: "TEST01", token: null };
    render(<Anatomie vorgabe={{ reiter: "knochen" }} />);
    expect(mock.get).not.toHaveBeenCalled();
    expect(knopf(titel("knochen/gelenk"))).toBeInTheDocument();
  });
});

describe("Das Blatt »Fortpflanzung«", () => {
  const blatt = () => knopf(titel("organe/fortpflanzung"));
  const organe = () => fireEvent.click(knopf(reiterName("organe"))!);

  it("steht nicht unter den wählbaren Blättern", () => {
    expect(BLAETTER_IDS).not.toContain("organe/fortpflanzung");
    expect(liesVorgabe({ blaetter: ["organe/fortpflanzung"], fortpflanzung: "ja" }, BLAETTER_IDS)).toEqual({});
  });

  it("bleibt beim freien Üben, für Lernende und an der Station zu", () => {
    for (const rolle of [undefined, "student"]) {
      mock.rolle = rolle;
      const { unmount } = render(<Anatomie />);
      organe();
      expect(blatt()).not.toBeInTheDocument();
      unmount();
    }
    render(<Anatomie vorgabe={{ reiter: "organe", blatt: "fortpflanzung" }} />);
    expect(blatt()).not.toBeInTheDocument();
    expect(knopf(titel("organe/niere"))).toBeInTheDocument();
  });

  it("bleibt in der Sitzung zu, auch wenn das Laden der Einstellungen scheitert", async () => {
    await oeffne({ blaetter: ["organe/niere", "organe/haut", "organe/fortpflanzung"] });
    expect(knopf(titel("organe/haut"))).toBeInTheDocument();
    expect(blatt()).not.toBeInTheDocument();
    cleanup();
    mock.get.mockRejectedValue(new Error("weg"));
    render(<Anatomie />);
    await act(async () => {});
    organe();
    expect(blatt()).not.toBeInTheDocument();
  });

  it("öffnet sich, wenn die Lehrkraft es freischaltet, auch neben einer Auswahl", async () => {
    await oeffne({ blaetter: ["organe/niere"], fortpflanzung: true });
    expect(blatt()).toBeInTheDocument();
    expect(knopf(titel("organe/haut"))).not.toBeInTheDocument();
    fireEvent.click(blatt()!);
    expect(screen.queryByText(/sehen nur Lehrkräfte/)).not.toBeInTheDocument();
  });

  it("sieht die Lehrkraft vorab, mit Hinweis", () => {
    mock.rolle = "teacher";
    render(<Anatomie />);
    organe();
    fireEvent.click(blatt()!);
    expect(screen.getByText(/sehen nur Lehrkräfte/)).toBeInTheDocument();
  });
});

describe("Einstellungen der Lehrkraft", () => {
  const sitzung = (settings: Record<string, unknown>) => ({ code: "TEST01", settings }) as unknown as ToolSessionOut;
  const speichere = async () => { await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Speichern" })); }); };

  it("speichert die Auswahl und behält fremde Schlüssel", async () => {
    const session = sitzung({ fremd: 1, klasse: 10 });
    mock.einstellungen.mockImplementation(async (_c, s) => ({ settings: s }));
    render(<AnatomieSitzungOptionen session={session} />);
    fireEvent.click(screen.getByRole("checkbox", { name: titel("knochen/aufbau") }));
    fireEvent.change(screen.getByLabelText("Beschriftung für Klasse"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Namen"), { target: { value: "fach" } });
    fireEvent.change(screen.getByLabelText("Auftrag"), { target: { value: "Los" } });
    await speichere();
    const erwartet = { fremd: 1, blaetter: ["knochen/aufbau"], namen: "fach", auftrag: "Los" };
    expect(mock.einstellungen).toHaveBeenCalledWith("TEST01", erwartet);
    expect(session.settings).toEqual(erwartet);
    expect(screen.getByRole("status")).toHaveTextContent("Gespeichert");
  });

  it("schaltet »Fortpflanzung« mit einem eigenen Haken frei und wieder zu", async () => {
    const session = sitzung({});
    mock.einstellungen.mockImplementation(async (_c, s) => ({ settings: s }));
    render(<AnatomieSitzungOptionen session={session} />);
    const haken = screen.getByRole("checkbox", { name: /Fortpflanzung/ });
    expect(haken).not.toBeChecked();
    fireEvent.click(haken);
    await speichere();
    expect(session.settings).toEqual({ fortpflanzung: true });
    fireEvent.click(haken);
    await speichere();
    expect(session.settings).toEqual({});
  });

  it("wählt mit »alle« und »keine« einen ganzen Reiter und zeigt Fehler", async () => {
    mock.einstellungen.mockRejectedValue(new Error("Die Einstellungen sind zu groß."));
    render(<AnatomieSitzungOptionen session={sitzung({})} />);
    const haken = () => screen.getAllByRole("checkbox").filter(c => (c as HTMLInputElement).checked).length;
    fireEvent.click(screen.getAllByRole("button", { name: "alle", hidden: true })[0]);
    expect(haken()).toBe(REITER[0].blaetter.length);
    fireEvent.click(screen.getAllByRole("button", { name: "keine", hidden: true })[0]);
    expect(haken()).toBe(0);
    await speichere();
    expect(screen.getByRole("alert")).toHaveTextContent("zu groß");
  });
});

describe("Auswertung", () => {
  it("kennt die neuen Aufgaben und zählt angesehene Teile", () => {
    const a = anatomieAnsicht();
    const ids = a.aufgaben!.map(x => x.id);
    expect(ids.slice(ids.indexOf("gelenkarten") + 1, ids.indexOf("gelenkarten") + 3)).toEqual(["puzzle", "roentgen"]);
    const teile = a.spalten.find(s => s.id === "teile")!;
    expect(teile.wert({ zaehler: { teile: 4 } })).toBe(4);
    expect(teile.wert({})).toBe(0);
  });
});
