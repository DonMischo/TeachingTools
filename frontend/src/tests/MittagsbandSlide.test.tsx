import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MittagsbandSlide } from "@/components/MittagsbandSlide";
import type { SlideshowAngebot, SlideshowMittagsband } from "@/lib/slideshow";

const angebot = (over: Partial<SlideshowAngebot>): SlideshowAngebot => ({
  subject: "Musik", name: "Chor", description: null, teacher: "Lovelace, Ada", room: "3.13",
  cancelled: false, ...over,
});

const d = new Date();
const heute = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const plan: SlideshowMittagsband = {
  iso_year: 2026, iso_week: 21,
  days: [
    { date: heute, school_free: false, slots: [
      { slot: "early", start: "12:45", end: "13:25", angebote: [angebot({ cancelled: true })] },
    ] },
    { date: "2026-05-22", school_free: true, slots: [] },
  ],
};

describe("MittagsbandSlide", () => {
  it("zeigt Angebote je Tag, markiert heute, Ausfall und schulfrei", () => {
    render(<MittagsbandSlide plan={plan} title="Mittagsband früh" />);
    const spalte = within(screen.getByTestId("mittagsband-heute"));
    expect(spalte.getByText("Chor")).toHaveClass("line-through");
    expect(spalte.getByText("entfällt")).toBeInTheDocument();
    expect(spalte.getByText(/Musik · 3\.13 · Lovelace, Ada/)).toBeInTheDocument();
    expect(spalte.getByText("12:45–13:25")).toBeInTheDocument();
    expect(screen.getByText("schulfrei")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Mittagsband früh · KW 21");
  });
});
