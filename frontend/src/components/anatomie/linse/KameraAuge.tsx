"use client";
/** Blatt »Kamera und Auge«: dieselbe Welt, zwei Geräte. Die Kamera verschiebt die Linse, das Auge verformt sie. */
import { useMemo, useState } from "react";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Blatt, Chips, Schieber, dpt, zahl } from "@/components/anatomie/auge/bedienung";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { AKK_MAX } from "@/lib/anatomie/auge/optik";
import { zeichneFoto, zeichneGeraet } from "@/lib/anatomie/linse/geraete";
import { AUGEN, GLAESER, HUB_MAX, abweichung, weichRadius, type Einstellung, type Ziel } from "@/lib/anatomie/linse/geraeteOptik";

type Geraet = Einstellung["geraet"];
const ZIEL_NAME: Record<Ziel, string> = { blume: "Blume", baum: "Baum" };

/** Warum das Ziel noch nicht scharf ist und was hilft. */
function grund(e: Einstellung, ziel: Ziel): string | null {
  const d = abweichung(e, ziel);
  if (!d) return null;
  const anfang = `Das Bild ${ziel === "blume" ? "der Blume" : "des Baums"} entsteht ${d > 0 ? "hinter" : "vor"}`;
  if (e.geraet === "kamera") return `${anfang} dem Sensor: Die Linse muss weiter ${d > 0 ? "nach vorn" : "zurück"}.`;
  if (d > 0) return `${anfang} der Netzhaut: ${e.akk >= AKK_MAX ? "Runder geht die Linse nicht. Probiere eine Sammellinse." : "Die Linse muss runder werden."}`;
  return `${anfang} der Netzhaut: ${e.akk <= 0 ? "Flacher geht die Linse nicht. Probiere eine Zerstreuungslinse." : "Die Linse muss flacher werden."}`;
}

export default function KameraAuge() {
  const melden = useSimMelden();
  const [geraet, setGeraet] = useState<Geraet>("kamera");
  const [hub, setHub] = useState(0);
  const [akk, setAkk] = useState(0);
  const [auge, setAuge] = useState<keyof typeof AUGEN>("normal");
  const [glas, setGlas] = useState<keyof typeof GLAESER>("keine");
  const [gedreht, setGedreht] = useState(false);
  const [fertig, setFertig] = useState<Record<Geraet, number>>({ kamera: 0, auge: 0 });   // gelöste Schritte
  const [hinweis, setHinweis] = useState<string | null>(null);

  const e = useMemo<Einstellung>(() => geraet === "kamera" ? { geraet, hub } : { geraet, akk, laenge: AUGEN[auge], brille: GLAESER[glas] },
    [geraet, hub, akk, auge, glas]);
  const rBlume = weichRadius(e, "blume"), rBaum = weichRadius(e, "baum");
  const buehne = useMemo(() => zeichneGeraet(e), [e]);
  const foto = useMemo(() => zeichneFoto({ blume: rBlume, baum: rBaum, gedreht }), [rBlume, rBaum, gedreht]);

  const schritt = fertig[geraet];
  const ziel: Ziel = schritt === 0 ? "blume" : "baum";
  const flaeche = geraet === "kamera" ? "dem Sensor" : "der Netzhaut";
  const schaerfe = (z: Ziel) => (abweichung(e, z) ? "unscharf" : "scharf");

  const pruefe = () => {
    const warum = grund(e, ziel);
    setHinweis(warum);
    if (!warum) setFertig({ ...fertig, [geraet]: schritt + 1 });
    if (warum || schritt === 1)
      melden.geloest("kamera-auge", !warum, `${geraet === "kamera" ? "Kamera" : "Auge"}: ${ZIEL_NAME[ziel]} ${warum ? "noch unscharf" : "und Blume scharf gestellt"}`);
  };
  const neu = () => { setFertig({ ...fertig, [geraet]: 0 }); setHinweis(null); };

  return (
    <Blatt bild={<>
      <Leinwand bild={buehne} name={geraet === "kamera" ? "Blume, Baum und Kamera im Schnitt" : "Blume, Baum und Auge im Schnitt"} className="w-full" />
      <p className="text-xs text-muted">Links vorn die Blume (25 cm), dahinter der Baum (sehr weit weg). Die Zeichnung ist nicht maßstäblich.</p>
    </>}>
      <figure className="space-y-1">
        <Leinwand bild={foto} name={gedreht ? `Das Bild auf ${flaeche}` : "Das Bild, das entsteht"} className="w-full max-w-md mx-auto" />
        <figcaption className="text-sm text-center">Blume: <strong>{schaerfe("blume")}</strong> · Baum: <strong>{schaerfe("baum")}</strong></figcaption>
      </figure>
      <Chips wahl={[["aufrecht", "so siehst du es"], ["gedreht", `so liegt es auf ${flaeche}`]] as const}
        gewaehlt={gedreht ? "gedreht" : "aufrecht"} setze={w => setGedreht(w === "gedreht")} />
      <Chips wahl={[["kamera", "📷 Kamera"], ["auge", "👁️ Auge"]] as const} gewaehlt={geraet}
        setze={g => { setGeraet(g); setHinweis(null); }} />
      {geraet === "kamera" ? (
        <>
          <Schieber name="Linse nach vorn" anzeige={`${zahl(hub)} mm`} wert={hub} setze={n => { setHub(n); setHinweis(null); }} min={0} max={HUB_MAX} step={0.5} />
          <p className="text-xs text-muted">Die Linse behält ihre Form und wird verschoben.</p>
        </>
      ) : (
        <>
          <Schieber name="Wölbung der Linse" anzeige={dpt(akk)} wert={akk} setze={n => { setAkk(n); setHinweis(null); }} min={0} max={AKK_MAX} step={0.25} />
          <p className="text-xs text-muted">Die Linse bleibt an ihrem Platz und ändert ihre Form.</p>
        </>
      )}

      <div className="border-t border-line pt-3 space-y-2">
        <h3 className="font-bold">Aufgabe: Erst die Blume, dann der Baum</h3>
        {schritt < 2 ? (
          <>
            <p className="text-sm">{schritt === 0 ? "1. Stelle die Blume scharf." : "✓ Blume scharf. 2. Stelle jetzt den Baum scharf."}</p>
            <button type="button" className="btn-primary min-h-10" onClick={pruefe}>Prüfen</button>
          </>
        ) : (
          <>
            <p className="text-sm font-bold text-ok">✓ Beides geschafft! Die Kamera verschiebt ihre Linse, das Auge macht seine Linse runder oder flacher.</p>
            <button type="button" className="btn-secondary min-h-10" onClick={neu}>Noch einmal</button>
          </>
        )}
        <Tipp text={hinweis} titel="✋ Noch nicht"><p className="text-sm font-bold text-warn">✋ {hinweis}</p></Tipp>
      </div>

      {geraet === "auge" && (
        <div className="border-t border-line pt-3 space-y-2">
          <h3 className="font-bold">Fehlsichtig?</h3>
          <Chips wahl={[["normal", "normal"], ["kurz", "kurzsichtig"], ["weit", "weitsichtig"]] as const} gewaehlt={auge}
            setze={a => { setAuge(a); setGlas("keine"); neu(); }} />
          <Chips wahl={[["keine", "keine Brille"], ["zerstreuung", "Zerstreuungslinse"], ["sammel", "Sammellinse"]] as const} gewaehlt={glas}
            setze={g => { setGlas(g); setHinweis(null); }} />
          {auge !== "normal" && (
            <p className="text-sm text-muted">{auge === "kurz" ? "Der Augapfel ist zu lang: Weit Entferntes bleibt auch mit flacher Linse unscharf." : "Der Augapfel ist zu kurz: Die Linse muss sich schon für die Ferne anstrengen."}</p>
          )}
          <p className="text-xs text-muted">Vereinfacht: Hornhaut und Linse sind hier zusammen eine einzige dünne Linse.</p>
        </div>
      )}
    </Blatt>
  );
}
