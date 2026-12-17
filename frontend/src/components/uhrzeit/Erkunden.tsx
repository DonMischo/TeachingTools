"use client";
/** Blatt »Uhr«: eine Zeit stellen und sehen, wie analog, digital, gesprochen und Tageszeit zusammenpassen. */
import { useState } from "react";
import Uhr from "./Uhr";
import Tagesband from "./Tagesband";
import { Digital, Stepper, TagesteilKarte, VorlesenKnopf, Wahl } from "./teile";
import { ZEIGER_MINUTE, ZEIGER_STUNDE } from "./Uhr";
import type { Einst } from "@/lib/uhrzeit/stand";
import { minuteVon, norm, sprechen, stundeVon, zeitAus } from "@/lib/uhrzeit/zeit";
import { useSimMelden } from "@/hooks/useSimStand";

const SCHNELL = [["Ganz", 0], ["Viertel nach", 15], ["Halb", 30], ["Viertel vor", 45]] as const;

export default function Erkunden({ einst, setzeEinst }: { einst: Einst; setzeEinst: (e: Partial<Einst>) => void }) {
  const [m, setM] = useState(8 * 60 + 30);
  const [raster, setRaster] = useState<1 | 5>(5);
  const melden = useSimMelden();
  const t = norm(m);
  const satz = sprechen(t, einst.weise);

  const jetzt = () => { const d = new Date(); setM(d.getHours() * 60 + d.getMinutes()); };
  const nachStunden = (d: number) => setM(zeitAus(stundeVon(t) + d, minuteVon(t)));
  const nachMinuten = (d: number) => setM(norm(t + d));
  const schnell = (min: number) => { setM(zeitAus(stundeVon(t), min)); melden.erkundet(`Uhr gestellt: ${sprechen(zeitAus(stundeVon(t), min), einst.weise)}`, "uhr"); };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_1fr] items-start">
      <section className="card p-4 flex flex-col items-center gap-3">
        <Uhr minuten={t} onAendern={setM} onLoslassen={() => melden.erkundet(`Uhr gestellt: ${sprechen(t, einst.weise)}`, "uhr")} raster={raster} hilfen={einst.hilfen} weise={einst.weise} />
        <p className="text-xs text-muted text-center max-w-xs">
          Zieh an den Zeigern. <b style={{ color: ZEIGER_STUNDE }}>Rot, kurz, dick</b> = Stunde.{" "}
          <b style={{ color: ZEIGER_MINUTE }}>Blau, lang</b> = Minuten.
        </p>
        <Wahl titel="Einrasten" wert={String(raster) as "1" | "5"} setze={v => setRaster(Number(v) as 1 | 5)}
          optionen={[{ id: "5", label: "5 Minuten" }, { id: "1", label: "jede Minute" }]} />
      </section>

      <div className="flex flex-col gap-4 min-w-0">
        <section className="card p-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Digital minuten={t} anzeige={einst.anzeige} />
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-xs text-muted">So sagt man es</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black">{satz}</span>
              <VorlesenKnopf text={satz} />
            </div>
            {einst.weise !== "digital" && <span className="text-xs text-muted">oder: {sprechen(t, "digital")}</span>}
          </div>
        </section>

        <TagesteilKarte minuten={t} />

        <section className="card p-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-6 items-center">
            <Stepper titel="Stunde" wert={String(stundeVon(t)).padStart(2, "0")} farbe={ZEIGER_STUNDE}
              hoch={() => nachStunden(1)} runter={() => nachStunden(-1)} />
            <Stepper titel="Minute" wert={String(minuteVon(t)).padStart(2, "0")} farbe={ZEIGER_MINUTE}
              hoch={() => nachMinuten(raster)} runter={() => nachMinuten(-raster)} />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                {SCHNELL.map(([name, min]) => (
                  <button key={name} type="button" className="chip" onClick={() => schnell(min)}>{name}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className="chip" onClick={() => { setM(t >= 720 ? t - 720 : t + 720); melden.erkundet(`Vormittag und Nachmittag gewechselt`, "ampm"); }}>
                  {t >= 720 ? "☀️ auf AM (Vormittag)" : "🌙 auf PM (Nachmittag)"}
                </button>
                <button type="button" className="chip" onClick={jetzt}>🕒 Jetzt</button>
              </div>
            </div>
          </div>
        </section>

        <section className="card p-4 flex flex-col gap-2">
          <h2 className="font-bold">Der ganze Tag</h2>
          <Tagesband minuten={t} onWaehlen={setM} anzeige={einst.anzeige} />
          <p className="text-xs text-muted">
            Tippe auf den Streifen: Die Uhr springt dorthin. In einer halben Stunde ist es {sprechen(t + 30, einst.weise)}, in einer Stunde {sprechen(t + 60, einst.weise)}.
          </p>
        </section>
      </div>
    </div>
  );
}
