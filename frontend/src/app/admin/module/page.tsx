"use client";
/**
 * Alle Module (src/module/<slug>/modul.json) mit einem Schalter für die ganze
 * Schule. »Aus« steht über allen Regeln unter Verfügbarkeit; die bleiben
 * liegen und gelten wieder, sobald das Modul an ist.
 *
 * Aktivitäten mit eigenen Tabellen (api/aktivitaeten) lassen sich außerdem
 * entfernen (Tabellen und Daten löschen) und wieder einrichten; beides wirkt
 * nach einem Neustart der API.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { api, AudienceKind, type AktivitaetAdmin } from "@/lib/api";
import { MODUL, MODULE } from "@/module/register";
import type { Bereich, Modul } from "@/module/typen";

const GRUPPEN: { bereich: Bereich; titel: string }[] = [
  { bereich: "simulationen", titel: "Simulationen" },
  { bereich: "aktivitaeten", titel: "Aktivitäten" },
  { bereich: "tools", titel: "Werkzeuge" },
];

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

  const { data: katalog } = useQuery({
    queryKey: ["availability-catalog"],
    queryFn: api.availability.catalog,
    enabled: admin,
  });

  const { data: aktivitaeten = [] } = useQuery({
    queryKey: ["admin-aktivitaeten"], queryFn: api.aktivitaeten.liste, enabled: admin,
  });
  const nachAktivitaet = () => Promise.all(["admin-aktivitaeten", "availability-catalog", "availability-me", "availability-gast"]
    .map(k => qc.invalidateQueries({ queryKey: [k] })));
  const entfernen = useMutation({
    mutationFn: (slug: string) => api.aktivitaeten.entfernen(slug, slug),
    onSuccess: r => {
      const n = Object.values(r.geloescht).reduce((a, b) => a + b, 0);
      toast(`Entfernt: ${n} Einträge und ${r.sitzungen} Sitzungen gelöscht. Starte die API neu, dann ist es ganz weg.`, "success");
    },
    onSettled: nachAktivitaet,
    onError: (e: unknown) => toast(e instanceof Error ? e.message : "Entfernen ging nicht", "error"),
  });
  const einrichten = useMutation({
    mutationFn: (slug: string) => api.aktivitaeten.einrichten(slug),
    onSuccess: () => toast("Eingerichtet. Mit dem nächsten Neustart der API entstehen die Tabellen neu.", "success"),
    onSettled: nachAktivitaet,
    onError: (e: unknown) => toast(e instanceof Error ? e.message : "Einrichten ging nicht", "error"),
  });
  function entferne(a: AktivitaetAdmin) {
    const n = a.tabellen.reduce((s, t) => s + t.zeilen, 0);
    const eingabe = window.prompt(
      `»${a.titel}« entfernen?\n\nGelöscht werden unwiderruflich: ${n} Einträge in ${a.tabellen.length} Tabelle(n) `
      + `(${a.tabellen.map(t => t.name).join(", ")}) und ${a.sitzungen} Sitzung(en).\n\nZur Bestätigung den Namen »${a.slug}« eintippen:`);
    if (eingabe === a.slug) entfernen.mutate(a.slug);
    else if (eingabe !== null) toast("Der Name stimmt nicht, nichts wurde gelöscht.", "error");
  }

  const schalten = useMutation({
    mutationFn: ({ slug, an }: { slug: string; an: boolean }) => api.availability.modul(slug, an),
    // Warten, bis der neue Stand da ist: so springt der Schalter nicht zurück.
    onSettled: () => Promise.all(["availability-catalog", "availability-me", "availability-gast"]
      .map(k => qc.invalidateQueries({ queryKey: [k] }))),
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
        <h1 className="text-2xl font-black tracking-tight">🔌 Module</h1>
        <p className="text-muted text-sm mt-1 max-w-3xl">
          Schaltet ein Modul für die ganze Schule aus oder ein. Ausgeschaltet fehlt es in den Übersichten,
          unter seiner Adresse, als Station, in den Erfolgen und für Gäste, auch dort, wo eine Klasse es
          unter <Link href="/admin/availability" className="underline">Verfügbarkeit</Link> erlaubt hat.
          Gespeicherte Stände und die Regeln dort bleiben erhalten.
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
                const an = !katalog?.find(t => t.slug === m.slug)?.abgeschaltet;
                const gitter = lehr && lern ? "alle" : lern ? "Lernende" : lehr ? "Lehrkräfte" : "";
                const zustand = !an ? "aus" : gitter ? `unter Verfügbarkeit für ${gitter} gesperrt` : "";
                const akt = aktivitaeten.find(a => a.slug === m.slug);
                return (
                  <div key={m.slug} className="flex flex-col gap-1">
                  <label data-modul={m.slug} className="card p-3 flex items-start gap-3 cursor-pointer">
                    <span className={`text-2xl ${an ? "" : "grayscale opacity-50"}`}>{m.icon}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold">{m.titel}</span>
                      {zustand && <span className="block text-xs font-bold text-red-400">{zustand}</span>}
                      <span className="block text-xs text-muted">{hinweise(m).join(" · ")}</span>
                    </span>
                    <input type="checkbox" role="switch" className="accent-accent w-5 h-5 mt-0.5" aria-label={`${m.titel} an`}
                      checked={an} disabled={!katalog || schalten.isPending}
                      onChange={() => schalten.mutate({ slug: m.slug, an: !an })} />
                  </label>
                  {akt && (
                    <div className="text-xs text-muted px-3 flex flex-wrap items-center gap-x-3 gap-y-1" data-aktivitaet={akt.slug}>
                      {akt.entfernt
                        ? <>
                            <span className="font-bold text-red-400">entfernt (Tabellen gelöscht)</span>
                            <button className="underline" disabled={einrichten.isPending} onClick={() => einrichten.mutate(akt.slug)}>Wieder einrichten</button>
                          </>
                        : <>
                            <span>🗄 {akt.tabellen.map(t => `${t.name}: ${t.zeilen}`).join(", ")} · {akt.sitzungen} Sitzung(en)</span>
                            <button className="text-red-400 underline" disabled={entfernen.isPending} onClick={() => entferne(akt)}>Entfernen …</button>
                          </>}
                    </div>
                  )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
