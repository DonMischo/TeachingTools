/**
 * Bühne der »Finsternis-Regie«.
 *
 * Maßstab: eine Einheit ist ein Erdradius. Erde, Mond, Schattenbreiten und die
 * Höhe des Mondes über der Erdbahnebene stimmen; nur die Länge ist fünffach
 * gestaucht (STAUCHUNG). Deshalb sieht die Mondbahn stärker gekippt aus als
 * 5° — dafür trifft der Schatten hier genau dann, wenn er in echt trifft.
 */
import * as THREE from "three";
import { KOERPER_NACH_ID } from "@/lib/sonnensystem/daten";
import { ERDRADIUS, MONDRADIUS, SONNENRADIUS, kurz, rund } from "@/lib/sonnensystem/himmel";
import { STAUCHUNG, regieBild, type Regie } from "@/lib/sonnensystem/finsternis";
import { KM_JE_AE } from "@/lib/sonnensystem/daten";
import { baueKoerper, leuchtTextur } from "../szene";
import { kreis, linie, naehere, sonnenlicht, starteBuehne, strahlen, ziehbar, type Buehne } from "./buehne";

export interface Regiewerte {
  regie: Regie;
  onMond: (w: number) => void;
  schatten: boolean;
  ebenen: boolean;
}

const RM = MONDRADIUS / ERDRADIUS;
/** Wie schnell ein Schatten je Bühneneinheit schmaler bzw. breiter wird. */
const KERN_JE = (STAUCHUNG * (SONNENRADIUS - ERDRADIUS)) / KM_JE_AE, HALB_JE = (STAUCHUNG * (SONNENRADIUS + ERDRADIUS)) / KM_JE_AE;

/** Ein Schattenkegel ab x = 0 nach links: Radius vorn r0, hinten r1. */
function kegel(r0: number, r1: number, laenge: number, farbe: number, deckung: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r1, r0, laenge, 64, 24, true);
  geo.rotateZ(Math.PI / 2);
  geo.translate(-laenge / 2, 0, 0);
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { farbe: { value: new THREE.Color(farbe) }, deckung: { value: deckung }, laenge: { value: laenge } },
    vertexShader: /* glsl */ `
      varying float vLauf; varying vec3 vN; varying vec3 vP; uniform float laenge;
      void main() {
        vLauf = -position.x / laenge;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 farbe; uniform float deckung;
      varying float vLauf; varying vec3 vN; varying vec3 vP;
      void main() {
        float rand = 1.0 - abs(dot(normalize(cameraPosition - vP), normalize(vN)));
        // Am Rand dichter: so liest sich der Kegel als Körper und nicht als Fläche.
        float a = deckung * (0.35 + 1.3 * pow(rand, 2.0)) * smoothstep(1.0, 0.72, vLauf);
        gl_FragColor = vec4(farbe, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
}

/** Haut über Erde oder Mond, die den Schatten zeichnet. Die Achse läuft parallel zur x-Achse durch `mitte`. */
function schattenhaut(radius: number, rot: boolean): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), new THREE.ShaderMaterial({
    uniforms: { mitte: { value: new THREE.Vector2() }, kern: { value: 0 }, halb: { value: 1 }, an: { value: 0 }, rot: { value: rot ? 1 : 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 mitte; uniform float kern; uniform float halb; uniform float an; uniform float rot;
      varying vec3 vP; varying vec3 vN;
      void main() {
        float d = length(vP.yz - mitte);
        float hell = smoothstep(kern, halb, d);
        float drin = 1.0 - smoothstep(kern * 0.94, kern * 1.04, d);
        float tag = smoothstep(-0.02, 0.1, vN.x);
        float a = an * tag * mix(0.8 * pow(1.0 - hell, 1.3), 0.97, drin);
        vec3 kupfer = mix(vec3(0.30, 0.07, 0.02), vec3(0.62, 0.20, 0.08), clamp(d / max(kern, 0.001), 0.0, 1.0));
        gl_FragColor = vec4(mix(vec3(0.0), kupfer, rot * drin), a * mix(1.0, 0.86, rot * drin));
      }`,
    transparent: true, depthWrite: false,
  }));
}

const flaeche = (r: number, farbe: number, deckung: number) => {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshBasicMaterial({
    color: farbe, transparent: true, opacity: deckung, side: THREE.DoubleSide, depthWrite: false,
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
};

export function baueFinsternisBuehne(el: HTMLElement, z: { current: Regiewerte }): Buehne | null {
  return starteBuehne(el, [
    { kamera: [4, 7, 24], ziel: [0, 0, 0], oeffnung: 40, quer: 1.7, nah: 6, fern: 60, feld: (b, h) => ({ x: 0, y: 0, b, h }) },
    {
      kamera: [5.2, 1.6, 2.2], oeffnung: 28, drehbar: false, rahmen: true,
      feld: (b, h) => { const k = Math.min(Math.max(b * 0.34, 130), h * 0.42, 260); return { x: 10, y: h - k - 10, b: k, h: k }; },
    },
  ], b => {
    const [a, nah] = b.ansichten;
    const zurSonne = new THREE.Vector3(1_000, 0, 0);

    // Beide Ansichten zeigen dieselben Körper: je Szene eine Ausgabe.
    const baue = (szene: THREE.Scene) => {
      sonnenlicht(szene, new THREE.Vector3(1, 0, 0), 0.16);
      const erde = baueKoerper(KOERPER_NACH_ID.erde, 1, b.texturen, 96);
      for (const m of erde.sonnenMaterialien) m.uniforms.sonne.value.copy(zurSonne);
      const mond = baueKoerper(KOERPER_NACH_ID.mond, RM, b.texturen, 64);
      mond.achse.rotation.x = 0;
      const aufErde = schattenhaut(1.035, false), aufMond = schattenhaut(RM * 1.012, true);
      erde.gruppe.add(aufErde);
      mond.gruppe.add(aufMond);
      szene.add(erde.gruppe, mond.gruppe);
      return { erde, mond, aufErde, aufMond };
    };
    const koerper = [baue(a.szene), baue(nah.szene)];

    // Schatten: beim Mond läuft der Kern nach rund 59 Erdradien spitz zu.
    const spitze = RM / ((STAUCHUNG * (SONNENRADIUS - MONDRADIUS)) / KM_JE_AE);
    const mondKern = kegel(RM, 0.001, spitze, 0x6d5cff, 0.34), mondHalb = kegel(RM, RM + 16 * HALB_JE, 16, 0x7fa0ff, 0.09);
    const erdKern = kegel(1, 1 - 18 * KERN_JE, 18, 0x6d5cff, 0.2), erdHalb = kegel(1, 1 + 18 * HALB_JE, 18, 0x7fa0ff, 0.07);
    a.szene.add(mondKern, mondHalb, erdKern, erdHalb);

    // Ebene der Erdbahn und Ebene der Mondbahn
    const erdebene = new THREE.Group();
    erdebene.add(flaeche(14.5, 0x3d7bd9, 0.1), linie(kreis(14.5), 0x5f9cf0, 0.5));
    for (const r of [4, 8]) erdebene.add(linie(kreis(r), 0x5f9cf0, 0.12));
    a.szene.add(erdebene);
    const mondebene = new THREE.Group();
    const scheibe = flaeche(1, 0xffc46b, 0.1);
    mondebene.add(scheibe);
    a.szene.add(mondebene);
    const oben = linie(kreis(1, 64, 0, 180), 0xffd58a, 0.95), unten = linie(kreis(1, 64, 180, 360), 0xb9803a, 0.8);
    mondebene.add(oben, unten);
    const knoten = linie([new THREE.Vector3(-1.18, 0, 0), new THREE.Vector3(1.18, 0, 0)], 0xff7ab8, 0.95, 0.05);
    a.szene.add(knoten);
    const punkte = [1, -1].map(() => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff7ab8 }));
      a.szene.add(p);
      return p;
    });

    // Lot vom Mond auf die Erdbahnebene: wie hoch steht er darüber?
    const lot = linie([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)], 0xffffff, 0.6, 0.06);
    a.szene.add(lot);

    a.szene.add(strahlen(20, 2.4, [0], [-3, 0, 3]));
    const glanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: leuchtTextur(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    glanz.scale.setScalar(20);
    glanz.position.set(27, 0, 0);
    a.szene.add(glanz);

    // Der Mond ist im richtigen Verhältnis klein: ein Schein hilft, ihn zu finden.
    const schein = new THREE.Sprite(new THREE.SpriteMaterial({
      map: leuchtTextur("rgba(255,255,255,0.55)", "rgba(190,215,255,0.28)"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    schein.scale.setScalar(2.4);
    a.szene.add(schein);

    const sSonne = a.schild("zur Sonne", "text-amber-200"), sEbene = a.schild("Ebene der Erdbahn", "text-sky-300");
    const sBahn = a.schild("Mondbahn", "text-amber-200"), sKnoten = a.schild("Knotenlinie", "text-pink-300");
    const sHoehe = a.schild("", "text-slate-100");
    const sNah = nah.schild("", "text-slate-100 text-[10px]");
    sSonne.ort.set(14.2, 1, 0);
    sEbene.ort.set(6.5, 0, 12.2);

    ziehbar(b, a, () => koerper[0].mond.gruppe.position, w => z.current.onMond(rund(w)));

    const r = { ...z.current.regie };
    return dt => {
      const { regie: soll, schatten, ebenen } = z.current;
      const dreh = (ist: number, ziel: number, um: number) => {
        const rest = kurz(ziel - ist);
        return Math.abs(rest) < um ? ziel : rund(naehere(ist, ist + rest, dt));
      };
      const zahl = (ist: number, ziel: number) => (Math.abs(ziel - ist) < 0.003 ? ziel : naehere(ist, ziel, dt));
      r.mond = dreh(r.mond, soll.mond, 0.03);
      r.knoten = dreh(r.knoten, soll.knoten, 0.05);
      r.neigung = zahl(r.neigung, soll.neigung);
      r.fern = zahl(r.fern, soll.fern);

      const bild = regieBild(r);
      const bahn = Math.hypot(...bild.m) / ERDRADIUS / STAUCHUNG;
      const w = THREE.MathUtils.degToRad(r.mond), k = THREE.MathUtils.degToRad(r.knoten);
      const ort = new THREE.Vector3(bahn * Math.cos(w), bild.hoehe, -bahn * Math.sin(w));
      const vorn = ort.x > 0;
      for (const { erde, mond, aufErde, aufMond } of koerper) {
        mond.gruppe.position.copy(ort);
        mond.kugel.rotation.y = w + Math.PI;
        erde.kugel.rotation.y = -0.4;
        const e = aufErde.material.uniforms, m = aufMond.material.uniforms;
        e.an.value = vorn && bild.sonne.art !== "keine" ? 1 : 0;
        e.mitte.value.set(ort.y, ort.z);
        // Der Kernschatten ist am Boden kaum 100 km breit: etwas größer gezeichnet, sonst sieht man ihn nicht.
        e.kern.value = bild.sonne.art === "total" ? Math.max(0.035, bild.sonne.kern / ERDRADIUS) : 0.0001;
        e.halb.value = bild.sonne.halb / ERDRADIUS;
        const jeGrad = (THREE.MathUtils.degToRad(1) * Math.hypot(...bild.m)) / ERDRADIUS;
        m.an.value = vorn ? 0 : 1;
        m.kern.value = bild.mond.kern * jeGrad;
        m.halb.value = bild.mond.halb * jeGrad;
      }
      schein.position.copy(ort);
      mondKern.position.copy(ort);
      mondHalb.position.copy(ort);
      for (const s of [mondKern, mondHalb, erdKern, erdHalb]) s.visible = schatten;

      // Die Mondbahnebene: Kreis mit Radius `bahn`, so geschert, dass die Höhe stimmt.
      const steil = ((Math.hypot(...bild.m) / ERDRADIUS) * Math.sin(THREE.MathUtils.degToRad(r.neigung))) / bahn;
      const c = Math.cos(k), s = Math.sin(k);
      mondebene.matrixAutoUpdate = false;
      // lokale x-Achse = Knotenlinie; quer dazu steigt die Ebene um `steil`
      mondebene.matrix.set(
        bahn * c, 0, bahn * s, 0,
        0, 1, -bahn * steil, 0,
        -bahn * s, 0, bahn * c, 0,
        0, 0, 0, 1,
      );
      mondebene.visible = erdebene.visible = ebenen;
      knoten.scale.setScalar(bahn);
      knoten.rotation.y = k;
      punkte.forEach((p, i) => p.position.set((i ? -1 : 1) * bahn * c, 0, (i ? 1 : -1) * bahn * s));
      knoten.visible = punkte[0].visible = punkte[1].visible = ebenen && r.neigung > 0.2;

      lot.position.set(ort.x, 0, ort.z);
      lot.scale.y = Math.abs(ort.y) < 0.01 ? 0.01 : ort.y;
      const abstand = Math.abs(bild.hoehe);
      sHoehe.ort.set(ort.x, ort.y + (ort.y < 0 ? -0.75 : 0.75), ort.z);
      sHoehe.el.textContent = abstand < 0.15 ? "Mond: genau in der Ebene"
        : `Mond: ${abstand.toLocaleString("de-DE", { maximumFractionDigits: 1 })} Erdradien ${bild.hoehe > 0 ? "über" : "unter"} der Ebene`;
      sEbene.sichtbar = sBahn.sichtbar = ebenen;
      sKnoten.sichtbar = knoten.visible;
      sKnoten.ort.set(-1.3 * bahn * c, 0.5, 1.3 * bahn * s);
      const hoch = k + Math.PI / 2;
      sBahn.ort.set(bahn * Math.cos(hoch), steil * bahn + 0.6, -bahn * Math.sin(hoch));

      // Nahaufnahme: bei Neumond die Erde von der Sonnenseite, bei Vollmond der Mond
      if (vorn) {
        nah.kamera.position.set(6.4, 1.6, 2.6);
        nah.kamera.lookAt(0, 0, 0);
        sNah.el.textContent = "Erde, von der Sonne aus";
      } else {
        nah.kamera.position.set(ort.x + 2.4, ort.y + 0.35, ort.z + 0.9);
        nah.kamera.lookAt(ort);
        sNah.el.textContent = "Mond, von der Erde aus";
      }
      sNah.ort.set(0, -0.86, 0.5).unproject(nah.kamera);

      return r.mond !== soll.mond || r.knoten !== soll.knoten || r.neigung !== soll.neigung || r.fern !== soll.fern;
    };
  });
}
