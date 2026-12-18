"use client";
/**
 * Kopfleiste des Bestiariums: Reiter mit Symbol und Tastenkürzel, ein Einstellungsmenü (Figur, Darstellung, Schwierigkeit)
 * und der Wittern-Hinweis des Begleiters, der in der Welt über der Karte liegt.
 * Esc führt immer zurück in die Welt; jeder andere Reiter ist nur ein Fenster darüber (Bestiarium.tsx, Tastenbehandlung).
 */
import { useEffect, useRef, type ReactNode } from "react";
import { BuchIcon } from "./BuchIcon";

type Svg = { groesse?: number };
const Zeichen = ({ groesse = 20, children }: Svg & { children: ReactNode }) => (
  <svg width={groesse} height={groesse} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">{children}</svg>
);

export const WeltIcon = (p: Svg) => <Zeichen {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18" /></Zeichen>;
export const KarteIcon = (p: Svg) => <Zeichen {...p}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" /></Zeichen>;
export const TauschIcon = (p: Svg) => <Zeichen {...p}><path d="M4 8h14m0 0-3.5-3.5M18 8l-3.5 3.5M20 16H6m0 0 3.5-3.5M6 16l3.5 3.5" /></Zeichen>;
export const TauschenIcon = (p: Svg) => <Zeichen {...p}><rect x="2.5" y="5" width="8" height="11" rx="1.5" /><rect x="13.5" y="8" width="8" height="11" rx="1.5" /><path d="M8 20.5h-2m0 0 1.3-1.3M6 20.5l1.3 1.3M16 3.5h2m0 0-1.3-1.3M18 3.5l-1.3 1.3" /></Zeichen>;
export const DuelleIcon = (p: Svg) => <Zeichen {...p}><path d="M4 4l9.5 9.5M10.5 16.5l6-6M13.5 13.5 19 19M20 4l-9.5 9.5M13.5 16.5l-6-6M10.5 13.5 5 19" /></Zeichen>;
export const TascheIcon = (p: Svg) => <Zeichen {...p}><path d="M9 7V6a3 3 0 0 1 6 0v1" /><rect x="5.5" y="7" width="13" height="14" rx="4" /><path d="M9 14h6v4H9zM5.5 12h13" /></Zeichen>;
export const PokalIcon = (p: Svg) => <Zeichen {...p}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4.2M16 6h3a3 3 0 0 1-3 4.2M12 13v4M9 20h6M10 17h4" /></Zeichen>;
export const ReglerIcon = (p: Svg) => <Zeichen {...p}><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.2" /><circle cx="8" cy="17" r="2.2" /></Zeichen>;
export const FackelIcon = (p: Svg) => <Zeichen {...p}><path d="M12 2.8c2.6 2.5 3.6 4.6 3.6 6.6a3.6 3.6 0 0 1-7.2 0c0-1 .4-1.9 1.3-2.8.2 1 .8 1.6 1.4 1.8C10.9 6.8 11 4.9 12 2.8z" /><path d="M10 14h4l-.8 7h-2.4z" /></Zeichen>;

type Eintrag = { id: string; icon: ReactNode; de: string; en: string; taste: string };
const EINTRAEGE: Eintrag[] = [
  { id: "welt", icon: <WeltIcon />, de: "Welt", en: "World", taste: "Esc" },
  { id: "karte", icon: <KarteIcon />, de: "Karte", en: "Map", taste: "M" },
  { id: "buch", icon: <BuchIcon ganz groesse={20} />, de: "Sammlung & Deck", en: "Cards & deck", taste: "C" },
  { id: "tausch", icon: <TauschIcon />, de: "Tauschbörse", en: "Exchange", taste: "T" },
  { id: "tauschen", icon: <TauschenIcon />, de: "Tauschen", en: "Trade live", taste: "G" },
  { id: "duelle", icon: <DuelleIcon />, de: "Duelle", en: "Duels", taste: "K" },
  { id: "tasche", icon: <TascheIcon />, de: "Tasche", en: "Bag", taste: "I" },
];

const Taste = ({ t }: { t: string }) => <kbd className="hidden rounded border border-current/30 px-1 text-[10px] font-medium leading-4 opacity-70 md:inline">{t}</kbd>;

/** Reiter: Symbol, Name und Tastenkürzel; aktiv ist der Reiter (oder das Fenster), den `an` meldet */
export function Reiter({ de, an, onWahl }: { de: boolean; an(id: string): boolean; onWahl(id: string): void }) {
  return (
    <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="tablist" aria-label={de ? "Bereiche" : "Sections"}>
      {EINTRAEGE.map(e => {
        const name = de ? e.de : e.en;
        return (
          <button key={e.id} type="button" role="tab" aria-selected={an(e.id)} onClick={() => onWahl(e.id)} aria-keyshortcuts={e.taste} title={`${name} (${e.taste})`}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm ${an(e.id) ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
            {e.icon}<span className="hidden lg:inline">{name}</span><Taste t={e.taste} />
          </button>
        );
      })}
    </div>
  );
}

/** Rundes Symbolknöpfchen der Leiste (Erfolge, Fackel, Menü, Lager) */
export function SymbolKnopf({ children, titel, an, onClick, taste, ton, disabled }: { children: ReactNode; titel: string; an?: boolean; onClick(): void; taste?: string; ton?: "accent"; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={titel} title={taste ? `${titel} (${taste})` : titel} aria-pressed={an} aria-keyshortcuts={taste} disabled={disabled}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-lg disabled:opacity-40 ${an ? (ton === "accent" ? "border-accent bg-accent/10 text-accent" : "border-accent bg-accent text-accent-fg") : "border-line bg-surface text-muted hover:bg-surface-hover hover:text-fg"}`}>
      {children}
    </button>
  );
}

function Segmente<T extends string>({ wert, optionen, onWahl, titel }: { wert: T; optionen: [T, ReactNode, string?][]; onWahl(w: T): void; titel: string }) {
  return (
    <div className="inline-flex rounded-lg border border-line p-0.5 text-sm" role="radiogroup" aria-label={titel}>
      {optionen.map(([w, l, hilfe]) => (
        <button key={w} type="button" role="radio" aria-checked={wert === w} title={hilfe} onClick={() => onWahl(w)}
          className={`rounded-md px-2 py-0.5 ${wert === w ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>{l}</button>
      ))}
    </div>
  );
}

const Zeile = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-3 px-1 py-1"><span className="text-sm">{label}</span>{children}</div>
);
const Abschnitt = ({ titel, children }: { titel: string; children: ReactNode }) => (
  <div className="border-b border-line py-1.5 last:border-b-0">
    <div className="px-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">{titel}</div>
    {children}
  </div>
);

export interface OptionenProps {
  de: boolean; offen: boolean; setOffen(o: boolean): void;
  /** Auswahl der Spielfigur (eigene Knöpfe mit Auswahlfenster) — nur in der Welt */
  figur: ReactNode;
  weltAn: boolean; drei: boolean;
  stil: "3d" | "iso" | "kachel"; setStil(s: "3d" | "iso" | "kachel"): void;
  pixelLook: "neu" | "klassisch"; setPixelLook(p: "neu" | "klassisch"): void;
  kamera: "hinter" | "schraeg"; setKamera(k: "hinter" | "schraeg"): void;
  detail: 0 | 1; setDetail(d: 0 | 1): void;
  schwer: boolean; setSchwer(s: boolean): void;
}

/** Zahnrad-Menü: Figur, Darstellung und Schwierigkeit. Schließt bei Esc und beim Klick daneben (O öffnet es) */
export function Optionen(p: OptionenProps) {
  const { de, offen, setOffen } = p;
  const rahmen = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!offen) return;
    const klick = (e: MouseEvent) => { if (!rahmen.current?.contains(e.target as Node)) setOffen(false); };
    document.addEventListener("mousedown", klick);
    return () => document.removeEventListener("mousedown", klick);
  }, [offen, setOffen]);
  return (
    <div className="relative" ref={rahmen}>
      <SymbolKnopf titel={de ? "Einstellungen: Figur, Darstellung, Schwierigkeit" : "Settings: character, display, difficulty"} taste="O" an={offen} onClick={() => setOffen(!offen)}><ReglerIcon /></SymbolKnopf>
      {offen && (
        <div role="dialog" aria-label={de ? "Einstellungen" : "Settings"} className="card absolute right-0 top-full z-40 mt-1 w-[min(92vw,22rem)] p-2 shadow-xl">
          {p.weltAn && (
            <Abschnitt titel={de ? "Figur" : "Character"}><div className="px-1 py-1">{p.figur}</div></Abschnitt>
          )}
          {p.weltAn && (
            <Abschnitt titel={de ? "Darstellung" : "Display"}>
              <Zeile label={de ? "Ansicht" : "View"}>
                <Segmente titel={de ? "Ansicht" : "View"} wert={p.stil} onWahl={p.setStil}
                  optionen={[["3d", "3D", de ? "3D-Bühne im Bilderbuch-Stil" : "3D stage in storybook style"], ["iso", "Iso", de ? "Isometrisch im Pixelstil: dieselbe 3D-Welt schräg von oben (Mausrad zoomt)" : "Isometric pixel style: the same 3D world from above at an angle (wheel zooms)"], ["kachel", de ? "Kacheln" : "Tiles", de ? "Ruhige Kachelkarte: weniger Bewegung, alles auf einen Blick" : "Calm tile map: less motion, everything at a glance"]]} />
              </Zeile>
              <Zeile label={de ? "Pixelbilder" : "Pixel art"}>
                <Segmente titel={de ? "Pixelbilder" : "Pixel art"} wert={p.pixelLook} onWahl={p.setPixelLook}
                  optionen={[["neu", de ? "neu" : "new", de ? "Chibi-Figuren und eigene Bauten in den neuen Gebieten" : "Chibi figures and their own buildings in the new regions"], ["klassisch", de ? "klassisch" : "classic", de ? "Wie vorher" : "As before"]]} />
              </Zeile>
              {p.stil === "3d" && (
                <Zeile label={de ? "Kamera (V)" : "Camera (V)"}>
                  <Segmente titel={de ? "Kamera" : "Camera"} wert={p.kamera} onWahl={p.setKamera}
                    optionen={[["hinter", de ? "hinter dir" : "behind you", de ? "Wie im TaskCrawler: W/S laufen, A/D drehen, rechte Maustaste ziehen, Mausrad zoomt" : "Like in TaskCrawler: W/S walk, A/D turn, right-drag, wheel zooms"], ["schraeg", de ? "von oben" : "overhead"]]} />
                </Zeile>
              )}
              <Zeile label={de ? "Details" : "Detail"}>
                <Segmente titel={de ? "Details" : "Detail"} wert={String(p.detail) as "0" | "1"} onWahl={w => p.setDetail(w === "1" ? 1 : 0)}
                  optionen={[["1", de ? "✨ fein" : "✨ fine", de ? "Mit Schatten und Fackelschein" : "With shadows and torch glow"], ["0", de ? "🍃 sparsam" : "🍃 light", de ? "Für Schulrechner, Tablets und ältere Geräte (3D: keine Schatten; Kacheln: schlichtere Nacht, ruhige Fackel)" : "For school PCs, tablets and older devices (3D: no shadows; tiles: simpler night, steady torch)"]]} />
              </Zeile>
            </Abschnitt>
          )}
          <Abschnitt titel={de ? "Schwierigkeit" : "Difficulty"}>
            <Zeile label={de ? "Schwerer Modus" : "Hard mode"}>
              <button type="button" role="switch" aria-checked={p.schwer} onClick={() => p.setSchwer(!p.schwer)}
                title={de ? "Gegner spielen mit +0,25 Sternen je Karte und studieren mehr Karten; Dreisterne-Karten, die du gespielt hast, sind im nächsten Duell erschöpft. Dafür gibt es 50 % mehr Taler für gewonnene Duelle. Jederzeit ein- und ausschaltbar." : "Opponents play with +0.25 stars per card and study more cards; three-star cards you played are exhausted in the next duel. In return, won duels pay 50 % more thalers. Can be switched on and off at any time."}
                className={`relative h-6 w-11 rounded-full border transition-colors ${p.schwer ? "border-bad bg-bad" : "border-line bg-surface-hover"}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${p.schwer ? "left-6" : "left-0.5"}`} />
              </button>
            </Zeile>
          </Abschnitt>
        </div>
      )}
    </div>
  );
}

/**
 * Wittern des Begleiters als Hinweis über der Karte: Sein Bild in einer Plakette, ein goldenes »!« und ein Dreieck, das auf dem Ring
 * in die Richtung des Wesens zeigt (richtung in Achteln, 0 = oben, im Uhrzeigersinn). Ganz nah: größer und pulsierend.
 */
export function WitterHud({ bild, richtung, nah, de, name }: { bild: ReactNode; richtung: number; nah: boolean; de: boolean; name: string }) {
  const grad = richtung * 45;
  return (
    <div className="pointer-events-none absolute left-4 top-4 z-20 h-[72px] w-[72px]" role="status"
      aria-label={`${name}: ${de ? "wittert etwas" : "senses something"}${nah ? (de ? ", ganz nah" : ", very close") : ""}`}>
      <div className="absolute inset-0 transition-transform duration-300 ease-out" style={{ transform: `rotate(${grad}deg)` }} aria-hidden>
        <span className="absolute left-1/2 top-0 -translate-x-1/2" style={{ width: nah ? 20 : 16, height: nah ? 15 : 12, background: "linear-gradient(#fcd34d, #f59e0b)", clipPath: "polygon(50% 0, 100% 100%, 0 100%)", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.45))" }} />
      </div>
      <div className="absolute inset-[11px] flex items-end justify-center overflow-hidden rounded-full border-2 border-amber-400/90 bg-surface/85 shadow-lg backdrop-blur-sm">{bild}</div>
      <span aria-hidden className={`absolute -right-1 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gradient-to-b from-amber-300 to-amber-500 text-sm font-black leading-none text-white shadow-md ${nah ? "motion-safe:animate-pulse scale-110" : ""}`}
        style={{ textShadow: "0 1px 1px rgba(0,0,0,.4)" }}>!</span>
    </div>
  );
}
