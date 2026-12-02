import { describe, expect, it } from "vitest";
import { htmlZuMarkdown, notizHtml, TABELLE, umschliessen, zeilenPraefix } from "@/lib/notizenMarkdown";

describe("Notizen als Markdown", () => {
  it("rendert Tabellen, Listen, Aufgaben und Schrift", () => {
    const h = notizHtml(`## Plan\n\n**fett** *kursiv* ~~weg~~ \`code\`\n\n- eins\n- [ ] offen\n- [x] fertig\n\n1. a\n2. b\n${TABELLE}`);
    expect(h).toContain("<h2>Plan</h2>");
    expect(h).toContain("<strong>fett</strong>");
    expect(h).toContain("<em>kursiv</em>");
    expect(h).toContain("<s>weg</s>");
    expect(h).toContain("<code>code</code>");
    expect(h).toContain("<ol>");
    expect(h).toContain("<table>");
    expect(h).toContain('class="aufgabe">☐ offen');
    expect(h).toContain('class="aufgabe erledigt">☑ fertig');
  });

  it("lässt eigenes HTML nicht durch", () => {
    expect(notizHtml('<img src=x onerror="alert(1)">')).not.toContain("<img");
  });

  it("übernimmt alte HTML-Notizen als Markdown", () => {
    expect(htmlZuMarkdown("<p>Hallo <strong>Welt</strong></p><ul><li><p>a</p></li><li><p>b</p></li></ul>"))
      .toBe("Hallo **Welt**\n\n- a\n- b");
    expect(htmlZuMarkdown("schon Markdown")).toBe("schon Markdown");
  });

  it("umschließt die Markierung und setzt Zeilen-Präfixe", () => {
    expect(umschliessen("ab cd", 3, 5, "**")).toEqual({ text: "ab **cd**", von: 5, bis: 7 });
    expect(umschliessen("ab", 2, 2, "*").text).toBe("ab*Text*");
    expect(zeilenPraefix("x\neins\nzwei", 3, 9, "- ").text).toBe("x\n- eins\n- zwei");
    expect(zeilenPraefix("a\nb", 0, 3, i => `${i + 1}. `).text).toBe("1. a\n2. b");
  });
});
