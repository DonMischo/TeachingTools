"use client";
/**
 * Ein bedienbares Blatt: Formelzeile, Gitter mit Pfeilen, Tastenfeld und Statuszeile.
 * Tastatur, Antippen, Ziehen und die Chips laufen hier zusammen.
 */
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react";
import { adresse, leseBezug, type Adresse } from "@/lib/tabelle/adresse";
import { formelText, neueEingabe, schliesseKlammern, setzeMarke, setzeTeil, taste, uebernimm, zeigeAuf, type Eingabe } from "@/lib/tabelle/eingabe";
import { istFormel, lese, verschiebe, type Teil } from "@/lib/tabelle/formel";
import { fuelle, fuellZiele } from "@/lib/tabelle/fuellen";
import { graph, kreise } from "@/lib/tabelle/graph";
import { NUMMER, spaltenBreiten } from "@/lib/tabelle/masse";
import { leseInhalt, type Blatt, type Format } from "@/lib/tabelle/rechnen";
import Formelzeile, { type Arbeit } from "./Formelzeile";
import Gitter, { type Marke } from "./Gitter";
import Pfeile, { type Quelle } from "./Pfeile";
import Tastenfeld from "./Tastenfeld";
import type { useBlatt } from "./useBlatt";

const RECHNUNG = "Eine Rechnung beginnt mit =.";
const PFEILTASTEN: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

export type RechenblattGriff = {
  waehle: (a: Adresse) => void;
  /** Offene Eingabe übernehmen; liefert das Blatt danach oder null, wenn die Eingabe noch nicht fertig ist. */
  uebernimm: () => Blatt | null;
};

/** Was gerade mit gedrücktem Zeiger passiert. */
type Zug =
  | { art: "zeige"; basis: Eingabe; start: Adresse; ende: Adresse }
  | { art: "tipp"; a: Adresse; x: number; y: number }
  | { art: "fuell"; bis: Adresse | null; bewegt: boolean };

export default function Rechenblatt({ b, blatt, spalten, zeilen, format, gesperrt, markiert, startwahl = "A1", ref, onFormel, onZahl, onGefuellt, onKreis }: {
  b: ReturnType<typeof useBlatt>; blatt: Blatt; spalten: number; zeilen: number;
  format: Readonly<Record<Adresse, Format>>; gesperrt: ReadonlySet<Adresse>;
  markiert?: ReadonlyMap<Adresse, Marke>; startwahl?: Adresse; ref?: Ref<RechenblattGriff>;
  onFormel?: (a: Adresse, inhalt: string) => void; onZahl?: (a: Adresse) => void;
  onGefuellt?: (quelle: Adresse, letzte: Adresse) => void; onKreis?: (zellen: Adresse[]) => void;
}) {
  const [wahl, setWahl] = useState<Adresse>(startwahl);
  const [arbeit, setArbeit] = useState<Arbeit | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [fuellModus, setFuellModus] = useState(false);
  const [ziel, setZiel] = useState<Adresse | null>(null);
  const zug = useRef<Zug | null>(null);
  const behaelter = useRef<HTMLDivElement>(null);
  const rollen = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(480);

  useEffect(() => {
    const el = rollen.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const beobachter = new ResizeObserver(([e]) => setBreite(e.contentRect.width || 480));
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);

  const breiten = spaltenBreiten(breite - NUMMER - 16, spalten);
  const netz = useMemo(() => graph(blatt), [blatt]);
  const imKreis = useMemo(() => kreise(netz), [netz]);
  const inhalt = blatt[wahl] ?? "";
  const zu = gesperrt.has(wahl);
  const ziele = ziel ? fuellZiele(wahl, ziel).filter(a => !gesperrt.has(a)) : [];
  const abstand = (a: Adresse) => {
    const x = leseBezug(a)!, q = leseBezug(wahl)!;
    return Math.abs(x.spalte - q.spalte) + Math.abs(x.zeile - q.zeile);
  };
  const fernste = (liste: Adresse[]) => liste.reduce((x, y) => (abstand(y) > abstand(x) ? y : x));

  const zelle = (a: Adresse) => behaelter.current?.querySelector<HTMLElement>(`[data-adresse="${a}"]`);
  const fokus = (a: Adresse = wahl) => zelle(a)?.focus();

  /** Jede Änderung am Blatt geht hier durch: Welle starten, neue Kreise melden. */
  const setze = (neu: Blatt, geaendert: Adresse[]) => {
    b.aendere(neu, geaendert);
    const bisher = new Set(imKreis.map(g => g.join()));
    for (const g of kreise(graph(neu))) if (!bisher.has(g.join())) onKreis?.(g);
  };

  const mitInhalt = (a: Adresse, neu: string): Blatt => {
    const kopie: Record<Adresse, string> = { ...blatt };
    if (neu) kopie[a] = neu;
    else delete kopie[a];
    return kopie;
  };

  const meldung = (e: Eingabe, text: string) => setArbeit(a => a && { ...a, eingabe: { ...e, meldung: text } });

  /** Den Editor übernehmen; liefert das Blatt danach oder null, wenn er offen bleiben muss. */
  const uebernehmen = (): Blatt | null => {
    if (!arbeit) return blatt;
    let e = arbeit.eingabe;
    let neu = e.puffer;
    if (arbeit.formel) {
      if (e.puffer) {
        e = uebernimm(e);
        if (e.meldung) { setArbeit({ ...arbeit, eingabe: e }); return null; }
      }
      e = schliesseKlammern(e);
      const gelesen = lese(e.teile);
      if (!gelesen.ok) { meldung(e, gelesen.grund); return null; }
      neu = formelText(e);
    } else if (neu && typeof leseInhalt(neu) !== "number") {
      meldung(e, `»${neu}« ist noch keine fertige Zahl.`);
      return null;
    }
    setArbeit(null);
    if (neu === inhalt) return blatt;
    const danach = mitInhalt(wahl, neu);
    setze(danach, [wahl]);
    if (arbeit.formel) onFormel?.(wahl, neu);
    else if (neu) onZahl?.(wahl);
    return danach;
  };

  const waehle = (a: Adresse) => {
    // Eine angefangene Zahl zählt, wenn sie fertig ist; alles andere wird verworfen
    if (arbeit && !arbeit.formel && typeof leseInhalt(arbeit.eingabe.puffer) === "number") uebernehmen();
    else setArbeit(null);
    setWahl(a);
    setHinweis(gesperrt.has(a) ? "🔒 Das ist eine Beschriftung." : null);
    setFuellModus(false);
    setZiel(null);
  };
  useImperativeHandle(ref, () => ({
    waehle: (a: Adresse) => { waehle(a); fokus(a); },
    uebernimm: () => { const danach = uebernehmen(); if (!danach) fokus(); return danach; },
  }));

  const fuellen = (liste: Adresse[]) => {
    setFuellModus(false);
    setZiel(null);
    if (!inhalt || zu || !liste.length) return;
    const letzte = fernste(liste);
    setze(fuelle(blatt, wahl, liste, gesperrt), liste);
    setWahl(letzte);
    setHinweis(null);
    onGefuellt?.(wahl, letzte);
  };

  const beginne = (formel: boolean, start: string) => {
    if (zu) { setHinweis("🔒 Das ist eine Beschriftung."); return; }
    setHinweis(null);
    setFuellModus(false);
    setZiel(null);
    setArbeit({ formel, eingabe: formel ? neueEingabe(start) : { ...neueEingabe(), puffer: start } });
  };

  const bearbeiten = () => {
    if (inhalt && !istFormel(inhalt)) beginne(false, inhalt);
    else beginne(true, inhalt);
  };

  const leeren = () => {
    if (zu) { setHinweis("🔒 Das ist eine Beschriftung."); return; }
    if (inhalt) setze(mitInhalt(wahl, ""), [wahl]);
  };

  /** Eine Zahl tippen (nur Ziffern, ein Komma, Minus vorn). */
  const zahlTaste = (e: Eingabe, key: string): Eingabe | null => {
    const t = e.puffer;
    const mit = (puffer: string): Eingabe => ({ ...e, puffer, meldung: null });
    if (/^[0-9]$/.test(key)) return mit(t + key);
    if (key === "," || key === ".") return mit(t.includes(",") ? t : /\d$/.test(t) ? `${t},` : `${t}0,`);
    if (key === "-" && t === "") return mit("-");
    if (key === "±") return mit(t.startsWith("-") ? t.slice(1) : `-${t}`);
    if (key === "Backspace") return mit(t.slice(0, -1));
    if (/^[-+*/=()]$/.test(key)) return { ...e, meldung: RECHNUNG };
    if (PFEILTASTEN[key] || key === "Delete" || key === "Home" || key === "End" || key.length === 1) return e;
    return null;
  };

  /** Ein Tastendruck, von der Tastatur oder vom Tastenfeld; false = geht uns nichts an. */
  const druecke = (key: string, umschalt = false): boolean => {
    if (arbeit) {
      if (key === "Enter") uebernehmen();
      else if (key === "Escape") setArbeit(null);
      else {
        const e = arbeit.eingabe;
        const neu = !arbeit.formel ? zahlTaste(e, key) : taste(e, key);
        if (!neu) return false;
        setArbeit({ ...arbeit, eingabe: neu });
      }
      return true;
    }
    const pfeil = PFEILTASTEN[key];
    const hier = leseBezug(umschalt && ziel ? ziel : wahl)!;
    const grenze = (x: number, n: number) => Math.min(n - 1, Math.max(0, x));
    if (pfeil) {
      const a = adresse(grenze(hier.spalte + pfeil[0], spalten), grenze(hier.zeile + pfeil[1], zeilen));
      if (umschalt) { if (inhalt && !zu) setZiel(a); }
      else { waehle(a); fokus(a); }
    } else if (key === "Home" || key === "End") {
      const a = adresse(key === "Home" ? 0 : spalten - 1, hier.zeile);
      waehle(a);
      fokus(a);
    } else if (/^[0-9]$/.test(key) || key === "-") beginne(false, key);
    else if (key === ",") beginne(false, "0,");
    else if (key === "±") beginne(false, "-");
    else if (key === "=") beginne(true, "");
    else if (key === "Enter" && ziel) fuellen(ziele);
    else if (key === "Enter" || key === "F2") bearbeiten();
    else if (key === "Delete" || key === "Backspace") leeren();
    else if (key === "Escape") { setFuellModus(false); setZiel(null); }
    else return false;
    return true;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Enter und Leertaste auf einem Knopf drücken den Knopf
    if ((e.key === "Enter" || e.key === " ") && (e.target as Element).closest("button")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      const k = e.key.toLowerCase();
      if (e.altKey || arbeit || (k !== "z" && k !== "d")) return;
      e.preventDefault();
      if (k === "z") b.zurueck();
      else fuellen(ziele);
      return;
    }
    if (druecke(e.key, e.shiftKey)) e.preventDefault();
  };

  const zelleVon = (el: Element | null | undefined) => {
    const z = el?.closest<HTMLElement>("[data-adresse]");
    return z && behaelter.current?.contains(z) ? z.dataset.adresse! : null;
  };

  const runter = (e: PointerEvent) => {
    const a = zelleVon(e.target as Element);
    if (!a || e.button > 0) return;
    if (!arbeit?.formel) {
      // Erst beim Loslassen wählen: Wischen zum Scrollen soll nichts tun
      zug.current = { art: "tipp", a, x: e.clientX, y: e.clientY };
      return;
    }
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    zug.current = { art: "zeige", basis: arbeit.eingabe, start: a, ende: a };
    setArbeit({ ...arbeit, eingabe: zeigeAuf(arbeit.eingabe, a) });
    fokus();
  };

  const bewegt = (e: PointerEvent) => {
    const z = zug.current;
    if (!z || z.art === "tipp") return;
    const a = zelleVon(document.elementFromPoint?.(e.clientX, e.clientY));
    if (!a) return;
    if (z.art === "fuell") {
      if (a !== wahl) z.bewegt = true;
      z.bis = a === wahl ? null : a;
      setZiel(z.bis);
    } else if (a !== z.ende) {
      z.ende = a;
      setArbeit(x => x && { ...x, eingabe: zeigeAuf(z.basis, z.start, a) });
    }
  };

  const hoch = (e: PointerEvent) => {
    const z = zug.current;
    zug.current = null;
    if (z?.art === "tipp") {
      if (Math.hypot(e.clientX - z.x, e.clientY - z.y) > 8) return;
      if (fuellModus) fuellen(fuellZiele(wahl, z.a).filter(a => !gesperrt.has(a)));
      else { waehle(z.a); fokus(z.a); }
      return;
    }
    if (z?.art !== "fuell") return;
    if (!z.bewegt) { setFuellModus(m => !m); setZiel(null); }
    else if (z.bis) fuellen(fuellZiele(wahl, z.bis).filter(a => !gesperrt.has(a)));
    else setZiel(null);
  };

  const griff = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    zug.current = { art: "fuell", bis: null, bewegt: false };
    fokus();
  };

  // Pfeile: für die gewählte Zelle, beim Bearbeiten für die Formel im Editor, beim Füllen für die Kopie
  const nummern = new Map<Adresse, number>();
  let jetzt = new Set<Adresse>();
  if (b.lauf && b.lauf.welle.stufen.length > 1) {
    b.lauf.welle.stufen.slice(0, b.lauf.stufe + 1).forEach((s, i) => s.forEach(a => nummern.set(a, i)));
    if (!b.lauf.fertig) jetzt = new Set(b.lauf.welle.stufen[b.lauf.stufe]);
  }

  // Während der Welle zeigen die Pfeile in die Zellen, die gerade rechnen
  const rechnet: Quelle[] = arbeit || ziele.length ? []
    : [...jetzt].filter(a => istFormel(blatt[a] ?? "")).map(a => ({ ziel: a, formel: blatt[a] }));
  const formel = arbeit ? (arbeit.formel ? formelText(arbeit.eingabe) : "") : inhalt;
  const quellen: Quelle[] = rechnet.length ? rechnet : [{ ziel: wahl, formel, blass: ziele.length > 0 }];
  if (ziele.length) {
    const letzte = fernste(ziele);
    const q = leseBezug(wahl)!, z = leseBezug(letzte)!;
    quellen.push({ ziel: letzte, formel: verschiebe(inhalt, z.spalte - q.spalte, z.zeile - q.zeile) });
  }

  let welle: string | null = null;
  if (b.lauf && !imKreis.length) {
    const { stufen } = b.lauf.welle;
    if (stufen.length > 1) {
      welle = "🌊 " + stufen.map(s => (s.length > 4 ? `${s.slice(0, 3).join(", ")} und ${s.length - 3} weitere` : s.join(", "))).join(" → ");
    } else if (stufen.length === 1 && stufen[0].every(a => !istFormel(blatt[a] ?? "") && typeof leseInhalt(blatt[a] ?? "") === "number")) {
      welle = `Aus ${stufen[0].join(", ")} liest keine Formel. Die Änderung bleibt hier stehen.`;
    }
  }
  const warnung = arbeit ? arbeit.eingabe.meldung : hinweis;

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-2">
        <div ref={behaelter} className="flex flex-col gap-2" onKeyDown={onKeyDown}>
          <Formelzeile adresse={wahl} inhalt={inhalt} arbeit={arbeit} gesperrt={zu}
            onMarke={i => setArbeit(a => a && { ...a, eingabe: setzeMarke(a.eingabe, i) })}
            onAendern={() => { bearbeiten(); fokus(); }}
            onLeeren={() => { leeren(); fokus(); }}
            onZurueck={b.kannZurueck ? () => { b.zurueck(); fokus(); } : null}
            onNochmal={b.kannNochmal ? () => { b.nochmal(); fokus(); } : null}
            onOk={() => { uebernehmen(); fokus(); }}
            onVerwerfen={() => { setArbeit(null); fokus(); }} />
          <div ref={rollen} className="overflow-x-auto" style={{ touchAction: arbeit?.formel ? "none" : "manipulation" }}
            onPointerDown={runter} onPointerMove={bewegt} onPointerUp={hoch}
            onPointerCancel={() => { zug.current = null; setZiel(null); }}
            onDoubleClick={e => { if (!arbeit && zelleVon(e.target as Element) === wahl) bearbeiten(); }}>
            <Gitter blatt={blatt} werte={b.werte} breiten={breiten} zeilen={zeilen} format={format} wahl={wahl}
              gesperrt={gesperrt} markiert={markiert} nummern={nummern} jetzt={jetzt}
              kreisZellen={new Set(imKreis.flat())} ziele={new Set(ziele)}
              kaestchen={inhalt && !arbeit && !zu ? griff : null}
              entwurf={arbeit && (arbeit.formel ? (formelText(arbeit.eingabe) || "=") + arbeit.eingabe.puffer : arbeit.eingabe.puffer)}>
              <Pfeile breiten={breiten} zeilen={zeilen} quellen={quellen} kreise={imKreis} graph={netz} />
            </Gitter>
          </div>
        </div>
        <div role="status" aria-live="polite" className="min-h-6 text-sm">
          {warnung ? <span className="font-bold text-warn">{warnung}</span>
            : fuellModus ? "Tippe auf die letzte Zelle, bis zu der kopiert werden soll."
            : welle}
        </div>
        {imKreis.length > 0 && (
          <p role="alert" className="text-sm font-bold text-bad">
            🔁 {[...imKreis[0], imKreis[0][0]].join(" → ")}: Jede wartet auf die andere. So kann niemand rechnen.
          </p>
        )}
      </div>
      {(arbeit || !zu) && (
        <Tastenfeld arbeit={arbeit} onTaste={k => { druecke(k); }}
          onFunktion={(teil: Teil) => setArbeit(a => a && {
            ...a, eingabe: setzeTeil(a.eingabe.puffer ? uebernimm(a.eingabe) : a.eingabe, teil),
          })} />
      )}
    </div>
  );
}
