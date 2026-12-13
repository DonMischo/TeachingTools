"use client";
/**
 * Scratch-Skripte zum Ansehen, im Look von Scratch 3 (Farben der Kategorien,
 * Kerbe und Nase, C-Klammern, runde Zahlfelder, sechseckige Bedingungen,
 * gelbe Kommentare). Gezeichnet wird dieselbe Beschreibung, aus der der
 * Download entsteht (lib/spielalgo/scratch.ts).
 */
import type { CSSProperties, ReactNode } from "react";
import { TASTE_TEXT, type Bed, type Block, type Hut, type Skript, type Zahl } from "@/lib/spielalgo/scratch";

type Kat = "ereignis" | "steuerung" | "bewegung" | "aussehen" | "fuehlen" | "operator" | "variable" | "eigene";
const FARBE: Record<Kat, [string, string]> = {
  ereignis: ["#FFBF00", "#CC9900"], steuerung: ["#FFAB19", "#CF8B17"], bewegung: ["#4C97FF", "#3373CC"],
  aussehen: ["#9966FF", "#774DCB"], fuehlen: ["#5CB1D6", "#2E8EB8"], operator: ["#59C059", "#389438"], variable: ["#FF8C1A", "#DB6E00"],
  eigene: ["#FF6680", "#FF4D6A"],
};
/** Hintergrund der Arbeitsfläche, auch im dunklen Theme hell wie in Scratch */
const FLAECHE = "#F5F6FA";

const KERBE = "polygon(0 0, 10px 0, 14px 5px, 26px 5px, 30px 0, 100% 0, 100% 100%, 0 100%)";
const NASE: CSSProperties = { position: "absolute", left: 10, bottom: -5, width: 20, height: 5, clipPath: "polygon(0 0, 100% 0, 80% 100%, 20% 100%)", pointerEvents: "none" };
const SECHSECK = "polygon(9px 0, calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%, 9px 100%, 0 50%)";

const feld = "rounded-full bg-white text-slate-800 px-2 min-w-[22px] text-center leading-[20px] h-5 inline-block";

function Pille({ kat, children, eckig }: { kat: Kat; children: ReactNode; eckig?: boolean }) {
  const [f, r] = FARBE[kat];
  return (
    <span className="inline-flex items-center gap-1 text-white whitespace-nowrap" style={eckig
      ? { background: f, clipPath: SECHSECK, padding: "3px 12px", minHeight: 26 }
      : { background: f, border: `1px solid ${r}`, borderRadius: 999, padding: "2px 6px", minHeight: 24 }}>
      {children}
    </span>
  );
}

function Menue({ kat, text }: { kat: Kat; text: string }) {
  return <span className="rounded-full px-2 h-5 leading-[20px] inline-block" style={{ background: FARBE[kat][1] }}>{text} ▾</span>;
}

export function Wert({ z }: { z: Zahl }) {
  if (typeof z === "number") return <span className={feld}>{String(z).replace(".", ",")}</span>;
  if (typeof z === "string") return <span className={feld}>{z}</span>;
  if ("var" in z) return <Pille kat="variable">{z.var}</Pille>;
  if ("pos" in z) return <Pille kat="bewegung">{z.pos}-Position</Pille>;
  if ("gerundet" in z) return <Pille kat="operator"><Wert z={z.gerundet} /> gerundet</Pille>;
  return <Pille kat="operator"><Wert z={z.a} /> {z.op} <Wert z={z.b} /></Pille>;
}

export function Bedingung({ b }: { b: Bed }) {
  if ("taste" in b) return <Pille kat="fuehlen" eckig>Taste <Menue kat="fuehlen" text={TASTE_TEXT[b.taste]} /> gedrückt?</Pille>;
  if ("beruehrt" in b) return <Pille kat="fuehlen" eckig>wird <Menue kat="fuehlen" text={b.beruehrt} /> berührt?</Pille>;
  if ("vgl" in b) return <Pille kat="operator" eckig><Wert z={b.a} /> {b.vgl} <Wert z={b.b} /></Pille>;
  if ("und" in b) return <Pille kat="operator" eckig><Bedingung b={b.und[0]} /> und <Bedingung b={b.und[1]} /></Pille>;
  return <Pille kat="operator" eckig>nicht <Bedingung b={b.nicht} /></Pille>;
}

function Notiz({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <span className="self-start ml-3 mt-1 max-w-[260px] text-[11px] leading-snug text-slate-700 rounded-md px-2 py-1 shadow-sm whitespace-normal font-normal"
      style={{ background: "#FEF49C", border: "1px solid #E0D57A" }} data-notiz-scratch>
      {text}
    </span>
  );
}

function Stueck({ kat, children, hut, notiz }: { kat: Kat; children: ReactNode; hut?: boolean; notiz?: string }) {
  const [f, r] = FARBE[kat];
  return (
    <div className="flex items-start">
      <div className="relative w-fit shrink-0">
        <div className="text-white font-bold flex items-center gap-1.5 flex-wrap" style={{
          background: f, border: `1px solid ${r}`, borderRadius: hut ? "16px 16px 4px 4px" : 4,
          clipPath: hut ? undefined : KERBE, padding: hut ? "10px 10px 7px" : "8px 10px 7px", minHeight: hut ? 44 : 38,
        }}>
          {children}
        </div>
        <span aria-hidden style={{ ...NASE, background: f }} />
      </div>
      <Notiz text={notiz} />
    </div>
  );
}

function kopf(b: Block): { kat: Kat; inhalt: ReactNode } {
  if ("setze" in b) return { kat: "variable", inhalt: <>setze <Menue kat="variable" text={b.setze} /> auf <Wert z={b.auf} /></> };
  if ("aendere" in b) return { kat: "variable", inhalt: <>ändere <Menue kat="variable" text={b.aendere} /> um <Wert z={b.um} /></> };
  if ("gehe" in b) return { kat: "bewegung", inhalt: <>gehe zu x: <Wert z={b.gehe[0]} /> y: <Wert z={b.gehe[1]} /></> };
  if ("setzeX" in b) return { kat: "bewegung", inhalt: <>setze x auf <Wert z={b.setzeX} /></> };
  if ("aendereX" in b) return { kat: "bewegung", inhalt: <>ändere x um <Wert z={b.aendereX} /></> };
  if ("setzeY" in b) return { kat: "bewegung", inhalt: <>setze y auf <Wert z={b.setzeY} /></> };
  if ("aendereY" in b) return { kat: "bewegung", inhalt: <>ändere y um <Wert z={b.aendereY} /></> };
  if ("richtung" in b) return { kat: "bewegung", inhalt: <>setze Richtung auf <Wert z={b.richtung} /> Grad</> };
  if ("warte" in b) return { kat: "steuerung", inhalt: <>warte <Wert z={b.warte} /> Sekunden</> };
  if ("klon" in b) return { kat: "steuerung", inhalt: <>erzeuge Klon von <Menue kat="steuerung" text="mir selbst" /></> };
  if ("naechstesKostuem" in b) return { kat: "aussehen", inhalt: <>wechsle zum nächsten Kostüm</> };
  if ("rufe" in b) return { kat: "eigene", inhalt: <>{b.rufe}</> };
  if ("fortlaufend" in b) return { kat: "steuerung", inhalt: <>wiederhole fortlaufend</> };
  if ("bis" in b) return { kat: "steuerung", inhalt: <>wiederhole bis <Bedingung b={b.bis} /></> };
  return { kat: "steuerung", inhalt: <>falls <Bedingung b={b.falls} /> , dann</> };
}

function Klammer({ kat, kopfInhalt, faecher, notiz, ende }: { kat: Kat; kopfInhalt: ReactNode; faecher: [ReactNode, Block[]][]; notiz?: string; ende?: boolean }) {
  const [f, r] = FARBE[kat];
  const rahmen: CSSProperties = { background: f, borderLeft: `1px solid ${r}`, borderRight: `1px solid ${r}` };
  return (
    <div className="relative w-fit">
      <div className="text-white font-bold" style={{ clipPath: KERBE }}>
        {faecher.map(([titel, liste], i) => (
          <div key={i}>
            <div className="flex items-start">
              <div className="flex items-center gap-1.5 flex-wrap px-2.5 py-2 min-h-[38px] min-w-[150px]" style={{
                ...rahmen, borderTop: i === 0 ? `1px solid ${r}` : undefined, borderRadius: i === 0 ? "4px 4px 0 0" : undefined,
              }}>
                {i === 0 ? kopfInhalt : titel}
              </div>
              {i === 0 && <Notiz text={notiz} />}
            </div>
            <div className="flex">
              <div style={{ ...rahmen, width: 14, borderRight: "none" }} />
              <div className="relative py-[1px] pr-2 min-h-[24px]" style={{ background: FLAECHE }}>
                <span aria-hidden style={{ ...NASE, top: 0, bottom: "auto", left: 10, background: f }} />
                <Stapel liste={liste} />
              </div>
            </div>
          </div>
        ))}
        <div className="h-[18px] w-[150px]" style={{ ...rahmen, borderBottom: `1px solid ${r}`, borderRadius: "0 0 4px 4px" }} />
      </div>
      {!ende && <span aria-hidden style={{ ...NASE, background: f }} />}
    </div>
  );
}

function Teil({ b }: { b: Block }) {
  const { kat, inhalt } = kopf(b);
  if ("fortlaufend" in b) return <Klammer kat={kat} kopfInhalt={inhalt} faecher={[[null, b.fortlaufend]]} notiz={b.notiz} ende />;
  if ("bis" in b) return <Klammer kat={kat} kopfInhalt={inhalt} faecher={[[null, b.tue]]} notiz={b.notiz} />;
  if ("falls" in b) return <Klammer kat={kat} kopfInhalt={inhalt} faecher={b.sonst ? [[null, b.dann], ["sonst", b.sonst]] : [[null, b.dann]]} notiz={b.notiz} />;
  return <Stueck kat={kat} notiz={b.notiz}>{inhalt}</Stueck>;
}

function Stapel({ liste }: { liste: Block[] }) {
  return <div className="flex flex-col">{liste.map((b, i) => <Teil key={i} b={b} />)}</div>;
}

function hutText(h: Hut): ReactNode {
  if (h === "flagge") return <>Wenn <span className="text-green-700 text-base leading-none">⚑</span> angeklickt wird</>;
  if (h === "klon") return <>Wenn ich als Klon entstehe</>;
  if ("definiere" in h) return (
    <>
      Definiere
      <span className="rounded px-2 py-1" style={{ background: FARBE.eigene[0], border: `1px solid ${FARBE.eigene[1]}`, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)" }}>{h.definiere}</span>
      {h.ohneBildschirm && (
        <span className="text-[10px] font-normal rounded-full px-1.5 bg-white/25" title="Beim Anlegen des Blocks »Ohne Bildschirmaktualisierung laufen lassen« ankreuzen">⚡ ohne Bildschirmaktualisierung</span>
      )}
    </>
  );
  return <>Wenn Taste <Menue kat="ereignis" text={TASTE_TEXT[h.taste]} /> gedrückt wird</>;
}

/** ein oder mehrere Skripte einer Figur auf heller Arbeitsfläche */
export function ScratchSkripte({ skripte }: { skripte: Skript[] }) {
  return (
    <div className="rounded-xl border border-line p-3 overflow-x-auto text-[12px] select-text" data-scratch
      style={{ background: FLAECHE, backgroundImage: "radial-gradient(#d9dce6 1px, transparent 1px)", backgroundSize: "16px 16px" }}>
      <div className="flex flex-col gap-5 w-fit">
        {skripte.map((s, i) => (
          <div key={i} className="flex flex-col">
            <Stueck kat={s.hut === "klon" ? "steuerung" : typeof s.hut === "object" && "definiere" in s.hut ? "eigene" : "ereignis"} hut notiz={s.notiz}>{hutText(s.hut)}</Stueck>
            <Stapel liste={s.bloecke} />
          </div>
        ))}
      </div>
    </div>
  );
}
