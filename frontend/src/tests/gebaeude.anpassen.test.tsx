import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { STANDARD_AVATAR, alsMensch, istAvatar, type Avatar } from "@/components/gebaeude/avatar";
import {
  AUGEN, BRILLEN, HAARSTILE, KOPFSCHMUCK, LEIBSCHMUCK, MUND, bereinige, darfHaar, darfKleidung, darfKopfschmuck, istStil,
} from "@/components/gebaeude/anpassen";
import AvatarWahl from "@/components/gebaeude/AvatarWahl";

afterEach(() => localStorage.clear());
const oeffentlich = (...teile: string[]) => join(__dirname, "../../public", ...teile);

describe("Figur anpassen: Stil", () => {
  it("istStil prüft Kennungen und Farbnummern", () => {
    expect(istStil(undefined)).toBe(true);
    expect(istStil({})).toBe(true);
    expect(istStil({ augen: "froh", augenFarbe: 3, mund: "katze", haar: "bob", haarFarbe: 11, oben: 9, unten: 0, kopf: "blume", brille: "brille_eckig", leib: "umhang" })).toBe(true);
    expect(istStil({ augen: "rund" })).toBe(false);
    expect(istStil({ haarFarbe: 12 })).toBe(false);
    expect(istStil({ oben: -1 })).toBe(false);
    expect(istStil({ oben: 1.5 })).toBe(false);
    expect(istStil("bob")).toBe(false);
  });

  it("ein gespeicherter Avatar mit kaputtem Stil gilt nicht, mit gutem Stil schon", () => {
    expect(istAvatar({ ...STANDARD_AVATAR, stil: { haar: "bob" } })).toBe(true);
    expect(istAvatar({ ...STANDARD_AVATAR, stil: { haar: "irokese" } })).toBe(false);
  });

  it("bereinige entfernt leere Felder; ohne Wahl bleibt kein Stil", () => {
    expect(bereinige({ haar: undefined, augen: "froh" })).toEqual({ augen: "froh" });
    expect(bereinige({ haar: undefined, mund: undefined })).toBeUndefined();
  });

  it("Hut-Klassen sperren Frisur und Kopfschmuck, Kleidungsfarben gelten nur für Normal", () => {
    for (const k of ["krieger", "magier", "rapper"]) { expect(darfHaar(k), k).toBe(false); expect(darfKopfschmuck(k), k).toBe(false); }
    for (const k of ["normal", "priester", "rocker", "metalhead"]) { expect(darfHaar(k), k).toBe(true); expect(darfKopfschmuck(k), k).toBe(true); }
    expect(darfKleidung("normal")).toBe(true);
    expect(darfKleidung("rocker")).toBe(false);
  });

  it("alsMensch behält den Stil", () => {
    expect(alsMensch({ klasse: "normal", form: "w", haut: 2, tier: "cat", stil: { haar: "bob" } })).toEqual({ klasse: "normal", form: "w", haut: 2, stil: { haar: "bob" } });
  });

  it("zu jeder Wahl gibt es die Dateien: Frisuren, Zubehör und alle Gesichtsebenen", () => {
    for (const h of HAARSTILE) expect(existsSync(oeffentlich("modelle/avatare/anpassen", `haar_${h.id}.glb`)), h.id).toBe(true);
    for (const z of [...KOPFSCHMUCK, ...BRILLEN, ...LEIBSCHMUCK]) expect(existsSync(oeffentlich("modelle/avatare/anpassen", `zubehoer_${z.id}.glb`)), z.id).toBe(true);
    const ebenen = ["wange", ...AUGEN.flatMap(a => ["weiss", "iris", "ober", "braue"].map(e => `${e}_${a.id}`)), ...MUND.map(m => `mund_${m.id}`)];
    for (const e of ebenen) expect(existsSync(oeffentlich("modelle/avatare/anpassen/gesicht", `${e}.png`)), e).toBe(true);
  });
});

describe("Figur anpassen: Auswahl", () => {
  const zeige = (start: Avatar, nurMenschen = false) => {
    let aktuell = start;
    const el = () => <AvatarWahl avatar={aktuell} onWahl={a => { aktuell = a; }} nurMenschen={nurMenschen} />;
    const r = render(el());
    fireEvent.click(screen.getByRole("button", { name: /Figur/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Anpassen/ }));
    return { holen: () => aktuell, neu: () => r.rerender(el()) };
  };

  it("Wahl landet im Stil, bleibt ein Mensch und wird gespeichert; Standard nimmt sie zurück", () => {
    const t = zeige({ ...STANDARD_AVATAR, tier: "fox" });
    fireEvent.click(screen.getByRole("button", { name: "Bob" }));
    t.neu();
    expect(t.holen()).toEqual({ klasse: "normal", form: "m", haut: 0, stil: { haar: "bob" } });
    expect(JSON.parse(localStorage.getItem("hp_avatar")!)).toEqual(t.holen());
    fireEvent.click(screen.getByRole("button", { name: "Augenfarbe Violett" }));
    t.neu();
    expect(t.holen().stil).toEqual({ haar: "bob", augenFarbe: 3 });
    fireEvent.click(within(screen.getByText("Frisur").parentElement!).getByRole("button", { name: "Standard" }));
    t.neu();
    expect(t.holen().stil).toEqual({ augenFarbe: 3 });
    fireEvent.click(screen.getByRole("button", { name: /Alles zurücksetzen/ }));
    t.neu();
    expect(t.holen().stil).toBeUndefined();
    expect("stil" in t.holen()).toBe(false);
  });

  it("bei einer Klasse mit Helm sind Frisuren und Kopfschmuck gesperrt, bei Normal nicht", () => {
    zeige({ klasse: "krieger", form: "m", haut: 0 });
    expect((screen.getByRole("button", { name: "Bob" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Katzenohren" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Hose 2" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Rund" }) as HTMLButtonElement).disabled).toBe(false);   // Brille geht überall
  });

  it("im Bestiarium-Modus (nur Menschen) gibt es den Reiter Anpassen, aber keinen für Tiere", () => {
    zeige(STANDARD_AVATAR, true);
    expect(screen.queryByRole("tab", { name: /Tiere/ })).toBeNull();
  });
});
