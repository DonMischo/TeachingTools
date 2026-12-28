import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import Versuche from "@/components/saeuren/Versuche";
import { SimMelden, type Melden } from "@/hooks/useSimStand";
import { FORTSCHRITT } from "@/lib/saeuren/sitzung";
import { REGELN, SALZE, VERSUCHE } from "@/lib/saeuren/versuche";

const TIEF = "₀₁₂₃₄₅₆₇₈₉", HOCH = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/** Atome und Ladung einer Formel mit Klammern, z. B. »Ca(OH)₂« oder »SO₄²⁻« */
function zaehle(formel: string) {
  let ladung = 0;
  const rumpf = formel.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])$/, (_, n: string, z: string) => {
    ladung = (z === "⁺" ? 1 : -1) * (n ? HOCH.indexOf(n) : 1);
    return "";
  });
  const stapel: Record<string, number>[] = [{}];
  const teile = rumpf.match(/[A-Z][a-z]?[₀-₉]*|\(|\)[₀-₉]*/g) ?? [];
  expect(teile.join(""), formel).toBe(rumpf);
  const zahl = (s: string) => Number([...s].map(c => TIEF.indexOf(c)).join("")) || 1;
  for (const t of teile) {
    if (t === "(") { stapel.push({}); continue; }
    const tief = t.match(/[₀-₉]*$/)![0];
    const inhalt = t.startsWith(")") ? stapel.pop()! : { [t.slice(0, t.length - tief.length)]: 1 };
    const oben = stapel[stapel.length - 1];
    for (const [a, n] of Object.entries(inhalt)) oben[a] = (oben[a] ?? 0) + n * zahl(tief);
  }
  return { atome: stapel[0], ladung };
}

function seite(s: string) {
  const summe: Record<string, number> = {};
  for (const glied of s.split(" + ")) {
    const [, k, f] = glied.trim().match(/^(\d*)\s*(.+)$/)!;
    const n = Number(k || 1), z = zaehle(f);
    for (const [a, m] of Object.entries(z.atome)) summe[a] = (summe[a] ?? 0) + n * m;
    if (z.ladung) summe.Ladung = (summe.Ladung ?? 0) + n * z.ladung;
  }
  if (!summe.Ladung) delete summe.Ladung;
  return summe;
}

describe("Versuche: Daten", () => {
  const varianten = VERSUCHE.flatMap(v => v.varianten);

  it("sieben Versuche, jede Frage mit drei verschiedenen Antworten und genau einer richtigen", () => {
    expect(VERSUCHE).toHaveLength(7);
    for (const f of varianten.flatMap(v => [v.vorhersage, v.beobachtung])) {
      expect(new Set(f.optionen).size, f.text).toBe(3);
      expect([0, 1, 2], f.text).toContain(f.richtig);
    }
    expect(SALZE.filter(s => s.ammonium)).toHaveLength(1);
    expect(REGELN).toHaveLength(8);
  });

  it("jede Formelgleichung ist ausgeglichen", () => {
    for (const { formel } of varianten.flatMap(v => v.gleichungen)) {
      const [links, rechts] = formel.split(" → ");
      expect(seite(links), formel).toEqual(seite(rechts));
    }
  });

  it("der Atomzähler merkt Fehler", () => {
    expect(seite("Ca(OH)₂")).toEqual({ Ca: 1, O: 2, H: 2 });
    expect(seite("2 H⁺ + SO₄²⁻")).toEqual({ H: 2, S: 1, O: 4 });
    expect(seite("Zn + HCl")).not.toEqual(seite("ZnCl₂ + H₂"));
  });
});

const melden: Melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
let stand = FORTSCHRITT;

function Huelle() {
  const [f, setF] = useState(FORTSCHRITT);
  return (
    <SimMelden.Provider value={melden}>
      <Versuche fortschritt={f} aendere={a => setF(alt => (stand = a(alt)))} />
    </SimMelden.Provider>
  );
}

const knopf = (name: string | RegExp) => screen.getByRole("button", { name });

describe("Versuche: Ablauf", () => {
  it("alle sieben Versuche lassen sich bis zum Ende durchklicken", () => {
    render(<Huelle />);
    for (const versuch of VERSUCHE) {
      const v = versuch.varianten[0];
      fireEvent.click(knopf(new RegExp(versuch.titel)));
      expect(screen.queryByRole("region", { name: "Erklärung" })).toBeNull();
      expect(knopf("Überspringen")).toBeDisabled();
      const vorher = within(screen.getByRole("region", { name: "Vorhersage" }));
      fireEvent.click(vorher.getByRole("button", { name: v.vorhersage.optionen[v.vorhersage.richtig] }));
      fireEvent.click(knopf("Überspringen"));
      const frage = within(screen.getByRole("region", { name: "Beobachtung" }));
      let richtig = v.beobachtung.richtig;
      if (versuch.id === "ammonium") {
        const blau = screen.getByText(/Glas A: Papier/).textContent!.match(/Glas ([ABC]): Papier wird blau/)![1];
        richtig = "ABC".indexOf(blau);
      }
      const falsch = (richtig + 1) % 3;
      fireEvent.click(frage.getByRole("button", { name: v.beobachtung.optionen[falsch] }));
      expect(melden.geloest).toHaveBeenLastCalledWith("versuch", false, expect.any(String));
      fireEvent.click(frage.getByRole("button", { name: new RegExp(`^${v.beobachtung.optionen[richtig]}`) }));
      expect(melden.geloest).toHaveBeenLastCalledWith("versuch", true, expect.any(String));
      expect(screen.getByRole("region", { name: "Erklärung" })).toBeInTheDocument();
      if (versuch.id === "verduennen") {
        expect(stand.versuche).not.toContain("verduennen");
        for (const r of REGELN) fireEvent.click(knopf(`${r.gehoert ? "gehört dazu" : "ist falsch"}: ${r.text}`));
        fireEvent.click(knopf("Prüfen"));
      }
      expect(stand.versuche).toContain(versuch.id);
      fireEvent.click(knopf("← Alle Versuche"));
    }
    expect(melden.erkundet).toHaveBeenCalledWith(expect.stringMatching(/^Vorhersage /));
    expect(screen.getAllByText("✓ erledigt")).toHaveLength(7);
  });
});
