/** Prüfbank mit den drei Proben, die Querschnitte »Rohr oder Stab?« und der Bruch, der heilt. */
import { band, klemme, licht, Maler, setze, straehnen, zellen, zufall, Z } from "../auge/formen";
import { rundung } from "../ohr/formenOhr";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { biegung, gebrochen, rohr, type Probe } from "./last";

/** Bilder ohne antippbare Teile */
const stumm = (b: PixelBild): PixelBild => ({ ...b, ids: new Uint16Array(b.ids.length), teile: [] });

const STOFF: Record<Probe, Rampenname> = { knochen: "knochen", "ohne-kalk": "klappe", "ohne-eiweiss": "mark" };

/** `last` 0 … 100 wie angezeigt, `fall` 0 … 1 = wie weit die Bruchstücke gefallen sind. */
export function zeichneBank(probe: Probe, last: number, fall = 0): PixelBild {
  const m = new Maler(320, 200, 1, 0, 0);
  const bruch = gebrochen(probe, last);
  const tief = biegung(probe, bruch ? 0 : last);
  /** Biegelinie eines Balkens auf zwei Stützen mit der Last in der Mitte; außen hebt sich das Ende. */
  const linie = (x: number) => {
    const xi = Math.min(x - 50, 270 - x) / 220;
    return 62 + (xi < 0 ? 3 * xi : 3 * xi - 4 * xi ** 3) * tief;
  };
  const breit = 26 + 0.34 * last, hoch = 16 + 0.26 * last;
  const haengt = Math.min(186 - hoch, linie(160) + 30);
  const oben = bruch ? haengt + (186 - hoch - haengt) * fall * fall : haengt;
  m.male((x, y) => {
    // das Gewicht mit Öse und Schnur
    if (y >= oben && y <= oben + hoch && Math.abs(x - 160) <= breit / 2 - (y < oben + 4 ? 3 : 0)) {
      const q = (x - 160) / breit;
      return setze("gewicht", "lederhaut", 0.16 - 0.3 * q + (y < oben + 2.5 ? 0.3 : 0) - (y > oben + hoch - 3 ? 0.18 : 0) + 0.08 * straehnen(x, y, 3, 4, 2), 5);
    }
    const oese = Math.hypot(x - 160, y - oben + 3);
    if (oese < 5 && oese > 2.4) return setze("gewicht", "lederhaut", 0.55, 5);
    // die Probe: ein Röhrenknochen mit dickeren Enden
    const links = x < 160;
    // nach dem Bruch kippt jede Hälfte um ihre Stütze nach innen
    const sturz = bruch ? fall * 0.66 * ((links ? x - 50 : 270 - x)) : 0;
    const ende = Math.min(x - 16, 304 - x);
    const halb = ende < 26 ? 11 + 6 * Math.sin((Math.PI * klemme(ende / 26)) * 0.9) - (ende < 5 ? (5 - ende) * 1.6 : 0) : 11;
    const v = (y - linie(x) - sturz) / halb;
    const riss = 160 + 4 * (Math.abs((((y - linie(160)) / 9) % 2 + 2) % 2 - 1) - 0.5);
    if (ende >= 0 && Math.abs(v) <= 1 && !(bruch && Math.abs(x - riss) < 1.5 + 5 * fall)) {
      const rund = licht(0, v * 0.9, Math.sqrt(1 - 0.85 * v * v));
      zellen(x, y - linie(x) - sturz, probe === "ohne-eiweiss" ? 4 : 6);
      const muster = probe === "ohne-kalk" ? 0.3 * straehnen(x + 3 * Math.sin(x / 9), v * halb, 2, 15, 8)
        : probe === "ohne-eiweiss" ? (Z.d1 < 1 ? -0.3 : 0.2 * (Z.h - 0.5)) + (Z.d2 - Z.d1 < 0.5 ? -0.12 : 0)
        : (Z.d1 < 0.8 ? -0.22 : 0) + 0.14 * straehnen(x, v * halb, 1.4, 14, 5);
      return setze("probe", STOFF[probe], 0.14 + 0.78 * rund + muster, 4);
    }
    // Schnur von der Probe zum Gewicht; nach dem Bruch liegt sie nur noch oben am Gewicht
    if (Math.abs(x - 160) < 1.4 && y < oben - 6 && y > (bruch ? oben - 6 - 22 * (1 - fall) : linie(160))) return setze("schnur", "sehne", 0.75, 3);
    // zwei Stützen
    for (const s of [50, 270]) {
      const t = y - linie(s) - 10;
      // Schneide, Schaft und Fuß
      const halb = y > 178 ? 24 : t < 14 ? 2 + t * 0.55 : 9.5;
      if (t >= 0 && y < 186 && Math.abs(x - s) <= halb) return setze("stuetze", "lederhaut", 0.2 - 0.3 * (x - s) / halb + (t < 2 || (y > 178 && y < 180) ? 0.35 : 0) + 0.06 * straehnen(y, x, 2, 9, 6), 2);
    }
    if (y >= 186) return setze("tisch", "leber", (y < 188.5 ? 0.85 : 0.45) + 0.4 * straehnen(x, y, 3, 34, 11) - (y > 197 ? 0.2 : 0), 1);
    return false;
  });
  return stumm(m.fertig([], ["schnur"]));
}

/** Zwei Querschnitte mit derselben Menge Knochen, maßstäblich: links der volle Stab, rechts das Rohr. */
export function zeichneQuerschnitte(k: number): PixelBild {
  const m = new Maler(320, 128, 1, 0, 0);
  const R0 = 36, r = rohr(k);
  const scheibe = (x: number, y: number, cx: number, aussen: number, innen: number) => {
    const dx = x - cx, dy = y - 64, d = Math.hypot(dx, dy);
    if (d > aussen) return false;
    const hell = -(dx * 0.5 + dy * 0.6) / aussen;
    if (d < innen) return setze("mark", "fett", 0.55 - 0.25 * hell + (d > innen - 2.5 ? -0.25 : 0) + 0.3 * straehnen(x, y, 3, 3, 3), 1);
    zellen(x, y, 8);
    const ring = Z.d1 < 1 ? -0.4 : Z.d1 > 2.2 && Z.d1 < 3.2 ? -0.14 : 0;
    return setze("knochen", "knochen", 0.64 + 0.22 * hell + ring + (d > aussen - 2 ? 0.16 : 0), 3);
  };
  m.male((x, y) => scheibe(x, y, 74, R0, 0) || scheibe(x, y, 226, R0 * r.aussen, R0 * r.innen));
  return stumm(m.fertig());
}

/** Halbe Außenbreite und halbe Breite der Markhöhle im Bruchbild */
const R = 52, MARK = 32, MITTE = 100;

/** Der Schaft längs geschnitten, `zeit` 0 … 100 (Phasen in `last.ts`). */
export function zeichneBruch(zeit: number): PixelBild {
  const m = new Maler(320, 200, 1, 0, 0);
  const blut = klemme(1 - (zeit - 12) / 16), weich = klemme((zeit - 12) / 18), hart = klemme((zeit - 38) / 20), alt = klemme((zeit - 68) / 28);
  const wulst = 28 * klemme((zeit - 12) / 30) * (1 - 0.9 * alt);
  const adern = [[[104, 45], [125, 34], [144, 33], [157, 45]], [[222, 46], [200, 36], [182, 40], [170, 52]], [[112, 156], [132, 168], [150, 160], [160, 146]], [[214, 155], [192, 167], [174, 158]]]
    .map(p => band(p.map(q => [q[0], MITTE + (q[1] - MITTE) * (1 + wulst / 110), 1.5])));
  const dicht = (teil: string, x: number, y: number, hell: number): true => {
    zellen(x * 0.4, y, 6);
    return setze(teil, "knochen", hell + (Z.d1 < 0.8 ? -0.3 : 0) + 0.22 * straehnen(x, y + 2 * Math.sin(x / 40), 2, 19, 4), 3);
  };
  /** Was Spalt und Wulst gerade füllt: Gerinnsel → Knorpel und Fasern → Geflechtknochen → dichter Knochen. */
  const fuellung = (x: number, y: number, z = 3): true => {
    zellen(x, y, 7);
    const wann = 0.05 + 0.9 * Z.h;
    if (alt > wann) return dicht("callus", x, y, 0.56);
    if (hart > wann) {
      // Geflechtknochen: ungeordnete Bälkchen mit Löchern
      zellen(x + 3 * Math.sin(y / 5), y + 3 * Math.sin(x / 6), 8.5);
      return Z.d2 - Z.d1 < 3.6 ? setze("callus", "knochen", 0.66 + 0.03 * (Z.dx + Z.dy) + (Z.d2 - Z.d1 > 2.7 ? -0.22 : 0) + (zufall(x >> 1, y >> 1) < 0.07 ? -0.45 : 0), z) : setze("callus", "herz", 0.12 + 0.25 * Z.h, z);
    }
    if (weich > wann) {
      const faser = straehnen(x + 6 * Math.sin(y / 11), y, 2, 13, 17);
      if (zufall(Math.floor(x / 11 + y / 29), Math.floor(y / 8)) < 0.45) return setze("callus", "sehne", 0.55 + 0.6 * faser, z);
      zellen(x, y, 6.5);
      return setze("callus", "knorpel", Z.d1 < 1.3 ? 0.2 : Z.d1 < 2.2 ? 0.9 : 0.58 + 0.15 * faser, z);
    }
    const schliere = straehnen(x + 5 * Math.sin(y / 7), y + 3 * Math.sin(x / 9), 2.5, 9, 23);
    return setze("haematoma", "aderhaut", Z.d1 < 1.5 && Z.h < 0.4 ? 0.62 : 0.3 + 0.45 * schliere + 0.1 * Math.sin((x + y) / 9), z);
  };
  m.male((x, y) => {
    const dy = y - MITTE, r = Math.abs(dy);
    const nah = Math.exp(-(((x - 160) / 46) ** 2));
    const aussen = R + (wulst + 10 * blut) * nah * (1 + 0.04 * Math.sin(x / 4));
    const riss = 160 + 0.22 * dy + 5 * (Math.abs((((dy / 13) % 2) + 2) % 2 - 1) - 0.5);
    const ab = Math.abs(x - riss);
    if (zeit < 60 && weich > 0.2) {
      for (const a of adern) if (a(x, y) && r < aussen) return setze("arteria-nutricia", "arterie", 0.3 + 0.6 * rundung(), 5);
    }
    if (r > aussen) {
      // die Knochenhaut; am Anfang ist sie über dem Spalt gerissen
      if (r > aussen + 5 || (zeit < 14 && ab < 9)) return false;
      return setze("periosteum", "sehne", 0.3 + 0.5 * klemme(1 - (r - aussen) / 5) - 0.12 * Math.sign(dy) + 0.3 * straehnen(x, r - aussen, 1.3, 12, 9), 4);
    }
    if (r > R) return fuellung(x, y);
    if (r > MARK) {
      // die Bruchenden wachsen wieder zusammen
      if (ab < 8) return fuellung(x, y);
      if (ab < 9.5 && alt < 0.6) return setze("substantia-compacta", "knochen", 0.3, 4);
      return dicht("substantia-compacta", x, y, 0.56 + (r > R - 2 ? 0.2 : 0) + (r < MARK + 2 ? -0.18 : 0));
    }
    // Markhöhle: erst mit Kallus verschlossen, beim Umbau wieder offen
    if (Math.abs(x - 160 - 0.2 * dy) < (weich > 0.3 ? 30 * (1 - alt) : 0) * (0.65 + 0.35 * (r / MARK) ** 2)) return fuellung(x, y, 2);
    if (blut > 0 && ab < 8 + 18 * blut * (1 - (r / MARK) ** 2 * 0.5) + 4 * Math.sin(y / 4)) return fuellung(x, y, 2);
    zellen(x + 2 * Math.sin(y / 9), y, 8);
    const rund = -0.5 * Z.dx - 0.6 * Z.dy;
    return setze("medulla-ossium-flava", "fett", r > MARK - 2 ? 0.2 : Z.d2 - Z.d1 < 1 ? 0.3 : 0.62 + 0.07 * rund + 0.2 * (Z.h - 0.5), 1);
  });
  return m.fertig([], ["medulla-ossium-flava"]);
}
