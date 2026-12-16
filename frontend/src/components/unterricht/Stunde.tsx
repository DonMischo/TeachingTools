"use client";
/**
 * Die Unterrichtssperre auf Seiten der Lernenden: alle drei Sekunden nachfragen,
 * nur die Werkzeuge der Stunde durchlassen, »alle hierher« folgen. Ohne Antwort
 * gilt der letzte Stand bis zu seinem Ende, ein Schwarzbild nur zwei Minuten.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { stundeApi, type MeineStunde } from "@/lib/unterricht/api";
import { erlaubtInStunde, zielDer } from "@/lib/unterricht/tor";
import { Warten } from "@/components/unterricht/SeitenTor";
import { Schwarzbild } from "@/components/unterricht/Schwarzbild";

export const TAKT_MS = 3000;
export const SCHWARZ_OHNE_SERVER_MS = 120_000;
const RUF_SCHLUESSEL = "hp_stunde_ruf";

type Wert = { stunde: MeineStunde | null; schwarz: boolean; laedt: boolean };
const Ctx = createContext<Wert>({ stunde: null, schwarz: false, laedt: false });

export const useMeineStunde = () => useContext(Ctx);

function lies(schluessel: string): string | null {
  try { return sessionStorage.getItem(schluessel); } catch { return null; }
}
function merke(schluessel: string, wert: string) {
  try { sessionStorage.setItem(schluessel, wert); } catch { /* gilt dann nur bis zum Neuladen */ }
}

export function StundeProvider({ children }: { children: ReactNode }) {
  const { auth, ready } = useAuth();
  const pfad = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const id = auth?.user_type === "student" ? auth.student?.id ?? 0 : null;
  const { data, dataUpdatedAt, errorUpdatedAt } = useQuery({
    queryKey: ["unterricht-mein", id],
    queryFn: stundeApi.mein,
    enabled: id !== null,
    refetchInterval: TAKT_MS,
    refetchIntervalInBackground: true,
    retry: false,
  });

  // Ohne neue Antwort muss die Zeit selbst neu zeichnen.
  const [nun, setNun] = useState(() => Date.now());
  const laeuftWas = !!data;
  useEffect(() => {
    if (!laeuftWas) return;
    const takt = setInterval(() => setNun(Date.now()), 1000);
    return () => clearInterval(takt);
  }, [laeuftWas]);

  const alter = nun - dataUpdatedAt;
  const stunde = id !== null && data && alter < data.rest_sekunden * 1000 ? data : null;
  const schwarz = !!stunde?.schwarz && alter < SCHWARZ_OHNE_SERVER_MS;
  // errorUpdatedAt statt isError: beim nächsten Versuch gälte die Abfrage sonst
  // wieder als offen, und die Seite verschwände alle drei Sekunden.
  const laedt = !ready || (id !== null && data === undefined && errorUpdatedAt === 0);

  const slugs = stunde ? stunde.werkzeuge.map(w => w.slug).sort().join() : "";
  const vorher = useRef("");
  useEffect(() => {
    if (vorher.current === slugs) return;
    vorher.current = slugs;
    qc.invalidateQueries({ queryKey: ["availability-me"] });
    qc.invalidateQueries({ queryKey: ["sim-fuer-mich"] });
  }, [slugs, qc]);

  const codes = stunde ? stunde.werkzeuge.map(w => `${w.slug}:${w.code ?? ""}`).join() : "";
  useEffect(() => {
    // Derselbe Schlüssel, den SimSitzungAuto liest: wer die Sim selbst öffnet,
    // landet in der Sitzung der Stunde.
    stunde?.werkzeuge.forEach(w => { if (w.code) merke(`hp_sim_sitzung_${w.slug}`, w.code); });
  }, [codes]); // eslint-disable-line react-hooks/exhaustive-deps

  const gerufen = useRef("");
  useEffect(() => {
    if (!stunde) return;
    const aktiv = stunde.werkzeuge.find(w => w.slug === stunde.aktiv) ?? stunde.werkzeuge[0];
    const ziel = zielDer(aktiv);
    const bisher = gerufen.current || lies(RUF_SCHLUESSEL);
    if (!bisher || Date.parse(stunde.gerufen) > Date.parse(bisher)) {
      gerufen.current = stunde.gerufen;
      merke(RUF_SCHLUESSEL, stunde.gerufen);
      if (pfad !== ziel.split("?")[0]) router.push(ziel);
    } else if (!erlaubtInStunde(pfad, stunde.werkzeuge)) {
      router.replace(ziel);
    }
  }, [pfad, stunde?.gerufen, stunde?.aktiv, slugs, codes]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Ctx.Provider value={{ stunde, schwarz, laedt }}>
      {/* contents: ändert das Layout nicht; inert nimmt Fokus und Klicks darunter weg */}
      <div className="contents" inert={schwarz}>{children}</div>
      {schwarz && <Schwarzbild text={stunde!.schwarz_text} />}
      {stunde && (
        <p role="status"
          className="fixed bottom-2 left-1/2 -translate-x-1/2 z-40 pointer-events-none whitespace-nowrap rounded-full border border-line bg-surface/90 px-3 py-1 text-xs text-muted shadow-lg">
          🔒 Gesperrt von {stunde.lehrkraft} bis {new Date(stunde.bis).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}
        </p>
      )}
    </Ctx.Provider>
  );
}

/** Zeigt Inhalt erst, wenn der Stand da und die Seite in der Stunde erlaubt ist. */
export function StundeTor({ children }: { children: ReactNode }) {
  const pfad = usePathname();
  const { stunde, laedt } = useMeineStunde();
  if (laedt || (stunde && !erlaubtInStunde(pfad, stunde.werkzeuge))) return <Warten />;
  return <>{children}</>;
}
