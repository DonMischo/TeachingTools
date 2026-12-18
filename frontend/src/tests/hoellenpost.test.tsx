import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import Hoellenpost from "@/components/hoellenpost/Hoellenpost";
import { APPS } from "@/lib/hoellenpost/apps";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

beforeEach(() => { localStorage.clear(); window.print = vi.fn(); });

const tab = (name: RegExp) => fireEvent.click(screen.getByRole("tab", { name }));
const knopf = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const stand = () => JSON.parse(localStorage.getItem("hp_modul_hoellenpost")!);

describe("Höllenpost", () => {
  it("zeigt vier Blätter und beginnt in der Teufelslehre", () => {
    render(<Hoellenpost />);
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.getByText(/Abteilung für Missverständnisse/)).toBeInTheDocument();
  });

  it("eine Vorgabe legt das Blatt fest und blendet die Reiter aus", () => {
    render(<Hoellenpost vorgabe={{ reiter: "tor" }} />);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByText(/Wähle eine App für das Verhör/)).toBeInTheDocument();
  });

  it("Teufelslehre: ein schwacher Trick löst nicht, der beste schon und füllt Zeilen der Tabelle", () => {
    render(<Hoellenpost />);
    expect(screen.getAllByText("???").length).toBeGreaterThan(5);
    knopf(/Kommst du\?/);
    knopf(/Abschneiden/);
    expect(screen.queryByText(/Fall gelöst/)).not.toBeInTheDocument();
    expect(screen.getByText(/Da geht mehr/)).toBeInTheDocument();
    knopf(/Gesicht löschen/);
    expect(screen.getByText(/Fall gelöst/)).toBeInTheDocument();
    const tabelle = screen.getByRole("region", { name: "Gespräch gegen Chat" });
    expect(within(tabelle).getByText(/Mimik/)).toBeInTheDocument();
    expect(within(tabelle).queryAllByText("???").length).toBeLessThan(10);
    expect(stand().geloest).toContain("stoeren-kommst-du");
  });

  it("Schutzengel: eine heilende Rettung schaltet ihre Regel frei, die sich wählen lässt", () => {
    render(<Hoellenpost />);
    tab(/Schutzengel/);
    knopf(/Kommst du\?/);
    knopf(/Unter vier Augen/); // passt nicht
    expect(screen.queryByText(/Gerettet!/)).not.toBeInTheDocument();
    expect(localStorage.getItem("hp_modul_hoellenpost")).toBeNull();
    knopf(/Ton dazuschreiben/);
    expect(screen.getByText(/Gerettet!/)).toBeInTheDocument();
    expect(stand().geloest).toContain("retten-kommst-du");
    const box = screen.getByRole("checkbox", { name: /Ton dazuschreiben/ });
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(stand().gewaehlt).toEqual(["tonzeigen"]);
    const feld = screen.getByLabelText(/Regel ändern: Ton dazuschreiben/);
    fireEvent.change(feld, { target: { value: "Ich schreibe nett." } });
    expect(stand().texte.tonzeigen).toBe("Ich schreibe nett.");
    knopf(/Als Plakat drucken/);
    expect(window.print).toHaveBeenCalled();
    expect(screen.getByText("Unsere Chat-Regeln")).toBeInTheDocument();
  });

  it("Himmelstor: alles richtig sortiert erlaubt ein Urteil", () => {
    render(<Hoellenpost vorgabe={{ reiter: "tor" }} />);
    const a = APPS.find(x => x.id === "schulwolke")!;
    knopf(/Schulwolke-Chat/);
    expect(screen.queryByText(/Dein Urteil über/)).not.toBeInTheDocument();
    for (const f of a.fakten) {
      knopf(new RegExp(f.frage.replace("?", "\\?")));
      const gruppe = screen.getByRole("group", { name: new RegExp(`Wem nützt das\\? ${f.frage.replace("?", "\\?")}`) });
      const falsch = f.nuetzt === "dir" ? /nützt der Firma/ : /nützt mir/;
      fireEvent.click(within(gruppe).getByRole("button", { name: falsch }));
      expect(screen.getByText(/Noch nicht ganz/)).toBeInTheDocument();
      const richtig = f.nuetzt === "dir" ? /nützt mir/ : f.nuetzt === "firma" ? /nützt der Firma/ : /nützt beiden/;
      fireEvent.click(within(gruppe).getByRole("button", { name: richtig }));
    }
    expect(screen.getByText(/Dein Urteil über Schulwolke-Chat/)).toBeInTheDocument();
    expect(stand().geloest).toContain("tor-schulwolke");
    knopf(/Himmel/);
    knopf(/Urteil sprechen/);
    expect(stand().urteile.schulwolke.urteil).toBe("himmel");
    expect(screen.getByLabelText(/Stempel: Himmel/)).toBeInTheDocument();
    expect(screen.getByText(/Mindestalter/)).toBeInTheDocument();
  });
});
