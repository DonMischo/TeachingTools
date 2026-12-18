"use client";
/**
 * In welcher Sitzung arbeitet die/der Lernende gerade? Jede Sim liest das mit
 * `useSimZugang()` und meldet ihren Stand mit `useMeinStand(useSimZugang(), …)`
 * — ohne dass die Seite den Zugang als Prop durchreichen muss.
 *
 * Zwei Quellen:
 * - `/play/simulation/<code>` (Code oder QR): `SimZugangGeben` mit Code und Gast-Token.
 * - Sim direkt geöffnet (`/simulationen/<slug>`): `SimSitzungAuto` sucht die
 *   offenen Sitzungen der eigenen Klasse bzw. des eigenen Kurses für diese Sim
 *   (`/api/tool-sessions/fuer-mich`) und tritt der neuesten bei; bei mehreren
 *   lässt eine schmale Leiste wählen. Die Wahl merkt sich der Tab.
 *
 * Lehrkräfte bekommen keinen Zugang: sie melden keinen Stand, ihre Sitzung
 * wählen sie in der ToolSessionBar.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api, type MausZugang } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const Ctx = createContext<MausZugang | undefined>(undefined);

/** Zugang der/des Lernenden zur laufenden Sitzung; undefined = ohne Sitzung. */
export function useSimZugang(): MausZugang | undefined {
  return useContext(Ctx);
}

/** Wie `Ctx`, aber auch für angemeldete Lehrkräfte, die über den Code mitspielen (melden keinen Stand) */
const MitspielCtx = createContext<MausZugang | undefined>(undefined);

/**
 * Sitzung für Sims mit geteilter Live-Welt (Bestiarium: Sperren, Tausch, Duelle): Lernende wie `useSimZugang()`,
 * dazu Lehrkräfte, die über `/play/simulation/<code>` beigetreten sind. Wer nur Stand melden will, nimmt `useSimZugang()`.
 */
export function useSimMitspiel(): MausZugang | undefined {
  const mit = useContext(MitspielCtx);
  const lernend = useContext(Ctx);
  return lernend ?? mit;
}

export function SimZugangGeben({ zugang, mitspiel, children }: {
  zugang: MausZugang | undefined; mitspiel?: MausZugang; children: ReactNode;
}) {
  return <Ctx.Provider value={zugang}><MitspielCtx.Provider value={mitspiel}>{children}</MitspielCtx.Provider></Ctx.Provider>;
}

const SIM_PFAD = /^\/simulationen\/([^/]+)\/?$/;
/** Seiten, deren Pfad anders heißt als das Werkzeug */
const WERKZEUG_ZUM_PFAD: Record<string, string> = { bilder: "bildformate" };
const merkSchluessel = (slug: string) => `hp_sim_sitzung_${slug}`;

function gemerkt(slug: string): string | null {
  try { return sessionStorage.getItem(merkSchluessel(slug)); } catch { return null; }
}

/** Für direkt geöffnete Sims: Lernende landen in der Sitzung ihrer Klasse. */
export function SimSitzungAuto({ children }: { children: ReactNode }) {
  const pfad = usePathname().match(SIM_PFAD)?.[1];
  const slug = pfad ? WERKZEUG_ZUM_PFAD[pfad] ?? pfad : undefined;
  const { auth } = useAuth();
  const schueler = auth?.user_type === "student";
  const { data: sitzungen = [] } = useQuery({
    queryKey: ["sim-fuer-mich", slug],
    queryFn: () => api.toolSessions.fuerMich(slug!),
    enabled: !!slug && schueler,
    staleTime: 30_000,
  });
  const [wahl, setWahl] = useState<string | null>(null);
  useEffect(() => { setWahl(slug ? gemerkt(slug) : null); }, [slug]);

  if (!slug || !schueler || sitzungen.length === 0) return <>{children}</>;
  // »ohne« = bewusst ohne Sitzung; ein gemerkter Code, der nicht mehr offen ist, zählt nicht
  const code = wahl === "ohne" ? null : (sitzungen.find(s => s.code === wahl) ?? sitzungen[0]).code;
  const aktiv = sitzungen.find(s => s.code === code);
  const waehle = (c: string) => {
    setWahl(c);
    try { sessionStorage.setItem(merkSchluessel(slug), c); } catch { /* nur für diesen Tab */ }
  };

  return (
    <Ctx.Provider value={code ? { code, token: null } : undefined}>
      <div className="max-w-seite mx-auto w-full px-4 pt-3 -mb-2">
        <div className="flex flex-wrap items-center gap-2 text-sm rounded-xl border border-line bg-surface px-3 py-1.5" role="status">
          {aktiv
            ? <span>📡 Du machst mit in der Sitzung <b>{aktiv.scope_label ?? aktiv.code}</b>{aktiv.lehrkraft && <span className="text-muted"> · {aktiv.lehrkraft}</span>}</span>
            : <span className="text-muted">Ohne Sitzung — deine Lehrkraft sieht deinen Stand nicht.</span>}
          <select className="input w-auto py-0.5 text-sm ml-auto" aria-label="Sitzung wählen" value={code ?? "ohne"}
            onChange={e => waehle(e.target.value)}>
            {sitzungen.map(s => <option key={s.code} value={s.code}>{s.scope_label ?? s.code}{s.lehrkraft ? ` · ${s.lehrkraft}` : ""}</option>)}
            <option value="ohne">ohne Sitzung</option>
          </select>
        </div>
      </div>
      {children}
    </Ctx.Provider>
  );
}
