"use client";

import { useLayoutEffect, useRef } from "react";
import type { SlideshowAngebot, SlideshowMittagsband } from "@/lib/slideshow";

// Eine Flur-Anzeige kann niemand scrollen: die Tafel wird in mindestens dieser
// Breite gesetzt und dann als Ganzes auf den Bildschirm eingepasst.
const MIN_BREITE = 1200;

function heuteStr(): string {
  const d = new Date();
  const zwei = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
}

function Angebot({ a }: { a: SlideshowAngebot }) {
  return (
    <li className="rounded-md border border-line bg-surface px-2 py-1 leading-tight">
      <div className={`font-semibold ${a.cancelled ? "line-through text-muted" : ""}`}>
        {a.name}
      </div>
      <div className="text-sm text-muted">
        {a.cancelled && <span className="font-bold text-bad">entfällt </span>}
        {[a.subject, a.room, a.teacher].filter(Boolean).join(" · ")}
      </div>
    </li>
  );
}

/**
 * Ein Durchgang der Woche als Tafel: eine Spalte je Tag. Früh und spät sind
 * eigene Folien, denn eine Schule hat leicht zehn Angebote je Tag und Durchgang.
 */
export function MittagsbandSlide({ plan, title }: { plan: SlideshowMittagsband; title: string }) {
  const rahmen = useRef<HTMLDivElement>(null);
  const tafel = useRef<HTMLDivElement>(null);
  const heute = heuteStr();

  useLayoutEffect(() => {
    const messen = () => {
      const box = rahmen.current, inhalt = tafel.current;
      if (!box?.clientWidth || !inhalt?.offsetHeight) return;
      // Begrenzt die Höhe, wird die Tafel breiter: weniger Umbrüche, größere Schrift.
      let breite = MIN_BREITE;
      for (let i = 0; i < 4; i++) {
        inhalt.style.width = `${breite}px`;
        breite = Math.max(MIN_BREITE, box.clientWidth / (box.clientHeight / inhalt.offsetHeight));
      }
      inhalt.style.width = `${breite}px`;
      const scale = Math.min(box.clientWidth / breite, box.clientHeight / inhalt.offsetHeight);
      inhalt.style.transform = `translate(-50%, -50%) scale(${scale})`;
    };
    messen();
    if (typeof ResizeObserver === "undefined" || !rahmen.current) return;
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(rahmen.current);
    return () => beobachter.disconnect();
  }, [plan]);

  return (
    <div ref={rahmen} className="relative h-full w-full overflow-hidden">
      <div
        ref={tafel}
        className="absolute left-1/2 top-1/2 space-y-3"
        style={{ width: MIN_BREITE, transform: "translate(-50%, -50%)" }}
      >
        <h2 className="text-2xl font-bold text-center">
          {title} <span className="text-muted font-normal">· KW {plan.iso_week}</span>
        </h2>
        <div className="grid grid-cols-5 gap-2">
          {plan.days.map((tag) => {
            const istHeute = tag.date === heute;
            const wochentag = new Date(`${tag.date}T12:00:00`).toLocaleDateString("de-DE", { weekday: "long" });
            const durchgang = tag.slots[0];
            return (
              <section
                key={tag.date}
                data-testid={istHeute ? "mittagsband-heute" : undefined}
                className={`rounded-lg border p-2 space-y-1 ${istHeute ? "border-accent border-2" : "border-line"}`}
              >
                <h3 className={`text-center font-bold rounded-md py-1 ${istHeute ? "bg-accent text-accent-fg" : ""}`}>
                  {wochentag} {tag.date.slice(8, 10)}.{tag.date.slice(5, 7)}.
                </h3>
                {tag.school_free ? (
                  <p className="text-center text-muted py-4">schulfrei</p>
                ) : durchgang && (
                  <>
                    <div className="text-center text-sm text-muted tabular-nums">{durchgang.start}–{durchgang.end}</div>
                    <ul className="space-y-1">
                      {durchgang.angebote.map((a, i) => <Angebot key={i} a={a} />)}
                    </ul>
                    {durchgang.angebote.length === 0 && <div className="text-center text-muted">–</div>}
                  </>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
