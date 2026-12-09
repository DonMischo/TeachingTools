/**
 * Wassermodell in 3D (three.js): zwei gläserne Tanks auf gleicher Höhe, links
 * die Schiffschraube in ihrer Düse samt Antriebsmotor, rechts die Turbine, die
 * über ein Winkelgetriebe einen Bohrer dreht. Glasrohre mit Bläschen (Tempo ∝ I/A),
 * Schieberventile, Kugelhahn.
 *
 * Die Kamera ist orthografisch und schaut leicht von oben. Die Bildebene z = 0
 * liegt genau auf den SVG-Koordinaten (viewBox 1000 × 560), damit Elektrik,
 * Manometer und Beschriftungen aus Wassermodell.tsx deckungsgleich darüber liegen.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Pkt = [number, number];

/** Lage im SVG-Bild, gemeinsam mit Wassermodell.tsx. */
export const LAGE = {
  Y: 310,            // Hauptrohr
  RUECK: 480,        // Rückrohr
  BODEN: 520,
  PEGEL: 262,        // Wasserstand in beiden Fässern
  FASS1: { x: 70, y: 230, w: 150, h: 280 },
  FASS2: { x: 780, y: 230, w: 150, h: 280 },
  SCHRAUBE_X: 182,
  TURBINE_X: 818,
  BOHRER_X: 962,
  WERKSTUECK_Y: 440,
  EINSP_X: 700,      // Einspeisepumpe zwischen Rückrohr und Zuleitung
  PUMPE_Y: 400,
} as const;

export interface WasserBild {
  rohr: number;
  /** Rohrstücke (ohne Ventile) mit Druck und Durchfluss. */
  stuecke: { key: string; pts: Pkt[]; phi: number; strom: number }[];
  ventile: { cx: number; cy: number; o: number; phi: number }[];
  hahnOffen: boolean;
  /** Druck der Schraube (dreht sie) und Strom durch den Bohrer (dreht Turbine und Bohrer). */
  antrieb: number;
  strom: number;
  /** Einspeisung durch Solar/Wind (dreht Pumpe und Windrad). */
  einspeisung: number;
  /** Druck am Anschlusspunkt über der Grenze: Bohrer glüht. */
  ueber: boolean;
  uMax: number;
}

const NEIGUNG = 0.26;                     // Blick von oben (rad)
const N_BLASEN = 420, N_SPAENE = 40;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, -y, z);
const WEISS = new THREE.Color(0xffffff), SONNE = new THREE.Color(0xffd23f);

export class WasserSzene {
  private renderer: THREE.WebGLRenderer;
  private szene = new THREE.Scene();
  private kamera = new THREE.OrthographicCamera(0, 1000, 0, -560, 1, 4000);
  private bild = new THREE.Group();        // alles in SVG-Koordinaten (y nach unten → −y)
  private netz = new THREE.Group();        // Rohre und Ventile, wird beim Umbau neu gebaut
  private beobachter: ResizeObserver;
  private rahmen = 0;
  private letzte = 0;
  private z: WasserBild | null = null;
  private netzSchluessel = "";
  private wasserMat = new Map<string, THREE.MeshStandardMaterial>();
  private ventilTeile: { hals: THREE.Group; schieber: THREE.Mesh; rad: THREE.Group; mat: THREE.MeshStandardMaterial; cy: number; rc: number }[] = [];
  private hebel = new THREE.Group();
  private schraube = new THREE.Group();
  private kupplung = new THREE.Group();
  private turbine = new THREE.Group();
  private bohrer = new THREE.Group();
  private winkelSchraube = 0;
  private winkelTurbine = 0;
  private winkelEinsp = 0;
  private einspPumpe = new THREE.Group();
  private windRotor = new THREE.Group();
  private bohrStahl = new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: 0.85, roughness: 0.28, emissive: 0xff2a00, emissiveIntensity: 0 });
  private zeit = 0;
  private blasen: THREE.InstancedMesh;
  private phase = new Map<string, number>();
  private spaene: THREE.InstancedMesh;
  private sStand = Array.from({ length: N_SPAENE }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, alter: 99, dreh: 0 }));
  private hilf = new THREE.Object3D();
  private farbe = new THREE.Color();
  private stahl = new THREE.MeshStandardMaterial({ color: 0xb9c2cc, metalness: 0.85, roughness: 0.28 });
  private dunkel = new THREE.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.6, roughness: 0.4 });
  private messing = new THREE.MeshStandardMaterial({ color: 0xc9a14a, metalness: 0.9, roughness: 0.3 });
  private rot = new THREE.MeshStandardMaterial({ color: 0xd2382b, metalness: 0.2, roughness: 0.35 });
  private glas = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4fb, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false,
  });

  constructor(private buehne: HTMLElement, private beiVerlust: () => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = "absolute inset-0 w-full h-full";
    this.renderer.domElement.addEventListener("webglcontextlost", this.verloren);
    buehne.prepend(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.szene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.szene.environmentIntensity = 0.7;

    // Bildebene z = 0 bleibt deckungsgleich mit dem SVG: Kippen um x, y dafür strecken.
    this.kamera.position.set(0, 0, 2000);
    const kipp = new THREE.Group();
    kipp.rotation.x = NEIGUNG;
    this.bild.scale.y = 1 / Math.cos(NEIGUNG);
    kipp.add(this.bild);
    this.szene.add(kipp);

    this.szene.add(new THREE.HemisphereLight(0xf2f7ff, 0x7a6c5c, 0.9));
    const sonne = new THREE.DirectionalLight(0xffffff, 2.2);
    sonne.position.set(250, 400, 500);
    sonne.target.position.set(500, -LAGE.BODEN, 0);
    sonne.castShadow = true;
    sonne.shadow.mapSize.set(2048, 2048);
    Object.assign(sonne.shadow.camera, { left: -700, right: 700, top: 500, bottom: -500, near: 1, far: 2000 });
    sonne.shadow.radius = 6;
    this.bild.add(sonne, sonne.target);

    this.baueFest();
    this.bild.add(this.netz);

    const kugel = new THREE.SphereGeometry(1, 10, 8);
    this.blasen = new THREE.InstancedMesh(kugel, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.85 }), N_BLASEN);
    this.blasen.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N_BLASEN; i++) this.blasen.setColorAt(i, WEISS);
    this.blasen.count = 0;
    this.blasen.frustumCulled = false;
    this.bild.add(this.blasen);

    this.spaene = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 1.4, 2.5), new THREE.MeshStandardMaterial({ color: 0xe2b77a, roughness: 0.8 }), N_SPAENE);
    this.spaene.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.spaene.count = 0;
    this.spaene.frustumCulled = false;
    this.bild.add(this.spaene);

    this.beobachter = new ResizeObserver(() => this.groesse());
    this.beobachter.observe(buehne);
    this.groesse();
    this.rahmen = requestAnimationFrame(this.schleife);
  }

  private verloren = (ev: Event) => { ev.preventDefault(); this.beiVerlust(); };

  setze(z: WasserBild) {
    this.z = z;
    const schluessel = JSON.stringify([z.rohr, z.stuecke.map(s => [s.key, s.pts]), z.ventile.map(x => [x.cx, x.cy])]);
    if (schluessel !== this.netzSchluessel) { this.netzSchluessel = schluessel; this.baueNetz(z); }
    for (const s of z.stuecke) this.wasserMat.get(s.key)?.color.copy(this.druckFarbe(s.phi, z.uMax));
    z.ventile.forEach((x, i) => {
      const t = this.ventilTeile[i];
      if (!t) return;
      t.mat.color.copy(this.druckFarbe(x.phi, z.uMax));
      // Spalt unten: Höhe 2·rc·o, der Schieber kommt von oben bis an den Spalt.
      t.hals.scale.y = Math.max(0.02, x.o);
      t.hals.position.y = -t.cy - t.rc * (1 - x.o);
      t.schieber.position.y = -t.cy - t.rc + 2 * t.rc * x.o + t.rc;
      t.rad.rotation.y = x.o * Math.PI * 1.5;
    });
    this.hebel.rotation.y = z.hahnOffen ? 0 : Math.PI / 2;
  }

  /** Hell = wenig Druck, dunkel = viel Druck (wie im SVG). */
  private druckFarbe(phi: number, uMax: number) {
    const t = Math.min(1, Math.max(0, phi / uMax));
    return this.farbe.setHSL(208 / 360, 0.9, (68 - 40 * t) / 100);
  }

  // ── Feste Teile: Boden, Tanks, Schraube mit Motor, Turbine mit Bohrer ──
  private baueFest() {
    const { FASS1, FASS2, BODEN, PEGEL, Y, SCHRAUBE_X, TURBINE_X, BOHRER_X, WERKSTUECK_Y } = LAGE;
    const boden = new THREE.Mesh(new THREE.PlaneGeometry(1400, 500), new THREE.ShadowMaterial({ opacity: 0.22 }));
    boden.rotation.x = -Math.PI / 2;
    boden.position.set(500, -BODEN, 0);
    boden.receiveShadow = true;
    this.bild.add(boden);

    for (const f of [FASS1, FASS2]) this.bild.add(this.tank(f.x + f.w / 2, f.y, f.h, f.w / 2, PEGEL));

    // Schiffschraube in der Düse, Welle durch die linke Wand zum Motor
    this.bild.add(this.duese(SCHRAUBE_X, FASS1.x + FASS1.w, Y, +1));
    this.schraube.position.copy(v(SCHRAUBE_X, Y));
    this.schraube.add(this.rotor(3, 0xd9a93e, 1.0));
    this.bild.add(this.schraube);
    this.bild.add(this.welle(16, SCHRAUBE_X, Y));
    const motor = new THREE.Group();
    const gehaeuse = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 40, 40), new THREE.MeshStandardMaterial({ color: 0x2f6fb3, metalness: 0.45, roughness: 0.35 }));
    gehaeuse.rotation.z = Math.PI / 2;
    motor.add(gehaeuse);
    for (let k = -1; k <= 1; k++) {
      const rippe = new THREE.Mesh(new THREE.TorusGeometry(25, 1.6, 8, 40), this.stahl);
      rippe.rotation.y = Math.PI / 2;
      rippe.position.x = k * 12;
      motor.add(rippe);
    }
    const deckel = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 6, 32), this.dunkel);
    deckel.rotation.z = Math.PI / 2;
    deckel.position.x = -23;
    const fuss = new THREE.Mesh(new THREE.BoxGeometry(40, LAGE.BODEN - Y - 25, 34), this.dunkel);
    fuss.position.y = -(LAGE.BODEN - Y - 25) / 2 - 22;
    motor.add(deckel, fuss);
    motor.position.copy(v(34, Y));
    motor.traverse(o => { o.castShadow = true; });
    this.bild.add(motor);
    // Kupplung zwischen Motor und Tank: dreht sichtbar mit
    const scheibe = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 5, 6), this.messing);
    scheibe.rotation.z = Math.PI / 2;
    this.kupplung.add(scheibe);
    this.kupplung.position.copy(v(62, Y));
    this.bild.add(this.kupplung);

    // Turbine in der Einlaufdüse, Welle durch die rechte Wand zum Winkelgetriebe
    this.bild.add(this.duese(TURBINE_X, FASS2.x, Y, -1));
    this.turbine.position.copy(v(TURBINE_X, Y));
    this.turbine.add(this.rotor(5, 0xe8762a, -0.9));
    this.bild.add(this.turbine);
    this.bild.add(this.welle(TURBINE_X, BOHRER_X - 10, Y));
    const getriebe = new THREE.Mesh(new THREE.BoxGeometry(26, 26, 26), this.dunkel);
    getriebe.position.copy(v(BOHRER_X, Y));
    getriebe.castShadow = true;
    this.bild.add(getriebe);
    // Bohrfutter + Spiralbohrer, Werkstück auf einem Sockel
    const futter = new THREE.Mesh(new THREE.CylinderGeometry(9, 7, 24, 24), this.stahl);
    futter.position.y = -12;
    const bit = this.spiralbohrer(WERKSTUECK_Y - Y - 30, 5.5);
    bit.position.y = -24;
    this.bohrer.add(futter, bit);
    this.bohrer.position.copy(v(BOHRER_X, Y + 13));
    this.bohrer.traverse(o => { o.castShadow = true; });
    this.bild.add(this.bohrer);
    const holz = new THREE.MeshStandardMaterial({ color: 0xc8955a, roughness: 0.75 });
    const brett = new THREE.Mesh(new THREE.BoxGeometry(56, 24, 50), holz);
    brett.position.copy(v(BOHRER_X, WERKSTUECK_Y + 12));
    const sockel = new THREE.Mesh(new THREE.CylinderGeometry(10, 16, BODEN - WERKSTUECK_Y - 24, 24), this.dunkel);
    sockel.position.copy(v(BOHRER_X, (BODEN + WERKSTUECK_Y + 24) / 2));
    brett.castShadow = sockel.castShadow = true;
    this.bild.add(brett, sockel);
    this.baueEinspeiser();
  }

  /** Einspeisepumpe zwischen Rückrohr und Zuleitung, angetrieben von Solarmodul und Windrad. */
  private baueEinspeiser() {
    const { EINSP_X: x, PUMPE_Y: y, BODEN } = LAGE;
    const gehaeuse = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 22, 36), new THREE.MeshStandardMaterial({ color: 0x2e9e5b, metalness: 0.4, roughness: 0.35 }));
    gehaeuse.rotation.x = Math.PI / 2;
    gehaeuse.position.copy(v(x, y, -4));
    const fenster = new THREE.Mesh(new THREE.CircleGeometry(15, 32), this.glas);
    fenster.position.copy(v(x, y, 7.5));
    fenster.renderOrder = 6;
    // Laufrad hinter dem Fenster: Achse zum Betrachter, damit man es drehen sieht
    const rad = this.rotor(5, 0xffd23f, 0.7);
    rad.scale.setScalar(0.6);
    rad.rotation.y = Math.PI / 2;
    this.einspPumpe.add(rad);
    this.einspPumpe.position.copy(v(x, y, 4));
    gehaeuse.castShadow = true;
    this.bild.add(gehaeuse, this.einspPumpe, fenster);

    // Solarmodul auf Ständer links der Pumpe
    const zellen = document.createElement("canvas");
    zellen.width = 128; zellen.height = 80;
    const c = zellen.getContext("2d");
    if (c) {
      c.fillStyle = "#14306b"; c.fillRect(0, 0, 128, 80);
      c.strokeStyle = "#7fa7e6"; c.lineWidth = 1.5;
      for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo((i * 128) / 6, 0); c.lineTo((i * 128) / 6, 80); c.stroke(); }
      for (let j = 1; j < 4; j++) { c.beginPath(); c.moveTo(0, (j * 80) / 4); c.lineTo(128, (j * 80) / 4); c.stroke(); }
    }
    const tex = new THREE.CanvasTexture(zellen);
    tex.colorSpace = THREE.SRGBColorSpace;
    const modul = new THREE.Group();
    const platte = new THREE.Mesh(new THREE.BoxGeometry(58, 36, 2.5), [this.stahl, this.stahl, this.stahl, this.stahl,
      new THREE.MeshStandardMaterial({ map: tex, metalness: 0.3, roughness: 0.25 }), this.stahl]);
    platte.rotation.x = -0.75;                 // schräg zur Sonne
    modul.add(platte);
    const pfosten = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, BODEN - 440, 10), this.dunkel);
    pfosten.position.y = -(BODEN - 440) / 2;
    modul.add(pfosten);
    modul.position.copy(v(x - 52, 440, -10));
    modul.traverse(o => { o.castShadow = true; });
    this.bild.add(modul);

    // Windrad rechts dahinter
    const hoehe = 365;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(2, 3.5, BODEN - hoehe, 12), new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.5 }));
    mast.position.copy(v(x + 50, (BODEN + hoehe) / 2, -40));
    const gondel = new THREE.Mesh(new THREE.CapsuleGeometry(3.5, 9, 4, 12), mast.material);
    gondel.rotation.x = Math.PI / 2;
    gondel.position.copy(v(x + 50, hoehe, -36));
    const blatt = new THREE.BoxGeometry(3, 26, 1);
    blatt.translate(0, 14, 0);
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(blatt, mast.material);
      b.rotation.z = (k * 2 * Math.PI) / 3;
      this.windRotor.add(b);
    }
    this.windRotor.position.copy(v(x + 50, hoehe, -30));
    mast.castShadow = gondel.castShadow = true;
    this.windRotor.traverse(o => { o.castShadow = true; });
    this.bild.add(mast, gondel, this.windRotor);
  }

  private tank(cx: number, oben: number, h: number, r: number, pegel: number) {
    const g = new THREE.Group();
    const mitte = -(oben + h / 2);
    const wand = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), this.glas);
    wand.position.set(cx, mitte, 0);
    wand.renderOrder = 2;
    const tief = oben + h;
    const wasser = new THREE.Mesh(
      new THREE.CylinderGeometry(r - 3, r - 3, tief - pegel, 64),
      new THREE.MeshPhysicalMaterial({ color: 0x1677d2, transparent: true, opacity: 0.5, roughness: 0.15, envMapIntensity: 0.4, depthWrite: false }),
    );
    wasser.position.set(cx, -(pegel + tief) / 2, 0);
    wasser.renderOrder = 1;
    const boden = new THREE.Mesh(new THREE.CylinderGeometry(r + 4, r + 6, 10, 64), this.dunkel);
    boden.position.set(cx, -tief + 5, 0);
    boden.castShadow = true;
    g.add(wand, wasser, boden);
    for (const y of [oben, oben + h * 0.35, oben + h * 0.72]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 1.5, 2.4, 10, 64), this.stahl);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, -y, 0);
      ring.castShadow = true;
      g.add(ring);
    }
    return g;
  }

  /** Düse um Schraube/Turbine, verjüngt sich zur Tankwand hin. richtung: +1 = Wand rechts. */
  private duese(x: number, wand: number, y: number, richtung: 1 | -1) {
    const g = new THREE.Group();
    const rohr = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 44, 40, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
    rohr.renderOrder = 3;
    rohr.rotation.z = Math.PI / 2;
    rohr.position.copy(v(x, y));
    const lippe = new THREE.Mesh(new THREE.TorusGeometry(30, 3, 10, 40), this.stahl);
    lippe.rotation.y = Math.PI / 2;
    lippe.position.copy(v(x - richtung * 22, y));
    const kegelLaenge = Math.abs(wand - (x + richtung * 22));
    const kegel = new THREE.Mesh(new THREE.CylinderGeometry(30, 14, kegelLaenge, 40, 1, true), rohr.material);
    kegel.renderOrder = 3;
    kegel.rotation.z = richtung * Math.PI / 2;   // weites Ende zur Düse, enges zur Wand
    kegel.position.copy(v(x + richtung * (22 + kegelLaenge / 2), y));
    g.add(rohr, lippe, kegel);
    return g;
  }

  private welle(x1: number, x2: number, y: number) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, Math.abs(x2 - x1), 16), this.stahl);
    w.rotation.z = Math.PI / 2;
    w.position.copy(v((x1 + x2) / 2, y));
    return w;
  }

  /**
   * Rotor mit Achse entlang x: die Schiffschraube (3 Blätter, Messing) und die
   * Turbine (5 Blätter, orange) sind dieselbe Maschine — einmal treibend, einmal getrieben.
   * Die Rotoren werden nach dem Wasser gezeichnet, damit sie klar zu sehen sind.
   */
  private rotor(blaetter: number, farbe: number, steigung: number) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: farbe, metalness: 0.6, roughness: 0.3, emissive: farbe, emissiveIntensity: 0.18, transparent: true, opacity: 1 });
    const nabe = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 14), mat);
    nabe.scale.set(1.6, 1, 1);
    g.add(nabe);
    const form = new THREE.Shape();
    form.moveTo(0, -5);
    form.bezierCurveTo(10, -10, 26, -9, 27, 0);
    form.bezierCurveTo(26, 9, 10, 11, 0, 5);
    form.closePath();
    const blattGeo = new THREE.ExtrudeGeometry(form, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 2, curveSegments: 16 });
    blattGeo.translate(0, 0, -0.8);
    for (let k = 0; k < blaetter; k++) {
      const arm = new THREE.Group();
      arm.rotation.x = (k * 2 * Math.PI) / blaetter;
      const blatt = new THREE.Mesh(blattGeo, mat);
      blatt.rotation.set(0, 0, Math.PI / 2);   // Blatt zeigt nach außen (+y)
      blatt.rotateX(steigung);                  // Blattfläche schräg zur Achse
      arm.add(blatt);
      g.add(arm);
    }
    g.traverse(o => { o.castShadow = true; o.renderOrder = 5; });
    return g;
  }

  /** Spiralbohrer: Querschnitt mit zwei Nuten, entlang der Achse verdrillt. Spitze zeigt nach −y. */
  private spiralbohrer(laenge: number, r: number) {
    const g = new THREE.Group();
    const form = new THREE.Shape();
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const w = (i / n) * Math.PI * 2;
      // Zwei Stege, dazwischen tiefe Nuten
      const rr = r * (0.42 + 0.58 * Math.pow(Math.abs(Math.cos(w)), 0.6));
      const p = [rr * Math.cos(w), rr * Math.sin(w)] as const;
      if (i === 0) form.moveTo(...p); else form.lineTo(...p);
    }
    const lauf = laenge - 8;
    const geo = new THREE.ExtrudeGeometry(form, { depth: lauf, steps: 60, bevelEnabled: false, curveSegments: 4 });
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = (z / 26) * Math.PI;           // eine halbe Drehung je 26 px
      pos.setXY(i, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
    }
    geo.computeVertexNormals();
    geo.rotateX(Math.PI / 2);                 // z → −y
    const lauf3 = new THREE.Mesh(geo, this.bohrStahl);
    const spitze = new THREE.Mesh(new THREE.ConeGeometry(r, 8, 16), this.bohrStahl);
    spitze.rotation.x = Math.PI;
    spitze.position.y = -lauf - 4;
    g.add(lauf3, spitze);
    return g;
  }

  // ── Rohrnetz und Ventile (hängen von Rohrdicke und Aufbau ab) ──
  private baueNetz(z: WasserBild) {
    entsorge(this.netz, [this.stahl, this.dunkel, this.messing, this.rot, this.glas]);
    this.netz.clear();
    this.wasserMat.clear();
    this.ventilTeile = [];
    const W = 8 + 5 * z.rohr, ro = W / 2, rc = (W - 5) / 2;
    const rohrGeo = new THREE.CylinderGeometry(ro, ro, 1, 28, 1, true);
    const kernGeo = new THREE.CylinderGeometry(rc, rc, 1, 20);
    const kugelAussen = new THREE.SphereGeometry(ro, 24, 16), kugelKern = new THREE.SphereGeometry(rc, 16, 12);
    const flansch = new THREE.CylinderGeometry(ro + 3.5, ro + 3.5, 6, 28);
    const oben = new THREE.Vector3(0, 1, 0);
    const stueck = (a: THREE.Vector3, b: THREE.Vector3, geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      const d = b.clone().sub(a);
      m.scale.y = d.length();
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(oben, d.normalize());
      return m;
    };
    for (const s of z.stuecke) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 0.3, transparent: true, opacity: 0.92 });
      this.wasserMat.set(s.key, mat);
      const p = s.pts.map(([x, y]) => v(x, y));
      for (let i = 0; i + 1 < p.length; i++) {
        const glas = stueck(p[i], p[i + 1], rohrGeo, this.glas);
        glas.renderOrder = 2;
        this.netz.add(glas, stueck(p[i], p[i + 1], kernGeo, mat));
      }
      for (let i = 1; i + 1 < p.length; i++) {
        const k = new THREE.Mesh(kugelKern, mat); k.position.copy(p[i]);
        const a = new THREE.Mesh(kugelAussen, this.glas); a.position.copy(p[i]); a.renderOrder = 2;
        this.netz.add(k, a);
      }
      for (const [i, j] of [[0, 1], [p.length - 1, p.length - 2]]) {
        const d = p[j].clone().sub(p[i]).normalize();
        const f = new THREE.Mesh(flansch, this.stahl);
        f.position.copy(p[i]).addScaledVector(d, 3);
        f.quaternion.setFromUnitVectors(oben, d);
        f.castShadow = true;
        this.netz.add(f);
      }
    }

    // Schieberventile
    for (const x of z.ventile) {
      const g = new THREE.Group();
      const yW = -x.cy;
      const gehaeuse = new THREE.Mesh(new THREE.CylinderGeometry(ro + 7, ro + 7, 58, 32, 1, true), this.glas);
      gehaeuse.rotation.z = Math.PI / 2;
      gehaeuse.position.set(x.cx, yW, 0);
      gehaeuse.renderOrder = 2;
      g.add(gehaeuse);
      for (const dx of [-31, 31]) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(ro + 10, ro + 10, 8, 32), this.messing);
        f.rotation.z = Math.PI / 2;
        f.position.set(x.cx + dx, yW, 0);
        f.castShadow = true;
        g.add(f);
      }
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 0.3, transparent: true, opacity: 0.92 });
      const hals = new THREE.Group();
      const kern = new THREE.Mesh(new THREE.CylinderGeometry(rc, rc, 60, 20), mat);
      kern.rotation.z = Math.PI / 2;
      hals.add(kern);
      hals.position.x = x.cx;
      const schieber = new THREE.Mesh(new THREE.BoxGeometry(7, 2 * rc, 2 * ro + 10), this.stahl);
      schieber.position.x = x.cx;
      const aufsatz = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 2 * rc + 8, 20), this.messing);
      aufsatz.position.set(x.cx, yW + ro + 7 + rc + 2, 0);
      const spindel = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 12, 10), this.stahl);
      const radY = yW + ro + 7 + 2 * rc + 18;
      spindel.position.set(x.cx, radY - 6, 0);
      const rad = new THREE.Group();
      const reif = new THREE.Mesh(new THREE.TorusGeometry(15, 2.6, 10, 36), this.rot);
      reif.rotation.x = Math.PI / 2;
      rad.add(reif);
      for (let k = 0; k < 3; k++) {
        const speiche = new THREE.Mesh(new THREE.BoxGeometry(30, 2.4, 2.4), this.rot);
        speiche.rotation.y = (k * Math.PI) / 3;
        rad.add(speiche);
      }
      rad.position.set(x.cx, radY, 0);
      g.add(hals, schieber, aufsatz, spindel, rad);
      g.traverse(o => { if (o !== gehaeuse) o.castShadow = true; });
      this.netz.add(g);
      this.ventilTeile.push({ hals, schieber, rad, mat, cy: x.cy, rc });
    }

    // T-Stücke der Einspeisung
    for (const ty of [LAGE.Y, LAGE.RUECK]) {
      const t = new THREE.Mesh(new THREE.SphereGeometry(ro + 4, 20, 14), this.stahl);
      t.position.copy(v(LAGE.EINSP_X, ty));
      t.castShadow = true;
      this.netz.add(t);
    }

    // Kugelhahn im Rückrohr: Hebel längs = offen, quer = zu
    const hy = -LAGE.RUECK;
    const kugel = new THREE.Mesh(new THREE.SphereGeometry(ro + 8, 28, 20), this.messing);
    kugel.scale.set(1.25, 1, 1);
    kugel.position.set(500, hy, 0);
    const hals = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 14, 12), this.messing);
    hals.position.set(500, hy + ro + 12, 0);
    this.hebel = new THREE.Group();
    const griff = new THREE.Mesh(new THREE.BoxGeometry(46, 4, 7), this.rot);
    griff.position.x = 18;
    this.hebel.add(griff);
    this.hebel.position.set(500, hy + ro + 20, 0);
    kugel.castShadow = hals.castShadow = griff.castShadow = true;
    this.netz.add(kugel, hals, this.hebel);
    if (this.z) this.hebel.rotation.y = this.z.hahnOffen ? 0 : Math.PI / 2;
  }

  private groesse() {
    const w = this.buehne.clientWidth, h = this.buehne.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
  }

  private schleife = (jetzt: number) => {
    if (this.rahmen < 0) return;
    const dt = Math.min(0.05, this.letzte ? (jetzt - this.letzte) / 1000 : 0);
    this.letzte = jetzt;
    this.schritt(dt);
    this.renderer.render(this.szene, this.kamera);
    this.rahmen = requestAnimationFrame(this.schleife);
  };

  private schritt(dt: number) {
    const z = this.z;
    if (!z) return;
    // Schraube dreht mit dem Antrieb — auch bei geschlossenem Hahn (Druck ohne Strom).
    this.winkelSchraube += Math.min(16, 1.3 * z.antrieb) * dt;
    this.schraube.rotation.x = this.winkelSchraube;
    this.kupplung.rotation.x = this.winkelSchraube;
    // Turbine und Bohrer drehen nur, wenn Wasser fließt.
    this.winkelTurbine += Math.min(18, 5 * z.strom) * dt;
    this.turbine.rotation.x = -this.winkelTurbine;
    this.bohrer.rotation.y = this.winkelTurbine * 1.4;
    this.winkelEinsp += Math.min(18, 4 * z.einspeisung) * dt;
    this.einspPumpe.rotation.z = -this.winkelEinsp;
    this.windRotor.rotation.z = -this.winkelEinsp * 0.6;
    // Überspannung: Bohrer glüht pulsierend
    this.zeit += dt;
    this.bohrStahl.emissiveIntensity = z.ueber ? 0.5 + 0.35 * Math.sin(this.zeit * 9) : 0;

    // Bläschen in den Rohren: v ∝ I / A
    const rc = (8 + 5 * z.rohr - 5) / 2;
    let n = 0;
    for (const s of z.stuecke) {
      if (Math.abs(s.strom) < 1e-6) continue;
      const pts = s.pts;
      const laengen: number[] = [];
      let L = 0;
      for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); laengen.push(l); L += l; }
      const tempo = Math.sign(s.strom) * Math.min(400, (160 * Math.abs(s.strom)) / (z.rohr * z.rohr));
      const ph = ((((this.phase.get(s.key) ?? 0) + tempo * dt) % 22) + 22) % 22;
      const farbe = s.key === "einsp" ? SONNE : WEISS;
      this.phase.set(s.key, ph);
      for (let d = ph, k = 0; d < L && n < N_BLASEN; d += 22, k++) {
        let rest = d, i = 0;
        while (i < laengen.length - 1 && rest > laengen[i]) { rest -= laengen[i]; i++; }
        const t = laengen[i] ? rest / laengen[i] : 0;
        const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
        // feste, kleine Versätze je Bläschen, damit es nicht wie eine Perlenkette aussieht
        const q = Math.sin(k * 12.9898 + s.key.length * 78.233) * 43758.5;
        const j1 = (q - Math.floor(q)) - 0.5, j2 = Math.sin(k * 3.7) * 0.5;
        const quer = Math.abs(pts[i + 1][0] - pts[i][0]) > Math.abs(pts[i + 1][1] - pts[i][1]);
        this.hilf.position.set(x + (quer ? 0 : j1 * rc), -(y + (quer ? j1 * rc : 0)), j2 * rc + rc * 0.25);
        this.hilf.scale.setScalar(Math.max(1.2, rc * 0.28));
        this.hilf.updateMatrix();
        this.blasen.setColorAt(n, farbe);
        this.blasen.setMatrixAt(n++, this.hilf.matrix);
      }
    }
    this.blasen.count = n;
    this.blasen.instanceMatrix.needsUpdate = true;
    if (this.blasen.instanceColor) this.blasen.instanceColor.needsUpdate = true;

    // Späne am Bohrer
    const bohrt = z.strom > 0.05;   // z.strom = Strom durch den Bohrer
    let m = 0;
    for (const sp of this.sStand) {
      sp.alter += dt;
      if (sp.alter > 0.9 && bohrt && Math.random() < z.strom * dt * 6) {
        const w = Math.random() * Math.PI * 2, tempo = 40 + 50 * Math.random();
        Object.assign(sp, { x: LAGE.BOHRER_X, y: -LAGE.WERKSTUECK_Y + 2, z: 0, vx: Math.cos(w) * tempo, vy: 50 + 60 * Math.random(), vz: Math.sin(w) * tempo, alter: 0, dreh: Math.random() * 6 });
      }
      if (sp.alter > 0.9) continue;
      sp.vy -= 400 * dt;
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
      this.hilf.position.set(sp.x, sp.y, sp.z);
      this.hilf.rotation.set(sp.dreh + sp.alter * 9, sp.alter * 7, 0);
      this.hilf.scale.setScalar(1);
      this.hilf.updateMatrix();
      this.spaene.setMatrixAt(m++, this.hilf.matrix);
    }
    this.hilf.rotation.set(0, 0, 0);
    this.spaene.count = m;
    this.spaene.instanceMatrix.needsUpdate = true;
  }

  /** Bild als PNG (zum Prüfen). */
  bildDaten() { this.renderer.render(this.szene, this.kamera); return this.renderer.domElement.toDataURL("image/png"); }

  entsorgen() {
    cancelAnimationFrame(this.rahmen);
    this.rahmen = -1;
    this.beobachter.disconnect();
    this.renderer.domElement.removeEventListener("webglcontextlost", this.verloren);
    entsorge(this.szene, []);
    this.szene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

/** Gibt Geometrien und Materialien frei; geteilte Materialien in `behalten` bleiben. */
function entsorge(o: THREE.Object3D, behalten: THREE.Material[]) {
  o.traverse(k => {
    const m = k as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) if (!behalten.includes(x)) x.dispose();
  });
}
