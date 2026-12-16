/**
 * Ferne: Himmelskuppel mit Farbverlauf und gestaffelten Bergzügen am Horizont (wie die weite Luft in Shadowbloom und Ravenmoor).
 * Eine große Kugel von innen, mit einem Bild aus dem Browser: oben Himmel, am Horizont Dunst, dahinter Höhenzüge in drei Stufen
 * (je ferner, desto näher an der Dunstfarbe), unten die Bodenfarbe. Sie folgt der Kamera, schreibt keine Tiefe und hat keinen Nebel.
 */
import * as THREE from "three";

export interface FerneArt {
  /** größte Höhe der Höhenzüge in Grad über dem Horizont */
  hoehe: number;
  /** 0 = sanfte Hügel, 1 = zackige Berge */
  zacken: number;
  /** wie stark Baumkronen die Kante ausfransen (0 bis 1) */
  baeume: number;
}

/** Je Region: Form der Ferne; nicht genannt = sanfte Hügel mit Baumgrenze */
const ARTEN: Record<string, FerneArt> = {
  mountains: { hoehe: 20, zacken: 1, baeume: 0.15 },
  caves: { hoehe: 0, zacken: 0, baeume: 0 },
  underworld: { hoehe: 0, zacken: 0, baeume: 0 },
  desert: { hoehe: 5, zacken: 0.1, baeume: 0 },
  sea: { hoehe: 2.5, zacken: 0, baeume: 0 },
  sky: { hoehe: 0, zacken: 0, baeume: 0 },
  ice: { hoehe: 15, zacken: 0.8, baeume: 0 },
  moor: { hoehe: 7, zacken: 0.2, baeume: 0.4 },
  forest: { hoehe: 10, zacken: 0.15, baeume: 0.9 },
  dark_forest: { hoehe: 11, zacken: 0.3, baeume: 1 },
  mythic_forest: { hoehe: 12, zacken: 0.2, baeume: 0.9 },
  graveyard: { hoehe: 9, zacken: 0.3, baeume: 0.8 },
  rainforest: { hoehe: 11, zacken: 0.1, baeume: 1 },
};

function zufall(s: number) { s = Math.sin(s * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/** Eine Kante aus Wellen ganzer Frequenz (schließt sich am Rand), in 0 bis 1 */
function kante(x: number, w: number, art: FerneArt, saat: number): number {
  const t = (x / w) * Math.PI * 2;
  let h = 0, a = 1, sum = 0;
  for (let f = 1; f <= 7; f++) {
    h += a * Math.sin(t * f * (f < 4 ? 1 : 2) + zufall(saat + f) * 6.28);
    sum += a; a *= 0.55 - art.zacken * 0.2 * (f > 3 ? 1 : 0) + 0.1;
  }
  h = h / sum * 0.5 + 0.5;
  // zackig: Spitzen betonen
  h = art.zacken > 0 ? Math.pow(h, 1 + art.zacken) * 1.2 : h;
  // Baumkronen: kleine Rundungen
  if (art.baeume > 0) h += art.baeume * 0.09 * Math.abs(Math.sin(x * 0.19 + zufall(saat + Math.floor(x / 9)) * 3)) * (0.5 + 0.5 * Math.sin(x * 0.011 + saat));
  return Math.min(1, Math.max(0, h));
}

export interface FerneFarben { himmel: number; dunst: number; boden: number }

export function baueFerne(region: string, farben: FerneFarben, radius: number): THREE.Mesh | null {
  const art = ARTEN[region] ?? { hoehe: 9, zacken: 0.2, baeume: 0.7 };
  if (region === "caves" || region === "underworld") return null;
  const W = 1024, H = 512, horizont = H / 2;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const himmel = new THREE.Color(farben.himmel), dunst = new THREE.Color(farben.dunst), boden = new THREE.Color(farben.boden);
  const hex = (col: THREE.Color) => "#" + col.getHexString();
  const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);
  // Himmel: oben kräftiger, zum Horizont Dunst; unter dem Horizont die Bodenfarbe (dort sieht man bei schräger Kamera nichts)
  const v = g.createLinearGradient(0, 0, 0, horizont);
  v.addColorStop(0, hex(mix(himmel, new THREE.Color(0x000000), 0.1)));
  v.addColorStop(0.55, hex(himmel));
  v.addColorStop(1, hex(dunst));
  g.fillStyle = v; g.fillRect(0, 0, W, horizont);
  g.fillStyle = hex(mix(boden, dunst, 0.25)); g.fillRect(0, horizont, W, H - horizont);
  // Höhenzüge: drei Stufen, hinten hell und dunstig, vorn dunkler und näher an der Bodenfarbe
  const pxProGrad = H / 180;
  if (art.hoehe > 0) {
    const saat = region.length * 7.31;
    const stufen = [
      { f: mix(dunst, himmel, 0.15), k: 1.0, v: 0.0 },
      { f: mix(dunst, boden, 0.18), k: 0.72, v: 3.3 },
      { f: mix(dunst, boden, 0.4), k: 0.45, v: 7.9 },
    ];
    for (const s of stufen) {
      g.fillStyle = hex(s.f);
      g.beginPath(); g.moveTo(0, horizont + 2);
      for (let x = 0; x <= W; x += 2) g.lineTo(x, horizont - kante(x, W, art, saat + s.v) * art.hoehe * s.k * pxProGrad);
      g.lineTo(W, horizont + 2); g.closePath(); g.fill();
    }
    // Dunstband über dem Horizont
    const band = g.createLinearGradient(0, horizont - art.hoehe * pxProGrad * 0.7, 0, horizont + 2);
    band.addColorStop(0, hex(dunst) + "00"); band.addColorStop(1, hex(dunst) + "99");
    g.fillStyle = band; g.fillRect(0, horizont - art.hoehe * pxProGrad * 0.7, W, art.hoehe * pxProGrad * 0.7 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 2;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
  const kugel = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
  kugel.renderOrder = -10;
  kugel.frustumCulled = false;
  kugel.raycast = () => {};
  kugel.name = "ferne";
  return kugel;
}
