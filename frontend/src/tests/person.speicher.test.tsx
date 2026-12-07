import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { gastId, personSchluessel, personVon, setzePerson } from "@/lib/person";
import { useGemerkt } from "@/hooks/useGemerkt";
import type { AuthUser } from "@/contexts/AuthContext";

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const token = (sub: string) => `${b64({ alg: "HS256" })}.${b64({ sub, type: "guest", name: "Testgast" })}.sig`;

afterEach(() => { cleanup(); setzePerson(""); localStorage.clear(); });

describe("Speicher je Person", () => {
  it("erkennt Lehrkraft, Schüler·in und Gast", () => {
    expect(personVon({ user_type: "teacher", role: "teacher", teacher: { id: 7 } } as AuthUser)).toBe("l7");
    expect(personVon({ user_type: "student", role: "student", student: { id: 3 } } as AuthUser)).toBe("s3");
    expect(personVon(null, token("abc-1"))).toBe("gabc-1");
    expect(personVon(null, null)).toBe("");
    expect(gastId("kaputt")).toBeNull();
  });

  it("ohne Person bleibt der alte Schlüssel, mit Person bekommt sie einen eigenen", () => {
    expect(personSchluessel("hp_x")).toBe("hp_x");
    setzePerson("s3");
    expect(personSchluessel("hp_x")).toBe("hp_x__s3");
  });

  function Zaehler() {
    const [n, setN] = useGemerkt("hp_test_zahl", 0);
    return <button onClick={() => setN(x => x + 1)}>{n}</button>;
  }

  it("useGemerkt trennt die Stände zweier Personen", async () => {
    setzePerson("s1");
    render(<Zaehler />);
    await act(async () => { screen.getByRole("button").click(); });
    expect(localStorage.getItem("hp_test_zahl__s1")).toBe("1");
    cleanup();

    setzePerson("s2");
    render(<Zaehler />);
    expect(screen.getByRole("button").textContent).toBe("0");
    cleanup();

    setzePerson("s1");
    render(<Zaehler />);
    await act(async () => {});
    expect(screen.getByRole("button").textContent).toBe("1");
  });
});
