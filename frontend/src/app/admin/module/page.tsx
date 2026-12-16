"use client";
/**
 * Alle Module (src/module/<slug>/modul.json) mit einem Schalter für die ganze
 * Schule. »Aus« ist die globale Freigabe »Nutzen« für Lehrkräfte und Lernende;
 * feiner (Klasse, Gruppe, Hosten) geht es unter Verfügbarkeit.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { api, AudienceKind } from "@/lib/api";
import { MODUL, MODULE } from "@/module/register";
import type { Bereich, Modul } from "@/module/typen";

const GRUPPEN: { bereich: Bereich; titel: string }[] = [
  { bereich: "simulationen", titel: "Simulationen" },
  { bereich: "aktivitaeten", titel: "Aktivitäten" },
  { bereich: "tools", titel: "Werkzeuge" },
];
const ZIELGRUPPEN: AudienceKind[] = ["teacher", "student"];

/** Was beim Ausschalten sonst noch betroffen ist. */
function hinweise(m: Modul): string[] {
  const steckt = MODULE.filter(x => x.braucht?.includes(m.slug)).map(x => x.titel);
  return [
    ...(m.station ? ["TaskCrawler-Station"] : []),
    ...(steckt.length ? [`steckt auch in: ${steckt.join(", ")}`] : []),
    ...(m.braucht?.length ? [`nutzt: ${m.braucht.map(s => MODUL[s]?.titel ?? s).join(", ")}`] : []),
    ...(m.standalone ? ["bleibt in der Offline-Datei"] : []),
  ];
}

export default function ModulSeite() {
  const { auth } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [suche, setSuche] = useState("");
  const admin = auth?.role === "admin";

  useEffect(() => {
    if (auth && auth.role !== "admin") router.replace("/");
  }, [auth, router]);

  const { data: regeln } = useQuery({
    queryKey: ["availability-overrides", null, null],
    queryFn: () => api.availability.overrides(),
    enabled: admin,
  });

  const schalten = useMutation({
    mutationFn: ({ slug, an }: { slug: string; an: boolean }) =>
      Promise.all(ZIELGRUPPEN.map(audience => {
        const was = { tool_slug: slug, capability: "use" as const, audience, class_id: null, group_id: null };
        // Einschalten heißt zurück auf die Vorgabe des Moduls, nicht »für alle erlaubt«.
        return an ? api.availability.clearOverride(was) : api.availability.setOverride({ ...was, allowed: false });
      })),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["availability-overrides"] });
      qc.invalidateQueries({ queryKey: ["availability-me"] });
    },
    onError: (e: unknown) => toast(e instanceof Error ? e.message : "Fehler beim Speichern", "error"),
  });

  if (!admin) return null;

  const gesperrt = (slug: string, audience: AudienceKind) =>
    !!regeln?.some(r => r.tool_slug === slug && r.capability === "use" && r.audience === audience
      && r.class_id == null && r.group_id == null && !r.allowed);

  const gesucht = suche.trim().toLowerCase();
  const passt = (m: Modul) => !gesucht || `${m.titel} ${m.slug}`.toLowerCase().includes(gesucht);

  return (
    <div className="page">
      <div>
        <Link href="/admin" className="text-xs text-muted hover:text-fg">← Admin</Link>
        <h1 className="text-2xl font-black tracking-tight mt-1">🔌 Module</h1>
        <p className="text-muted text-sm mt-1 max-w-3xl">
          Schaltet ein Modul für die ganze Schule aus oder ein. Ausgeschaltet fehlt es in den Übersichten,
          unter seiner Adresse, als Station, in den Erfolgen und für Gäste; gespeicherte Stände bleiben.
          Eine Klasse mit eigener Regel unter <Link href="/admin/availability" className="underline">Verfügbarkeit</Link> behält
          diese Regel.
        </p>
      </div>

      <input className="input text-sm py-2 max-w-xs" placeholder="Modul suchen …" aria-label="Modul suchen"
        value={suche} onChange={e => setSuche(e.target.value)} />

      {GRUPPEN.map(g => {
        const liste = MODULE.filter(m => m.bereich === g.bereich && passt(m));
        if (!liste.length) return null;
        return (
          <section key={g.bereich} className="flex flex-col gap-2">
            <h2 className="text-sm font-bold text-muted">{g.titel} ({liste.length})</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-2">
              {liste.map(m => {
                const lehr = gesperrt(m.slug, "teacher"), lern = gesperrt(m.slug, "student");
                const an = !lehr && !lern;
                const zustand = lehr && lern ? "aus" : lern ? "nur für Lernende aus" : lehr ? "nur für Lehrkräfte aus" : "";
                return (
                  <label key={m.slug} data-modul={m.slug} className="card p-3 flex items-start gap-3 cursor-pointer">
                    <span className={`text-2xl ${an ? "" : "grayscale opacity-50"}`}>{m.icon}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold">{m.titel}</span>
                      {zustand && <span className="block text-xs font-bold text-red-400">{zustand}</span>}
                      <span className="block text-xs text-muted">{hinweise(m).join(" · ")}</span>
                    </span>
                    <input type="checkbox" role="switch" className="accent-accent w-5 h-5 mt-0.5" aria-label={`${m.titel} an`}
                      checked={an} disabled={!regeln || schalten.isPending}
                      onChange={() => schalten.mutate({ slug: m.slug, an: !an })} />
                  </label>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
