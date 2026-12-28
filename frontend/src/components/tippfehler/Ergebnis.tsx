"use client";
/** Nach dem Strang: die eigene Abschrift gegen das Original, dann die Auszählung über alle Stränge. */
import { zaehle, zaehltNicht, type Abschrift, type Base, type Fehler } from "@/lib/tippfehler/abschrift";
import { steinStil } from "./stil";

const REIHE = 9;
export function fehlerSatz(f: Fehler): string {
  const wo = `Buchstabe ${f.i + 1}`;
  if (f.art === "vertauscht") return `${wo}: ${f.ist} statt ${f.soll}.`;
  if (f.art === "doppelt") return `${wo}: ein ${f.ist} zu viel. Alles danach rutscht nach hinten.`;
  return `${wo}: ${f.soll} fehlt. Alles danach rutscht nach vorn.`;
}
export const zahl = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const anzahl = (n: number) => (n === 0 ? "Kein Tippfehler" : n === 1 ? "Ein Tippfehler" : `${n} Tippfehler`);

function Reihen({ a, steine }: { a: Abschrift; steine: Partial<Record<Base, string>> }) {
  const laenge = Math.max(a.kopie.length, a.soll.length);
  const spalten = "1fr 1fr 1fr 7px 1fr 1fr 1fr 7px 1fr 1fr 1fr";
  const an = (platz: number, luecke: boolean) => a.fehler.some(f => f.platz === platz && (f.art === "fehlt") === luecke);
  return (
    <div className="flex flex-col gap-3" role="img" aria-label={`Deine Abschrift: ${a.kopie.match(/.{1,3}/g)?.join(" ") ?? "leer"}. Richtig: ${a.soll.match(/.{1,3}/g)!.join(" ")}.`}>
      {Array.from({ length: Math.ceil(laenge / REIHE) }, (_, r) => (
        <div key={r} className="grid gap-x-[2px] gap-y-1" style={{ gridTemplateColumns: spalten }}>
          {[a.soll, a.kopie].flatMap((s, zeile) => Array.from({ length: REIHE }, (_, k) => {
            const p = r * REIHE + k, b = s[p] as Base | undefined, spalte = k + 1 + Math.floor(k / 3);
            if (zeile === 0) return <span key={`o${k}`} className="text-center text-sm font-bold tf-leise" style={{ gridColumn: spalte, gridRow: 1 }}>{b ?? ""}</span>;
            const marke = `${b && an(p, false) ? " tf-marke" : ""}${an(p, true) ? " tf-luecke" : ""}`;
            return <span key={`k${k}`} data-b={b} className={`tf-stein${marke}`} style={{ gridColumn: spalte, gridRow: 2, ...(b ? steinStil(b, steine[b]) : {}) }} />;
          }))}
        </div>
      ))}
    </div>
  );
}

export function Ergebnis({ a, nr, von, steine, weiter, aufhoeren }: {
  a: Abschrift; nr: number; von: number; steine: Partial<Record<Base, string>>; weiter: () => void; aufhoeren: () => void;
}) {
  const verrutscht = zaehltNicht(a);
  return (
    <div className="flex-1 flex flex-col justify-center gap-5 p-4 w-full max-w-md mx-auto">
      <section className="tf-etikett flex flex-col gap-4">
        <div role="status"><h2 className="tf-wort text-3xl">{verrutscht ? "Zu viel verrutscht" : anzahl(a.fehler.length)}</h2></div>
        <div className="text-sm tf-leise">Oben steht, was es werden sollte. Darunter, was du gestrickt hast.</div>
        <Reihen a={a} steine={steine} />
        {verrutscht ? <p>{a.fehler.length} Fehler. Dieser Strang zählt nicht mit.</p>
          : a.fehler.length > 0 && <ul className="flex flex-col gap-1 font-bold">{a.fehler.map((f, i) => <li key={i} className="tf-rot">{fehlerSatz(f)}</li>)}</ul>}
      </section>
      <button type="button" className="tf-knopf self-center" onClick={weiter}>{nr < von ? `Strang ${nr + 1}` : "Zur Auszählung"}</button>
      {nr < von && <button type="button" className="tf-still self-center" style={{ color: "#fff6e3" }} onClick={aufhoeren}>Aufhören</button>}
    </div>
  );
}

export function Auszaehlung({ alle, nochmal, zurueck }: { alle: Abschrift[]; nochmal: () => void; zurueck: () => void }) {
  const z = zaehle(alle), summe = z.vertauscht + z.fehlt + z.doppelt;
  const zeilen = [["Falscher Buchstabe", z.vertauscht], ["Buchstabe fehlt", z.fehlt], ["Buchstabe doppelt", z.doppelt]] as const;
  return (
    <div className="flex-1 flex flex-col justify-center gap-5 p-4 w-full max-w-md mx-auto">
      <section className="tf-etikett flex flex-col gap-4">
        <h2 className="tf-wort text-3xl">{anzahl(summe)} in {z.abschriften === 1 ? "einem Strang" : `${z.abschriften} Strängen`}</h2>
        <table className="w-full text-lg"><tbody>
          {zeilen.map(([name, n]) => (
            <tr key={name}><th scope="row" className="text-left font-normal py-1">{name}</th><td className="text-right tf-wort text-2xl">{n}</td></tr>
          ))}
        </tbody></table>
        {z.abschriften > 0 && <p>Das sind {zahl(summe / z.abschriften)} je Strang. Tempo zuletzt: {zahl(60000 / alle[alle.length - 1].takt)} Buchstaben je Minute.</p>}
        {z.verrutscht > 0 && <p className="tf-leise">{z.verrutscht === 1 ? "Ein Strang ist" : `${z.verrutscht} Stränge sind`} zu sehr verrutscht und {z.verrutscht === 1 ? "zählt" : "zählen"} nicht mit.</p>}
      </section>
      <button type="button" className="tf-knopf self-center" onClick={nochmal}>Noch einmal</button>
      <button type="button" className="tf-still self-center" style={{ color: "#fff6e3" }} onClick={zurueck}>Fertig</button>
    </div>
  );
}
