"use client";
/**
 * Pixel-Studio: Bibliothek (eigene Projekte, Vorlagen der Lehrkräfte, Neu, Import) und Editor.
 * Ohne `zugang` speichert es am Konto, mit Code und Gast-Token in der Sitzung.
 * Lernende schlagen eigene Bilder für die Bibliothek vor (nur in einer Sitzung), die Lehrkraft
 * der Sitzung entscheidet (Vorschlaege.tsx).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, type MausZugang, type PixelProjektKurz, type PixelVorschlagKurz } from "@/lib/api";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { LehrkraftVorschlaege, VorschlagStand } from "./Vorschlaege";
import { Challenges } from "./Challenges";
import { useAuth } from "@/contexts/AuthContext";
import { ausDaten, MAX_SEITE, neuesProjekt, PALETTEN, zuDaten, type PixelDaten } from "@/lib/pixel/dokument";
import { gifLesen, gifZuProjekt } from "@/lib/pixel/gifLesen";
import { BEISPIELE } from "@/lib/pixel/beispiele";
import { ERSTES_BILD_GROESSE, KREATUR_GRUPPEN, KREATUREN, kreaturBild, ladeKreaturProjekt } from "@/lib/pixel/kreaturen";
import { SELTENHEIT_NAME, SELTENHEIT_ZEICHEN } from "@/lib/bausteine/seltenheit";
import { vorschauPng } from "./leinwand";
import Editor from "./Editor";
import ImportDialog from "./ImportDialog";
import { FormatWahl } from "./FormatWahl";
import { useDialog } from "./Dialog";
import { SimKopf } from "@/components/SimKopf";
import { mitLog, useSimStand } from "@/hooks/useSimStand";
import { leererPixelStand } from "@/lib/pixel/sitzung";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";


export default function PixelStudio({ action, zugang }: { action?: ReactNode; zugang?: MausZugang }) {
  const { auth } = useAuth();
  const lehrkraft = auth?.user_type === "teacher";
  const [offen, setOffen] = useState<{ id: number; name: string; daten: PixelDaten; geteilt: boolean; fremd: boolean } | null>(null);

  // Sitzungsstand: welches Projekt, wie groß, wann zuletzt geändert — nie die Bilddaten.
  const { aendern } = useSimStand("pixel", leererPixelStand,
    offen ? `${offen.fremd ? "Ansehen" : "Zeichnen"}: ${offen.name} (${offen.daten.breite}×${offen.daten.hoehe})` : "Bibliothek", zugang);
  const oeffne = (o: NonNullable<typeof offen>, wie: "angelegt" | "geöffnet" = "geöffnet") => {
    setOffen(o);
    aendern(s => mitLog({ ...s, angelegt: s.angelegt + (wie === "angelegt" ? 1 : 0) },
      `${o.fremd ? "Angesehen" : wie === "angelegt" ? "Neues Projekt" : "Geöffnet"}: »${o.name}« (${o.daten.breite}×${o.daten.hoehe})`));
  };
  useLexiOrt(!offen ? "bibliothek" : offen.fremd ? "ansehen" : "editor"); // Lexis Rundgänge (src/module/pixel/lexi.json); ein Beispiel ist nur zum Ansehen

  if (offen) return (
    <Editor key={offen.id} id={offen.id} name={offen.name} daten={offen.daten} geteilt={offen.geteilt} nurLesen={offen.fremd}
      lehrkraft={lehrkraft} zugang={zugang} zurueck={() => setOffen(null)}
      kopieren={async (name, daten) => {
        const neu = await api.pixel.anlegen({ name, daten }, zugang);
        oeffne({ id: neu.id, name: neu.name, daten: neu.daten as PixelDaten, geteilt: false, fremd: false }, "angelegt");
      }}
      gespeichert={(name, breite, hoehe, bilder) => aendern(s => ({ ...s, projekt: { name, breite, hoehe, bilder, zuletzt: new Date().toISOString() } }))}
      melde={text => aendern(s => mitLog({ ...s, exporte: s.exporte + 1 }, text))} />
  );
  return <Bibliothek action={action} zugang={zugang} oeffne={oeffne} lehrkraft={lehrkraft} />;
}

function Bibliothek({ action, zugang, oeffne, lehrkraft }: {
  action?: ReactNode; zugang?: MausZugang; lehrkraft: boolean;
  oeffne: (o: { id: number; name: string; daten: PixelDaten; geteilt: boolean; fremd: boolean }, wie?: "angelegt" | "geöffnet") => void;
}) {
  const [eigene, setEigene] = useState<PixelProjektKurz[] | null>(null);
  // Vorschlagen geht nur in einer Sitzung: über den Code oder die Sitzung der eigenen Klasse
  const simZugang = useSimZugang();
  const sitzung = zugang ?? simZugang;
  const [vorschlaege, setVorschlaege] = useState<Record<number, PixelVorschlagKurz>>({});
  const [vorlagen, setVorlagen] = useState<PixelProjektKurz[]>([]);
  const [fehler, setFehler] = useState("");
  const [neu, setNeu] = useState({ name: "Mein Sprite", breite: 16, hoehe: 16, palette: PALETTEN[0].id });
  const [importDatei, setImportDatei] = useState<File | null>(null);
  const datei = useRef<HTMLInputElement>(null);
  const dlg = useDialog();
  // Vorschaubilder der Beispiele brauchen ein Canvas: erst im Browser bauen
  const [beispielBilder, setBeispielBilder] = useState<Record<string, string>>({});
  const [reiter, setReiter] = useState<"beispiele" | "kreaturen">("beispiele");
  useEffect(() => { setBeispielBilder(Object.fromEntries(BEISPIELE.map(b => [b.id, vorschauPng(b.bauen())]))); }, []);

  const laden = useCallback(() => {
    api.pixel.liste(zugang).then(setEigene).catch(e => { setEigene([]); setFehler(meldung(e)); });
    api.pixel.vorlagen(zugang).then(setVorlagen).catch(() => setVorlagen([]));
    // neuester Vorschlag je Projekt (die Liste kommt neueste zuerst)
    if (sitzung && !lehrkraft) api.pixel.meineVorschlaege(sitzung).then(l => {
      const je: Record<number, PixelVorschlagKurz> = {};
      for (const v of l) if (v.projekt_id != null && !je[v.projekt_id]) je[v.projekt_id] = v;
      setVorschlaege(je);
    }).catch(() => setVorschlaege({}));
  }, [zugang, sitzung, lehrkraft]);
  useEffect(laden, [laden]);

  async function anlegen(daten: PixelDaten, name: string) {
    setFehler("");
    try {
      const r = await api.pixel.anlegen({ name, daten, vorschau: vorschauPng(ausDaten(daten)) }, zugang);
      oeffne({ id: r.id, name: r.name, daten: r.daten as PixelDaten, geteilt: false, fremd: false }, "angelegt");
    } catch (e) { setFehler(meldung(e)); }
  }

  async function oeffnen(k: PixelProjektKurz, fremd: boolean) {
    try {
      const r = await api.pixel.laden(k.id, zugang);
      oeffne({ id: r.id, name: r.name, daten: r.daten as PixelDaten, geteilt: r.geteilt, fremd });
    } catch (e) { setFehler(meldung(e)); }
  }

  async function vorschlagen(k: PixelProjektKurz) {
    if (!sitzung) return;
    if (!(await dlg.bestaetigen(`»${k.name}« für die Bibliothek vorschlagen?`, "Deine Lehrkraft sieht es sich an. Nimmt sie es an, sehen es alle — mit deinem Namen.", { ok: "Vorschlagen" }))) return;
    setFehler("");
    try { await api.pixel.vorschlagen(k.id, sitzung); laden(); } catch (e) { setFehler(meldung(e)); }
  }

  async function importieren(f: File) {
    try {
      const name = f.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Import";
      // animiertes GIF: alle Bilder samt Dauer
      if (f.type === "image/gif" || /\.gif$/i.test(f.name)) {
        const g = gifLesen(new Uint8Array(await f.arrayBuffer()));
        if (g.bilder.length > 1) return await anlegen(zuDaten(gifZuProjekt(g)), name);
      }
      // sonst: Dialog mit Raster, Größe, Hintergrund und Farben
      setImportDatei(f);
    } catch (e) { setFehler(meldung(e)); }
  }

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-[var(--seite-breite)] mx-auto w-full">
      <SimKopf titel="👾 Pixel-Studio" action={action}>Sprites, Figuren und Kacheln Pixel für Pixel zeichnen und animieren. Alles wird an deinem Konto gespeichert.</SimKopf>
      {fehler && <p className="text-bad text-sm">{fehler}</p>}

      <section className="card p-4 flex flex-col gap-3">
        <h2 className="font-bold">✨ Neues Projekt</h2>
        <div className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col gap-1 text-sm">Name
            <input className="input" value={neu.name} maxLength={80} onChange={e => setNeu({ ...neu, name: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 text-sm">Palette
            <select className="input" value={neu.palette} onChange={e => setNeu({ ...neu, palette: e.target.value })}>
              {PALETTEN.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <button className="btn-primary" onClick={() => anlegen(zuDaten(neuesProjekt(neu.breite, neu.hoehe, PALETTEN.find(p => p.id === neu.palette)!.farben)), neu.name.trim() || "Ohne Namen")}>Anlegen</button>
        </div>
        <FormatWahl w={neu.breite} h={neu.hoehe} max={MAX_SEITE} setze={(breite, hoehe) => setNeu({ ...neu, breite, hoehe })} />
        <div className="flex flex-wrap gap-3 items-center text-sm border-t border-line pt-3">
          <button className="btn-secondary" onClick={() => datei.current?.click()}>🖼️ Bild importieren …</button>
          <span className="text-muted">Das Bild wird in Originalgröße gelesen. Im Dialog stellst du Raster (große quadratische Bilder: 4×4-Sprite-Sheet mit Tags je Zeile), Bildgröße, Hintergrund und Farbanzahl ein. Animierte GIFs werden direkt mit allen Bildern übernommen.</span>
          <input ref={datei} type="file" accept="image/png,image/gif,image/jpeg,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; if (f) importieren(f); e.target.value = ""; }} />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2 items-center" role="tablist">
          <button role="tab" aria-selected={reiter === "beispiele"} className={reiter === "beispiele" ? "chip chip-on" : "chip"} onClick={() => setReiter("beispiele")}>🌟 Beispiele</button>
          <button role="tab" aria-selected={reiter === "kreaturen"} className={reiter === "kreaturen" ? "chip chip-on" : "chip"} onClick={() => setReiter("kreaturen")}>🐉 Kreaturen ({KREATUREN.length})</button>
        </div>
        {reiter === "beispiele" ? <>
          <p className="text-muted text-sm">Zum Ansehen und Abspielen; »Als Kopie bearbeiten« legt eins in deine Projekte, dann kannst du alles darin ändern.</p>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
            {BEISPIELE.map((b, k) => (
              <button key={b.id} className="card p-2 flex gap-3 items-center text-left hover:border-line-active"
                onClick={() => oeffne({ id: -1 - k, name: b.name, daten: zuDaten(b.bauen()), geteilt: false, fremd: true })}>
                <span className="w-20 h-20 shrink-0 rounded-lg flex items-center justify-center" style={SCHACH}>
                  {beispielBilder[b.id] && <img src={beispielBilder[b.id]} alt="" style={{ imageRendering: "pixelated", width: "88%", height: "88%", objectFit: "contain" }} />}
                </span>
                <span className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-semibold text-sm">{b.name}</span>
                  <span className="text-xs text-muted">{b.text}</span>
                </span>
              </button>
            ))}
          </div>
        </> : <Kreaturen oeffnen={async (k, i) => {
          try { oeffne({ id: -1000 - i, name: k.name, daten: zuDaten(await ladeKreaturProjekt(k)), geteilt: false, fremd: true }); }
          catch (e) { setFehler(meldung(e)); }
        }} />}
      </section>

      {lehrkraft && <LehrkraftVorschlaege geaendert={laden}
        ansehen={(name, daten, id) => oeffne({ id: -100000 - id, name, daten, geteilt: false, fremd: true })} />}

      <Challenges sitzung={sitzung} lehrkraft={lehrkraft} eigene={eigene} anlegen={anlegen} />

      <section className="flex flex-col gap-2">
        <h2 className="font-bold">📁 Meine Projekte</h2>
        {!lehrkraft && (sitzung
          ? <p className="text-muted text-sm">📤 schlägt ein Bild für die Bibliothek vor. Deine Lehrkraft prüft es — erst dann sehen es alle, mit deinem Namen.</p>
          : <p className="text-muted text-sm">Eigene Bilder für die Bibliothek vorschlagen geht in einer Sitzung deiner Lehrkraft (Code oder QR).</p>)}
        {eigene === null ? <p className="text-muted text-sm">Lade …</p>
          : eigene.length === 0 ? <p className="text-muted text-sm">Noch keine Projekte. Leg oben eins an!</p>
          : <Raster liste={eigene} oeffnen={k => oeffnen(k, false)} loeschen={async k => {
              if (!(await dlg.bestaetigen(`»${k.name}« löschen?`, "Das Projekt ist danach weg.", { ok: "Löschen", gefahr: true }))) return;
              await api.pixel.loeschen(k.id, zugang).catch(e => setFehler(meldung(e)));
              laden();
            }}
              vorschlagen={sitzung && !lehrkraft ? k => (vorschlaege[k.id]?.status === "offen" ? undefined : () => vorschlagen(k)) : undefined}
              unten={k => <VorschlagStand stand={vorschlaege[k.id]} />} />}
      </section>

      {vorlagen.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-bold">📚 Vorlagen und Bibliothek</h2>
          <p className="text-muted text-sm">Öffnen zum Ansehen, »Als Kopie bearbeiten« legt sie in deine Projekte.</p>
          <Raster liste={vorlagen} oeffnen={k => oeffnen(k, true)} />
        </section>
      )}
      {dlg.element}
      {importDatei && <ImportDialog datei={importDatei} schliessen={() => setImportDatei(null)}
        fertig={(q, name) => { setImportDatei(null); anlegen(zuDaten(q), name); }} />}
    </div>
  );
}

function Raster({ liste, oeffnen, loeschen, vorschlagen, unten }: {
  liste: PixelProjektKurz[]; oeffnen: (k: PixelProjektKurz) => void; loeschen?: (k: PixelProjektKurz) => void;
  /** je Projekt: was 📤 tut (undefined = gerade nicht möglich, z. B. wartet schon) */
  vorschlagen?: (k: PixelProjektKurz) => (() => void) | undefined;
  unten?: (k: PixelProjektKurz) => ReactNode;
}) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
      {liste.map(k => (
        <div key={k.id} className="card p-2 flex flex-col gap-1 hover:border-line-active">
          <button onClick={() => oeffnen(k)} className="aspect-square rounded-lg flex items-center justify-center overflow-hidden" style={SCHACH}>
            {k.vorschau
              ? <img src={k.vorschau} alt="" className="max-w-full max-h-full" style={{ imageRendering: "pixelated", width: "88%", height: "88%", objectFit: "contain" }} />
              : <span className="text-3xl">👾</span>}
          </button>
          <div className="flex items-center gap-1">
            <button onClick={() => oeffnen(k)} className="flex-1 min-w-0 text-left">
              <div className="font-semibold text-sm truncate">{k.geteilt ? "📚 " : ""}{k.name}</div>
              <div className="text-xs text-muted">{k.breite}×{k.hoehe}{k.bilder > 1 ? ` · ${k.bilder} Bilder` : ""}{k.autor ? ` · von ${k.autor}` : k.besitzer ? ` · ${k.besitzer}` : ""}</div>
            </button>
            {vorschlagen && (() => {
              const los = vorschlagen(k);
              return <button title={los ? "Für die Bibliothek vorschlagen" : "Wartet schon auf die Lehrkraft"} aria-label={`»${k.name}« für die Bibliothek vorschlagen`}
                className="text-muted hover:text-fg px-1 disabled:opacity-40" disabled={!los} onClick={los}>📤</button>;
            })()}
            {loeschen && <button title="Löschen" className="text-muted hover:text-bad px-1" onClick={() => loeschen(k)}>🗑</button>}
          </div>
          {unten?.(k)}
        </div>
      ))}
    </div>
  );
}

/** Fabelwesen-Bögen (je 16 Bilder, vier Tags), nach Lebensraum gefiltert */
function Kreaturen({ oeffnen }: { oeffnen: (k: (typeof KREATUREN)[number], i: number) => void }) {
  const [gruppe, setGruppe] = useState<string>("alle");
  const liste = KREATUREN.map((k, i) => ({ k, i })).filter(({ k }) => gruppe === "alle" || (gruppe === "andere" ? !k.gruppe : k.gruppe === gruppe));
  return <>
    <p className="text-muted text-sm">Animierte Fabelwesen, je 16 Bilder mit den Tags »ruhig«, »bewegen«, »aktion« und »ausruhen«. Sie laufen auch in der Ruhe-Safari. »Als Kopie bearbeiten« legt eins in deine Projekte.</p>
    <div className="flex flex-wrap gap-1">
      {[["alle", "Alle"], ...Object.entries(KREATUR_GRUPPEN), ["andere", "Weitere"]].map(([id, name]) => (
        <button key={id} className={gruppe === id ? "chip chip-on" : "chip"} onClick={() => setGruppe(id)}>{name}</button>
      ))}
    </div>
    <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))" }}>
      {liste.map(({ k, i }) => (
        <button key={k.id} className="card p-2 flex flex-col gap-1 items-center text-center hover:border-line-active" title={k.info} onClick={() => oeffnen(k, i)}>
          <span className="w-20 h-20 rounded-lg" style={SCHACH}>
            {/* erstes Bild des Bogens (oben links) */}
            <span className="block w-full h-full" role="img" aria-label={k.name}
              style={{ backgroundImage: `url(${kreaturBild(k.id)})`, backgroundSize: ERSTES_BILD_GROESSE, imageRendering: "pixelated" }} />
          </span>
          <span className="font-semibold text-xs">{k.name}</span>
          <span className="text-[11px] text-muted">{SELTENHEIT_ZEICHEN[k.seltenheit]} {SELTENHEIT_NAME[k.seltenheit]}</span>
        </button>
      ))}
    </div>
  </>;
}

/** Schachbrett für durchsichtige Pixel */
export const SCHACH = { background: "repeating-conic-gradient(#c8c8c8 0% 25%, #f0f0f0 0% 50%) 50% / 16px 16px" };

export function meldung(e: unknown) {
  const t = e instanceof Error ? e.message : String(e);
  try { const d = JSON.parse(t).detail; if (typeof d === "string") return d; } catch { /* kein JSON */ }
  return t || "Fehler";
}
