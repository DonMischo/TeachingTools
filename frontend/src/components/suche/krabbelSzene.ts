/**
 * Das Netz bei Nacht in 3D (three.js): Seiten als schwebende Blätter, nach Themen gehäuft und gefärbt,
 * Links als Lichtfäden, dazu der Crawler als kleiner Roboter-Käfer, der von Seite zu Seite läuft.
 * Die Szene zeigt nur, was sie bekommt: Welche Seite der Crawler gerade besucht und was er kennt,
 * rechnet Maschine.tsx (lib/suche/krabbeln.ts). Eigene dunkle Bühne, in jedem Theme gleich.
 */
import * as THREE from "three";

export type KnotenInfo = { id: string; x: number; z: number; gruppe: string; anzeige: boolean };
export type KrabbelZustand = {
  /** je Seite: 0 unbekannt, 1 bekannt, 2 besucht */
  stand: Map<string, 0 | 1 | 2>;
  /** die Seite, die der Crawler gerade besucht */
  aktuell: string | null;
  /** die Seite, über deren Link er sie gefunden hat (Startseiten: null) */
  von: string | null;
  /** Sekunden für den Weg dorthin; 0 = sofort (weniger Bewegung gewünscht) */
  dauer: number;
};

export const webglDa = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

const NACHT = 0x070b18;
const GRUPPE: Record<string, number> = { ig: 0x4ade80, ta: 0x2dd4bf, mo: 0x818cf8, fa: 0xfb923c, bi: 0xfacc15, ma: 0xf472b6, wa: 0x94a3b8 };
const DUNKEL = new THREE.Color(0x34406e), BEKANNT = new THREE.Color(0x5a6cb0), BERNSTEIN = new THREE.Color(0xfbbf24), FADEN = new THREE.Color(0x2e3d74);
const HOCH = 0.36;                          // Höhe, in der die Blätter schweben
const weich = (t: number) => t * t * (3 - 2 * t);

/** Runder Lichtfleck als Textur (für Glimmen am Boden). */
function fleck(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  v.addColorStop(0, "rgba(255,255,255,1)"); v.addColorStop(0.35, "rgba(255,255,255,0.35)"); v.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = v; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Stab zwischen zwei Punkten (Beine des Käfers). */
function stab(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Mesh {
  const l = a.distanceTo(b);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, l, 8), m);
  s.position.copy(a).add(b).multiplyScalar(0.5);
  s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return s;
}

type Blatt = {
  info: KnotenInfo; gruppe: THREE.Group; farbe: THREE.Color;
  blatt: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  zeilen: THREE.MeshBasicMaterial; ring: THREE.MeshBasicMaterial; glimm: THREE.MeshBasicMaterial;
  muenze: THREE.Mesh | null; ziel: number; a: number; phase: number;
};

export class KrabbelSzene {
  /** Sprechblase über dem Crawler: wird je Bild an seine Stelle geschoben (`data-da` = angekommen). */
  blase: HTMLElement | null = null;

  private renderer: THREE.WebGLRenderer;
  private szene = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  private beobachter: ResizeObserver;
  private rahmen = 0;
  private uhr = new THREE.Clock();
  private blaetter = new Map<string, Blatt>();
  private kanten: [Blatt, Blatt][] = [];
  private faeden: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private pulse: THREE.InstancedMesh;
  private staub: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private kaefer = new THREE.Group();
  private beine: THREE.Group[] = [];
  private fuehler: THREE.Mesh;
  private abtasten: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private tastZeit = -1;
  private reise: { punkte: THREE.Vector3[]; gehen: boolean; t0: number; dauer: number } | null = null;
  private wartend: { id: string; ziel: 0 | 1 | 2 }[] = [];
  private aktuell: string | null = null;
  private mitte = new THREE.Vector3(0, 0, 0.3);
  private ecken: THREE.Vector3[] = [];
  private abstand = 16;
  private hilf = new THREE.Object3D();
  private textur = fleck();

  constructor(private halter: HTMLElement, knoten: KnotenInfo[], kanten: [string, string][]) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(NACHT);
    Object.assign(this.renderer.domElement.style, { display: "block", width: "100%", height: "100%" });
    halter.prepend(this.renderer.domElement);
    this.szene.fog = new THREE.FogExp2(NACHT, 0.012);
    // Was ins Bild passen muss: alle Seiten mit etwas Rand, dazu Platz für den Crawler nach oben
    const xs = knoten.map(k => k.x), zs = knoten.map(k => k.z);
    const x0 = Math.min(...xs) - 0.9, x1 = Math.max(...xs) + 0.9, z0 = Math.min(...zs) - 0.9, z1 = Math.max(...zs) + 0.9;
    this.mitte.set((x0 + x1) / 2, 0, (z0 + z1) / 2 + 0.2);
    this.ecken = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].flatMap(([x, z]) => [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 1.5, z)]);

    this.szene.add(new THREE.AmbientLight(0xb4c2ff, 1.5));
    const oben = new THREE.DirectionalLight(0xffffff, 1.1);
    oben.position.set(3, 10, 6);
    this.szene.add(oben);

    // Boden: feines Raster, darüber je Thema ein farbiger Lichtfleck
    const raster = new THREE.GridHelper(48, 48, 0x23336a, 0x121b3a);
    raster.position.y = -0.02;
    (raster.material as THREE.Material).transparent = true;
    (raster.material as THREE.Material).opacity = 0.7;
    this.szene.add(raster);
    const flach = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const lichtfleck = (farbe: THREE.ColorRepresentation, deckung: number) =>
      new THREE.MeshBasicMaterial({ map: this.textur, color: farbe, transparent: true, opacity: deckung, blending: THREE.AdditiveBlending, depthWrite: false });
    const haufen = new Map<string, KnotenInfo[]>();
    for (const k of knoten) haufen.set(k.gruppe, [...(haufen.get(k.gruppe) ?? []), k]);
    for (const [g, liste] of haufen) {
      if (g === "wa") continue;
      const x = liste.reduce((s, k) => s + k.x, 0) / liste.length, z = liste.reduce((s, k) => s + k.z, 0) / liste.length;
      const f = new THREE.Mesh(flach, lichtfleck(GRUPPE[g] ?? 0xffffff, 0.24));
      f.position.set(x, 0.01, z); f.scale.setScalar(9.5);
      this.szene.add(f);
    }

    // Seiten: ein Blatt mit Kopfzeile und zwei Textzeilen, darunter Ring (bekannt) und Glimmen (besucht)
    const blattGeo = new THREE.BoxGeometry(0.66, 0.07, 0.86);
    const randGeo = new THREE.EdgesGeometry(blattGeo);
    const rand = new THREE.LineBasicMaterial({ color: 0x8ea2ff, transparent: true, opacity: 0.55 });
    const zeileGeo = new THREE.BoxGeometry(1, 0.012, 1);
    const ringGeo = new THREE.RingGeometry(0.56, 0.68, 48).rotateX(-Math.PI / 2);
    const muenzGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.045, 28).rotateX(Math.PI / 2);
    const gold = new THREE.MeshStandardMaterial({ color: 0xfcd34d, emissive: 0xb45309, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.25 });
    knoten.forEach((info, i) => {
      const farbe = new THREE.Color(GRUPPE[info.gruppe] ?? 0x94a3b8);
      const gruppe = new THREE.Group();
      gruppe.position.set(info.x, 0, info.z);
      gruppe.rotation.y = ((i * 37) % 11 - 5) * 0.05;
      const blatt = new THREE.Mesh(blattGeo, new THREE.MeshStandardMaterial({ color: DUNKEL.clone(), emissive: farbe.clone(), emissiveIntensity: 0, roughness: 0.5, metalness: 0.15, transparent: true, opacity: 0.4 }));
      blatt.position.y = HOCH;
      blatt.add(new THREE.LineSegments(randGeo, rand));
      const zeilen = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      for (const [b, t, z] of [[0.5, 0.13, -0.27], [0.5, 0.05, -0.05], [0.36, 0.05, 0.1], [0.44, 0.05, 0.25]] as const) {
        const m = new THREE.Mesh(zeileGeo, zeilen);
        m.scale.set(b, 1, t); m.position.set(b === 0.36 ? -0.07 : b === 0.44 ? -0.03 : 0, 0.042, z);
        blatt.add(m);
      }
      const ring = new THREE.MeshBasicMaterial({ color: BERNSTEIN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const r = new THREE.Mesh(ringGeo, ring);
      r.position.y = 0.03;
      const glimm = lichtfleck(farbe, 0);
      const g = new THREE.Mesh(flach, glimm);
      g.position.y = 0.02; g.scale.setScalar(2.6);
      let muenze: THREE.Mesh | null = null;
      if (info.anzeige) {
        muenze = new THREE.Mesh(muenzGeo, gold);
        muenze.position.y = HOCH + 0.62;
        gruppe.add(muenze);
      }
      gruppe.add(blatt, r, g);
      this.szene.add(gruppe);
      this.blaetter.set(info.id, { info, gruppe, farbe, blatt, zeilen, ring, glimm, muenze, ziel: 0, a: 0, phase: i * 1.7 });
    });

    // Links: Lichtfäden in halber Höhe, dazu wandernde Lichtpunkte auf den Fäden besuchter Seiten
    for (const [a, b] of kanten) {
      const von = this.blaetter.get(a), nach = this.blaetter.get(b);
      if (von && nach) this.kanten.push([von, nach]);
    }
    const ort = new Float32Array(this.kanten.length * 6), ton = new Float32Array(this.kanten.length * 6);
    this.kanten.forEach(([a, b], i) => { ort.set([a.info.x, HOCH, a.info.z, b.info.x, HOCH, b.info.z], i * 6); });
    const fadenGeo = new THREE.BufferGeometry();
    fadenGeo.setAttribute("position", new THREE.BufferAttribute(ort, 3));
    fadenGeo.setAttribute("color", new THREE.BufferAttribute(ton, 3));
    this.faeden = new THREE.LineSegments(fadenGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85 }));
    this.szene.add(this.faeden);
    this.pulse = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), this.kanten.length);
    this.pulse.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pulse.frustumCulled = false;
    this.szene.add(this.pulse);

    // Schwebeteilchen
    const N = 240, sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) sp.set([(Math.random() - 0.5) * 22, Math.random() * 5, (Math.random() - 0.5) * 15], i * 3);
    const staubGeo = new THREE.BufferGeometry();
    staubGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.staub = new THREE.Points(staubGeo, new THREE.PointsMaterial({ color: 0x9db8ff, size: 0.07, map: this.textur, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.szene.add(this.staub);

    // Der Crawler: gepanzerter Käfer mit sechs Beinen, Leuchtaugen und Fühler; er trägt sein eigenes Licht
    const panzer = new THREE.MeshStandardMaterial({ color: 0x24304f, metalness: 0.75, roughness: 0.28, emissive: 0x0e4a55, emissiveIntensity: 0.55 });
    const leucht = new THREE.MeshBasicMaterial({ color: 0x7df9ff });
    const rumpf = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 18), panzer);
    rumpf.scale.set(1, 0.6, 1.2); rumpf.position.y = 0.56;
    const naht = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.022, 8, 40), leucht);
    naht.rotation.x = Math.PI / 2; naht.scale.set(1, 1.2, 1); naht.position.y = 0.56;
    const ruecken = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.7), leucht);
    ruecken.position.y = 0.765;
    const kopf = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 14), panzer);
    kopf.position.set(0, 0.54, 0.43);
    const augeGeo = new THREE.SphereGeometry(0.055, 12, 10);
    const auge1 = new THREE.Mesh(augeGeo, leucht), auge2 = new THREE.Mesh(augeGeo, leucht);
    auge1.position.set(0.09, 0.6, 0.58); auge2.position.set(-0.09, 0.6, 0.58);
    const stiel = stab(new THREE.Vector3(0, 0.7, 0.4), new THREE.Vector3(0, 1.08, 0.62), 0.014, panzer);
    this.fuehler = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff6ad5 }));
    this.fuehler.position.set(0, 1.1, 0.63);
    this.kaefer.add(rumpf, naht, ruecken, kopf, auge1, auge2, stiel, this.fuehler);
    for (const seite of [1, -1]) for (const z of [0.3, 0, -0.3]) {
      const bein = new THREE.Group();
      bein.position.set(seite * 0.27, 0.52, z);
      const knie = new THREE.Vector3(seite * 0.34, 0.3, z * 0.4), fuss = new THREE.Vector3(seite * 0.55, -0.5, z * 0.75);
      bein.add(stab(new THREE.Vector3(), knie, 0.03, panzer), stab(knie, fuss, 0.024, panzer));
      this.beine.push(bein);
      this.kaefer.add(bein);
    }
    const schatten = new THREE.Mesh(flach, new THREE.MeshBasicMaterial({ map: this.textur, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));
    schatten.position.y = -HOCH + 0.03; schatten.scale.setScalar(1.7);
    const lampe = new THREE.PointLight(0x67e8f9, 9, 5.5, 1.6);
    lampe.position.y = 1.1;
    this.kaefer.add(schatten, lampe);
    this.kaefer.position.y = HOCH + 0.02;
    this.kaefer.scale.setScalar(1.35);
    this.kaefer.visible = false;
    this.szene.add(this.kaefer);

    // Abtast-Ring: läuft bei der Ankunft über die Seite
    this.abtasten = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.abtasten.position.y = HOCH + 0.06;
    this.szene.add(this.abtasten);

    this.faerbeFaeden();
    this.beobachter = new ResizeObserver(() => this.groesse());
    this.beobachter.observe(halter);
    this.groesse();
    this.rahmen = requestAnimationFrame(this.schleife);
  }

  /** Neuen Stand zeigen. Was der Crawler erst am Ziel erfährt, erscheint, wenn er dort ankommt. */
  setze(z: KrabbelZustand) {
    this.fertigAnkommen();
    const ziel = z.aktuell ? this.blaetter.get(z.aktuell) : undefined;
    const neuDort = !!ziel && z.aktuell !== this.aktuell;
    for (const [id, b] of this.blaetter) {
      const s = z.stand.get(id) ?? 0;
      if (s === b.ziel) continue;
      // Rückwärts (»Von vorn«) und ohne Reise sofort; sonst wartet alles Neue auf die Ankunft
      if (neuDort && z.dauer > 0 && s > b.ziel) this.wartend.push({ id, ziel: s });
      else b.ziel = s;
    }
    this.aktuell = z.aktuell;
    if (!ziel) { this.kaefer.visible = false; this.reise = null; this.zeigeBlase(false); this.faerbeFaeden(); return; }
    if (!neuDort) { this.faerbeFaeden(); return; }
    const dort = new THREE.Vector3(ziel.info.x, HOCH + 0.02, ziel.info.z);
    if (z.dauer <= 0) {
      this.kaefer.visible = true;
      this.kaefer.position.copy(dort);
      this.ankommen();
      return;
    }
    const quelle = z.von ? this.blaetter.get(z.von) : undefined;
    const punkte: THREE.Vector3[] = [];
    if (!this.kaefer.visible) {
      // erster Auftritt: von oben auf die Startseite herab
      this.kaefer.visible = true;
      this.kaefer.position.set(dort.x, 7, dort.z);
    }
    punkte.push(this.kaefer.position.clone());
    if (quelle) {
      const start = new THREE.Vector3(quelle.info.x, HOCH + 0.02, quelle.info.z);
      if (start.distanceTo(punkte[0]) > 0.3) punkte.push(start);
    }
    punkte.push(dort);
    this.zeigeBlase(false);
    this.reise = { punkte, gehen: !!quelle, t0: this.uhr.getElapsedTime(), dauer: z.dauer };
    this.faerbeFaeden();
  }

  private fertigAnkommen() {
    if (!this.reise && !this.wartend.length) return;
    if (this.reise) this.kaefer.position.copy(this.reise.punkte[this.reise.punkte.length - 1]);
    this.reise = null;
    for (const w of this.wartend) { const b = this.blaetter.get(w.id); if (b) b.ziel = w.ziel; }
    this.wartend = [];
  }

  private ankommen() {
    this.fertigAnkommen();
    this.faerbeFaeden();
    this.abtasten.position.x = this.kaefer.position.x; this.abtasten.position.z = this.kaefer.position.z;
    this.tastZeit = this.uhr.getElapsedTime();
    this.zeigeBlase(true);
  }

  private zeigeBlase(da: boolean) { if (this.blase) this.blase.dataset.da = da ? "1" : "0"; }

  private faerbeFaeden() {
    const ton = this.faeden.geometry.getAttribute("color") as THREE.BufferAttribute;
    this.kanten.forEach(([a], i) => {
      const f = a.ziel === 2 ? a.farbe : FADEN;
      const k = a.ziel === 2 ? 0.75 : 1;
      ton.setXYZ(i * 2, f.r * k, f.g * k, f.b * k); ton.setXYZ(i * 2 + 1, f.r * k, f.g * k, f.b * k);
    });
    ton.needsUpdate = true;
  }

  private groesse() {
    const b = this.halter.clientWidth, h = this.halter.clientHeight;
    if (!b || !h) return;
    this.renderer.setSize(b, h, false);
    this.kamera.aspect = b / h;
    this.kamera.updateProjectionMatrix();
    // Abstand so wählen, dass das ganze Netz samt Crawler ins Bild passt
    for (let d = 6; d <= 60; d += 0.25) {
      this.abstand = d;
      this.stelleKamera(0);
      this.kamera.updateMatrixWorld();
      if (this.ecken.every(e => { const p = e.clone().project(this.kamera); return Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97; })) break;
    }
  }

  private stelleKamera(t: number) {
    const w = 0.9, schwenk = Math.sin(t * 0.17) * 0.05;
    this.kamera.position.set(this.mitte.x + Math.sin(schwenk) * this.abstand * Math.cos(w), this.abstand * Math.sin(w), this.mitte.z + Math.cos(schwenk) * this.abstand * Math.cos(w));
    this.kamera.lookAt(this.mitte);
  }

  private schleife = () => {
    this.rahmen = requestAnimationFrame(this.schleife);
    const dt = Math.min(this.uhr.getDelta(), 0.05), t = this.uhr.getElapsedTime();
    this.stelleKamera(t);

    // Reise des Crawlers: zu einer fernen Seite im Bogen springen, den Link entlang laufen
    let laeuft = 0;
    if (this.reise) {
      const r = this.reise, n = r.punkte.length - 1;
      const anteil = n === 2 ? [0.38, 0.62] : [1];
      let p = Math.min(1, (t - r.t0) / r.dauer), teil = 0;
      while (teil < n - 1 && p > anteil[teil]) { p -= anteil[teil]; teil++; }
      const u = weich(Math.min(1, p / anteil[teil]));
      const a = r.punkte[teil], b = r.punkte[teil + 1];
      const sprung = !(r.gehen && teil === n - 1);
      this.kaefer.position.lerpVectors(a, b, u);
      if (sprung && a.y < 3) this.kaefer.position.y += Math.sin(u * Math.PI) * Math.min(2.2, 0.6 + a.distanceTo(b) * 0.16);
      else laeuft = 1;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (dx * dx + dz * dz > 0.01) {
        const ziel = Math.atan2(dx, dz);
        let diff = ziel - this.kaefer.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.kaefer.rotation.y += diff * Math.min(1, dt * 12);
      }
      if (t - r.t0 >= r.dauer) this.ankommen();
    }
    this.beine.forEach((bein, i) => {
      const takt = Math.sin(t * 17 + (i % 2 ? Math.PI : 0) + (i > 2 ? Math.PI : 0));
      bein.rotation.y = takt * 0.42 * laeuft;
      bein.rotation.z = (i > 2 ? -1 : 1) * Math.max(0, takt) * 0.22 * laeuft;
    });
    (this.fuehler.material as THREE.MeshBasicMaterial).color.setHSL(0.88, 1, 0.55 + Math.sin(t * 6) * 0.2);
    this.fuehler.scale.setScalar(1 + Math.sin(t * 6) * 0.25);

    // Seiten: weich zwischen unbekannt, bekannt und besucht überblenden
    for (const b of this.blaetter.values()) {
      b.a += (b.ziel - b.a) * Math.min(1, dt * 7);
      const a1 = Math.min(1, b.a), a2 = Math.max(0, b.a - 1);
      const m = b.blatt.material;
      m.color.copy(DUNKEL).lerp(BEKANNT, a1).lerp(b.farbe, a2);
      m.emissiveIntensity = 0.12 * a1 + 0.8 * a2;
      m.opacity = 0.5 + 0.4 * a1 + 0.1 * a2;
      b.zeilen.opacity = 0.18 * a1 + 0.7 * a2;
      b.ring.opacity = a1 * (1 - a2) * (0.5 + 0.4 * Math.sin(t * 3.2 + b.phase));
      b.glimm.opacity = 0.55 * a2;
      const hier = b.info.id === this.aktuell && !this.reise ? 1.22 : 1;
      const s = (1.05 + 0.12 * a1 + 0.18 * a2) * hier;
      b.gruppe.scale.x += (s - b.gruppe.scale.x) * Math.min(1, dt * 8);
      b.gruppe.scale.z = b.gruppe.scale.y = b.gruppe.scale.x;
      b.blatt.position.y = HOCH + Math.sin(t * 1.3 + b.phase) * 0.045 * (0.3 + a1);
      if (b.muenze) { b.muenze.rotation.y = t * 2.2; b.muenze.visible = b.a > 0.5; b.muenze.position.y = HOCH + 0.62 + Math.sin(t * 2 + b.phase) * 0.06; }
    }

    // Lichtpunkte wandern von besuchten Seiten zu ihren Linkzielen
    this.kanten.forEach(([a, b], i) => {
      const an = a.a > 1.5 ? 1 : 0;
      const u = (t * 0.33 + i * 0.137) % 1;
      this.hilf.position.set(a.info.x + (b.info.x - a.info.x) * u, HOCH + Math.sin(u * Math.PI) * 0.12, a.info.z + (b.info.z - a.info.z) * u);
      this.hilf.scale.setScalar(an * (0.6 + Math.sin(u * Math.PI) * 0.8));
      this.hilf.updateMatrix();
      this.pulse.setMatrixAt(i, this.hilf.matrix);
    });
    this.pulse.instanceMatrix.needsUpdate = true;

    // Abtast-Ring nach der Ankunft
    const seit = this.tastZeit < 0 ? 9 : t - this.tastZeit;
    this.abtasten.material.opacity = seit < 0.9 ? (1 - seit / 0.9) * 0.9 : 0;
    this.abtasten.scale.setScalar(0.5 + seit * 3.2);

    // Schwebeteilchen steigen langsam
    const sp = this.staub.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) { const y = sp.getY(i) + dt * (0.08 + (i % 5) * 0.02); sp.setY(i, y > 5 ? 0 : y); }
    sp.needsUpdate = true;

    this.renderer.render(this.szene, this.kamera);

    if (this.blase && this.kaefer.visible) {
      const p = this.kaefer.position.clone().setY(this.kaefer.position.y + 1.7).project(this.kamera);
      const x = (p.x * 0.5 + 0.5) * this.halter.clientWidth, y = (-p.y * 0.5 + 0.5) * this.halter.clientHeight;
      this.blase.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  };

  entsorgen() {
    cancelAnimationFrame(this.rahmen);
    this.beobachter.disconnect();
    const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>();
    this.szene.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.geometry) geos.add(m.geometry);
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(x => mats.add(x)); else if (mat) mats.add(mat);
    });
    geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose());
    this.textur.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
