"use client";
/** Blatt »Reaktionsrennen«: Reaktionszeit auf Licht und Ton messen und dem Signal in Zeitlupe folgen. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ReaktionFahrt } from "@/components/anatomie/adern/ReaktionFahrt";
import { Reihenfolge } from "@/components/anatomie/ohr/Reihenfolge";
import { useSimMelden } from "@/hooks/useSimStand";
import { ANFANG, median, messen, SPAETESTENS, VERSUCHE, wartezeit, type Ereignis, type Messung, type Sinn } from "@/lib/anatomie/reaktion/messen";
import { BEISPIEL } from "@/lib/anatomie/reaktion/strecke";

const SINNE: [Sinn, string][] = [["sehen", "Sehen"], ["hoeren", "Hören"]];

const KETTE = ["Reiz", "Sinneszelle", "Nerv zum Gehirn", "Gehirn", "Rückenmark", "Nerv zum Muskel", "Muskel"];
const ORDNEN = {
  id: "reiz-reaktion", mischung: [3, 0, 5, 6, 1, 4, 2], titel: "Vom Reiz zur Reaktion: Tippe in der richtigen Reihenfolge",
  geschafft: "Weg vom Reiz zur Reaktion richtig geordnet", offen: "Weg vom Reiz zur Reaktion noch nicht richtig geordnet",
  richtig: "Richtig: So wird aus einem Reiz eine Reaktion.", falsch: "Noch nicht. Folge dem Signal oben in der Zeitlupe.",
};

/** 660 Hz, 80 ms, weich ein- und ausgeblendet, `nach` Sekunden später. Gibt zurück, wann er zu hören ist. */
function ton(audio: AudioContext, nach: number) {
  const von = audio.currentTime + nach;
  const quelle = audio.createOscillator(), laut = audio.createGain();
  quelle.frequency.value = 660;
  laut.gain.setValueAtTime(0, von);
  laut.gain.linearRampToValueAtTime(0.2, von + 0.01);
  laut.gain.setValueAtTime(0.2, von + 0.065);
  laut.gain.linearRampToValueAtTime(0, von + 0.08);
  quelle.connect(laut).connect(audio.destination);
  quelle.start(von);
  quelle.stop(von + 0.08);
  const verzug = audio.outputLatency || audio.baseLatency || 0;
  return { quelle, zuHoeren: performance.now() + (nach + verzug) * 1000 };
}

const nieAnders = () => () => {};

export default function Reaktion() {
  const melden = useSimMelden();
  const [stand, setStand] = useState<Messung>(ANFANG);
  const kannTon = useSyncExternalStore(nieAnders, () => !!window.AudioContext, () => true);
  const audio = useRef<AudioContext | null>(null);
  const quelle = useRef<OscillatorNode | null>(null);
  const uhren = useRef<number[]>([]);
  const gemeldet = useRef(false);
  /** false: Dieser Druck war eine Reaktion, der Klick danach startet nichts. */
  const klickStartet = useRef(true);
  /** zählt jeden Abbruch, damit ein spät fertiger Start verfällt */
  const lauf = useRef(0);

  const abbrechen = () => {
    lauf.current++;
    uhren.current.forEach(clearTimeout);
    uhren.current = [];
    quelle.current?.disconnect();
    quelle.current = null;
  };
  useEffect(() => () => {
    lauf.current++;
    uhren.current.forEach(clearTimeout);
    void audio.current?.close();
  }, []);

  const tu = (e: Ereignis) => setStand(s => messen(s, e));
  const spaeter = (ms: number, was: () => void) => uhren.current.push(window.setTimeout(was, ms));

  const starten = async () => {
    abbrechen();
    const warte = wartezeit(Math.random());
    if (stand.sinn === "sehen") {
      tu({ art: "start" });
      spaeter(warte, () => {
        tu({ art: "an" });
        // Erst im zweiten Bild danach ist die Änderung sicher gemalt.
        requestAnimationFrame(() => requestAnimationFrame(zeit => tu({ art: "gemalt", zeit })));
        spaeter(SPAETESTENS + 100, () => tu({ art: "verpasst" }));
      });
    } else {
      audio.current ??= new AudioContext();
      const nr = lauf.current;
      await audio.current.resume();
      if (nr !== lauf.current) return;
      const t = ton(audio.current, warte / 1000);
      quelle.current = t.quelle;
      tu({ art: "start", signal: t.zuHoeren });
      spaeter(t.zuHoeren - performance.now() + SPAETESTENS + 100, () => tu({ art: "verpasst" }));
    }
  };

  const reagiere = (zeit: number) => {
    abbrechen();
    const neu = messen(stand, { art: "druck", zeit });
    setStand(neu);
    if (neu.zeiten[neu.sinn].length === VERSUCHE && !gemeldet.current) {
      gemeldet.current = true;
      melden.erkundet("Reaktionsrennen gespielt", "reaktion");
    }
  };

  const druck = (zeit: number) => {
    klickStartet.current = stand.phase === "bereit";
    if (stand.phase !== "bereit") reagiere(zeit);
  };

  const { sinn, phase, letzte } = stand;
  const zeiten = stand.zeiten[sinn];
  const mitte = median(zeiten);
  const licht = median(stand.zeiten.sehen), schall = median(stand.zeiten.hoeren);

  const feld = phase === "jetzt" ? { zeichen: "⚡", gross: "Jetzt!", klein: "Tippe!" }
    : phase === "warte" ? { zeichen: "⏳", gross: "Warte …", klein: sinn === "sehen" ? "Tippe erst, wenn sich das Feld ändert." : "Tippe erst, wenn du den Ton hörst." }
      : letzte?.art === "zeit" ? { zeichen: "⏱", gross: `${letzte.ms} ms`, klein: mitte === null ? "Tippe für den nächsten Versuch." : "Fertig. Tippe für eine neue Runde." }
        : letzte?.art === "frueh" ? { zeichen: "✋", gross: "Zu früh, das war geraten", klein: "Zählt nicht. Tippe und versuche es noch einmal." }
          : letzte?.art === "verpasst" ? { zeichen: "💤", gross: "Verpasst", klein: "Zählt nicht. Tippe und versuche es noch einmal." }
            : { zeichen: "▶", gross: "Start", klein: "Tippen, Leertaste oder Enter" };

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Messung" className="card p-3 sm:p-4 flex flex-col gap-3">
        <h3 className="font-black">Wie schnell reagierst du?</h3>
        <div className="flex flex-wrap gap-2">
          {SINNE.map(([id, text]) => (
            <button key={id} type="button" aria-pressed={sinn === id} disabled={id === "hoeren" && !kannTon}
              onClick={() => { abbrechen(); tu({ art: "sinn", sinn: id }); }}
              className={`chip min-h-10 disabled:opacity-50 ${sinn === id ? "chip-on" : ""}`}>{text}</button>
          ))}
        </div>
        {!kannTon && <p className="text-sm text-muted">»Hören« geht nicht: Dein Browser kann hier keinen Ton erzeugen.</p>}
        <p className="text-sm">
          {sinn === "sehen" ? "Tippe so schnell du kannst, sobald das Feld sich ändert und »Jetzt!« zeigt." : "Tippe so schnell du kannst, sobald du den Ton hörst."}
          {" "}Du hast {VERSUCHE} Versuche.
        </p>
        {sinn === "hoeren" && <p className="text-sm text-warn">Ton an? Mit Bluetooth-Kopfhörern kommt der Ton verspätet an, dann stimmen die Zeiten nicht.</p>}

        <button type="button"
          onPointerDown={e => { if (!(e.button > 0)) druck(e.timeStamp); }}
          onKeyDown={e => {
            if (e.key !== " " && e.key !== "Enter") return;
            if (e.repeat || stand.phase !== "bereit") e.preventDefault();
            if (!e.repeat) druck(e.timeStamp);
          }}
          onClick={() => {
            if (klickStartet.current && phase === "bereit") void starten();
            klickStartet.current = true;
          }}
          className={`w-full min-h-[220px] rounded-2xl border-4 flex flex-col items-center justify-center gap-2 p-4 text-center select-none touch-manipulation ${phase === "jetzt" ? "bg-accent text-accent-fg border-accent" : "bg-surface text-fg border-line"}`}>
          <span aria-hidden className={phase === "jetzt" ? "text-8xl" : "text-5xl"}>{feld.zeichen}</span>
          <span className="text-3xl font-black">{feld.gross}</span>
          <span className="text-sm">{feld.klein}</span>
        </button>
        <p role="status" className="sr-only">{feld.gross}</p>

        <p className="text-sm font-bold">Versuch {zeiten.length} von {VERSUCHE} geschafft</p>
        {zeiten.length > 0 && (
          <ol aria-label="Deine Zeiten" className="flex flex-wrap gap-2">
            {zeiten.map((z, i) => <li key={i} className="chip">{i + 1}. {z} ms</li>)}
          </ol>
        )}
        {mitte !== null && (
          <p>Deine mittlere Zeit (Median): <strong className="text-3xl font-black">{mitte} ms</strong></p>
        )}
        {licht !== null && schall !== null && (
          <p className="text-sm">
            Licht: <strong>{licht} ms</strong>, Ton: <strong>{schall} ms</strong>. Meist ist man beim Ton etwa 30 bis 40 ms schneller,
            weil das Ohr den Schall schneller in Nervensignale umwandelt als die Netzhaut das Licht.
          </p>
        )}
        <p className="text-xs text-muted">
          Bildschirm, Tastatur und Touchscreen brauchen selbst ein paar Millisekunden, die mitgezählt werden.
          Auch Übung, Müdigkeit und Ablenkung ändern die Zeit. Deine Zeiten bleiben auf diesem Gerät und werden nicht gespeichert.
        </p>
      </section>

      <ReaktionFahrt key={`${sinn}-${mitte}`} sinn={sinn} gesamt={mitte ?? BEISPIEL[sinn]} beispiel={mitte === null} />

      <Reihenfolge namen={KETTE} texte={ORDNEN} />

      <section aria-label="Reflex oder Reaktion" className="card p-4 flex flex-col gap-2">
        <h3 className="font-black">Reflex oder Reaktion?</h3>
        <p className="text-sm">
          Berührst du etwas Heißes, zuckt die Hand zurück. Das ist ein Reflex: Er wird im Rückenmark geschaltet, und das Gehirn erfährt erst danach davon.
          Beim Reaktionsrennen entscheidet dagegen dein Gehirn. Der Weg ist länger, deshalb dauert es länger.
        </p>
      </section>
    </div>
  );
}
