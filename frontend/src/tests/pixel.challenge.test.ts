import { describe, expect, it } from "vitest";
import { challengePalette } from "@/components/pixel/Challenges";
import { PALETTEN } from "@/lib/pixel/dokument";

describe("challengePalette", () => {
  it("nimmt die Palette der Challenge", () => {
    expect(challengePalette({ palette: ["#000000", "#ffffff"], max_farben: 0 })).toEqual(["#000000", "#ffffff"]);
  });
  it("kürzt auf die erlaubte Farbanzahl", () => {
    expect(challengePalette({ palette: null, max_farben: 4 })).toEqual(PALETTEN[0].farben.slice(0, 4));
    expect(challengePalette({ palette: ["#000000", "#ffffff", "#ff0000"], max_farben: 2 })).toHaveLength(2);
  });
  it("ohne Vorgaben: TT 16", () => {
    expect(challengePalette({ palette: null, max_farben: 0 })).toEqual(PALETTEN[0].farben);
  });
});
