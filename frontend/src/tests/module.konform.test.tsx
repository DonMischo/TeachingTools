/**
 * Gilt für jedes Modul (docs/sim-integration.md). Wer hier fällt, ist im Manifest
 * oder in der Komponente unvollständig — nicht in einem zentralen Register.
 * Das Schema und die Titel in features.yml prüft api/tests/test_module.py.
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { dirname, join, resolve } from "path";
import { createElement, Suspense, Component, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { hilfeZu } from "@/lib/featureHelp";
import { LADEN, STATION_LADEN } from "@/module/index.gen";
import { MODULE } from "@/module/register";

vi.mock("next/navigation", () => ({
  usePathname: () => "/", useParams: () => ({}), useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, replace: () => {}, back: () => {}, refresh: () => {}, prefetch: () => {} }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

/** jsdom zeichnet nicht: ein Zeichenblatt, das alles annimmt und nichts tut. */
function zeichenblatt(canvas: HTMLCanvasElement): unknown {
  const bild = (b = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, b * h * 4)), width: b, height: h });
  const nichts: unknown = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : k === "width" ? 0 : nichts),
    apply: () => nichts,
  });
  const eigen: Record<string | symbol, unknown> = {
    canvas,
    createImageData: (b: number, h: number) => bild(b, h),
    getImageData: (_x: number, _y: number, b: number, h: number) => bild(b, h),
  };
  return new Proxy(eigen, { get: (o, k) => (k in o ? o[k] : nichts), set: (o, k, v) => { o[k] = v; return true; } });
}

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement, art: string) {
    return (art === "2d" ? zeichenblatt(this) : null) as never;
  });
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal("ImageData", class { data: Uint8ClampedArray; constructor(public width: number, public height: number) { this.data = new Uint8ClampedArray(width * height * 4); } });
  class Beobachter { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
  vi.stubGlobal("ResizeObserver", Beobachter);
  vi.stubGlobal("IntersectionObserver", Beobachter);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal("fetch", async () => ({ ok: false, status: 401, json: async () => ({}), text: async () => "" }));
});
afterEach(cleanup);

class Fang extends Component<{ melde: (e: Error) => void; children: ReactNode }, { kaputt: boolean }> {
  state = { kaputt: false };
  static getDerivedStateFromError() { return { kaputt: true }; }
  componentDidCatch(e: Error) { this.props.melde(e); }
  render() { return this.state.kaputt ? null : this.props.children; }
}

const src = resolve(__dirname, "..");
const features = readFileSync(resolve(src, "../../features.yml"), "utf8");

/** Quelltext der Komponente samt ihrem Ordner — dort müssen die Vorgaben der Station vorkommen. */
function quelltext(pfad: string): string {
  const basis = join(src, pfad.replace(/^@\//, ""));
  const ordner = dirname(basis);
  const dateien = readdirSync(ordner).map(f => join(ordner, f)).filter(f => /\.tsx?$/.test(f) && statSync(f).isFile());
  return dateien.map(f => readFileSync(f, "utf8")).join("\n");
}

describe.each(MODULE.map(m => [m.slug, m] as const))("Modul %s", (slug, m) => {
  it("hat Hilfe, einen Eintrag in features.yml und als Sim mit Karte ein Fach", () => {
    const hilfe = hilfeZu(slug);
    expect(hilfe?.intro, "\"hilfe\" im Manifest").toBeTruthy();
    expect(features).toMatch(new RegExp(`^\\s*- id: ${slug}\\r?$`, "m"));
    if (m.bereich === "simulationen" && m.beschreibung && m.farbe) expect(m.faecher?.length, "\"faecher\"").toBeGreaterThan(0);
  });

  if (m.station?.config) it("nimmt die Vorgaben seiner Station", () => {
    const text = quelltext(m.station!.komponente ?? m.komponente!);
    const fehlt = Object.keys(m.station!.config!).map(k => k.replace(/\?$/, "")).filter(k => !new RegExp(`\\b${k}\\b`).test(text));
    expect(fehlt, "Schlüssel aus station.config, die die Komponente nicht kennt").toEqual([]);
  });

  const laden = STATION_LADEN[slug] ?? LADEN[slug];
  if (laden) it("öffnet ohne Vorgabe", async () => {
    const { default: Sim } = await (LADEN[slug] ?? laden)();
    const fehler: Error[] = [];
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Fang melde={e => fehler.push(e)}><Suspense fallback={null}>{createElement(Sim)}</Suspense></Fang>
      </QueryClientProvider>,
    );
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    expect(fehler.map(e => e.message)).toEqual([]);
    expect(container.innerHTML.length).toBeGreaterThan(0);
  }, 60_000);
});
