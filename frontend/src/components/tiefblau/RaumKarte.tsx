/** Ein Raum von innen: wer da ist, Geräte mit ihrer Bilanz, Bauen. */
import { useState } from "react";
import { befinden, fluesse, leuteIn, rechenwegGeraet, rechenwegRaum, sensorIn, stillstand, type Fluss } from "@/lib/tiefblau/anzeige";
import { rechnerAn } from "@/lib/tiefblau/automatik";
import { etappen, etappeVon, forschungOffen, geraeteIn, regelbarIn, versucheIn } from "@/lib/tiefblau/etappen";
import { GERAETE } from "@/lib/tiefblau/geraete";
import { REPARATUR } from "@/lib/tiefblau/lauf";
import type { Geraet, GeraetArt, Zustand } from "@/lib/tiefblau/typen";
import { stundenVon } from "@/lib/tiefblau/werkstatt";
import { bild } from "./bilder";
import { ReglerFeld } from "./ReglerFeld";
import type { SpielBefehl } from "./useSpiel";
import { Stueckliste } from "./Werkstatt";

export type Ansicht = "bild" | "werte" | "rechenweg";

const Liste = ({ titel, fluss }: { titel: string; fluss: Fluss[] }) => (
  <div className="flex flex-col gap-0.5">
    <p className="text-xs font-bold text-muted">{titel}</p>
    {fluss.map(f => (
      <p key={f.name} className="flex justify-between gap-3 text-sm"><span>{f.art === "energie" ? "⚡" : "🫧"} {f.name}</span><span className="tabular-nums whitespace-nowrap">{f.wert}</span></p>
    ))}
  </div>
);

const Rechenweg = ({ zeilen }: { zeilen: string[] }) => (zeilen.length ? (
  <div className="rounded-lg bg-page p-2 text-xs flex flex-col gap-1"><p className="font-bold text-muted">Rechenweg</p>{zeilen.map(s => <p key={s} className="tabular-nums">{s}</p>)}</div>
) : null);

/** Was in der laufenden Etappe oder früher dran ist; der Rest ist schon für die nächste. */
const etappenGeraete = (z: Zustand) => { const e = etappeVon(z); return geraeteIn(z).slice(0, e ? geraeteIn(z).length - (etappen()[z.bau!.etappe + 1]?.neu.length ?? 0) : undefined); };

type Tun = (b: SpielBefehl) => string | null;

function GeraetKarte({ z, g, ansicht, versuche, tu, onVersuch, onFehler }: { onFehler: (f: string | null) => void; z: Zustand; g: Geraet; ansicht: Ansicht; versuche: readonly string[]; tu: Tun; onVersuch: (id: string) => void }) {
  const typ = GERAETE[g.art], steht = stillstand(z, g), f = fluesse(z, g), geregelt = rechnerAn(z) && !!z.bau?.regeln.some(r => r.geraet === g.id);
  return (
    <li className="rounded-xl border border-line p-3 flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <img src={bild(`geraet-${g.art}`)} alt="" className="size-10 object-contain" />
        <span className="flex flex-col"><span className="font-bold leading-tight">{typ.name}</span><span className={`text-xs ${g.defekt || g.klappert ? "text-bad font-bold" : "text-muted"}`}>{steht ?? "läuft"}{g.klappert && !g.defekt && " und klappert"}</span></span>
        <span className="ml-auto flex gap-2">
          {g.defekt ? <button type="button" className="chip" onClick={() => tu({ art: "reparieren", id: g.id })} disabled={z.bau ? !z.bau.teile.platine : z.material < REPARATUR}>🔧 Reparieren ({z.bau ? "1 Platine" : `🔩 ${REPARATUR}`})</button>
            : typ.passiv ? null : geregelt ? <span className="chip" title="Der Steuerrechner schaltet dieses Gerät.">🖥️ Regel</span>
            : <button type="button" className="chip" onClick={() => onFehler(tu({ art: "schalten", id: g.id, an: !g.an }))} aria-label={`${typ.name} ${g.an ? "ausschalten" : "einschalten"}`}>{g.an ? "Aus" : "An"}</button>}
          {g.klappert && !g.defekt && <button type="button" className="chip" onClick={() => onFehler(tu({ art: "reparieren", id: g.id }))} disabled={!z.bau?.teile.platine} aria-label={`${typ.name} warten`}>🔧 Warten (1 Platine)</button>}
          <button type="button" className="chip" onClick={() => onFehler(tu({ art: "abbauen", id: g.id }))} aria-label={`${typ.name} abbauen`}>Abbauen</button>
        </span>
      </div>
      {regelbarIn(z) && typ.regler && (
        <ReglerFeld g={g} startsMax={z.startsMax} gesperrt={versucheIn(z).includes("schwelle") && !versuche.includes("schwelle")}
          onVersuch={() => onVersuch("schwelle")} onRegeln={(ein, aus) => tu({ art: "regeln", id: g.id, ein, aus })} />
      )}
      {typ.gleichung && <p className="text-sm font-semibold">{typ.gleichung}</p>}
      {ansicht !== "bild" && g.laeuft && g.art !== "sensor" && !typ.passiv && <><Liste titel="hinein" fluss={f.hinein} /><Liste titel="heraus" fluss={f.heraus} /></>}
      {ansicht === "rechenweg" && <Rechenweg zeilen={rechenwegGeraet(z, g)} />}
    </li>
  );
}

export function RaumKarte({ z, raum, ansicht, versuche, tu, onVersuch }: {
  z: Zustand; raum: string; ansicht: Ansicht; versuche: readonly string[]; tu: Tun; onVersuch: (id: string) => void;
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const r = z.raeume.find(x => x.id === raum)!;
  const geraete = z.geraete.filter(g => g.raum === raum), leute = leuteIn(z, raum);
  const plaene = (z.bau?.projekte ?? []).flatMap(p => (p.art === "geraet" && p.raum === raum ? [p] : []));
  const zahl = (a: GeraetArt) => geraete.filter(g => g.art === a).length + plaene.filter(p => p.geraet === a).length;
  const dran = z.bau ? geraeteIn(z).filter(a => !etappenGeraete(z).includes(a)) : [];
  return (
    <section className="card p-4 flex flex-col gap-4" aria-label={r.name}>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-black">{r.name} <span className="text-sm font-normal text-muted">{r.volumen} m³</span></h2>
        <p className="text-sm text-muted">{leute.length ? `Hier: ${leute.map(p => p.name).join(", ")} (${befinden(r).text})` : "Gerade ist niemand hier."}</p>
        {!sensorIn(z, raum) && <p className="text-sm text-muted">Ohne Luftsensor siehst du nur, wie es der Crew geht.</p>}
      </div>
      {sensorIn(z, raum) && ansicht === "rechenweg" && <Rechenweg zeilen={rechenwegRaum(z, r)} />}

      {geraete.length > 0 && (
        <ul className="flex flex-col gap-2 list-none p-0 m-0">
          {geraete.map(g => <GeraetKarte key={g.id} z={z} g={g} onFehler={setFehler} ansicht={ansicht} versuche={versuche} tu={tu} onVersuch={onVersuch} />)}
        </ul>
      )}

      {plaene.length > 0 && (
        <div className="flex flex-col gap-1.5 text-sm">
          <h3 className="font-bold">In Arbeit</h3>
          {plaene.map(p => <p key={p.id} className="flex justify-between gap-3"><span>🏗️ {GERAETE[p.geraet].name}</span><span className="text-muted">{p.getan > 0 ? `Zusammenbau ${Math.floor(Math.min(1, p.getan / stundenVon(p)) * 100)} %` : "wartet auf Teile"}</span></p>)}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="font-bold flex justify-between"><span>Hier bauen</span>{!z.bau && <span className="text-sm text-muted">🔩 {z.material} Bauteile</span>}</h3>
        {fehler && <p role="alert" className="text-sm font-bold text-bad">{fehler}</p>}
        {geraeteIn(z).filter(a => zahl(a) < GERAETE[a].jeRaum).map(a => {
          const typ = GERAETE[a], zu = !!typ.versuch && versucheIn(z).includes(typ.versuch) && !versuche.includes(typ.versuch);
          return (
            <button key={a} type="button" disabled={!zu && !z.bau && z.material < typ.material}
              onClick={() => (zu ? onVersuch(typ.versuch!) : setFehler(tu({ art: "bauen", geraet: a, raum })))}
              className="text-left rounded-xl border border-line bg-surface hover:bg-surface-hover px-3 py-2 disabled:opacity-50 flex items-center gap-3">
              <img src={bild(`geraet-${a}`)} alt="" className={`size-11 object-contain shrink-0 ${zu ? "grayscale opacity-60" : ""}`} />
              <span className="flex-1 min-w-0">
                <span className="flex justify-between gap-2 font-bold text-sm"><span>{zu && "🔒 "}{typ.name}{dran.includes(a) && <span className="font-normal text-muted"> · für später</span>}</span><span className="whitespace-nowrap">{z.bau ? `${typ.stunden} h Aufbau` : `🔩 ${typ.material}`}</span></span>
                <span className="block text-xs text-muted">{zu ? "Erst verstehen, dann bauen: zum Versuch" : typ.kurz}</span>
                {z.bau && <span className="block mt-1"><Stueckliste teile={typ.teile} /></span>}
              </span>
            </button>
          );
        })}
        {forschungOffen(z) && Object.values(GERAETE).some(t => t.forschung && !z.bau!.forschung.fertig.includes(t.forschung)) && <p className="text-sm text-muted">🔬 Weitere Geräte bringt die Forschung.</p>}
      </div>
    </section>
  );
}
