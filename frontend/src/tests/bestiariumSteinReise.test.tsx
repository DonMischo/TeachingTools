import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SteinReise } from "@/components/bestiarium/SteinReise";
import { gebietStufe } from "@/lib/bestiarium/stufen";
import { STADT, steinZiele } from "@/lib/bestiarium/welt";
import { leererStand } from "@/lib/bestiarium/stand";

describe("Teleportstein: Wegpunkt-Liste", () => {
  it("Reiter je Stufe, der eigene Stein blass dabei, unberührte gesperrt, ein Klick reist", () => {
    const onReise = vi.fn();
    const s = { ...leererStand(), steine: ["village"] };
    render(<SteinReise ziele={steinZiele(s, "village")} sprache="de" onReise={onReise} />);
    // geöffnet ist die Stufe des eigenen Steins
    const hier = screen.getByText("Du bist hier").closest("li")!;
    expect(hier.getAttribute("aria-current")).toBe("location");
    expect(hier.querySelector("button")).toBeNull();
    const reiter = screen.getAllByRole("tab");
    expect(reiter.length).toBe(new Set(steinZiele(s, "village").map(z => gebietStufe(z.ort))).size);
    expect(reiter[0].textContent).toContain("Stufe I");
    // Hauptstadt geht immer
    const knoepfe = screen.getAllByRole("tabpanel")[0].querySelectorAll("button");
    expect(knoepfe.length).toBeGreaterThan(0);
    fireEvent.click(knoepfe[0]);
    expect(onReise).toHaveBeenCalledWith(STADT);
    // höhere Stufe: alles noch gesperrt, kein Hinweistext
    fireEvent.click(reiter[reiter.length - 1]);
    expect(screen.getByRole("tabpanel").querySelectorAll("button").length).toBe(0);
    expect(screen.queryByText(/Berühre zuerst/)).toBeNull();
  });
});
