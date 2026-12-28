/** Ein, zwei Sätze zum Wendepunkt: Wann begann die teuerste Zeit außerhalb der grünen Zone, was kam dazwischen, kam der Hebel zu spät? */
import { EREIGNISSE, type Zug } from "@/lib/klima/wache";

export function analyse(verlauf: readonly Zug[]): string {
  let i = -1, meist = 0, start = -1, weg = 0;
  verlauf.forEach((v, j) => {
    if (v.punkte === 4) { start = -1; weg = 0; return; }
    if (start < 0) start = j;
    weg += 4 - v.punkte;
    if (weg > meist) { meist = weg; i = start; }
  });
  if (i < 0) return "Du hast die Erde die ganze Wache über in der grünen Zone gehalten.";
  const z = verlauf[i], warm = z.zustand !== "schneeball" && z.temperatur > 18;
  const ereignis = verlauf.slice(Math.max(0, i - 2), i + 1).reverse().find(v => v.ereignis !== "ruhig")?.ereignis;
  const wann = `Nach ${z.runde * 10} Millionen Jahren wurde es ${warm ? "zu warm" : "zu kalt"}`;
  const erst = ereignis ? `${wann}, kurz nach »${EREIGNISSE[ereignis].name}«.` : `${wann}, ohne besonderes Ereignis.`;
  const gegen = (v: Zug) => v.hebel * (warm ? -1 : 1) > 0 || (!warm && v.russ);
  if (verlauf.slice(Math.max(0, i - 2), i + 1).some(gegen)) return `${erst} Du hattest schon gegengesteuert, aber es reichte nicht.`;
  const spaet = verlauf.findIndex((v, j) => j > i && gegen(v));
  if (spaet < 0) return `${erst} Danach hast du nicht gegengesteuert.`;
  const n = spaet - i;
  return `${erst} Dein Gegenzug kam ${n === 1 ? "eine Runde" : `${n} Runden`} später, und er wirkt erst nach und nach.`;
}
