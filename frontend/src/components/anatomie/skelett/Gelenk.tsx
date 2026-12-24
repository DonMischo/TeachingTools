"use client";
/** Blatt »Ellenbogen und Knie«: Gelenke beugen, Gegenspieler vergleichen, ins Knie hineinsehen und Fragen. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Blatt, Chips, Schieber, Werte, zahl } from "@/components/anatomie/auge/bedienung";
import { useAngesehen, useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Fragen } from "@/components/anatomie/Fragen";
import { Buehne, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { TeilKarte } from "@/components/anatomie/TeilKarte";
import { useSimMelden } from "@/hooks/useSimStand";
import { mitKugel, zeichneArm, type Zieht } from "@/lib/anatomie/gelenk/arm";
import { FRAGEN } from "@/lib/anatomie/gelenk/fragen";
import { zeichneKnie } from "@/lib/anatomie/gelenk/knie";
import { ladeKnochen, type Knochenbilder } from "@/lib/anatomie/gelenk/knochen";
import { bizepsKraft, bizepsLaenge, rutsch, trizepsLaenge } from "@/lib/anatomie/gelenk/mechanik";
import { name, teil } from "@/lib/anatomie/teile";
import type { TeilImBild } from "@/lib/anatomie/typen";

const GELENKE = [["arm", "Ellenbogen"], ["knie", "Knie"]] as const;
type Gelenkwahl = (typeof GELENKE)[number][0];
const SICHTEN = [["aussen", "von außen"], ["schnitt", "im Schnitt"]] as const;
type Sicht = (typeof SICHTEN)[number][0];

const HOECHSTENS = { arm: 145, knie: 140 };
/** Sekunden, die eine Bewegung per Knopf dauert. */
const DAUER = 1.2;

const KNOEPFE: Record<Gelenkwahl, { text: string; nach: number; zieht: Zieht }[]> = {
  arm: [{ text: "Bizeps zieht", nach: 140, zieht: "beuger" }, { text: "Trizeps zieht", nach: 0, zieht: "strecker" }],
  knie: [
    { text: "Vorderer Oberschenkelmuskel zieht", nach: 0, zieht: "strecker" },
    { text: "Hintere Oberschenkelmuskeln ziehen", nach: 130, zieht: "beuger" },
  ],
};

const ARM_TEILE = ["musculus-biceps-brachii", "musculus-brachialis", "musculus-triceps-brachii", "humerus", "radius", "ulna", "scapula"];
const KNIE_TEILE = {
  aussen: ["femur", "patella", "tibia", "fibula", "musculus-rectus-femoris", "tendo-quadricipitis", "ligamentum-patellae", "musculus-biceps-femoris"],
  schnitt: ["femur", "patella", "tibia", "cartilago-articularis", "meniscus", "ligamentum-cruciatum-anterius", "ligamentum-cruciatum-posterius",
    "ligamentum-patellae", "tendo-quadricipitis", "musculus-semimembranosus", "corpus-adiposum-infrapatellare", "capsula-articularis"],
};

export default function Gelenk() {
  const { namen } = useEinstellungen();
  const angesehen = useAngesehen();
  const melden = useSimMelden();
  const [knochen, setKnochen] = useState<Knochenbilder | null>(null);
  const [gelenk, setGelenk] = useState<Gelenkwahl>("arm");
  const [sicht, setSicht] = useState<Sicht>("aussen");
  const [winkel, setWinkel] = useState({ arm: 30, knie: 0 });
  const [zieht, setZieht] = useState<Zieht>("beuger");
  const [lauf, setLauf] = useState<{ von: number; nach: number; zeit: number } | null>(null);
  const [kg, setKg] = useState(4);
  const [ohne, setOhne] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  useEffect(() => { ladeKnochen("gelenke").then(setKnochen); }, []);

  const grad = winkel[gelenk];
  const setGrad = (n: number) => setWinkel(w => ({ ...w, [gelenk]: n }));
  const ref = useTakt(sekunden => {
    if (!lauf) return;
    const zeit = lauf.zeit + sekunden, p = Math.min(1, zeit / DAUER);
    setGrad(Math.round(lauf.von + (lauf.nach - lauf.von) * p * p * (3 - 2 * p)));
    setLauf(p < 1 ? { ...lauf, zeit } : null);
  }, lauf !== null);

  const gemeldet = useRef(false);
  const bewegt = () => {
    if (gemeldet.current) return;
    gemeldet.current = true;
    melden.erkundet("Ellenbogen und Knie bewegt", "gelenk");
  };
  const schiebe = (n: number) => {
    if (n !== grad) setZieht(n > grad ? "beuger" : "strecker");
    setLauf(null);
    setGrad(n);
    bewegt();
  };
  const ziehe = (nach: number, wer: Zieht) => {
    setZieht(wer);
    if (wenigBewegung()) setGrad(nach);
    setLauf(wenigBewegung() ? null : { von: grad, nach, zeit: 0 });
    bewegt();
  };
  const waehle = (t: TeilImBild | null) => {
    setGewaehlt(t);
    if (t) angesehen(t.teil);
  };

  const schnitt = sicht === "schnitt", ohneBand = schnitt && ohne;
  const bild = useMemo(() => {
    if (!knochen) return null;
    return gelenk === "arm"
      ? mitKugel(zeichneArm(knochen, winkel.arm, zieht), kg, winkel.arm)
      : zeichneKnie(knochen, winkel.knie, { schnitt, ohneBand, zieht });
  }, [knochen, gelenk, winkel, zieht, kg, schnitt, ohneBand]);

  const kraft = bizepsKraft(kg, grad);
  const teile = gelenk === "arm" ? ARM_TEILE : KNIE_TEILE[sicht].filter(id => !ohneBand || id !== "ligamentum-cruciatum-anterius");
  const wirkt = gelenk === "arm"
    ? zieht === "beuger"
      ? "Bizeps und Armbeuger ziehen (heller). Sie beugen den Arm, der Trizeps ist ihr Gegenspieler."
      : `Der Trizeps zieht (heller). Er streckt den Arm, der Bizeps wird lang.${kg ? " Mit Kugel hilft die Schwerkraft beim Strecken, und der Bizeps bremst." : ""}`
    : zieht === "beuger"
      ? "Die hinteren Oberschenkelmuskeln ziehen (heller). Sie beugen das Knie."
      : "Der vordere Oberschenkelmuskel zieht (heller). Er streckt das Knie über die Kniescheibe.";

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={GELENKE} gewaehlt={gelenk} setze={g => { setGelenk(g); setLauf(null); setZieht(g === "arm" ? "beuger" : "strecker"); setGewaehlt(null); }} />
      {gelenk === "knie" && <Chips wahl={SICHTEN} gewaehlt={sicht} setze={s => { setSicht(s); setGewaehlt(null); }} />}
      <Blatt bild={bild
        ? <Buehne bild={bild} name={`${gelenk === "arm" ? "Rechter Arm" : "Rechtes Knie"} von der Seite, ${grad} Grad gebeugt`} onTipp={waehle} maxStufe={2} />
        : <p role="status" className="text-sm text-muted">lädt …</p>}>
        <Schieber name="Beugung" anzeige={`${grad}°`} wert={grad} setze={schiebe} min={0} max={HOECHSTENS[gelenk]} />
        <div className="flex flex-wrap gap-2">
          {KNOEPFE[gelenk].map(k => (
            <button key={k.text} type="button" className="btn-primary min-h-10" onClick={() => ziehe(k.nach, k.zieht)}>{k.text}</button>
          ))}
        </div>
        <p role="status" aria-live={lauf ? "off" : "polite"} className="text-sm font-bold">{wirkt}</p>
        {gelenk === "arm" ? (
          <>
            <Schieber name="Kugel in der Hand" anzeige={kg ? `${kg} kg` : "leere Hand"} wert={kg} setze={setKg} min={0} max={10} />
            <Werte werte={[
              ["Länge des Bizeps", `${zahl(100 * bizepsLaenge(grad) / bizepsLaenge(0), 0)} %`],
              ["Länge des Trizeps", `${zahl(100 * trizepsLaenge(grad) / trizepsLaenge(0), 0)} %`],
              ["Kraft des Bizeps zum Halten", `${zahl(kraft, 0)} N`],
              ["so viel wie", `${zahl(kraft / 9.81, 0)} kg`],
            ]} />
            <p className="text-xs text-muted">Längen im Vergleich zum gestreckten Arm.</p>
            <p className="text-sm">Muskeln können nur ziehen, nie schieben. Darum braucht jedes Gelenk Gegenspieler: Einer beugt, einer streckt.</p>
            <p className="text-sm">Der Bizeps setzt nah an der Achse an, die Kugel liegt weit weg. Deshalb ist seine Kraft groß und sein Weg kurz.</p>
            <p className="text-sm">Lässt du die Kugel langsam sinken, bremst dabei der Bizeps. Der Trizeps arbeitet, wenn du dich abstützt oder etwas wegdrückst.</p>
            <p className="text-xs text-muted">Vereinfacht: Gerechnet wird nur mit dem Bizeps. In Wirklichkeit teilen sich der Armbeuger und andere Muskeln die Arbeit.</p>
          </>
        ) : (
          <>
            {schnitt && (
              <button type="button" aria-pressed={ohne} onClick={() => { setOhne(!ohne); setGewaehlt(null); bewegt(); }}
                className={`chip min-h-10 ${ohne ? "chip-on" : ""}`}>Modellversuch: ohne vorderes Kreuzband</button>
            )}
            {ohneBand && (
              <>
                <p role="status" className="text-sm text-warn">Ohne vorderes Kreuzband rutscht das Schienbein nach vorn. Das Knie wird wackelig.</p>
                <Werte werte={[["Schienbein nach vorn gerutscht (Modell)", `${zahl(rutsch(grad), 0)} mm`]]} />
                {grad === 0 && <p className="text-sm">Beuge das Knie, dann siehst du den Unterschied.</p>}
              </>
            )}
            <p className="text-sm">Das Knie ist ein Drehscharniergelenk: Es beugt und streckt wie ein Scharnier. Gebeugt kann es sich auch ein wenig drehen.</p>
            <p className="text-sm">Die Kniescheibe hält die Sehne vom Gelenk weg. So zieht der Muskel mit einem längeren Hebel.</p>
            <p className="text-xs text-muted">
              Vereinfacht: Das Drehen siehst du nicht.{" "}
              {schnitt ? "Bänder, Menisken und Knorpel sind zusammen gezeigt, obwohl sie nicht in einer Ebene liegen."
                : "Von den Oberschenkelmuskeln ist vorn und hinten nur je einer gezeichnet."}
            </p>
          </>
        )}
        <div aria-label="Zu sehen" className="flex flex-wrap gap-2">
          {teile.map(id => (
            <button key={id} type="button" aria-pressed={gewaehlt?.teil === id} onClick={() => waehle({ teil: id })}
              className={`chip min-h-10 ${gewaehlt?.teil === id ? "chip-on" : ""}`}>{name(teil(id), namen)}</button>
          ))}
        </div>
      </Blatt>

      {gewaehlt && <TeilKarte gewaehlt={gewaehlt} />}

      <Fragen id="gelenk" thema="zu Ellenbogen und Knie" fragen={FRAGEN} />
    </div>
  );
}
