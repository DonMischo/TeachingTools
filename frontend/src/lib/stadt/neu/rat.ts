/** »Was fehlt gerade?« in klaren Sätzen — dieselben Zeichen, an denen sich auch der Testspieler orientiert */
import { bau, PYRAMIDE, STAENDE, type BauArt, type Dienst, type Ware } from "./regeln";
import { DIENST_NAME, WARE_NAME } from "./namen";
import { bedarf, besetzung, bewohner, hatDienst, naechsteZiele, type Welt } from "./welt";

const DIENST_BAU: Record<Dienst, BauArt> = { markt: "markt", wasser: "brunnen", glaube: "kapelle", kirche: "kirche", recht: "rathaus", bad: "badehaus" };

export function rat(w: Welt): string[] {
  if (!w.bauten.length) return ["Setze zuerst den Marktplatz auf ebenes, trockenes Land mit viel Platz ringsum."];
  const aus: string[] = [], ew = bewohner(w), bes = besetzung(w, ew);
  if (w.nahrungKnapp) aus.push("Neue Siedler warten auf Nahrung: baue eine weitere Fischerhütte.");
  if (w.keinBauland) aus.push("Rund um die Märkte ist kein Platz mehr: setze einen weiteren Marktplatz.");
  // Dienste, die vielen Häusern fehlen
  for (const d of Object.keys(DIENST_BAU) as Dienst[]) {
    let ohne = 0, alle = 0;
    for (const [id, h] of w.haeuser) {
      if (!STAENDE[h.stand].dienste.includes(d)) continue;
      alle++;
      if (!hatDienst(w, w.nachId.get(id)!, d)) ohne++;
    }
    if (w.frei.has(DIENST_BAU[d]) && alle >= 4 && ohne / alle > 0.2) aus.push(`${ohne} Häuser haben kein ${DIENST_NAME[d] === "Kapelle" ? "Gotteshaus" : DIENST_NAME[d]} in der Nähe.`);
  }
  // Waren, die ausgehen
  const will = bedarf(ew);
  for (const ware of Object.keys(will) as Ware[]) if (will[ware] > 0 && w.versorgung[ware] < 0.9) aus.push(`${WARE_NAME[ware][1]} reicht nicht.`);
  if (!w.sandkasten && bes.offen >= 3) aus.push(`${Math.round(bes.offen)} Stellen sind unbesetzt: erst mehr Häuser, dann mehr Betriebe.`);
  // was der nächste Stand braucht
  const hoechster = ew.reduce((a, x, k) => (x > 0 ? k : a), 0), nx = STAENDE[hoechster + 1];
  if (nx && ew[hoechster] > 40) {
    const dienst = nx.dienste.filter(d => w.frei.has(DIENST_BAU[d]) && !w.bauten.some(b => bau(b.art).dienst?.some(x => x.gut === d)));
    const waren = (Object.keys(nx.waren) as Ware[]).filter(x => !STAENDE[hoechster].waren[x] && w.lager[x] < 5);
    if (dienst.length || waren.length) aus.push(`Damit ${nx.name} entstehen: ${[...dienst.map(d => DIENST_NAME[d]), ...waren.map(x => WARE_NAME[x][1])].join(", ")}.`);
  }
  if (!aus.length && !w.sandkasten) {
    const z = naechsteZiele(w);
    if (z.length) aus.push(`Lass die Stadt wachsen: ab ${z[0].ab.ew} ${STAENDE[z[0].ab.stand].name} gibt es ${z.map(x => bau(x.art).name).join(", ")}.`);
    else if (!w.bauten.some(b => b.art === "dom")) aus.push("Alles ist frei: Zeit für den Dom.");
  }
  return aus.slice(0, 3);
}

export interface Punkt { text: string; ok: boolean }

/** was ein Haus gerade braucht und was zum Aufstieg fehlt */
export function hausInfo(w: Welt, id: number): { jetzt: Punkt[]; ziel?: { name: string; punkte: Punkt[] } } | null {
  const h = w.haeuser.get(id), p = w.nachId.get(id);
  if (!h || !p) return null;
  const s = STAENDE[h.stand], nx = STAENDE[h.stand + 1];
  const jetzt: Punkt[] = [
    ...s.dienste.map(d => ({ text: DIENST_NAME[d], ok: hatDienst(w, p, d) })),
    ...(Object.keys(s.waren) as Ware[]).map(x => ({ text: WARE_NAME[x][1], ok: w.versorgung[x] >= 0.8 })),
  ];
  if (!nx) return { jetzt };
  const ew = bewohner(w);
  const punkte: Punkt[] = [
    ...nx.dienste.filter(d => !s.dienste.includes(d)).map(d => ({ text: `${DIENST_NAME[d]} in der Nähe`, ok: hatDienst(w, p, d) })),
    ...(Object.keys(nx.waren) as Ware[]).filter(x => !s.waren[x]).map(x => ({ text: `${WARE_NAME[x][1]} im Lager`, ok: w.lager[x] >= 5 })),
    ...(Object.entries(nx.ausbau) as [Ware, number][]).map(([x, n]) => ({ text: `${n} ${WARE_NAME[x][1]} für den Umbau`, ok: w.lager[x] >= n })),
    { text: "Haus voll und zufrieden", ok: h.zufrieden >= 0.95 && h.ew >= s.plaetze - 1 },
    // jeder höhere Stand braucht eine breite Basis darunter (Zahlen wie beim Aufsteigen)
    { text: `genug ${s.name} in der Stadt`, ok: ew[h.stand + 1] + nx.plaetze <= (ew[h.stand] - h.ew) * PYRAMIDE[h.stand + 1] },
  ];
  return { jetzt, ziel: { name: nx.name, punkte } };
}
