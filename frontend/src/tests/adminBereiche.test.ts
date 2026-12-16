import { describe, it, expect } from "vitest";
import { adminBereiche } from "@/lib/adminBereiche";
import { akCode } from "@/lib/schoolyear";

const hrefs = (isAdmin: boolean, rechte: string[]) =>
  adminBereiche(isAdmin, r => rechte.includes(r)).flatMap(g => g.bereiche.map(b => b.href));

describe("Admin-Bereiche", () => {
  it("Admins sehen alles, nach Themen gruppiert", () => {
    expect(adminBereiche(true, () => false).map(g => g.titel)).toEqual(["Personen", "Darstellung", "Angebot", "Schule"]);
    expect(hrefs(true, [])).toContain("/admin/permissions");
  });

  it("mit einzelnen Rechten nur die passenden Bereiche, leere Gruppen fallen weg", () => {
    expect(hrefs(false, ["teachers"])).toEqual(["/admin/users"]);
    expect(hrefs(false, ["slideshow", "calendar_settings"])).toEqual(["/admin/slideshow", "/admin/kalender"]);
    expect(adminBereiche(false, () => false)).toEqual([]);
  });
});

describe("AK-Code", () => {
  it("Abschlussjahr aus Stufe und Schuljahr, wie im Backend", () => {
    expect(akCode("5b", new Date(2025, 8, 1))).toBe("AK2033b");
    expect(akCode("5B", new Date(2026, 6, 31))).toBe("AK2033b"); // Juli zählt noch zum alten Schuljahr
    expect(akCode("DaZ")).toBeNull();
  });
});
