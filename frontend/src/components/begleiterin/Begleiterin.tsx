"use client";
/**
 * Die Begleiterin unten rechts in Werkzeugen. Sie sagt Tipps der Sims in einer
 * Sprechblase (components/begleiterin/Tipp.tsx). Ein Klick auf sie öffnet ihr
 * Menü: Kurzhilfe zum Werkzeug (lib/featureHelp.ts), den Wiki-Eintrag zum
 * Feature in einer Schublade und den Weg ins Wiki. An/aus in der Seitenleiste.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { FEATURE_HELP } from "@/lib/featureHelp";
import { redeDauer, type AnimationName } from "@/lib/begleiterin";
import { Schublade } from "@/components/sitzung/Schublade";
import { WikiAnsicht } from "@/components/wiki/WikiAnsicht";
import { Sprite } from "./Sprite";

const GRUSS_KEY = "hp_begleiterin_gruss";
const MENUE_FRAGE = "Wobei kann ich helfen?";

function schonGegruesst(feature: string): boolean {
  try {
    const liste: string[] = JSON.parse(sessionStorage.getItem(GRUSS_KEY) ?? "[]");
    if (liste.includes(feature)) return true;
    sessionStorage.setItem(GRUSS_KEY, JSON.stringify([...liste, feature]));
  } catch { /* privat: dann eben jedes Mal */ }
  return false;
}

export function Begleiterin() {
  const { bereit, feature, nachricht, sage, verstumme, umschalten, aufDerBuehne } = useBegleiterin();
  const { auth } = useAuth();
  const [menue, setMenue] = useState<"zu" | "menue" | "hilfe">("zu");
  const [wiki, setWiki] = useState(false);
  const [anim, setAnim] = useState<AnimationName>("idle");

  const hilfe = feature ? FEATURE_HELP[feature] : undefined;
  const { data: seite } = useQuery({
    queryKey: ["wiki-feature", feature],
    queryFn: () => api.wiki.zumFeature(feature!),
    enabled: bereit && !!auth && !!feature,
    retry: false,
    staleTime: 5 * 60_000,
  });

  // Beim Sprechen bewegt sie den Mund, danach wieder Ruhe.
  useEffect(() => {
    if (!nachricht) return;
    setAnim("reden");
    const t = setTimeout(() => setAnim(a => (a === "reden" ? "idle" : a)), redeDauer(nachricht.text));
    return () => clearTimeout(t);
  }, [nachricht]);

  // Infos verschwinden von selbst, Tipps bleiben, solange die Sim sie zeigt.
  useEffect(() => {
    if (nachricht?.art !== "info") return;
    const t = setTimeout(() => verstumme(nachricht.id), 7000);
    return () => clearTimeout(t);
  }, [nachricht, verstumme]);

  // Einmal je Tab und Werkzeug sagt sie, dass sie helfen kann.
  useEffect(() => {
    if (!bereit || !feature || (!seite && !hilfe) || schonGegruesst(feature)) return;
    sage({ text: "Brauchst du Hilfe? Klick mich an, dann zeige ich dir Tipps und den Wiki-Eintrag.", titel: "Hallo, ich bin Lexi! 👋" });
  }, [bereit, feature, seite, hilfe, sage]);

  useEffect(() => { setMenue("zu"); setWiki(false); }, [feature]);

  // Tanzt sie gerade im Play-Along auf der Bühne, steht sie nicht noch einmal unten rechts.
  if (!bereit || aufDerBuehne) return null;

  function wikiAuf() {
    setMenue("zu");
    setWiki(true);
    setAnim("blaettern");
  }

  const zeigtMenue = menue !== "zu";
  const blase = zeigtMenue || nachricht;
  // Tooltip: ihr Name, darunter, was sie gerade sagt.
  const gesagt = zeigtMenue ? MENUE_FRAGE : nachricht?.text;
  const tooltip = gesagt ? `Lexi\n${gesagt}` : "Lexi";

  return (
    <>
      <div className="fixed bottom-3 right-3 z-80 flex flex-col items-end pointer-events-none max-sm:scale-75 origin-bottom-right">
        {blase && (
          <div role="status" aria-live="polite"
            className="pointer-events-auto relative mb-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border-2 border-line bg-surface text-fg shadow-xl p-3 text-sm">
            <button type="button" aria-label="Sprechblase schließen"
              onClick={() => (zeigtMenue ? setMenue("zu") : verstumme(nachricht?.id))}
              className="absolute top-1.5 right-2 text-muted hover:text-fg text-lg leading-none">×</button>

            {menue === "menue" && (
              <div className="flex flex-col gap-1.5 pr-4">
                <p className="font-bold">Lexi: {MENUE_FRAGE}</p>
                {hilfe && <button type="button" className="text-left text-accent hover:underline" onClick={() => setMenue("hilfe")}>💡 Was kann ich hier machen?</button>}
                {seite && <button type="button" className="text-left text-accent hover:underline" onClick={wikiAuf}>📖 Wiki: {seite.titel}</button>}
                {!hilfe && !seite && <p className="text-muted">Zu diesem Werkzeug habe ich noch nichts gesammelt.</p>}
                {auth && <Link href="/wiki" className="text-accent hover:underline" onClick={() => setMenue("zu")}>🔎 Im Wiki stöbern</Link>}
                <button type="button" className="self-start mt-1 text-xs text-muted hover:text-fg" onClick={umschalten}>
                  Ausschalten (wieder an: mein Gesicht in der Seitenleiste)
                </button>
              </div>
            )}

            {menue === "hilfe" && hilfe && (
              <div className="flex flex-col gap-1.5 pr-4">
                <p className="font-bold">{hilfe.title}</p>
                <p>{hilfe.intro}</p>
                <ul className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
                  {hilfe.sections.map(s => <li key={s.label}><b>{s.label}:</b> {s.text}</li>)}
                </ul>
                <button type="button" className="self-start text-xs text-muted hover:text-fg" onClick={() => setMenue("menue")}>← zurück</button>
              </div>
            )}

            {!zeigtMenue && nachricht && (
              <div className="flex flex-col gap-1 pr-4">
                <p className="font-bold">{nachricht.titel ?? (nachricht.art === "tipp" ? "💡 Tipp" : "")}</p>
                <p>{nachricht.text}</p>
                {nachricht.aktionen && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {nachricht.aktionen.map((a, i) => (
                      <button key={a.label} type="button"
                        className={`${i === 0 ? "btn-primary" : "btn-secondary"} !py-1 !px-2.5 text-xs`}
                        onClick={() => { verstumme(nachricht.id); a.wirkung(); }}>{a.label}</button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <span aria-hidden className="absolute -bottom-2 right-14 w-4 h-4 rotate-45 bg-surface border-r-2 border-b-2 border-line" />
          </div>
        )}
        <button type="button" aria-label="Lexi: Hilfe öffnen" aria-expanded={zeigtMenue}
          title={tooltip}
          onClick={() => setMenue(m => (m === "zu" ? "menue" : "zu"))}
          className="pointer-events-auto rounded-2xl focus-visible:outline-2 focus-visible:outline-accent hover:-translate-y-0.5 transition-transform">
          <Sprite animation={anim} onEnde={() => setAnim("idle")} />
        </button>
      </div>

      {wiki && (
        <Schublade titel="📖 Wiki" onClose={() => setWiki(false)}>
          <WikiAnsicht feature={feature!} />
        </Schublade>
      )}
    </>
  );
}
