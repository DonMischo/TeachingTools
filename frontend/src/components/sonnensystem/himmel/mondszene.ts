/**
 * Bühne des Blatts »Mond«: Erde in der Mitte, der Mond auf seiner Bahn, das
 * Sonnenlicht kommt von rechts. Der blaue Ring am Mond umfasst die Hälfte, die
 * wir sehen — die helle Hälfte zeigt immer zur Sonne. Aus beidem zusammen
 * entsteht die Phase.
 *
 * Erfurt schaut stets zum Mond: so sieht man an der Tag-Nacht-Grenze, zu welcher
 * Uhrzeit der Mond dort am höchsten steht.
 */
import * as THREE from "three";
import { KOERPER_NACH_ID } from "@/lib/sonnensystem/daten";
import { ERFURT, PHASEN, kurz, rund } from "@/lib/sonnensystem/himmel";
import { baueKoerper, leuchtTextur } from "../szene";
import { kreis, linie, naehere, sonnenlicht, starteBuehne, strahlen, ziehbar, type Buehne } from "./buehne";
import { nachtPfad } from "./Mondbild";

export interface Mondwerte {
  winkel: number;
  onWinkel: (w: number) => void;
  /** echte Abstände und Größen statt der Schulbuch-Zeichnung */
  echt: boolean;
  /** kleine Bilder am Ring: so sieht der Mond dort aus */
  bilder: boolean;
}

const BAHN = 6.2, BAHN_ECHT = 60.3, MOND_GROSS = 0.62, MOND_ECHT = 0.2725;

function phasenBild(winkel: number): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.translate(64, 64);
  g.fillStyle = "#efe9d9";
  g.beginPath(); g.arc(0, 0, 50, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#0b1224";
  g.fill(new Path2D(nachtPfad(winkel, 51)));
  g.strokeStyle = "rgba(148,163,184,0.7)"; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, 51, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.setScalar(0.95);
  return s;
}

export function baueMondBuehne(el: HTMLElement, z: { current: Mondwerte }): Buehne | null {
  return starteBuehne(el, [{
    kamera: [0.9, 15.5, 10.5], ziel: [0.9, 0, 0.35], oeffnung: 42, quer: 1.5, nah: 4, fern: 170, feld: (b, h) => ({ x: 0, y: 0, b, h }),
  }], b => {
    const [a] = b.ansichten;
    const { szene } = a;
    const zurSonne = new THREE.Vector3(1_000, 0, 0);
    sonnenlicht(szene, new THREE.Vector3(1, 0, 0), 0.22);

    const erde = baueKoerper(KOERPER_NACH_ID.erde, 1, b.texturen, 96);
    for (const m of erde.sonnenMaterialien) m.uniforms.sonne.value.copy(zurSonne);
    const nadel = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff5a5a }));
    const br = THREE.MathUtils.degToRad(ERFURT.breite), la = THREE.MathUtils.degToRad(ERFURT.laenge);
    nadel.position.set(Math.cos(br) * Math.cos(la), Math.sin(br), -Math.cos(br) * Math.sin(la)).multiplyScalar(1.02);
    erde.kugel.add(nadel);
    szene.add(erde.gruppe);

    const mond = baueKoerper(KOERPER_NACH_ID.mond, 1, b.texturen, 64);
    mond.achse.rotation.x = 0;
    szene.add(mond.gruppe);
    // die Hälfte, die zur Erde zeigt
    const sicht = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.035, 10, 72),
      new THREE.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: 0.9 }),
    );
    mond.gruppe.add(sicht);

    const bahn = linie(kreis(1), 0x9fb4d8, 0.55, 0);
    szene.add(bahn);
    const blick = linie([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)], 0x5cc8ff, 0.7, 0.02);
    szene.add(blick);

    const licht = strahlen(11.6, 1.9, [0], [-5.2, -2.6, 0, 2.6, 5.2]);
    szene.add(licht);
    const glanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: leuchtTextur(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    glanz.scale.setScalar(19);
    glanz.position.set(15.2, 0, 0);
    szene.add(glanz);
    const sSonne = a.schild("zur Sonne: 150 Mio. km", "text-amber-200");

    // Echter Abstand: dreißig Erden passen dazwischen.
    const kette = new THREE.InstancedMesh(new THREE.SphereGeometry(0.96, 20, 14), new THREE.MeshBasicMaterial({ color: 0x5fa8ff, transparent: true, opacity: 0.3, depthWrite: false }), 29);
    for (let i = 0; i < 29; i++) kette.setMatrixAt(i, new THREE.Matrix4().makeTranslation(2 * (i + 1), 0, 0));
    kette.frustumCulled = false;
    szene.add(kette);

    const ring = PHASEN.map(p => {
      const bild = phasenBild(p.winkel);
      szene.add(bild);
      return { winkel: p.winkel, bild, schild: a.schild(p.name, "text-[10px] text-slate-300") };
    });
    const sErde = a.schild("Erde"), sMond = a.schild("Mond", "text-sky-200"), sAbstand = a.schild("384 400 km = 30 Erden nebeneinander", "text-amber-200");

    ziehbar(b, a, () => mond.gruppe.position, w => z.current.onWinkel(rund(w)));

    let w = z.current.winkel, echt = z.current.echt ? 1 : 0, kameraAb = echt;
    return dt => {
      const soll = z.current;
      const rest = kurz(soll.winkel - w);
      w = Math.abs(rest) < 0.05 ? soll.winkel : rund(naehere(w, w + rest, dt * 1.6));
      echt = Math.abs((soll.echt ? 1 : 0) - echt) < 0.002 ? (soll.echt ? 1 : 0) : naehere(echt, soll.echt ? 1 : 0, dt * 0.5);
      // Exponentiell dazwischen: sonst springt der Maßstab am Anfang.
      const r = BAHN * Math.pow(BAHN_ECHT / BAHN, echt), rm = MOND_GROSS + (MOND_ECHT - MOND_GROSS) * echt;
      if (echt !== kameraAb) {
        // Die Kamera fährt mit dem Maßstab hinaus und wieder heran.
        a.kamera.position.multiplyScalar(Math.pow(BAHN_ECHT / BAHN, (echt - kameraAb) * 0.98));
        kameraAb = echt;
      }
      const bogen = THREE.MathUtils.degToRad(w);
      mond.gruppe.position.set(r * Math.cos(bogen), 0, -r * Math.sin(bogen));
      mond.achse.scale.setScalar(rm);
      sicht.scale.setScalar(rm);
      sicht.lookAt(0, 0, 0);
      // Gebundene Drehung: Länge 0 zeigt zur Erde.
      mond.kugel.rotation.y = bogen + Math.PI;
      // Erfurt unter den Mond drehen
      erde.kugel.rotation.y = bogen - la;
      bahn.scale.setScalar(r);
      blick.scale.setScalar(r - rm);
      blick.rotation.y = bogen;
      kette.rotation.y = bogen;
      kette.visible = echt === 1;
      const nahDran = echt < 0.5;
      licht.visible = glanz.visible = nahDran;
      sSonne.sichtbar = nahDran;
      sSonne.ort.set(9.9, 0, 6.4);
      for (const p of ring) {
        const g = THREE.MathUtils.degToRad(p.winkel);
        p.bild.position.set(r * 1.27 * Math.cos(g), 0, -r * 1.27 * Math.sin(g));
        p.bild.visible = nahDran && soll.bilder;
        p.schild.sichtbar = p.bild.visible;
        p.schild.ort.copy(p.bild.position).add(new THREE.Vector3(0, 0, 0.8));
      }
      sErde.ort.set(0, 0, 1.45);
      sErde.sichtbar = nahDran;
      sMond.ort.copy(mond.gruppe.position).add(new THREE.Vector3(0, 0, rm + 0.35 + echt * 2.5));
      sAbstand.sichtbar = !nahDran;
      sAbstand.ort.copy(mond.gruppe.position).multiplyScalar(0.5);
      return w !== soll.winkel || echt !== (soll.echt ? 1 : 0);
    };
  });
}
