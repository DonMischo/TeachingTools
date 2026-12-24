/** Das Bild zum Zyklus (280 × 220): eine Hälfte der Gebärmutter mit Eileiter und Eierstock, vergrößert. */
import { klecks, pixel } from "../verdauung/malen";
import { band, flaeche, glatt, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { rohr, woelbung } from "./bildOrgane";
import { blutung, eisprung, eizelle, follikel, gelbkoerper, schleimhaut } from "./zyklus";

const EILEITER = [[234, 82, 5.5], [210, 66, 7], [190, 40, 8], [152, 22, 9], [108, 20, 10], [70, 34, 12], [46, 60, 13], [42, 84, 15]];
const FRANSEN = [[[46, 80, 11], [34, 104, 6], [34, 128, 2.5]], [[50, 82, 10], [56, 102, 5], [66, 112, 2.5]], [[40, 80, 10], [20, 96, 5], [15, 118, 2.5]], [[50, 76, 9], [72, 86, 4.5], [86, 100, 2]]];
/** Hier sitzen Eibläschen und Gelbkörper. */
const BLASE = [78, 140];
/** Weg der Eizelle vom Bläschen bis zur Stelle der Einnistung (hintere Wand der Gebärmutter). */
const EIWEG = glatt([[BLASE[0], BLASE[1] - 18], [58, 108], [42, 86], ...[...EILEITER].reverse().slice(1).map(p => [p[0], p[1]]), [250, 102], [228, 118]], 8);

/** Dicke der Schleimhaut in Bildpunkten. */
const dick = (mm: number) => mm * 3.1;

/** Punkte im Inneren der Muskelwand: dort liegt je nach Tag Schleimhaut oder die Höhle. */
type Innen = { i: number; rand: number; quer: number };

function zeichneGrund(): { bild: PixelBild; innen: Innen[] } {
  const aussen = flaeche([[300, 30], [252, 34], [212, 52], [184, 84], [182, 116], [198, 150], [224, 178], [240, 198], [252, 207], [264, 207], [270, 192], [300, 192]]);
  // Innenraum der Muskelwand: Schleimhaut und Höhle zusammen
  const hohl = flaeche([[320, 66], [252, 68], [226, 82], [214, 104], [224, 132], [248, 158], [262, 180], [267, 196], [268, 240], [320, 240]]);
  const scheide = band([[236, 184, 6], [240, 202, 9], [247, 218, 9], [250, 236, 9]]);
  const leiter = band(EILEITER), lumen = band(EILEITER.map(([x, y, w]) => [x, y, w * 0.34]));
  const fransen = FRANSEN.map(p => band(p));
  const stock = flaeche([[40, 160], [56, 126], [84, 112], [120, 116], [146, 138], [150, 166], [130, 196], [94, 210], [60, 200]]);
  const halt = band([[140, 176, 6], [170, 164, 4.5], [196, 146, 7]]);
  const blatt = flaeche([[196, 70], [150, 40], [100, 34], [64, 60], [70, 120], [130, 130], [190, 150], [204, 120]]);
  const innen: Innen[] = [];
  const m = new Maler(280, 220, 1, 0, 0);
  m.male((x, y, i, j) => {
    if (lumen(x, y)) return setze("tuba-uterina", "schilddruese", 0.03, 5);
    for (const fr of fransen) if (fr(x, y)) return rohr("tuba-uterina", "schilddruese", 3, 5);
    if (y <= 205 && hohl(x, y) && !(y > 72 && y < 92 && x < 244 && leiter(x, y))) {
      innen.push({ i: j * 280 + i, rand: T.rand, quer: x * -T.ny + y * T.nx });
      return setze("uterus", "pupille", 0.62, 1);
    }
    if (leiter(x, y)) return rohr("tuba-uterina", "schilddruese", 4, 2);
    if (aussen(x, y)) {
      const w = Math.atan2(y - 130, x - 275), r = Math.hypot(x - 275, y - 130);
      return setze(y > 172 ? "cervix-uteri" : "uterus", "muskel", 0.55 - 0.5 * woelbung(13) + 0.42 * straehnen(w * 70, r, 3.6, 20, 4), 3);
    }
    if (scheide(x, y)) return rohr("vagina", "ziliar", 2, 6);
    if (y > 200 && x > 244) return setze(y < 212 && x > 262 ? "ostium-uteri" : "vagina", "pupille", 0.62, 1);
    if (stock(x, y)) {
      const rand = T.rand, hell = woelbung(16);
      // ruhende und kleine Bläschen
      zellen(x, y, 13);
      if (Z.h > 0.62 && Z.d1 < 1.6 + 2 * ((Z.h * 9) % 1) && rand > 5) return setze("folliculus-ovaricus", "kern", 0.75 - 0.12 * (Z.dx + Z.dy), 4);
      return setze("ovarium", "lunge", rand < 3 ? 0.72 - 0.45 * hell : 0.58 - 0.3 * hell + 0.2 * straehnen(x + y, x - y, 2.6, 10, 12), 3);
    }
    if (halt(x, y)) return rohr("ligamentum-genitale", "sehne", 2, 9);
    if (blatt(x, y)) return setze("ligamentum-genitale", "milz", 0.1 + 0.1 * Math.sin(x / 7 + y / 11) + 0.12 * straehnen(y, x, 3, 18, 13) - 0.14 * woelbung(5), 0);
    return false;
  });
  const bild = m.fertig();
  return { bild: { ...bild, teile: [...bild.teile, { teil: "endometrium" }, { teil: "folliculus-ovaricus" }, { teil: "corpus-luteum" }, { teil: "ovocytus" }] }, innen };
}

let grund: ReturnType<typeof zeichneGrund> | undefined;

/** Schleimhaut, Eibläschen und Gelbkörper dieses Tages direkt auf das stehende Bild. */
function stand(tag: number, laenge: number, befruchtet: boolean): PixelBild {
  const { bild, innen } = (grund ??= zeichneGrund());
  const farben = bild.farben.slice(), ids = bild.ids.slice(), teile = bild.teile, n = teile.length;
  const setzen = (i: number, id: number, rampe: Rampenname, stufe: number) => { tupfe(farben, i, rampe, stufe); ids[i] = id; };
  const dicke = dick(schleimhaut(tag, laenge, befruchtet));
  for (const { i, rand, quer } of innen) {
    // zum Halskanal hin läuft die Schleimhaut dünn aus, dort bleibt immer ein Spalt offen
    const d = Math.min(dicke, Math.max(5, dicke - (i / 280 - 140) * 0.55));
    if (rand >= d) continue;
    const druese = d > 9 && rand < d - 2 && Math.abs(((((quer + 2 * Math.sin(rand / 2.4)) % 9) + 9) % 9) - 4.5) < 1;
    const ader = d > 17 && rand < d * 0.75 && Math.abs(((((quer + 4 + 3 * Math.sin(rand / 1.6)) % 18) + 18) % 18) - 9) < 1;
    if (rand > d - 1) setzen(i, n - 3, "bindehaut", 1);
    else setzen(i, n - 3, ader ? "arterie" : "bindehaut", ader ? 3 : druese ? 2 : rand < 2 ? 3 : rand > d * 0.6 ? 5 : 4);
  }
  /** Runde Gebilde im Eierstock: `malen` bekommt die Lage zur Mitte. */
  const rund = (r: number, malen: (i: number, dx: number, dy: number, r: number, w: number) => void) => {
    for (let dy = -26; dy <= 26; dy++) for (let dx = -26; dx <= 26; dx++) {
      const a = Math.hypot(dx, dy), w = Math.atan2(dy, dx);
      if (a < r) malen((BLASE[1] + dy) * 280 + BLASE[0] + dx, dx, dy, a, w);
    }
  };
  const g = gelbkoerper(tag, laenge, befruchtet);
  if (g > 0) {
    const gross = 7 + 15 * g;
    rund(gross + 2, (i, dx, dy, r, w) => {
      const rand = gross + 1.6 * Math.sin(w * 8);
      if (r >= rand) return;
      const falte = Math.sin(w * 11 + r * 0.6) - 0.05 * (dx + dy);
      setzen(i, n - 1, "gelberfleck", r > rand - 1.2 ? 0 : r < gross * 0.3 ? 1 : falte > 0.4 ? 5 : falte > -0.4 ? 4 : 2);
    });
  }
  if (tag === eisprung(laenge)) {
    // beim Eisprung: das Bläschen ist oben offen
    rund(21, (i, dx, dy, r, w) => {
      if (w > -2.2 && w < -0.9 && r > 9) return;
      setzen(i, n - 2, r > 16 ? "kern" : "kammerwasser", r > 19.8 ? 0 : r > 16 ? (dx + dy < 0 ? 4 : 2) : dx + dy > 0 ? 3 : 1);
    });
  }
  const f = follikel(tag, laenge);
  if (f > 0) {
    const gross = 4 + 19 * f;
    rund(gross + 1.2, (i, dx, dy, r) => {
      if (r > gross) return setzen(i, n - 2, "kern", 0);
      if (r > gross - 2.5) return setzen(i, n - 2, "kern", dx + dy < 0 ? 4 : 2);
      const ei = Math.hypot(dx - gross * 0.3, dy - gross * 0.3);
      if (f > 0.35 && ei < 4) return setzen(i, n, "mark", ei > 3 ? 1 : dx + dy < gross * 0.6 ? 5 : 3);
      setzen(i, n - 2, "kammerwasser", r > gross - 7 && dx + dy > 0 ? 5 : dx + dy < -gross * 0.4 ? 2 : dx + dy < gross * 0.3 ? 3 : 4);
    });
  }
  return { ...bild, farben, ids };
}

/** Eine Zelle oder ein Zellhaufen samt Hülle. */
function keim(b: PixelBild, x: number, y: number, n: number, da: number) {
  if (da < 1) {
    for (let k = 0; k < 9 * da + 3; k++) klecks(b, x + (zufall(k, 1) - 0.5) * 13, y + (zufall(k, 2) - 0.5) * 13, 1.5, "mark");
    return;
  }
  klecks(b, x, y, 7, "kammerwasser");
  const orte = n === 1 ? [[0, 0]] : n === 2 ? [[-2.6, 0], [2.6, 0]] : Array.from({ length: Math.min(n, 9) }, (_, k) =>
    k ? [3.6 * Math.cos((k * 6.283) / Math.min(n - 1, 8)), 3.6 * Math.sin((k * 6.283) / Math.min(n - 1, 8))] : [0, 0]);
  for (const [dx, dy] of orte) klecks(b, x + dx, y + dy, n === 1 ? 4.5 : n === 2 ? 3 : n === 4 ? 2.6 : 2, "mark");
}

/** Weg der Blutung: von der Schleimhaut durch den Muttermund hinaus. */
const ABFLUSS = [glatt([[238, 100], [248, 130], [265, 160], [269, 190], [264, 216]], 10), glatt([[262, 80], [272, 110], [274, 150], [270, 188], [270, 216]], 10)];

export function zyklusBild(tag: number, laenge: number, befruchtet: boolean, takt: number): PixelBild {
  const b = stand(tag, laenge, befruchtet);
  if (blutung(tag)) {
    for (let k = 0; k < 14 - tag * 2; k++) {
      const weg = ABFLUSS[k % 2], p = weg[(takt + Math.floor(zufall(k, 5) * weg.length)) % weg.length];
      const x = p[0] + (zufall(k, 6) - 0.5) * 5, y = p[1];
      klecks(b, x, y, 2.6, "herz");
      pixel(b, x, y + 3, "herz", 1);
    }
  }
  const ei = eizelle(tag, laenge, befruchtet);
  if (ei) {
    const p = EIWEG[Math.round(ei.weg * (EIWEG.length - 1))];
    keim(b, p[0], p[1], ei.zellen, ei.da);
  }
  return b;
}
