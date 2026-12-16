"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SimKopf } from "@/components/SimKopf";
import { useTheme } from "@/contexts/ThemeContext";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { COLOR_THEMES, ICON_THEMES } from "@/lib/theme";

const ICON_BEISPIEL: Record<string, string> = { emoji: "😀", cyberpunk: "◈", fantasy: "⚔️" };

export default function DarstellungPage() {
  const router = useRouter();
  const { ready, isAdmin } = useAdminAccess();
  const { colorTheme, iconTheme, setColorTheme, setIconTheme } = useTheme();

  useEffect(() => {
    if (ready && !isAdmin) router.replace("/");
  }, [ready, isAdmin, router]);

  if (!ready || !isAdmin) return null;

  return (
    <div className="page">
      <SimKopf titel="🎨 Farben & Icons">Gilt für diesen Browser und wirkt sofort.</SimKopf>

      <section className="card p-5 flex flex-col gap-3" aria-label="Farbthema">
        <h2 className="font-semibold text-sm">Farbthema</h2>
        <div className="flex flex-wrap gap-2">
          {COLOR_THEMES.map(t => (
            <button key={t.id} type="button" onClick={() => setColorTheme(t.id)} aria-pressed={colorTheme === t.id}
              className={`chip inline-flex items-center gap-2 ${colorTheme === t.id ? "chip-on" : ""}`}>
              <span aria-hidden className="w-3 h-3 rounded-full shrink-0" style={{ background: t.dot }} />
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="card p-5 flex flex-col gap-3" aria-label="Icons">
        <h2 className="font-semibold text-sm">Icons</h2>
        <div className="flex flex-wrap gap-2">
          {ICON_THEMES.map(t => (
            <button key={t.id} type="button" onClick={() => setIconTheme(t.id)} aria-pressed={iconTheme === t.id}
              className={`chip inline-flex items-center gap-2 ${iconTheme === t.id ? "chip-on" : ""}`}>
              <span aria-hidden>{ICON_BEISPIEL[t.id]}</span>
              {t.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
