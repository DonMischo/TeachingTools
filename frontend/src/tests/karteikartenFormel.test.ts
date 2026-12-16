import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { BEISPIEL, MAX_FAKT, ausText, kiVorlage, pruefeSatz } from "@/lib/karteikarten/satz";
import { alsHtml, mathml, teile } from "@/lib/karteikarten/formel";
import { omml } from "@/lib/karteikarten/omml";
import { kartenHtml } from "@/lib/karteikarten/html";
import { kartenDocx } from "@/lib/karteikarten/docx";

const satzMit = (...fakten: string[]) => ({ titel: "Mathe", fach: "", karten: [{ id: "a", thema: "T", titel: "Kreis $\\pi r^2$", icon: "", fakten }] });
const fakt = (json: string) => ausText(json).satz?.karten[0].fakten[0];

describe("Karteikarten: Formeln zerlegen", () => {
  it("trennt Text, Formel im Satz und Formel in eigener Zeile", () => {
    expect(teile("Fläche $a^2$ und $$\\frac{1}{2}$$.")).toEqual([
      { text: "Fläche " }, { tex: "a^2", block: false }, { text: " und " }, { tex: "\\frac{1}{2}", block: true }, { text: "." },
    ]);
  });
  it("lässt Währungen und \\$ in Ruhe", () => {
    for (const s of ["5 $ oder 10 $", "$5 und $10", "allein $"]) expect(teile(s)).toEqual([{ text: s }]);
    expect(teile("kostet \\$x\\$")).toEqual([{ text: "kostet $x$" }]);
  });
  it("kürzt Texte mit Formeln erst bei der doppelten Länge", () => {
    const lang = "$" + "x+".repeat(150) + "x$";
    expect(pruefeSatz(satzMit(lang)).satz?.karten[0].fakten[0]).toBe(lang);
    expect(pruefeSatz(satzMit("y".repeat(300))).satz?.karten[0].fakten[0]).toHaveLength(MAX_FAKT);
  });
});

describe("Karteikarten: JSON mit einfachem Backslash", () => {
  // String.raw: genau die Zeichen, die in der Datei stehen.
  const datei = (f: string) => String.raw`{"titel":"T","karten":[{"thema":"A","fakten":["` + f + String.raw`"]}]}`;
  it("rettet Formeln, die JSON sonst still zerstört oder ablehnt", () => {
    for (const f of ["frac{1}{2}", "times", "neq", "beta", "rho", "sqrt{2}", "cdot", "underline{x}"]) {
      expect(fakt(datei(`$\\${f}$`)), f).toBe(`$\\${f}$`);
    }
  });
  it("lässt richtig geschriebene Dateien gleich", () => {
    expect(fakt(datei(String.raw`$\\frac{1}{2}$ und \\$ 5`))).toBe(String.raw`$\frac{1}{2}$ und \$ 5`);
    expect(fakt(datei(String.raw`Er sagt \"$x$\" laut`))).toBe(`Er sagt "$x$" laut`);
    expect(fakt(datei(String.raw`Preis \$ 5`))).toBe(String.raw`Preis \$ 5`);
  });
  it("lässt \\uXXXX stehen", () => {
    expect(fakt(datei(String.raw`$\\pi \u00e4 \u03c0$`))).toBe(String.raw`$\pi ä π$`);
  });
  it("die KI-Vorlage erklärt Formeln, enthält eine und liest sich ein", () => {
    const v = JSON.stringify(kiVorlage(), null, 2);
    expect(v).toContain("LaTeX");
    expect(ausText(v).satz).toEqual(BEISPIEL);
    expect(BEISPIEL.karten.flatMap(k => k.fakten).some(f => teile(f).some(t => "tex" in t))).toBe(true);
  });
});

describe("Karteikarten: Formeln ausgeben", () => {
  it("setzt MathML und maskiert alles andere", () => {
    const h = alsHtml("<b> $\\sqrt{2} \\in \\mathbb{R}$");
    expect(h).toContain("&lt;b&gt;");
    expect(h).toContain("<msqrt>");
    expect(h).toContain("ℝ");
    expect(h).toContain("Cambria Math");
    expect(alsHtml("$\\sin x$")).toContain("<mspace");
    expect(alsHtml("$\\sin(x)$")).not.toContain("<mspace");
  });
  it("lässt über Formeln nichts einschleusen", () => {
    const h = alsHtml("$<img src=x onerror=alert(1)>$ $\\text{<img>}$ $\\href{javascript:alert(1)}{x}$ $\\url{javascript:alert(1)}$");
    expect(h).not.toContain("<img");
    expect(h).not.toMatch(/href=|<a\b/);
  });
  it("zeigt die Formel in der Lern-HTML, auch in der Überschrift", () => {
    localStorage.clear();
    const html = kartenHtml(satzMit("Wurzel $\\sqrt{2}$"));
    document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)![1].replace(/<script[\s\S]*?<\/script>/g, "");
    const d = document.createElement("script"); d.type = "application/json"; d.id = "daten";
    d.textContent = html.match(/id="daten">([\s\S]*?)<\/script>/)![1];
    document.body.appendChild(d);
    new Function(html.match(/<script>([\s\S]*?)<\/script>/)![1])();
    expect(document.querySelector(".titel math")).toBeTruthy();
    (document.querySelector(".karte") as HTMLElement).click();
    expect(document.querySelector(".karte li > span msqrt")).toBeTruthy();
    expect(document.querySelector(".karte li")!.textContent).not.toContain("$");
  });
  it("übersetzt in Word-Formeln", () => {
    const o = (tex: string) => omml(mathml(tex, false)!);
    expect(o("\\frac{1}{2}")).toContain("<m:f><m:num>");
    expect(o("\\binom{n}{k}")).toContain('m:val="noBar"');
    expect(o("\\sqrt[3]{x}")).toContain("<m:rad><m:deg>");
    expect(o("x_1^2")).toContain("<m:sSubSup>");
    expect(o("\\left(\\frac{a}{b}\\right)")).toContain('<m:begChr m:val="("/>');
    expect(o("\\overline{AB}")).toContain("<m:bar>");
    expect(o("\\vec{a}")).toContain("<m:acc>");
    expect(o("\\sin x")).toContain("\u2009");
    expect(o("\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}")).toContain("<m:mr>");
  });
  it("schreibt wohlgeformtes Word-XML mit Formeln", async () => {
    const zip = await JSZip.loadAsync(await (await kartenDocx(satzMit("Summe $\\sum_{i=1}^{n} i < n^2$", "$$a<b$$"))).arrayBuffer());
    const xml = await zip.file("word/document.xml")!.async("string");
    expect(new DOMParser().parseFromString(xml, "application/xml").getElementsByTagName("parsererror")).toHaveLength(0);
    expect((xml.match(/<m:oMath>/g) ?? []).length).toBe(3);
    expect(xml).not.toContain("$");
  });
});
